import * as T from 'three'
import {fallenBounds} from '../people-stance.js'
import {burns,shocks} from './anatomy.js'
import {quiverArt,heldItem} from '../arms-art.js'
import {projectileArt} from './strikes.js'

// Leave the original materials alone. Several actors can share the same
// skin, cloth or armour, including the next living copy of this enemy.
function scorch(group,fire){
  const copies=new Map(),undo=[]
  group.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return
    const prior=mesh.material
    function charred(mat){
      if(!mat.color)return mat
      if(!copies.has(mat)){
        const copy=mat.clone()
        copy.color.multiplyScalar(fire?.19:.52)
        copies.set(mat,copy)
      }
      return copies.get(mat)
    }
    mesh.material=Array.isArray(prior)?prior.map(charred):charred(prior)
    undo.push(()=>{mesh.material=prior})
  })
  return ()=>{
    for(const restore of undo)restore()
    for(const mat of copies.values())mat.dispose()
  }
}

// The fighter owns the original arrow/throwing weapon. Keep a private
// copy only if it actually lodged in the victim, in that bone's space.
function embedded(bolt,body,record,key='missile'){
  const bones=body.children[0].skeleton?.bones??[]
  let shaft
  if(record[key]){
    const {joint,matrix,ammo,eyeSide}=record[key]
    const parent=joint===-1?body:bones[joint]
    if(!parent||matrix?.length!==16||!matrix.every(Number.isFinite))return
    shaft=record.kind==='throw'?heldItem(record.weapon,false):
      record.kind==='blowgun'?projectileArt('blowgun'):quiverArt(ammo,false)
    shaft.matrixAutoUpdate=false
    shaft.matrix.fromArray(matrix)
    shaft.userData.eyeSide=eyeSide
    shaft.castShadow=true
    parent.add(shaft)
  }else{
    if(!bolt?.visible||!body.getObjectById(bolt.id))return
    record[key]={joint:bones.indexOf(bolt.parent),matrix:bolt.matrix.toArray(),ammo:bolt.userData.ammo,eyeSide:bolt.userData.eyeSide}
    shaft=bolt.clone()
    shaft.geometry=bolt.geometry.clone()
    shaft.material=bolt.material.clone()
    bolt.parent.add(shaft)
    bolt.removeFromParent()
  }
  shaft.name='Embedded missile'
  return ()=>{
    shaft.removeFromParent()
    shaft.geometry.dispose()
    shaft.material.dispose()
  }
}

// Keep the small set of inputs needed to rebuild the pose. Never put
// meshes, materials, loot or handles used for interaction in a save.
function describe(victim,shot,frame){
  const {id,shape,x,y,z,w,d,h,npc,female,human,facing,outfit,outfitFrames}=victim
  const {kind,weapon,explosive,distance}=shot
  return {kind,weapon,explosive,distance,combo:shot.combo,yaw:frame.rotation.y,
    victim:{id,shape,x,y,z,w,d,h,npc,female,human,facing,outfit,outfitFrames}}
}

export function settleBody({remains,frame,foe,impact,shot,victim,bolt,second,shadow,fx,record=describe(victim,shot,frame)}){
  // Move the whole subtree together. Recentring its pivot at the fallen
  // actor keeps ground decals, lift visibility and picking in world space.
  const model=new T.Group()
  model.name='Finisher remains'
  const pivot=foe.model.position.clone()
  pivot.y=0
  model.position.copy(pivot).applyMatrix4(frame.matrixWorld)
  model.quaternion.copy(frame.quaternion)
  remains.position.copy(pivot).negate()
  model.add(remains)
  const scattered=shot.weapon===565&&shot.explosive||shot.family==='golem'
  const box=new T.Box3()
  function measure(){
    model.updateMatrixWorld(true)
    if(scattered){
      // Keep chips several tiles away from stealing neighbouring clicks.
      const r=T.MathUtils.clamp(.65+shot.radius,.78,1.25)
      box.setFromCenterAndSize(model.position,new T.Vector3(2*r,.86,2*r))
    }else box.copy(fallenBounds(foe.model))
    if(box.isEmpty())box.setFromCenterAndSize(model.position,new T.Vector3(.82,.6,.82))
    box.min.y=model.position.y
    box.max.y=Math.max(box.max.y,box.min.y+.26)
  }
  measure()
  const patch=shadow()
  const span=Math.max(.84,shot.radius*1.75)
  patch.position.y=.02
  patch.scale.set(span,1,span)
  model.add(patch)
  const missile=embedded(bolt,foe.model,record)
  const extra=embedded(second,foe.model,record,'second')
  const fire=burns(shot)
  const tint=()=>fire||shocks(shot)?scorch(foe.model,fire):null
  let restore=tint(),disposed=false
  foe.fitting?.then(loaded=>{
    if(!loaded||disposed)return
    restore?.()
    foe.update(3)
    impact?.(3-shot.hit)
    restore=tint()
    measure()
  })
  const embers=fx?.takeFlames?.()
  let elapsed=0
  if(embers?.length){
    remains.add(...embers)
    model.userData.falling=dt=>{
      elapsed+=dt
      const heat=1-T.MathUtils.smoothstep(elapsed,0,3.4)
      if(!heat){
        extinguish()
        return
      }
      for(const [i,f] of embers.entries()){
        f.scale.setScalar(.26+.74*heat)
        f.userData.update(3-(shot.combo==='inferno'?shot.first:shot.hit)+elapsed+i*1.048,.69*heat)
      }
    }
  }
  function extinguish(){
    if(!embers)return
    for(const f of embers){
      f.removeFromParent()
      for(const mesh of f.children){mesh.geometry.dispose();mesh.material.dispose()}
    }
    embers.length=0
    delete model.userData.falling
  }
  model.userData.dispose=()=>{
    disposed=true
    extinguish()
    extra?.()
    missile?.()
    restore?.()
    try{impact?.dispose()}finally{foe.dispose()}
  }
  return {entry:{model,o:victim},box,finisher:record}
}
