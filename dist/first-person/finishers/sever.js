import * as T from 'three'

// Scans soften the neckline across the collar. A spin cut must not drag
// the tunic along with the helmet. Rigidly assign the seam on a private
// geometry and collapse crossing triangles without altering draw ranges.
function cutCollar(source){
  const g=source.clone()
  const {skinIndex,skinWeight}=g.attributes
  const head=new Uint8Array(skinIndex.count)
  for(let i=0;i<head.length;i++){
    let influence=0
    for(let j=0;j<4;j++)if(skinIndex.getComponent(i,j)===2)
      influence+=skinWeight.getComponent(i,j)
    if(influence>=.5){
      head[i]=1
      skinIndex.setXYZW(i,2,0,0,0)
      skinWeight.setXYZW(i,1,0,0,0)
    }else if(influence>0){
      for(let j=0;j<4;j++)if(skinIndex.getComponent(i,j)===2)skinIndex.setComponent(i,j,1)
    }
  }
  if(!g.index)g.setIndex(Array.from(head,(_,i)=>i))
  const index=g.index.array
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    if(head[a]!==head[b]||head[a]!==head[c])index[i+1]=index[i+2]=a
  }
  return g
}

// Keep the actual head, jaw, hair and helmet on their normal bones. Convert
// a ballistic path in stage space back into the falling torso's local frame.
export function sever(stage,model,head,tailored){
  const copies=new Map()
  const start=new T.Vector3(),base=new T.Quaternion(),scale=new T.Vector3()
  const axis=new T.Vector3(-.42,.62,-.58).normalize()
  const frame=new T.Matrix4(),transform=new T.Matrix4(),turn=new T.Quaternion(),at=new T.Vector3()
  const offset=new T.Vector3(0,.143,0)
  let launched=false
  function update(age){
    if(age<0)return
    // The fitted outfit can become available after the stroke. Original
    // skeletons and other procedural heads already have discrete parts.
    if(tailored)model.traverse(mesh=>{
      if(!mesh.isSkinnedMesh||mesh.skeleton.bones[2]!==head)return
      if(!copies.has(mesh)){
        const source=mesh.geometry
        copies.set(mesh,{source,cut:cutCollar(source)})
      }
      mesh.geometry=copies.get(mesh).cut
    })
    head.updateWorldMatrix(true,false)
    if(!launched){
      frame.copy(stage.matrixWorld).invert().multiply(head.matrixWorld).decompose(start,base,scale)
      start.add(at.copy(offset).applyQuaternion(base))
      launched=true
    }
    const speed=2.48,gravity=9.8,radius=.17
    const land=(speed+Math.sqrt(speed**2+2*gravity*(start.y-radius)))/gravity
    const flight=Math.min(age,land),bounce=T.MathUtils.clamp(age-land,0,.31)
    const roll=1-Math.exp(-3.3*Math.max(0,age-land))
    turn.setFromAxisAngle(axis,6.1*flight+1.45*roll).multiply(base)
    at.set(start.x+1.16*flight+.28*roll,
      start.y+speed*flight-gravity*.5*flight**2+gravity*.5*bounce*(.31-bounce),
      start.z-.81*flight-.16*roll)
    frame.copy(head.parent.matrixWorld).invert().multiply(stage.matrixWorld)
      .multiply(transform.compose(at,turn,scale))
    frame.decompose(head.position,head.quaternion,head.scale)
    head.position.sub(at.copy(offset).applyQuaternion(head.quaternion))
  }
  update.dispose=()=>{
    for(const [mesh,{source,cut}] of copies){
      mesh.geometry=source
      cut.dispose()
    }
    copies.clear()
  }
  return update
}


// Only bare skeletons have two independent shin meshes. Keep each foot
// attached to its shin, but send the knee socket down the first cut's arc.
export function scatterShins(stage,limbs){
  const pieces=limbs.map(({knee,foot,side})=>({
    knee,foot,side,start:new T.Vector3(),base:new T.Quaternion(),scale:new T.Vector3()
  }))
  const center=new T.Vector3(0,-.21,0),spin=new T.Vector3(1,0,0)
  const at=new T.Vector3(),offset=new T.Vector3(),turn=new T.Quaternion(),frame=new T.Matrix4()
  function update(age){
    for(const {knee,foot,side,start,base,scale} of pieces){
      knee.updateWorldMatrix(true,false)
      if(!update.ready){
        frame.copy(stage.matrixWorld).invert().multiply(knee.matrixWorld).decompose(start,base,scale)
        start.add(offset.copy(center).multiply(scale).applyQuaternion(base))
      }
      const flight=side<0?.48:.55
      const t=Math.min(flight,age),u=t/flight
      const bounce=T.MathUtils.clamp(age-flight,0,.19)
      const slide=1-Math.exp(-6*Math.max(0,age-flight))
      turn.setFromAxisAngle(spin,1.49*u+.12*slide).multiply(base)
      offset.copy(center).multiply(scale).applyQuaternion(turn)
      at.set(start.x+side*.29*u,
        T.MathUtils.lerp(start.y,.063+Math.abs(offset.y),u)+4.9*(t*(flight-t)+bounce*(.19-bounce)),
        start.z-(side<0?.99:.78)*u-.29*slide)
      frame.compose(at.sub(offset),turn,scale).premultiply(stage.matrixWorld)
        .premultiply(knee.parent.matrixWorld.clone().invert())
      frame.decompose(knee.position,knee.quaternion,knee.scale)
      foot.rotation.x=.27*u
    }
    update.ready=true
  }
  return update
}
