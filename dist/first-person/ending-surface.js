import * as T from 'three'

// Sample the moving muscle volumes on a shared lattice. Each crossed cell
// contributes one vertex to a surface net. Four cells around a sign change
// share a quad, including where the arm and neck flow into the rib cage.
export function createSurface(step=.07) {
  const nx=Math.ceil(11.4/step),ny=Math.ceil(9.8/step),nz=Math.ceil(4.85/step)
  const slice=nx*ny, x0=-nx*.5*step, y0=-.4, z0=-.28
  const field=new Float32Array(slice*nz)
  const cells=new Uint32Array(slice*2)
  const first=new Int32Array(ny*nz),last=new Int32Array(ny*nz)
  const capacity=65536
  const points=new Float32Array(3*capacity),normals=new Float32Array(3*capacity)
  const indices=new Uint32Array(18*capacity)
  const geometry=new T.BufferGeometry()
  const stream=data=>new T.BufferAttribute(data,data===indices?1:3).setUsage(T.DynamicDrawUsage)
  geometry.setIndex(stream(indices))
  geometry.setAttribute('position',stream(points))
  geometry.setAttribute('normal',stream(normals))
  function begin(){
    field.fill(3)
    first.fill(nx)
    last.fill(-1)
  }

  // Columns are the oriented, scaled axes of an ellipsoid. The squared
  // distance along a scan line is a quadratic, so only the interval that
  // can influence the skin needs to be visited.
  const inverse=new T.Matrix4()
  function sculpt(center,x,y,z,softness,carve=false){
    // A smooth difference recesses the eye sockets and mouth in the same skin.
    const sign=carve?-1:1
    const unit=.5*Math.min(x.length(),y.length(),z.length())
    if(!(unit>0&&softness>0))throw new Error('Invalid Guardian muscle volume')
    const reach=1+(softness+.16)/unit, pad=Math.sqrt(reach)
    const ry=pad*Math.hypot(x.y,y.y,z.y), rz=pad*Math.hypot(x.z,y.z,z.z)
    const cz=center.z-z0,cy=center.y-y0,cx=(center.x-x0)/step
    const lowZ=Math.max(0,Math.ceil((cz-rz)/step)),highZ=Math.min(nz-1,Math.floor((cz+rz)/step))
    const lowY=Math.max(0,Math.ceil((cy-ry)/step)),highY=Math.min(ny-1,Math.floor((cy+ry)/step))
    if(highZ<lowZ||highY<lowY)return
    const m=inverse.makeBasis(x,y,z).invert().elements
    const ax=m[0]*step,ay=m[1]*step,az=m[2]*step
    const A=ax*ax+ay*ay+az*az
    for(let k=lowZ;k<=highZ;k++){
      const dz=k*step-cz
      for(let j=lowY;j<=highY;j++){
        const dy=j*step-cy
        const u=m[4]*dy+m[8]*dz,v=m[5]*dy+m[9]*dz,w=m[6]*dy+m[10]*dz
        const dx=-(u*ax+v*ay+w*az)/A
        const min=u*u+v*v+w*w-A*dx*dx
        if(min>reach)continue
        const radius=Math.sqrt((reach-min)/A), mid=cx+dx
        const lo=Math.max(0,Math.ceil(mid-radius)),hi=Math.min(nx-1,Math.floor(mid+radius))
        const row=k*ny+j
        first[row]=Math.min(first[row],lo)
        last[row]=Math.max(last[row],hi)
        const base=row*nx, a=A*unit, b=(min-1)*unit
        for(let i=lo;i<=hi;i++){
          const d=i-mid, q=a*d*d+b, old=sign*field[base+i]
          const h=Math.max(0,softness-Math.abs(old-q))
          field[base+i]=sign*(Math.min(old,q)-h*h/(4*softness))
        }
      }
    }
  }

  const offsets=[0,1,nx,nx+1,slice,slice+1,slice+nx,slice+nx+1]
  const strides=[1,nx,slice]
  // Only evaluate edges straddled by each of the 256 possible patterns.
  const crossings=Array.from({length:256},(_,mask)=>{
    const list=[]
    for(let i=0;i<8;i++)for(let axis=0;axis<3;axis++){
      const bit=1<<axis
      if(!(i&bit)&&(((mask>>i)^(mask>>(i+bit)))&1))list.push(i,axis)
    }
    return list
  })
  // Four crossings on the same square would pinch two folds of skin
  // together along one edge. The far corner is the only sample not yet
  // used by a previous cell. Nudge it just across the surface in that case.
  const saddle=crossings.map((_,mask)=>{
    const opposite=corner=>((mask>>corner)^(mask>>7))&1
    const x=opposite(6),y=opposite(5),z=opposite(3)
    return (x&&y&&!opposite(4)) || (x&&z&&!opposite(2)) || (y&&z&&!opposite(1))
  })
  let count=0
  function quad(a,b,c,d) {
    indices[count++]=a;indices[count++]=b;indices[count++]=c
    indices[count++]=a;indices[count++]=c;indices[count++]=d
  }
  function finish(){
    count=0
    let vertices=0
    const f=field
    for(let k=1;k<nz-2;k++)for(let j=1;j<ny-2;j++){
      const row=k*ny+j, base=row*nx
      const lo=Math.max(1,Math.min(first[row],first[row+1],first[row+ny],first[row+ny+1])-1)
      const hi=Math.min(nx-3,Math.max(last[row],last[row+1],last[row+ny],last[row+ny+1]))
      for(let i=lo;i<=hi;i++){
        const p=base+i,r=p+slice
        let mask=(f[p]<0) | (f[p+1]<0)<<1 | (f[p+nx]<0)<<2 | (f[p+nx+1]<0)<<3 |
          (f[r]<0)<<4 | (f[r+1]<0)<<5 | (f[r+nx]<0)<<6 | (f[r+nx+1]<0)<<7
        if(!mask||mask===255)continue
        if(saddle[mask]){
          mask^=128
          f[r+nx+1]=mask&128?-1e-5:1e-5
        }
        const list=crossings[mask]
        let x=0,y=0,z=0,dx=0,dy=0,dz=0
        for(let e=0;e<list.length;e+=2){
          const corner=list[e],axis=list[e+1],a=p+offsets[corner],b=a+strides[axis]
          const t=f[a]/(f[a]-f[b])
          x+=(corner&1)+(axis===0?t:0)
          y+=((corner>>1)&1)+(axis===1?t:0)
          z+=(corner>>2)+(axis===2?t:0)
          dx+=(1-t)*(f[a+1]-f[a-1])+t*(f[b+1]-f[b-1])
          dy+=(1-t)*(f[a+nx]-f[a-nx])+t*(f[b+nx]-f[b-nx])
          dz+=(1-t)*(f[a+slice]-f[a-slice])+t*(f[b+slice]-f[b-slice])
        }
        const v=vertices++,m=2/list.length
        points[3*v]=x0+step*(i+x*m)
        points[3*v+1]=y0+step*(j+y*m)
        points[3*v+2]=z0+step*(k+z*m)
        normals[3*v]=dx
        normals[3*v+1]=dy
        normals[3*v+2]=dz
        const c=(k&1)*slice+j*nx+i, prev=k&1?-slice:slice
        cells[c]=v
        const sign=mask&1
        if(j>1&&k>1&&(sign^((mask>>1)&1))){
          const l=cells[c-nx],b=cells[c+prev]
          quad(v,sign?l:b,cells[c+prev-nx],sign?b:l)
        }
        if(i>1&&k>1&&(sign^((mask>>2)&1))){
          const l=cells[c+prev],b=cells[c-1]
          quad(v,sign?l:b,cells[c+prev-1],sign?b:l)
        }
        if(i>1&&j>1&&(sign^((mask>>4)&1))){
          const l=cells[c-1],b=cells[c-nx]
          quad(v,sign?l:b,cells[c-1-nx],sign?b:l)
        }
      }
    }
    if(vertices>capacity||count>indices.length)throw new Error('Guardian surface exceeds vertex budget')
    geometry.setDrawRange(0,count)
    for(const buffer of [geometry.index,geometry.attributes.position,geometry.attributes.normal]){
      buffer.clearUpdateRanges()
      buffer.addUpdateRange(0,buffer===geometry.index?count:vertices*3)
      buffer.needsUpdate=true
    }
  }
  return {geometry,begin,sculpt,finish}
}
