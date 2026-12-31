import * as T from 'three'

const {min,max,sin,cos,PI}=Math
const {clamp,smoothstep,lerp}=T.MathUtils
const v=(...a)=>new T.Vector3(...a)

// Bake the visible, posed triangles in the plane of the strike. Keep the
// index and UV seams intact, including groups with different materials.
// Vertices on a crossing edge are shared by both sides but the indices
// never span the cut, even on a continuously skinned coat.
function slice(mesh,local,plane,offset,halves,seam,shade){
  const source=mesh.geometry,attr=source.attributes
  const n=attr.position.count,xyz=new Float32Array(n*3)
  const matrix=new T.Matrix4().multiplyMatrices(local,mesh.matrixWorld)
  const point=v(),d=new Float32Array(n),extra=[],edge=new Map()
  for(let i=0;i<n;i++){
    mesh.getVertexPosition(i,point).applyMatrix4(matrix).toArray(xyz,i*3)
    d[i]=point[plane]-offset
  }
  function split(a,b){
    const key=min(a,b)*n+max(a,b)
    if(edge.has(key))return edge.get(key)
    const t=d[a]/(d[a]-d[b]),id=n+extra.length
    const at=v().fromArray(xyz,a*3).lerp(v().fromArray(xyz,b*3),t)
    extra.push({a,b,t,at})
    edge.set(key,id)
    return id
  }
  const sides=[[],[]],groups=[[],[]]
  const original=source.index?.array,range=source.drawRange
  const runs=source.groups.length&&Array.isArray(mesh.material)?source.groups:
    [{start:0,count:original?.length??n,materialIndex:0}]
  for(const run of runs){
    const stop=min(run.start+run.count,range.start+range.count)
    const offsets=sides.map(g=>g.length)
    for(let j=max(run.start,range.start);j<stop;j+=3){
      const a=original?original[j]:j,b=original?original[j+1]:j+1,c=original?original[j+2]:j+2
      const sa=+(d[a]>0),sb=+(d[b]>0),sc=+(d[c]>0)
      if(sa===sb&&sa===sc){
        sides[sa].push(a,b,c)
        continue
      }
      // Rotate the odd vertex to the front without changing winding.
      const [i,k,l,s]=sb===sc?[a,b,c,sa]:sc===sa?[b,c,a,sb]:[c,a,b,sc]
      const h=split(i,k),f=split(i,l)
      sides[s].push(i,h,f)
      sides[1-s].push(h,k,l,h,l,f)
      seam.push([extra[h-n].at,extra[f-n].at])
    }
    for(let i=0;i<2;i++){
      const count=sides[i].length-offsets[i]
      if(count)groups[i].push({start:offsets[i],count,materialIndex:run.materialIndex})
    }
  }

  const posed=new T.BufferGeometry()
  const positions=new Float32Array((n+extra.length)*3)
  positions.set(xyz)
  extra.forEach(({at},i)=>at.toArray(positions,(n+i)*3))
  posed.setAttribute('position',new T.BufferAttribute(positions,3))
  for(const [key,src] of Object.entries(attr)){
    if(['position','normal','skinIndex','skinWeight'].includes(key))continue
    const size=src.itemSize,data=new src.array.constructor((n+extra.length)*size)
    data.set(src.array)
    extra.forEach(({a,b,t},j)=>{
      for(let k=0;k<size;k++)data[(n+j)*size+k]=lerp(data[a*size+k],data[b*size+k],t)
    })
    posed.setAttribute(key,new T.BufferAttribute(data,size,src.normalized))
  }
  // Compute on the intact shell to keep light continuous at the seam.
  posed.setIndex(sides[0].concat(sides[1]))
  posed.computeVertexNormals()
  for(let i=0;i<2;i++)if(sides[i].length){
    const g=new T.BufferGeometry()
    for(const [key,a] of Object.entries(posed.attributes))g.setAttribute(key,a)
    g.setIndex(sides[i])
    g.groups=groups[i]
    const piece=new T.Mesh(g,Array.isArray(mesh.material)?mesh.material.map(shade):shade(mesh.material))
    piece.name=mesh.name
    piece.castShadow=mesh.castShadow
    piece.receiveShadow=mesh.receiveShadow
    halves[i].add(piece)
  }
}

// Slice the edge contours again at closely spaced stations. The outer
// envelope covers overlapping clothes and skin without filling the gap
// between the halves. A raised lip follows the actual section depth.
function seal(halves,seam,plane,offset,skeleton){
  if(!seam.length)return
  const up=plane==='z'?'y':'z'
  let low=Infinity,high=-Infinity
  for(const [a,b] of seam){
    low=min(low,a[up],b[up]);high=max(high,a[up],b[up])
  }
  const n=128,unit=(high-low)/n
  if(unit<.00001)return
  const left=new Array(n+1).fill(Infinity),right=new Array(n+1).fill(-Infinity)
  for(const [a,b] of seam){
    const x=(a[up]-low)/unit,y=(b[up]-low)/unit
    if(x===y)continue
    for(let i=Math.ceil(min(x,y));i<=max(x,y);i++){
      const u=lerp(a.x,b.x,(i-x)/(y-x))
      left[i]=min(left[i],u);right[i]=max(right[i],u)
    }
  }
  const columns=21
  const palette=(skeleton?[0x553e2d,0xe2bf8a,0xb68a59,0x654231]:
    [0x210607,0x9e231b,0x4e0b0e,0x240307,0xd18d57]).map(hex=>new T.Color(hex))
  for(const [i,side] of halves.entries()){
    const pos=[],colors=[],index=[]
    let prior=false
    for(let j=0;j<=n;j++){
      if(left[j]>right[j]){prior=false;continue}
      // A recessed core, a narrow raised rim, and irregular flecks along
      // the spine. The section stays continuous on differently sized rigs.
      const y=j/n
      for(let k=0;k<columns;k++){
        const s=k/(columns-1),r=min(k,columns-1-k)
        const grain=sin(30*s+3*sin(y*65)+j*.57)+.6*cos(7*j+2.1*k)
        const spine=plane==='z'?Math.abs(s-.63+.043*sin(27*y))<.058&&y>.31&&y<.86&&sin(j*.87)>.07:
          Math.hypot(s-.61,y-.5)<.115
        const band=spine&&!skeleton?4:r<2?r:grain>.97?1:grain>-.47?2:3
        const tone=palette[band],light=(.71+.21*grain)*(r===1?1.31:1)
        const p=v()
        p.x=lerp(left[j],right[j],s)
        p[up]=low+unit*j
        p[plane]=offset+(i?-1:1)*(r===0?0:r===1?.009:.006*grain)
        p.toArray(pos,pos.length)
        colors.push(tone.r*light,tone.g*light,tone.b*light)
        const a=pos.length/3-1,b=a-columns
        if(prior&&k)index.push(b-1,a-1,a,b-1,a,b)
      }
      prior=true
    }
    if(!index.length)continue
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setIndex(index)
    const cap=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
    cap.name='Exposed section'
    side.add(cap)
  }
}

// Measure support from actual indexed vertices. Rotating around the box
// alone leaves an arm floating, especially on the larger troll rigs.
function motion(side,i,vertical){
  const bounds=new T.Box3(),points=[],p=v(),normal=v()
  for(const {geometry:g} of side.children){
    const pos=g.attributes.position,used=new Uint8Array(pos.count)
    for(const id of g.index.array)if(!used[id]){
      used[id]=1
      p.fromBufferAttribute(pos,id).toArray(points,points.length)
      bounds.expandByPoint(p)
    }
  }
  const pivot=bounds.getCenter(v()),center=v()
  const axis=v(0,1,0),q=new T.Quaternion(),turn=new T.Euler(0,0,0,'YXZ')
  const s=i?1:-1
  function update(age){
    const t=max(0,age-(vertical?.039:.013)),u=smoothstep(t,0,.64)
    const top=!vertical&&i===1
    const land=top?.62:vertical?(i?.855:.768):.84
    const fall=clamp(t/land,0,1)
    const swing=fall*(.23+.77*fall)
    const kick=clamp(t-land,0,.206)
    const bounce=4.9*kick*(.206-kick)
    const skid=smoothstep(t,land,land+.32)
    center.copy(pivot)
    if(vertical){
      const open=sin(swing*1.49)
      turn.set(s*(swing*1.48-1.44*bounce+.061*skid),s*(i?.46:.25)*u,(i?-.24:.07)*u,'YXZ')
      center.z+=s*(.136*u+.54*pivot.y*open+.07*skid)
      center.x+=(i?.74:.18)*u+.09*skid
    }else if(top){
      turn.set(.28*sin(PI*fall)-.075*fall,-.59*u,-1.38*fall-.205*skid+2.7*bounce,'YXZ')
      center.x+=.98*(1-(1-clamp(t/.81,0,1))**2)+.12*skid
      center.z+=.33*u
    }else{
      turn.set(-.18*swing,.39*u,1.43*swing+.14*skid-1.65*bounce,'YXZ')
      center.x-=.285*u+.07*skid
      center.z-=.39*u
    }
    side.quaternion.setFromEuler(turn)
    if(vertical)side.quaternion.multiply(q.setFromAxisAngle(axis,(i?-.85:.08)*swing))
    normal.set(0,1,0).applyQuaternion(q.copy(side.quaternion).invert())
    const {x,y,z}=normal
    let minY=Infinity
    for(let j=0;j<points.length;j+=3)minY=min(minY,x*points[j]+y*points[j+1]+z*points[j+2])
    const floor=normal.dot(pivot)-minY+.009
    const height=top?pivot.y+1.18*t-4.9*t*t:pivot.y*cos(fall*PI/2)
    center.y=max(height,floor)+bounce
    side.position.copy(center).sub(p.copy(pivot).applyQuaternion(side.quaternion))
  }
  return {update,center}
}

export function bisect(stage,model,rig,shot){
  if(!rig)return
  const vertical=shot.combo==='inferno'
  const group=new T.Group(),original=new Map(),sources=new Map(),tints=new Map()
  group.name='Bisected body'
  group.matrixAutoUpdate=false
  const halves=[new T.Group(),new T.Group()]
  group.add(...halves)
  let frozen,offset,moves,disposed=false
  const plane=vertical?'z':'y'
  function shade(mat){
    if(!tints.has(mat))tints.set(mat,mat.clone())
    return tints.get(mat)
  }
  function clear(){
    for(const side of halves){
      for(const m of side.children){
        m.geometry.dispose()
        if(m.name==='Exposed section')m.material.dispose()
      }
      side.clear()
    }
    for(const mat of tints.values())mat.dispose()
    tints.clear()
    sources.clear()
  }
  function update(age){
    if(disposed||age<0)return
    if(!frozen){
      frozen=[model,...rig.skin.skeleton.bones].map(b=>({
        b,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()
      }))
      const at=b=>stage.worldToLocal(b.getWorldPosition(v()))
      const waist=at(rig.back)
      offset=vertical?lerp(waist.z,at(rig.head).z,.54):clamp(shot.height,waist.y-.12,waist.y+.12)
      model.add(group)
    }
    // The reaction is still being sampled by the director. Keep the
    // launch pose for any wardrobe parts which arrive after the blow.
    for(const {b,p,q,s} of frozen){
      b.position.copy(p);b.quaternion.copy(q);b.scale.copy(s)
    }
    for(const c of model.children)if(c!==group){
      if(!original.has(c))original.set(c,c.visible)
      c.visible=original.get(c)
    }
    group.visible=false
    stage.updateMatrixWorld(true)
    const meshes=[]
    model.traverseVisible(m=>{if(m.isMesh&&m.layers.mask&&m.material.visible!==false)meshes.push(m)})
    if(!moves||meshes.length!==sources.size||meshes.some(m=>sources.get(m)!==m.geometry)){
      clear()
      const local=stage.matrixWorld.clone().invert(),seam=[]
      for(const m of meshes){
        slice(m,local,plane,offset,halves,seam,shade)
        sources.set(m,m.geometry)
      }
      seal(halves,seam,plane,offset,shot.family==='skeleton')
      moves=halves.map((side,i)=>motion(side,i,vertical))
      rig.bisected=()=>moves.map(m=>m.center.clone())
    }
    for(const c of original.keys())c.visible=false
    group.visible=true
    group.matrix.copy(model.matrix).invert()
    group.matrixWorldNeedsUpdate=true
    const shadeFactor=1-(vertical?.78:.36)*smoothstep(age,.12,1.15)
    for(const [mat,copy] of tints)copy.color?.copy(mat.color).multiplyScalar(shadeFactor)
    for(const m of moves)m.update(age)
  }
  update.dispose=()=>{
    if(disposed)return
    disposed=true
    clear()
    delete rig.bisected
    group.removeFromParent()
    for(const [c,visible] of original)c.visible=visible
  }
  return update
}
