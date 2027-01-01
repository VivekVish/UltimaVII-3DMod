import * as T from 'three'
import {clearView} from '../cinematics/controller.js'
import {isShield} from '../people-gear.js'
import {sequence} from './library.js'
import {anatomy,burns,shocks} from './anatomy.js'
import {strikes} from './strike-keys.js'
import {performers,supportFrame} from './performers.js'
import {comboCue,supportShot} from './combos.js'
import {createReaction} from './reactions.js'
import {impacts} from './impacts.js'
import {settleBody} from './remains.js'
import {lens} from './camera.js'

const choose=sequence()

export function createFinisher(world,state,kill,contact,select=choose,duo){
  const {scene,camera,draw,people,hero,foot,solids,backdrop,shadow}=world
  const old=people.get(kill.victim.id)
  const victim={...old?.o,...kill.victim,frame:0,hp:Math.max(1,kill.victim.hp||0),downed:false,asleep:false}
  // Reconstruct the actual attacker, including a projectile's owner after
  // they have moved or put the weapon away. Keep both live actors untouched.
  function role(person){
    if(!person?.npc)return duo?{...state,hero:{...state.hero,...person},outfit:person.outfit??state.outfit}:state
    const hero={...people.get(person.id)?.o,...person}
    return {hero,hp:hero.hp,outfit:hero.outfit,outfitFrames:hero.outfitFrames,companion:true}
  }
  const lead=duo?.lead??kill.killer
  const primary=role(lead),killer=primary.hero,companion=primary.companion
  const actor=companion?people.get(lead.id):null
  if(!killer||companion&&!lead.party)return null
  const start=companion?actor?.model.position??
    new T.Vector3(killer.x,foot.y+(killer.z-state.z)*.5,killer.y):foot
  const body=anatomy(victim)
  const source=duo?.lead??kill
  const shield=isShield(source.shield)?source.shield:0
  const kind=duo?.kind??select({...kill,shield},body)
  if(!kind||Math.abs(victim.z-killer.z)>1||Math.abs(victim.z-state.z)>2)return null

  const dx=victim.x-((victim.w||1)-1)/2-start.x,dz=victim.y-((victim.d||1)-1)/2-start.z
  const aim=Math.atan2(dz,dx),range=Math.hypot(dx,dz)
  const cue={...strikes[kind],...duo&&comboCue(duo.combo,body)}
  const reach=duo?.combo==='eyes'?4.8:cue.release?T.MathUtils.clamp(range-body.radius,2.9,10):cue.distance
  const distance=reach+body.radius
  const shot={...body,...cue,kind,approach:!duo&&kind==='sword'&&range>distance+.24,
    weapon:source.weapon,ammo:source.ammo,explosive:!!source.explosive,black:source.weapon===707,
    shield,enemy:victim.shape,distance}
  let support
  if(duo){
    const cue=supportShot(duo,body)
    support={cue,state:role(duo.partner),group:supportFrame(shot,cue)}
  }
  // Keep the victim on the tile where Exult recorded the kill, even
  // when the attacker has to come closer for the shot.
  const origin=start.clone().addScaledVector(new T.Vector3(Math.cos(aim),0,Math.sin(aim)),range-distance)
  origin.y=victim.z*.5
  const frame=new T.Group(),stage=new T.Group()
  frame.rotation.y=-aim
  frame.position.copy(origin)
  frame.updateMatrixWorld(true)
  const position=p=>p.clone().applyMatrix4(frame.matrixWorld)
  const space={state,solids}
  function cameraPath(t,side,flight,channel){
    const {eye,look,fov,roll}=lens(shot,t,flight)
    // For tight rooms move closer on the same sightline and widen the
    // field of view to preserve framing. Use one lens for the whole shot.
    const scale=Math.abs(side)
    eye.lerp(look,1-scale)
    eye.z*=Math.sign(side)
    if(channel){
      // Let the departing shot reveal daylight through the rotating
      // torso, then pull away from the falling body.
      const age=t-cue.hit
      const align=T.MathUtils.smoothstep(age,0,.19)*(1-T.MathUtils.smoothstep(age,.45,.95))
      const {entry,exit}=channel
      const along=entry.clone().sub(exit).setLength(2.05)
      const aim=entry.clone().lerp(exit,.45)
      const position=aim.clone().add(along)
      position.z+=.22*Math.sign(side)*Math.cos(9*age)
      if(position.y>.18){
        eye.lerp(position,align)
        look.lerp(aim,align)
      }
    }
    const wide=2*Math.atan(Math.tan(fov*Math.PI/360)/scale)*180/Math.PI
    return {eye:position(eye),target:position(look),local:eye,
      fov:Math.min(90,wide*Math.max(1,1.33/camera.aspect)),roll:roll*Math.sign(side)}
  }
  const clear=({eye,target,fov})=>clearView(space,{eye:eye.toArray(),target:target.toArray(),fov})
  // Prefer the shield side for a bash. Avoid committing to a camera which
  // would be inside a wall at the moment of impact or during recovery.
  if(support){
    // Do not teleport a partner through a closed wall for a replay.
    for(const mark of [new T.Vector3(),support.group.position]){
      if(!clear({eye:position(mark.clone().setY(1.1)),target:position(new T.Vector3(distance,1.1,0)),fov:40}))return null
    }
  }
  const near=kind==='bash'?-1:1
  const sides=[near,-near,near*.68,-near*.68]
  const side=sides.find(s=>[0,.34,cue.first??.68,cue.release??1,cue.hit,1.94,2.3,2.7,3]
    .every(t=>clear(cameraPath(t,s))))
  if(!side)return null

  // Only this subtree survives the cut back to gameplay. It includes
  // severed parts, broken stone, wound geometry and embedded missiles.
  const remains=new T.Group()
  stage.add(remains)
  let fighter,foe,impact,settled=false
  function dispose(){
    stage.removeFromParent()
    frame.removeFromParent()
    try{fighter?.dispose()}finally{
      if(!settled)try{impact?.dispose()}finally{foe?.dispose()}
    }
  }
  try{
    foe=createReaction(remains,victim,shot)
    if(duo&&!foe.rig){dispose();return null}
    fighter=performers(stage,shot,foe,primary,support)
    if(support){
      const patch=shadow()
      patch.position.y=.021
      support.group.add(patch)
    }
    impact=impacts(remains,foe,shot)
    for(const x of [0,distance]){
      if(x&&['gazer','ghost','flying'].includes(body.family))continue
      const patch=shadow()
      patch.position.set(x,.021,0)
      patch.scale.setScalar(x?Math.max(.88,body.radius*1.75):.93)
      stage.add(patch)
    }
  }catch(error){dispose();throw error}

  const hide=[companion?actor?.model:hero?.model,old?.model]
  const lanes=[origin]
  if(support){
    lanes.push(position(support.group.position))
    hide.push(duo.partner.npc?people.get(duo.partner.id)?.model:hero?.model)
  }
  const target=position(new T.Vector3(distance,0,0))
  const inLane=p=>lanes.some(start=>new T.Line3(start,target).closestPointToPoint(p,true,new T.Vector3()).distanceTo(p)<1.84)
  if(companion&&hero?.model&&(support||inLane(foot)))hide.push(hero.model)
  for(const {model} of people.values()){
    if(model!==old?.model&&model!==actor?.model&&inLane(model.position))hide.push(model)
  }
  const lamp=scene.children.filter(o=>o.isPointLight&&o.visible).at(-1)
  const backup=lamp&&{position:lamp.position.clone(),color:lamp.color.clone(),intensity:lamp.intensity,distance:lamp.distance}
  const eye=camera.position.clone(),rotation=camera.quaternion.clone(),fov=camera.fov,sky=backdrop.position.clone()
  const halfHeight=camera.halfHeight
  let last=0,started=false
  function sample(t){
    // Sample fast arcs between display frames. Keep all poses and debris
    // local to the floor, even when the world is thousands of tiles away.
    stage.updateMatrixWorld(true)
    const steps=t===3?1:Math.max(1,Math.ceil((t-last)*90))
    let pose,previous=last
    for(let i=1;i<=steps;i++){
      const u=i===steps?t:last+(t-last)*i/steps
      if(shot.combo==='kneel'&&previous<cue.first&&u>=cue.first){
        foe.update(cue.first)
        fighter.contact(true)
      }
      if(previous<cue.hit&&u>=cue.hit){
        foe.update(cue.hit)
        fighter.contact(false)
        impact?.(0)
      }
      // Start the blast from the upright body even when a hitch or
      // a skip crosses the launch and landing on the same tick.
      const launch=cue.hit+.04
      if(shot.weapon===565&&previous<launch&&u>=launch){
        foe.update(launch)
        impact?.(.04)
      }
      pose=fighter.update(u)
      previous=u
    }
    const contactPoint=foe.update(t)
    const channel=impact?.(t-cue.hit)
    return {pose,contactPoint,channel}
  }
  function settle(){
    if(settled||!world.finish)return
    if(!kill.body){world.finish(victim.id);return}
    // Even a manual skip must leave a grounded pose. Cross the release
    // and impact cues without drawing, playing sounds or touching Exult.
    const {pose,contactPoint}=sample(3)
    if(burns(shot))fighter.illuminate(3,pose,cameraPath(3,side,pose.flight).local,contactPoint)
    const body=settleBody({remains,frame,foe,impact,shot,victim,bolt:pose.bolt,second:pose.partner?.bolt,shadow,fx:fighter})
    world.finish(victim.id,{...body,body:{id:kill.body}})
    settled=true
  }
  function render(t){
    const {pose,contactPoint,channel}=sample(t)
    const path=cameraPath(t,side,pose.flight,channel)
    if(!clear(path)){
      // A blocked recovery shot should not undo an impact already shown.
      if(last>=cue.hit)settle()
      return false
    }
    const {light,intensity,hue}=fighter.illuminate(t,pose,path.local,contactPoint)
    const hidden=hide.filter(o=>o?.visible)
    try{
      for(const model of hidden)model.visible=false
      frame.add(stage)
      scene.add(frame)
      if(lamp&&intensity>0){
        lamp.position.copy(position(light))
        lamp.position.y+=.23
        lamp.color.fromArray(hue)
        lamp.intensity=intensity
        lamp.distance=4.5
      }
      camera.position.copy(path.eye)
      backdrop.position.copy(path.eye)
      camera.fov=path.fov
      camera.lookAt(path.target)
      camera.rotateZ(path.roll)
      camera.updateProjectionMatrix(0)
      camera.updateMatrixWorld(true)
      draw(path.eye.distanceTo(path.target),(t-last)/1.5,people)
    }finally{
      frame.removeFromParent()
      stage.removeFromParent()
      for(const model of hidden)model.visible=true
      if(lamp){
        lamp.position.copy(backup.position)
        lamp.color.copy(backup.color)
        lamp.intensity=backup.intensity
        lamp.distance=backup.distance
      }
      backdrop.position.copy(sky)
      camera.position.copy(eye)
      camera.quaternion.copy(rotation)
      camera.fov=fov
      camera.updateProjectionMatrix(halfHeight)
      camera.updateMatrixWorld(true)
    }
    if(!started){
      world.started?.(shot.combo)
      started=true
    }
    const crossed=time=>last<time&&t>=time
    if(crossed(support?.cue.release)&&!cue.release)contact?.('rush',false)
    if(crossed(cue.first)){
      const key={guard:'block',inferno:'ignite',thunder:'shock'}[shot.combo]
      contact?.(key??(kind==='bash'?'block':'hit'),!!key)
    }
    if(crossed(cue.release??cue.hit-.24))contact?.('rush',false)
    if(crossed(cue.hit))contact?.(duo?'hit':shocks(shot)?'shock':burns(shot)||shot.explosive?'ignite':'hit',true)
    last=t
    return true
  }
  return {render,settle,dispose,combo:shot.combo}
}
