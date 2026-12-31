import * as T from 'three'
import {blankBody} from '../arch-remains.js'
import {anatomy} from './anatomy.js'
import {comboCue} from './combos.js'
import {strikes} from './strike-keys.js'
import {createReaction} from './reactions.js'
import {impacts} from './impacts.js'
import {settleBody} from './remains.js'

// No attacker, sound, fire or kill event is replayed on a return visit.
function rebuild(record,shadow){
  const {victim,kind,weapon,distance,explosive,yaw}=record
  const body=anatomy(victim)
  const shot={...body,...strikes[kind],...comboCue(record.combo,body),kind,weapon,explosive,distance,enemy:victim.shape}
  const frame=new T.Group(),remains=new T.Group()
  frame.rotation.y=yaw
  frame.position.set(victim.x-((victim.w||1)-1)/2-distance*Math.cos(yaw),victim.z*.5,
    victim.y-((victim.d||1)-1)/2+distance*Math.sin(yaw))
  frame.updateMatrixWorld(true)
  const foe=createReaction(remains,victim,shot)
  let impact
  try{
    impact=impacts(remains,foe,shot)
    for(const age of [0,.04,.17,.35,3-shot.hit]){
      foe.update(shot.hit+age)
      impact?.(age)
    }
    return settleBody({remains,frame,foe,impact,shot,victim,shadow,record})
  }catch(error){
    impact?.dispose()
    foe.dispose()
    throw error
  }
}

// Exult issues fresh handles after loading or leaving the survey area.
// Match only unique, unmoved containers on the same map. Never use
// the nearest corpse, or reuse a saved actor ID as an interaction ID.
const key=o=>[o.x,o.y,o.z,o.shape,o.frame,o.liveNpc||0].join('/')
const limit=128
export function bodyHistory(shadow){
  const saved=new Map()
  const address=(map,body)=>map+':'+key(body)
  function restore(data){
    saved.clear()
    if(data?.version!==1||!Array.isArray(data.bodies))return
    for(const item of data.bodies.slice(-limit)){
      const {map,body,record}=item??{}
      const actor=record?.victim
      if(!actor||!body||!Object.hasOwn(strikes,record.kind)||
        ![map,body.x,body.y,body.z,body.shape,body.frame,actor.shape,actor.x,actor.y,actor.z,
          record.distance,record.yaw,record.weapon].every(Number.isFinite))continue
      saved.set(address(map,body),{map,body,record})
    }
  }
  function capture(){
    if(saved.size)return {version:1,bodies:Array.from(saved.values(),({map,body,record})=>({map,body,record}))}
  }
  function survey(state,objects,fallen,add){
    if(!saved.size&&!fallen.size)return
    const map=state.map??0
    const containers=new Map(),active=new Map()
    for(const o of objects)if(o.body&&!blankBody(o)){
      const k=address(map,o)
      containers.set(k,containers.has(k)?null:o)
    }
    for(const pose of fallen.values())if(pose.finisher)active.set(pose.body.id,pose)
    for(const [k,item] of saved){
      const {body}=item
      if(state.vision||map!==item.map||Math.max(Math.abs(state.x-body.x),Math.abs(state.y-body.y))>state.radius){
        item.id=undefined
        continue
      }
      const o=containers.get(k)
      if(!o||item.id&&o.id!==item.id){
        saved.delete(k)
        continue
      }
      if(active.has(o.id))continue
      const id=o.fallenActor||-o.id
      if(fallen.has(id))continue
      try{
        add(id,{...rebuild(item.record,shadow),body:o})
        item.id=o.id
      }catch(error){
        saved.delete(k)
        console.warn('Could not restore finisher body',error)
      }
    }
    if(state.vision)return
    for(const [k,o] of containers){
      const pose=o&&active.get(o.id)
      if(!pose||o.fallenActor&&o.fallenActor!==pose.entry.o.id)continue
      const prior=pose.body
      if(prior.shape!=null&&key(prior)!==key(o)&&!(blankBody(prior)&&prior.shape===o.shape&&
        prior.x===o.x&&prior.y===o.y&&prior.z===o.z))continue
      const {x,y,z,shape,frame,liveNpc}=o
      saved.set(k,{map,body:{x,y,z,shape,frame,liveNpc},id:o.id,record:pose.finisher})
    }
    while(saved.size>limit)saved.delete(saved.keys().next().value)
  }
  return {restore,capture,survey}
}
