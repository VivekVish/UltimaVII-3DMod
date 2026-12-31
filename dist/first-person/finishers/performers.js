import * as T from 'three'
import {createFighter} from './strikes.js'
import {effects} from './effects.js'
import {motionTime} from './combos.js'
import {eyeTarget,pinEye} from './eyes.js'

const v=(...p)=>new T.Vector3(...p)
const up=v(0,1,0)

// Each performer works in a local frame facing +X. Aim both frames
// at the same victim instead of moving a second copy of the victim.
export function supportFrame(shot,second){
  const group=new T.Group()
  group.rotation.y=second.angle
  group.position.set(-second.distance,0,0).applyAxisAngle(up,second.angle)
  group.position.x+=shot.distance
  group.updateMatrixWorld(true)
  return group
}

function performer(group,state,shot,foe){
  const fighter=createFighter(group,state,shot)
  let fx
  try{fx=effects(group,shot,foe)}catch(error){fighter.dispose();throw error}
  function update(t){
    const time=motionTime(shot,t)
    return {...fighter.update(time),time}
  }
  return {group,shot,fx,fighter,update,dispose(){
    try{fighter.dispose()}finally{fx.dispose()}
  }}
}

export function performers(stage,shot,foe,primary,support){
  const eyes=shot.combo==='eyes',kneel=shot.combo==='kneel'
  const lead=performer(stage,primary,shot,foe)
  let partner
  if(support){
    const {group,state,cue}=support
    stage.add(group)
    try{partner=performer(group,state,cue)}catch(error){lead.dispose();throw error}
  }
  function aim(){
    if(eyes){
      lead.fighter.target.copy(eyeTarget(stage,foe,1))
      partner.fighter.target.copy(eyeTarget(partner.group,foe,-1))
    }else if(kneel){
      const knee=foe.rig.limbs[0].knee
      const target=partner.group.worldToLocal(knee.getWorldPosition(v()))
      partner.fighter.target.copy(target)
    }
  }
  // Cross each contact once, even if both shots land on a single low-FPS
  // frame. Pin before sampling the fall so the missile rides its joint.
  function contact(first){
    if(first){
      if(!kneel)return
      aim()
      partner.update(shot.first)
      partner.fighter.pin(foe.model,foe.rig.limbs[0].knee)
    }else if(eyes){
      aim()
      pinEye(foe,1,lead.update(shot.hit).bolt)
      pinEye(foe,-1,partner.update(shot.hit).bolt)
    }else if(shot.release){
      lead.update(shot.hit)
      lead.fighter.pin(foe.model)
    }
  }
  function update(t){
    if(eyes&&t<shot.hit||kneel&&t<shot.first)aim()
    const pose=lead.update(t)
    if(partner)pose.partner=partner.update(t)
    return pose
  }
  function illuminate(t,pose,eye,trace){
    const light=lead.fx.update(t,pose,eye,trace)
    if(!partner)return light
    const {fx,group}=partner
    const other=fx.update(t,pose.partner,group.worldToLocal(eye.clone()),null)
    if(other.intensity>light.intensity)
      return {...other,light:group.localToWorld(other.light.clone())}
    return light
  }
  return {update,contact,illuminate,takeFlames:lead.fx.takeFlames,dispose(){
    try{partner?.dispose()}finally{lead.dispose()}
  }}
}
