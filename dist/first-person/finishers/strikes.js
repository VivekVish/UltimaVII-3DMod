import * as T from 'three'
import {createAvatar} from '../avatar.js'
import {arcArt,quiverArt} from '../arms-art.js'
import {isShield} from '../people-gear.js'
import {keys,strikes} from './strike-keys.js'
export {strikes}

const {sin,cos,PI,atan2}=Math
const {clamp,lerp,smoothstep}=T.MathUtils
const ease=(a,b,t)=>smoothstep(t,a,b)
const v=(...args)=>new T.Vector3(...args)
const up=v(0,1,0),forward=v(0,0,-1),vertical=v(0,0,1)
const pulse=(t,hit,before,after,hold=0)=>ease(hit-before,hit,t)*(1-ease(hit+hold,hit+hold+after,t))

// Hermite interpolation through the contact keys. Do not overshoot
// local extrema (especially the hammer's arrest against the stone).
function sample(keys,time){
  let i=0
  while(i<keys.length-2&&time>keys[i+1][0])i++
  const a=keys[i],b=keys[i+1],p=keys[i-1]||a,n=keys[i+2]||b
  const span=b[0]-a[0],u=T.MathUtils.clamp((time-a[0])/span,0,1)
  return a.slice(1).map((x,j)=>{
    j++
    const d=b[j]-x
    const l=(x-p[j])*d>0?(b[j]-p[j])*span/(b[0]-p[0]):0
    const r=(n[j]-b[j])*d>0?(n[j]-x)*span/(n[0]-a[0]):0
    return x+d*u*u*(3-2*u)+u*(1-u)*((1-u)*l-u*r)
  })
}

// Reach in the shoulder's parent frame, so width, stature and armour
// stay in the model's own coordinate system. Bend toward the elbow pole.
function reach(side,to,pole){
  const {upper,fore,k}=side
  const palm=v(k*.412,-.104,.031).sub(fore.pivot)
  const a=fore.position.length(),b=palm.length()
  const axis=upper.parent.worldToLocal(to.clone()).sub(upper.position)
  const d=T.MathUtils.clamp(axis.length(),Math.abs(a-b)+.001,a+b-.001)
  axis.normalize()
  const bend=upper.parent.worldToLocal(pole.clone()).sub(upper.position)
  bend.addScaledVector(axis,-axis.dot(bend)).normalize()
  const along=(d*d+a*a-b*b)/(2*d)
  const joint=bend.multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(axis,along)
  upper.quaternion.setFromUnitVectors(fore.position.clone().normalize(),joint.clone().normalize())
  const hand=axis.multiplyScalar(d).sub(joint).normalize().applyQuaternion(upper.quaternion.clone().invert())
  fore.quaternion.setFromUnitVectors(palm.normalize(),hand)
}

function orient(item,group,axis,bow,roll=0){
  // The body rig is nonuniformly scaled. Cancel it on the prop so a
  // blade still has its full length when swung across the shoulders.
  const hand=group.worldToLocal(item.getWorldPosition(v()))
  const angle=new T.Quaternion().setFromUnitVectors(bow?forward:up,axis)
  if(roll)angle.multiply(new T.Quaternion().setFromAxisAngle(bow?forward:up,roll))
  item.matrixAutoUpdate=false
  item.matrix.compose(hand,angle,v(1,1,1)).premultiply(group.matrixWorld)
    .premultiply(item.parent.matrixWorld.clone().invert())
  item.matrixWorldNeedsUpdate=true
}

// Follow the torso of an articulated fighter or the nearest joint on a
// creature (for instance, the jaw at the far end of a dragon's neck).
function anchor(foe,shot,impact){
  const bones=foe.children.find(o=>o.skeleton)?.skeleton.bones
  if(!bones?.length)return foe
  if(['human','troll','skeleton'].includes(shot.family)){
    const depths=[528,533,952].includes(shot.enemy)
    return bones[bones.length===14||depths?1:2]??bones[0]
  }
  let nearest=bones[0],best=Infinity
  const point=v()
  for(const bone of bones){
    const d=bone.getWorldPosition(point).distanceToSquared(impact)
    if(d<best){nearest=bone;best=d}
  }
  return nearest
}

function missile(group,bolt,shot,length,target){
  const {kind,weapon}=shot
  const {release,hit}=strikes[kind]
  const throwing=kind==='throw',wide=kind==='bolt'
  const nose=throwing?up:forward
  const span=throwing?length:wide?.47:.592
  const shaft=span-Math.min(.075,span*.24)
  const spin=throwing&&![592,594,615,636].includes(weapon)
  let origin
  group.add(bolt)
  bolt.castShadow=true
  function attach(foe){
    if(bolt.parent!==group)return
    // Both the missile and its recipient are private replay meshes. Fix
    // the shaft relative to the bone itself so even a late reaction frame
    // carries it with the body. Keep the full nonuniform scale correction.
    const joint=anchor(foe,shot,group.localToWorld(target.clone()))
    joint.updateWorldMatrix(true,false)
    bolt.updateWorldMatrix(true,false)
    bolt.matrixAutoUpdate=false
    bolt.matrix.copy(joint.matrixWorld).invert().multiply(bolt.matrixWorld)
    joint.add(bolt)
    bolt.matrixWorldNeedsUpdate=true
  }
  function move(t){
    if(t<=release||!origin){
      origin=bolt.position.clone()
    }else if(bolt.parent===group){
      const u=clamp((t-release)/(hit-release),0,1)
      const arc=throwing?.23:.095
      const tangent=target.clone().sub(origin)
      tangent.y+=4*arc*(1-2*u)
      tangent.normalize()
      // Aim the tip along the ballistic arc. Subtracting the shaft
      // before pitching would send a close spear well below its mark.
      bolt.position.lerpVectors(origin,target,u).addScaledVector(tangent,-shaft*u)
      bolt.position.y+=4*arc*u*(1-u)
      bolt.quaternion.setFromUnitVectors(nose,tangent)
      if(spin)bolt.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(vertical,-4*PI*u))
      else bolt.rotateOnAxis(nose,.65*u)
    }
    return group.worldToLocal(bolt.localToWorld(nose.clone().multiplyScalar(shaft)))
  }
  return {move,attach}
}

// A small step closes the gap for the short axes and knives. Weight
// transfers to the left boot before the rear boot catches up. The spin
// tucks both feet under the hips before opening the guard again.
function footing(kind,t,hit,step){
  const spin=kind==='spin'
  const pivot=spin?ease(.235,hit-.012,t):0
  const turn=2*PI*pivot
  const lift=sin(PI*pivot)
  const move=ease(hit-.48,hit-.1,t)
  const downswing=kind==='sweep'?ease(.99,1.64,t):0
  const stride=kind==='sweep'?downswing:move
  return {turn,lift,stride,pos:v(step*stride,.094*lift-.021,0)}
}

// Aim nearer the tip for short implements. For the greatsword the point
// can continue through the plane of contact while the cutting edge lands.
function reachPlan(kind,edge,height,distance,radius){
  const sweep=kind==='sweep'
  const h=sweep?.34:height
  const x=sweep?distance+.28:distance-radius
  const full=['hammer','smash','punch','stab','impale','bash'].includes(kind)
  const low=clamp((1.09-h)*1.2,0,1)
  const working=edge*(full?.89:kind==='spin'?.77:.78+.104*low)
  const pitch=sweep?-.886:kind==='brand'?-.92*low:
    kind==='uppercut'?.295:kind==='impale'?.16-.82*low:kind==='sword'?-.099-.72*low:
    kind==='hammer'||kind==='cleave'?-.68*low:kind==='reap'?-.77*low:-.52*low
  const step=clamp(x-working*cos(pitch)-.771+.083*low,0,sweep?.73:.44)
  return {x,h,low,working,pitch,step}
}

function freeHand(kind,t,first,shield,height,turn,advance,lean){
  const jab=kind==='punch'
  const bash=kind==='bash'
  const drive=bash||jab?pulse(t,first,.317,.328,.046):0
  const x=shield?.433:.33-.45*advance-.23*turn
  const y=(shield||jab?1.26:1.067)-.23*lean+.07*sin(t*4)
  const z=shield?-.35:-.383-.07*turn
  const goal=v(lerp(x,jab?.966:.879,drive),lerp(y,height,drive),lerp(z,-.054,drive))
  return {goal,drive}
}

export function createFighter(group,state,shot){
  const {kind,weapon}=shot
  const {hit,first,release,distance:range}=strikes[kind]
  const height=kind==='spin'&&shot.neck?shot.neck:shot.height
  const radius=shot.radius??0,distance=shot.distance??range+radius
  const bow=kind==='bow',crossbow=kind==='bolt',archer=bow||crossbow,throwing=kind==='throw'
  const magic=kind==='storm'||kind==='fire'
  const twoHands=[548,562,589,600,601,602,603,618,620,625,626].includes(weapon)
  const hero={...state.hero,frame:0,hp:state.hp||30}
  const shieldId=isShield(shot.shield)&&!archer?shot.shield:0
  const outfit={...(state.outfit??hero.outfit),3:weapon,8:shieldId}
  const armed={hero,hp:hero.hp,outfit,outfitFrames:state.outfitFrames??hero.outfitFrames,
    combat:1,blocks:0,weapon,shield:shieldId,ranged:+archer}
  const avatar=createAvatar(hero,false),model=avatar.model
  group.add(model)
  const {sides,trunk,head}=model.userData.rig
  const [right,left]=sides
  avatar.pose(armed,v(),PI/2,.1,.1,()=>null,0)
  avatar.pose(armed,v(),PI/2,.2,.1,()=>null,0)
  // Close the support hand without changing the weapon's art family.
  if(twoHands){
    const grip=left.fore.children.find(o=>o.userData.atelierSlot==='gloves')
    if(grip)grip.morphTargetInfluences[0]=1
  }
  const prop=weapon?right.fore.children.find(o=>o.userData.shape===weapon):null
  const shield=shieldId?left.fore.children.find(o=>o.userData.shape===shieldId):null
  const item=archer?arcArt(weapon,false):prop
  const ammunition=shot.ammo??outfit[11]
  const ammo=crossbow?(ammunition===417?417:723):[554,556,558,560,568,722].includes(ammunition)?ammunition:722
  const bolt=archer?quiverArt(ammo,false):throwing?prop.clone():null
  if(archer){
    prop.visible=false
    if(bow){
      left.fore.add(item)
      item.position.set(.412,-.104,.031).sub(left.fore.pivot)
    }else{
      right.fore.add(item)
      item.position.copy(prop.position)
    }
    item.castShadow=true
  }
  if(item&&!item.geometry.boundingBox)item.geometry.computeBoundingBox()
  const edge=item?item.geometry.boundingBox.max.y:.063
  const target=v(distance-radius,height,0)
  const projectile=bolt&&missile(group,bolt,shot,edge,target)
  const plan=reachPlan(kind,edge,height,distance,radius)
  const trail=[]
  const toGroup=(object,local=v())=>group.worldToLocal(object.localToWorld(local))
  function update(t){
    // Sample the exact release pose if low frame rates jump across it.
    if(projectile&&t>release&&!released)update(release)
    const [advance,drop,twist,lean,turn,x,y,z,theta,phi]=sample(keys[kind],t)
    const melee=!magic&&!projectile
    const {pos,turn:angle,lift,stride}=footing(kind,t,hit,melee?plan.step:0)
    model.position.copy(pos)
    model.rotation.y=PI/2+angle
    const place=p=>p.applyAxisAngle(up,angle).add(pos)
    const world=p=>group.localToWorld(place(p))
    const contact=melee?pulse(t,hit,.251,.254,kind==='stab'||kind==='bash'||kind==='sweep'?.174:.028):0
    const prior=kind==='reap'||kind==='sweep'?pulse(t,first,.226,.217):0
    const low=plan.low*(contact+prior*(kind==='reap'?1:0)+(kind==='punch'?pulse(t,first,.286,.32):0))
    const crouch=clamp(drop+(kind==='punch'?.323:.214)*low,0,.432)
    const close=kind==='stab'||kind==='punch'
    const bend=lean+(close?.793:.322)*low
    const balance={stance:1-lift,advance,drop:crouch,twist,shift:.18*advance}
    const move={travel:0,heading:model.rotation.y,yaw:model.rotation.y}
    model.userData.animate(.5+t,false,0,0,false,{actor:hero,move,combat:true,balance})
    trunk.rotation.set(bend,turn-twist,.036*sin(5*t)-.058*turn,'YXZ')
    const look=atan2(1.57-height,Math.max(1,distance))+.425*ease(hit+.33,hit+1.183,t)
    head.rotation.set(look-.86*bend,-.89*turn+.51*lift,.02)
    if(lift>0){
      right.thigh.rotation.x-=.43*lift
      right.shin.rotation.x+=.69*lift
      left.thigh.rotation.x-=.14*lift
      left.shin.rotation.x+=.27*lift
    }
    if(plan.step>0&&melee){
      // Move the leading foot off the ground ahead of the forward stride.
      const f=sin(PI*stride)
      left.thigh.rotation.x-=f*.32
      left.shin.rotation.x+=f*.183
      right.shin.rotation.x+=f*.246
    }
    const goal=v(x,y,z)
    const axis=v(cos(theta)*cos(phi),sin(theta),cos(theta)*sin(phi))
    let focus=target,weight=contact
    if(melee){
      if(contact){
        const {x,h,pitch,working}=plan
        focus=v(x,h,0)
        goal.lerp(v(x-pos.x-working*cos(pitch),h-pos.y-working*sin(pitch),.04),contact)
      }else if(prior){
        const sweep=kind==='sweep'
        focus=v(range,sweep?.232:height*.827,0)
        const pitch=sweep?-.631:-.17-.69*plan.low
        goal.lerp(v(range-plan.working*cos(pitch),focus.y-pos.y-plan.working*sin(pitch),.063),prior)
        weight=prior
      }
    }else if(magic)weight=pulse(t,hit,.167,.421,.341)
    else weight=pulse(t,release,.383,.216,.062)
    const active=bow?left:right,other=bow?right:left
    reach(active,world(goal),world(v(.045,.77,bow?-.76:.76)))
    const hand=item?toGroup(item):group.worldToLocal(avatar.palms()[0].clone())
    axis.applyAxisAngle(up,angle)
    if(weight)axis.lerp(focus.clone().sub(hand).normalize(),weight).normalize()
    if(melee&&axis.y<0&&hand.y+axis.y*edge<.043){
      const lowest=clamp((.043-hand.y)/edge,-.999,.999)
      axis.y=0
      axis.setLength(Math.sqrt(1-lowest*lowest))
      axis.y=lowest
    }
    if(item)orient(item,group,axis,archer,kind==='spin'||kind==='smash'?1.48:kind==='sword'?.25:.07)
    const {goal:guard,drive}=freeHand(kind,t,first,shield,height,turn,advance,lean)
    let support
    if(archer){
      const tension=(bow?ease(.02,.74,t):1)*(1-ease(release,release+.054,t))
      item.morphTargetInfluences[0]=tension
      if(t<=release){
        const rest=bow?v(.034,.063,.135+.269*tension):v(0,.116,-.082)
        bolt.position.copy(toGroup(item,rest))
        bolt.quaternion.copy(group.getWorldQuaternion(new T.Quaternion()).invert()).multiply(item.getWorldQuaternion(new T.Quaternion()))
      }
      if(bow){
        support=item.localToWorld(v(.034,.063,.135+.269*ease(.02,.74,t)))
        support.lerp(world(v(.123,1.507,.196)),ease(release,release+.122,t))
        support.lerp(world(guard),ease(release+.25,release+1.083,t))
      }else support=item.localToWorld(v(0,.03,-.29))
    }else if(throwing){
      item.visible=t<=release
      bolt.visible=t>release
      if(t<=release){
        bolt.position.copy(hand)
        bolt.quaternion.copy(group.getWorldQuaternion(new T.Quaternion()).invert()).multiply(item.getWorldQuaternion(new T.Quaternion()))
      }
    }else if(twoHands&&!shield)support=item.localToWorld(v(0,weapon===602?-.102:.112,0))
    reach(other,support??world(guard),world(v(.093,.78,bow?.735:-.735)))
    if(shield)orient(shield,group,v(1,.038,-.44*(1-drive)).normalize().applyAxisAngle(up,angle),true)
    const off=shield?toGroup(shield,v(0,0,-.153)):group.worldToLocal(avatar.palms()[1].clone())
    const tip=item?toGroup(item,archer?(bow?v(.034,.063,0):v(0,.116,-.552)):v(0,edge,0)):hand.clone().addScaledVector(axis,edge)
    if(melee||throwing&&t<release){
      trail.push({t,tip,base:hand.clone().lerp(tip,.18)})
    }
    while(trail.length&&t-trail[0].t>.135)trail.shift()
    const flight=projectile?.move(t)
    if(projectile&&t>=release)released=true
    return {tip,hand,axis,trail,bolt,prop:item,shield,off,flight}
  }
  let released=false
  function dispose(){
    if(archer)for(const obj of [item,bolt]){
      obj.removeFromParent()
      obj.geometry.dispose()
      obj.material.dispose()
    }
    if(throwing)bolt.removeFromParent()
    avatar.dispose()
  }
  return {update,model,dispose,pin:foe=>projectile?.attach(foe)}
}
