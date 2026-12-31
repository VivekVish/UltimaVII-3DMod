import * as T from 'three'

const V=T.Vector3, M=T.Matrix4
const {clamp}=T.MathUtils
const {sqrt,exp,min,max}=Math

// Let small details (a jaw, the ends of a leg or an eye stalk) fly with
// the part that owns them. Other skeletons break at their own joints.
function groups(shot,n){
  const humanoid=['skeleton','human','troll'].includes(shot.family)
  if(humanoid&&n===14)return [0,1,2,1,4,4,6,7,7,9,9,11,12,12]
  if(humanoid&&n===16&&[528,533,952].includes(shot.enemy))
    return [0,1,2,2,4,5,5,7,8,8,10,11,11,13,14,14]
  if(humanoid&&n===16)return [0,0,2,3,3,3,6,6,8,9,9,11,11,13,14,14]
  return Array.from({length:n},(_,i)=>{
    if(shot.family==='spider'&&n===31)return i<7?i===2?2:1:i-(i-7)%3
    if(shot.family==='gazer'&&n===29)return i<4?0:i-(i-4)%5
    return i
  })
}

// Keep the original material, UVs and fitted faces. Only clone a skin
// that crosses a break, so the cached wardrobe cannot be damaged.
function separate(mesh,ids,cloud,local){
  const source=mesh.geometry
  const {skinIndex,skinWeight}=source.attributes
  if(!skinIndex||!skinWeight)return
  const owners=new Uint16Array(skinIndex.count)
  for(let i=0;i<owners.length;i++){
    let j=0
    for(let k=1;k<4;k++)if(skinWeight.getComponent(i,k)>skinWeight.getComponent(i,j))j=k
    owners[i]=ids[skinIndex.getComponent(i,j)]
  }
  // A sparse cloud of posed vertices gives long claws and bent limbs
  // a moving contact plane instead of sinking through the local floor.
  if(cloud&&mesh.visible&&mesh.layers.isEnabled(0)){
    const frame=new M().multiplyMatrices(local,mesh.matrixWorld)
    for(let i=0;i<owners.length;i+=6)
      cloud[owners[i]].push(mesh.getVertexPosition(i,new V()).applyMatrix4(frame))
  }
  if(owners.every(x=>x===owners[0]))return
  const copy=source.clone()
  const weight=copy.attributes.skinWeight
  for(let i=0;i<owners.length;i++){
    let sum=0
    for(let j=0;j<4;j++){
      if(ids[skinIndex.getComponent(i,j)]!==owners[i])weight.setComponent(i,j,0)
      sum+=weight.getComponent(i,j)
    }
    if(sum>0&&sum!==1)for(let j=0;j<4;j++)weight.setComponent(i,j,weight.getComponent(i,j)/sum)
  }
  if(!copy.index)copy.setIndex(Array.from(owners.keys()))
  const a=copy.index.array
  for(let i=0;i<a.length;i+=3){
    if(owners[a[i]]!==owners[a[i+1]]||owners[a[i]]!==owners[a[i+2]])a[i+1]=a[i+2]=a[i]
  }
  mesh.geometry=copy
  return ()=>{mesh.geometry=source;copy.dispose()}
}

export function detonate(stage,model,shot){
  const rig=model.children[0]?.skeleton?.bones
  const bones=rig?.length>1?rig:[]
  const ids=groups(shot,bones.length)
  const size=clamp(shot.height*.76+shot.radius*.25,.33,1.58)
  const origin=new V(shot.distance-.52*shot.radius,shot.height,0)
  const pieces=new Map(),joints=[],undo=[],seen=new Map()
  const debris=new T.Group()
  debris.name='Starburst debris'
  let seed=532571,started=false,disposed=false
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  const chips=new T.IcosahedronGeometry(1,0)
  const color=new T.BufferAttribute(new Float32Array(chips.attributes.position.count*3),3)
  chips.setAttribute('color',color)
  const bone=shot.family==='skeleton',shell=shot.family==='spider'
  for(let i=0;i<color.count;i+=3){
    const heat=rand()**4
    const rgb=bone?[.34+heat,.28+.57*heat,.19]:shell?[.068+.32*heat,.026,.013]:[.19+.6*heat,.018+heat*.054,.008]
    for(let j=0;j<3;j++)color.setXYZ(i+j,...rgb)
  }
  if(shot.family==='slime'){
    const tint=model.children[0].material?.color
    if(tint)for(let i=0;i<color.count;i++)color.setXYZ(i,tint.r,tint.g,tint.b)
  }
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.84})
  const at=new V(),matrix=new M(),turn=new T.Quaternion(),one=new V(1,1,1)
  stage.add(debris)
  function piece(id,start,radius,small=false){
    const axis=new V(rand()-.5,rand()-.5,rand()-.5).normalize()
    const d=start.clone().sub(origin).normalize()
    const speed=(small?1.8+rand()*2.3:.96+rand()*.97)*sqrt(size)
    const v=new V(.51+d.x*.88-.55*d.z+rand()-.5,.74+d.y*.72+.66*rand(),
      -.18+d.z+.7*(rand()-.5)).multiplyScalar(speed)
    // Spider legs are much longer than the body. Throw them in a fan
    // around the abdomen so the eight segments do not settle in a heap.
    if(shell&&id>=7){
      const side=id<19?-1:1
      const angle=(((id-7)/3)%4-1.5)*.87
      v.set(.45+Math.sin(angle)*1.95,1.35+.72*rand(),side*Math.cos(angle)*1.85)
    }
    // Keep debris moving away from the projectile camera.
    if(v.x<0)v.z=min(.12,v.z)
    v.y=clamp(v.y,.22,small?3.9:2.47)
    const gravity=10.8
    const land=(v.y+sqrt(v.y*v.y+2*gravity*max(0,start.y-radius)))/gravity
    const spin=(2.5+rand()*4)*(small?2.5:1)
    const transform=new M()
    pieces.set(id,{start,radius,v,axis,spin,land,gravity,transform})
    return transform
  }
  function fragment(p,r,transform){
    const mesh=new T.Mesh(chips,material)
    mesh.scale.set(r*(.68+.52*rand()),r,r*(.66+.58*rand()))
    mesh.castShadow=true
    debris.add(mesh)
    return {mesh,p,transform}
  }
  const fragments=[]
  function splitSkins(cloud,local){
    model.traverse(mesh=>{
      if(!mesh.isSkinnedMesh||mesh.skeleton.bones[0]!==bones[0]||seen.get(mesh)===mesh.geometry)return
      const restore=separate(mesh,ids,cloud,local)
      seen.set(mesh,mesh.geometry)
      if(restore)undo.push(restore)
    })
  }
  function launch(){
    // A restored body may never have been drawn. Refresh the skinned
    // meshes' inverse bind matrices before measuring the launch pose.
    stage.updateMatrixWorld(true)
    const local=stage.matrixWorld.clone().invert()
    const anchors=bones.map(b=>new M().multiplyMatrices(local,b.matrixWorld))
    const points=anchors.map(m=>new V().setFromMatrixPosition(m))
    const cloud=bones.map(()=>[])
    for(const [i,p] of points.entries())cloud[ids[i]].push(p.clone())
    if(bones.length)splitSkins(cloud,local)
    for(const [i,b] of bones.entries()){
      const id=ids[i]
      if(!pieces.has(id)){
        const cluster=cloud[id],bounds=new T.Box3().setFromPoints(cluster)
        const center=bounds.getCenter(new V())
        const r=clamp(bounds.getSize(new V()).length()*.24,.035,center.y)
        piece(id,center,r)
        pieces.get(id).offsets=cluster.map(p=>p.sub(center))
      }
      const transform=pieces.get(id).transform
      const prior=b.matrixAutoUpdate,pose=b.matrix.clone()
      b.matrixAutoUpdate=false
      undo.push(()=>{
        b.matrixAutoUpdate=prior
        b.matrix.copy(pose)
        b.matrixWorldNeedsUpdate=true
      })
      joints.push({b,base:anchors[i],transform})
      const parent=bones.indexOf(b.parent)
      if(parent>=0&&ids[parent]!==id&&['human','skeleton','troll'].includes(shot.family)){
        const r=(i===1?.134:.063)*size
        fragments.push(fragment(points[i],r,transform))
      }
    }
    // Soft bodies without a skeleton scatter in clumps from the impact.
    if(!bones.length){
      const prior=model.visible
      undo.push(()=>{model.visible=prior})
    }
    for(let i=0;i<26;i++){
      const p=origin.clone().add(new V(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(.33*size))
      const r=(.018+.049*rand())*size*(bones.length?1:1.82)
      p.y=max(r,p.y)
      fragments.push(fragment(p,r,piece(-i-1,p,r,true)))
    }
    started=true
  }
  function update(age){
    if(disposed||shot.family==='golem')return
    const t=age-.035
    if(t<0)return
    if(!started)launch()
    // A fitted face or coat can finish loading during the explosion.
    else if(bones.length)splitSkins()
    if(!bones.length)model.visible=false
    const up=new V(),inverse=new T.Quaternion()
    for(const p of pieces.values()){
      const {start,v,land,gravity,axis,spin,radius,transform}=p
      const flight=min(t,land),after=max(0,t-land)
      const skid=(1-exp(-7*after))*.076
      const bounce=min(after,.038+.22*land)
      turn.setFromAxisAngle(axis,spin*(flight+1.8*skid))
      at.copy(start).addScaledVector(v,flight+skid)
      let floor=radius
      if(p.offsets){
        up.set(0,1,0).applyQuaternion(inverse.copy(turn).invert())
        floor=.013
        for(const offset of p.offsets)floor=max(floor,.009-up.dot(offset))
      }
      at.y=max(floor,start.y+v.y*t-.5*gravity*t*t)+.5*gravity*bounce*(.038+.22*land-bounce)
      transform.compose(at,turn,one)
      at.copy(start).applyQuaternion(turn)
      transform.elements[12]-=at.x
      transform.elements[13]-=at.y
      transform.elements[14]-=at.z
    }
    for(const {b,base,transform} of joints){
      // Cancel parent motion so a hand cannot be stretched back towards
      // its shoulder when the shoulder is following a different arc.
      b.parent.updateWorldMatrix(true,false)
      matrix.copy(b.parent.matrixWorld).invert().multiply(stage.matrixWorld)
      b.matrix.copy(matrix).multiply(transform).multiply(base)
      b.matrixWorldNeedsUpdate=true
    }
    for(const {mesh,p,transform} of fragments){
      mesh.position.copy(p).applyMatrix4(transform)
      mesh.quaternion.setFromRotationMatrix(transform)
    }
  }
  update.dispose=()=>{
    if(disposed)return
    disposed=true
    for(const restore of undo)restore()
    debris.removeFromParent()
    chips.dispose()
    material.dispose()
  }
  return update
}
