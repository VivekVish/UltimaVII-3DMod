import * as T from 'three'

const {sin,PI,exp}=Math
const {smoothstep,clamp,lerp}=T.MathUtils
const rows=21
const profile=[-1,-.77,-.52,0,.52,.77,1]
const colors=[0x340908,0x9d241b,0x520609,0x160109,0x5e0607,0xcf3f24,0x410808].map(hex=>new T.Color(hex))

// Fit a seam to the *outer* torso, in spine coordinates. A flat decal at
// a fixed depth disappears inside armour or hovers over a slighter build.
// Only the small ribbon changes; the wardrobe can be shared by other NPCs.
export function fit(model,back,line){
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  model.traverseVisible(mesh=>{
    if(!mesh.isSkinnedMesh||!mesh.layers.mask)return
    const joint=mesh.skeleton.bones.indexOf(back)
    if(joint<0)return
    const {position,skinIndex,skinWeight}=mesh.geometry.attributes
    const inverse=mesh.skeleton.boneInverses[joint].clone().multiply(mesh.bindMatrix)
    const ix=mesh.geometry.index?.array
    const torso=new Uint8Array(position.count)
    for(let i=0;i<torso.length;i++){
      for(let k=0;k<4;k++){
        if(skinIndex.getComponent(i,k)===joint&&skinWeight.getComponent(i,k)>.24){torso[i]=1;break}
      }
    }
    for(let i=0;i<(ix?.length??position.count);i+=3){
      const ia=ix?ix[i]:i,ib=ix?ix[i+1]:i+1,ic=ix?ix[i+2]:i+2
      if(!(torso[ia]||torso[ib]||torso[ic]))continue
      a.fromBufferAttribute(position,ia).applyMatrix4(inverse)
      b.fromBufferAttribute(position,ib).applyMatrix4(inverse)
      c.fromBufferAttribute(position,ic).applyMatrix4(inverse)
      if(Math.max(a.z,b.z,c.z)<.025)continue
      const left=Math.min(a.x,b.x,c.x),right=Math.max(a.x,b.x,c.x)
      const low=Math.min(a.y,b.y,c.y),high=Math.max(a.y,b.y,c.y)
      b.sub(a);c.sub(a)
      const det=b.x*c.y-b.y*c.x
      if(Math.abs(det)<1e-9)continue
      for(const p of line){
        if(p.x<left||p.x>right||p.y<low||p.y>high)continue
        const x=p.x-a.x,y=p.y-a.y
        const u=(x*c.y-y*c.x)/det,v=(b.x*y-b.y*x)/det
        if(u>=0&&v>=0&&u+v<=1)p.z=Math.max(p.z,a.z+u*b.z+v*c.z)
      }
    }
  })
  // Fill an occasional hole between garment panels from the nearest sample.
  const valid=line.filter(p=>p.z>0)
  if(!valid.length)return false
  for(const p of line)if(!p.z){
    const nearest=valid.reduce((a,b)=>Math.abs(a.u-p.u)<Math.abs(b.u-p.u)?a:b)
    p.z=nearest.z
  }
  return true
}

export function slash(stage,model,{back,head},shot){
  const sweep=shot.kind==='sweep'
  const length=head.position.y
  const dx=sweep?.352:-.158,dy=length*(sweep?-.23:.87)
  const normal=new T.Vector3(-dy,dx,0).normalize()
  const line=Array.from({length:rows},(_,i)=>{
    const u=i/(rows-1),nick=.006*sin(3.75*i)*sin(PI*u)
    return {u,x:(u-.5)*dx+normal.x*nick,y:length*(sweep?.62:-.09)+dy*u+normal.y*nick,z:0}
  })
  const count=rows*profile.length,geometry=new T.BufferGeometry()
  for(const name of ['position','color'])geometry.setAttribute(name,
    new T.BufferAttribute(new Float32Array(3*count),3).setUsage(T.DynamicDrawUsage))
  const {position,color}=geometry.attributes,indices=[]
  for(let i=1;i<rows;i++)for(let j=1;j<profile.length;j++){
    const b=i*profile.length+j,a=b-profile.length
    indices.push(a-1,b-1,b,b,a,a-1)
  }
  geometry.setIndex(indices)
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  mesh.name='Cut through tunic'
  mesh.visible=mesh.frustumCulled=false
  back.add(mesh)
  let fitted
  function update(age){
    const start=sweep?-.064:-.11,end=sweep?.092:.068
    if(age<start){mesh.visible=false;return}
    fitted??=fit(model,back,line)
    if(!fitted)return
    const advance=clamp((age-start)/(end-start),0,1)
    mesh.visible=true
    let n=0
    for(const {x,y,z,u} of line){
      const elapsed=age-lerp(start,end,u)
      const open=smoothstep(elapsed,-.008,.09)
      const width=.042*sin(PI*u)**.51*open*(.95+.08*sin(42*u))
      const heat=elapsed<0?0:exp(-17*elapsed)
      for(let j=0;j<profile.length;j++){
        const f=profile[j],c=colors[j]
        // Recess the centre between two broken, short-lived bright edges.
        const lip=j===1||j===5
        position.setXYZ(n,x+normal.x*f*width,y+normal.y*f*width,
          z+.012+(lip?.01:-.005*f*f)*open)
        const spark=lip?heat:0
        color.setXYZ(n++,c.r+1.07*spark,c.g+.31*spark,c.b+.037*spark)
      }
    }
    position.needsUpdate=color.needsUpdate=true
    if(age>end+.035)return
    const point=line[Math.round(advance*(rows-1))]
    return stage.worldToLocal(back.localToWorld(new T.Vector3(point.x,point.y,point.z+.024)))
  }
  update.dispose=()=>{
    mesh.removeFromParent()
    geometry.dispose()
    mesh.material.dispose()
  }
  return update
}
