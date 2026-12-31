import * as T from 'three'
import {createAvatar} from '../avatar.js'
import {companionFighter} from './companion.js'
import {arcArt,quiverArt} from '../arms-art.js'
import {isShield} from '../people-gear.js'
import {performanceFor} from './performance.js'
import {beheads,crushes} from './anatomy.js'
import {uncoil} from './lash.js'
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
  const palm=side.palm?.clone()??v(k*.412,-.104,.031).sub(fore.pivot)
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

function orient(item,group,axis,bow,roll=0,take){
  // The body rig is nonuniformly scaled. Cancel it on the prop so a
  // blade still has its full length when swung across the shoulders.
  const hand=group.worldToLocal(item.getWorldPosition(v()))
  const angle=new T.Quaternion().setFromUnitVectors(bow?forward:up,axis)
  if(roll)angle.multiply(new T.Quaternion().setFromAxisAngle(bow?forward:up,roll))
  if(take&&!bow){
    // Keep the cutting edge in the plane of the swing after correcting
    // reach. Local +Y is the handle and X runs across the sharpened edge.
    const normal=v().crossVectors(take.m.edge,axis)
    if(normal.lengthSq()>.001){
      normal.normalize()
      const edge=v().crossVectors(axis,normal)
      const basis=new T.Matrix4().makeBasis(edge,axis,normal)
      angle.slerp(new T.Quaternion().setFromRotationMatrix(basis),take.mix)
    }
  }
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

const dartSize=.4
export function projectileArt(kind){
  if(kind==='blowgun'){
    const dart=quiverArt(723,false)
    dart.geometry.scale(.84,.84,dartSize)
    return dart
  }
  if(kind==='sling'){
    // A worn, asymmetric river stone. Its facets catch the light as
    // it tumbles past the camera.
    const rock=new T.IcosahedronGeometry(.043,2)
    const points=rock.attributes.position,p=v()
    for(let i=0;i<points.count;i++){
      p.fromBufferAttribute(points,i)
      p.multiplyScalar(1+.076*sin(112*p.x+67*p.y)*cos(90*p.z))
      points.setXYZ(i,p.x,.84*p.y,1.12*p.z)
    }
    rock.computeVertexNormals()
    return new T.Mesh(rock,new T.MeshStandardMaterial({color:0x847a68,roughness:.85}))
  }
  return new T.Mesh(new T.SphereGeometry(.023,16,12),
    new T.MeshStandardMaterial({color:0x837f75,roughness:.35,metalness:.71}))
}

function missile(group,bolt,shot,length,target){
  const {kind,weapon}=shot
  const {release,hit}=strikes[kind]
  const throwing=kind==='throw',wide=kind==='bolt'
  const nose=throwing?up:forward
  const round=kind==='musket'||kind==='sling'
  const span=throwing?length:wide?.47:round?0:kind==='blowgun'?.47*dartSize:.592
  const shaft=span-Math.min(.075,span*.24)
  const spin=throwing&&![592,594,615,636].includes(weapon)
  let origin
  group.add(bolt)
  bolt.castShadow=true
  function attach(foe,socket){
    if(shot.explosive||round)return
    if(bolt.parent!==group)return
    // Both the missile and its recipient are private replay meshes. Fix
    // the shaft relative to the bone itself so even a late reaction frame
    // carries it with the body. Keep the full nonuniform scale correction.
    const joint=socket??anchor(foe,shot,group.localToWorld(target.clone()))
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
      const arc=throwing?.23:kind==='sling'?.166:kind==='musket'?.009:kind==='blowgun'?.046:.095
      const tangent=target.clone().sub(origin)
      tangent.y+=4*arc*(1-2*u)
      tangent.normalize()
      // Aim the tip along the ballistic arc. Subtracting the shaft
      // before pitching would send a close spear well below its mark.
      bolt.position.lerpVectors(origin,target,u).addScaledVector(tangent,-shaft*u)
      bolt.position.y+=4*arc*u*(1-u)
      bolt.quaternion.setFromUnitVectors(nose,tangent)
      if(spin)bolt.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(vertical,-4*PI*u))
      else if(kind==='sling')bolt.rotateX(-3*PI*u)
      else bolt.rotateOnAxis(nose,.65*u)
    }
    if(kind==='musket'&&t>hit){
      // Track the body with the lens while the lead ball keeps going.
      bolt.position.addScaledVector(target.clone().sub(origin).normalize(),10*(t-hit))
      return target.clone()
    }
    if(shot.explosive&&t>=hit)bolt.visible=false
    return group.worldToLocal(bolt.localToWorld(nose.clone().multiplyScalar(shaft)))
  }
  return {move,attach,shaft}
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
  const downswing=kind==='sweep'?ease(.95,hit-.04,t):0
  const stride=kind==='sweep'?downswing:move
  return {turn,lift,stride,pos:v(step*stride,.094*lift-.021,0)}
}

// Aim nearer the tip for short implements. For the greatsword the point
// can continue through the plane of contact while the cutting edge lands.
function reachPlan(kind,edge,height,distance,radius){
  const sweep=kind==='sweep'
  const h=sweep?.73:height
  const x=sweep?distance+.12:distance-radius
  const full=['hammer','smash','stab','impale','bash','lash','spike'].includes(kind)
  const low=clamp((1.09-h)*1.2,0,1)
  const working=edge*(full?.89:kind==='spin'?.77:.78+.104*low)
  const pitch=sweep?-.42:kind==='brand'?-.92*low:
    kind==='uppercut'?.295:kind==='impale'?.16-.82*low:kind==='sword'?-.099-.72*low:
    kind==='hammer'||kind==='cleave'?-.68*low:kind==='reap'?-.77*low:-.52*low
  const step=clamp(x-working*cos(pitch)-.771+.083*low,0,sweep?.73:.44)
  return {x,h,low,working,pitch,step}
}

function freeHand(kind,t,first,shield,height,turn,advance,lean){
  const bash=kind==='bash'
  const drive=bash?pulse(t,first,.317,.328,.046):0
  const x=shield?.433:.33-.45*advance-.23*turn
  const y=(shield?1.26:1.067)-.23*lean+.07*sin(t*4)
  const z=shield?-.35:-.383-.07*turn
  const goal=v(lerp(x,.879,drive),lerp(y,height,drive),lerp(z,-.054,drive))
  return {goal,drive}
}

export function createFighter(group,state,shot){
  const {kind,weapon}=shot
  const {hit,first,release,distance:range}=strikes[kind]
  const height=beheads(shot)?shot.neck:shot.height
  const crush=crushes(shot)
  const radius=shot.radius??0,distance=shot.distance??range+radius
  const bow=kind==='bow',crossbow=kind==='bolt',archer=bow||crossbow,throwing=kind==='throw'
  const musket=kind==='musket',reed=kind==='blowgun',sling=kind==='sling'
  const barrel=musket||reed
  const magic=kind==='storm'||kind==='fire'
  const twoHands=[548,562,589,600,601,602,603,618,620,625,626].includes(weapon)
  const hero={...state.hero,frame:0,hp:state.hp||30}
  const shieldId=isShield(shot.shield)&&!archer&&!musket?shot.shield:0
  const outfit={...(state.outfit??hero.outfit),3:weapon,8:shieldId}
  const armed={hero,hp:hero.hp,outfit,outfitFrames:state.outfitFrames??hero.outfitFrames,
    combat:1,blocks:0,weapon,shield:shieldId,ranged:+archer}
  const avatar=state.companion?companionFighter(hero,weapon,shieldId,archer):createAvatar(hero,false)
  const model=avatar.model
  group.add(model)
  const {sides,trunk,head,body,helmetFit}=model.userData.rig
  const [right,left]=sides
  const lipDepth=body==='archer'||helmetFit?.child ? .137 : .119
  if(!state.companion){
    avatar.pose(armed,v(),PI/2,.1,.1,()=>null,0)
    avatar.pose(armed,v(),PI/2,.2,.1,()=>null,0)
  }
  // Close the support hand without changing the weapon's art family.
  if(twoHands||barrel&&!shieldId){
    const grip=left.fore.children.find(o=>o.userData.atelierSlot==='gloves')
    if(grip)grip.morphTargetInfluences[0]=1
  }
  const prop=weapon?right.fore.children.find(o=>o.userData.shape===weapon):null
  const shield=shieldId?left.fore.children.find(o=>o.userData.shape===shieldId):null
  const item=archer?arcArt(weapon,false):prop
  const ammunition=shot.ammo??outfit[11]
  const ammo=crossbow?(ammunition===417?417:723):[554,556,558,560,568,722].includes(ammunition)?ammunition:722
  const bolt=archer?quiverArt(ammo,false):throwing?prop.clone():barrel||sling?projectileArt(kind):null
  if(archer){
    bolt.userData.ammo=ammo
    prop.visible=false
    if(bow){
      left.fore.add(item)
      item.position.copy(left.palm??v(.412,-.104,.031).sub(left.fore.pivot))
    }else{
      right.fore.add(item)
      item.position.copy(prop.position)
    }
    item.castShadow=true
  }
  if(item&&!item.geometry.boundingBox)item.geometry.computeBoundingBox()
  const spike=kind==='spike'
  const target=v(distance-radius,height,0)
  const lash=kind==='lash'?uncoil(item,group,target,hit):null
  // The shield's centre spike points out along -Z. For a whip, aim
  // the handle using the full reach of the straightened cord.
  const edge=spike?-item.geometry.boundingBox.min.z:lash?1.51:item?item.geometry.boundingBox.max.y:.063
  const projectile=bolt&&missile(group,bolt,shot,edge,target)
  const performance=performanceFor(shot,strikes[kind])
  const plan=reachPlan(kind,edge,height,distance,radius)
  const trail=[]
  const toGroup=(object,local=v())=>group.worldToLocal(object.localToWorld(local))
  function update(t){
    // Sample the exact release pose if low frame rates jump across it.
    if(projectile&&t>release&&!released)update(release)
    const take=performance?.(t)
    let [advance,drop,twist,lean,turn,x,y,z,theta,phi]=sample(keys[kind],t)
    if(take){
      const {m,weight}=take
      advance=lerp(advance,clamp(m.root.x,-.14,.18),weight*.58)
      drop=lerp(drop,clamp(.095-m.root.y,.025,.34),weight*.55)
      twist=lerp(twist,m.twist*.65,weight)
      lean=lerp(lean,m.lean,weight*.8)
      turn=lerp(turn,m.turn,weight)
    }
    const melee=!magic&&!projectile
    const {pos,turn:spin,lift,stride}=footing(kind,t,hit,melee?plan.step:0)
    const angle=shot.reverse?-spin:spin
    model.position.copy(pos)
    model.rotation.y=PI/2+angle
    const place=p=>p.applyAxisAngle(up,angle).add(pos)
    const world=p=>group.localToWorld(place(p))
    const rise=kind==='uppercut'&&height>.86
    const contact=rise?ease(hit-.29,hit-.11,t)*(1-ease(hit+.06,hit+.27,t)):
      melee?pulse(t,hit,crush?.214:.155,crush?.303:.156,spike?.13:crush?.24:kind==='stab'||kind==='bash'?.174:0):0
    const prior=kind==='reap'||kind==='sweep'?pulse(t,first,.15,.15):0
    const flatten=crush?smoothstep(t-hit,0,.144):0
    const low=clamp(plan.low*(contact+prior*(kind==='reap'?1:0))+.53*flatten*contact,0,1)
    const crouch=clamp(drop+.214*low,0,.432)
    const close=kind==='stab'||spike||kind==='smash'||crush
    const bend=lean+(close?.793:.322)*low
    const balance={stance:1-lift,advance,drop:crouch,twist,shift:.18*advance}
    if(take){
      balance.feet=take.feet
      balance.mix=take.mix*.8
      balance.shift-=take.m.root.z*take.mix*.33
    }
    const move={travel:0,heading:model.rotation.y,yaw:model.rotation.y}
    model.userData.animate(.5+t,false,0,0,false,{actor:hero,move,combat:true,balance,finisher:true})
    trunk.rotation.set(bend,turn-twist,(take?take.m.roll*take.weight:.036*sin(5*t))-.058*turn,'YXZ')
    const look=atan2(1.57-height,Math.max(1,distance))+.425*ease(hit+.33,hit+1.183,t)
    head.rotation.set(look-.86*bend,-.89*turn+.51*lift,.02)
    if(lift>0){
      const [lead,plant]=shot.reverse?[left,right]:sides
      lead.thigh.rotation.x-=.43*lift
      lead.shin.rotation.x+=.69*lift
      plant.thigh.rotation.x-=.14*lift
      plant.shin.rotation.x+=.27*lift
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
    if(shot.reverse){
      // The second fighter pivots on the opposite foot and opens the
      // blade outwards so the two edges sweep past one another.
      axis.z*=-1
      goal.z=.23-.63*goal.z
    }
    if(take){
      const {m,mix,weight}=take
      goal.lerp(m.hand,weight)
      // Avoid a zero axis when the original pose and the capture wind up
      // on opposite sides of the body. The capture owns the full arc.
      axis.lerp(m.axis,mix).normalize()
    }
    let focus=target,weight=contact
    if(melee){
      if(shot.combo==='inferno'||shot.combo==='thunder'){
        // Carry the edge down the midline or all the way across the belt.
        const vertical=shot.combo==='inferno'
        const u=smoothstep(t-hit,-.14,.255)
        weight=smoothstep(t-hit,-.365,-.1)*(1-smoothstep(t-hit,.21,.54))
        const h=vertical?lerp(shot.height+.82,.26,u):shot.height
        const dz=vertical?0:lerp(1.07,-1.08,smoothstep(t-hit,-.206,.206))
        focus=v(distance,h,dz)
        const pitch=vertical?lerp(.81,-.85,u):-.22
        goal.lerp(v(plan.x-pos.x-plan.working*cos(pitch),h-pos.y-plan.working*sin(pitch),.046+dz*.56),weight)
      }else if(contact){
        const {pitch,working}=plan
        const x=plan.x+(spike?.077*smoothstep(t-hit,-.045,.042):crush?.073:0)
        const h=rise?height+lerp(-.32,.13,clamp((t-hit+.11)/.17,0,1)):crush?.654-.488*flatten:plan.h
        // Let a cutting edge travel through the mark. A pinned target
        // would stop it in mid-swing before the return across the chest.
        const lateral=kind==='sweep'||kind==='reap'?3.7*(t-hit):kind==='sword'?(shot.approach?3:-3)*(t-hit):0
        focus=v(x,h,lateral)
        if(kind==='spin'&&(shot.reverse||shot.combo==='crosscut')){
          focus.y+=shot.reverse?-.037:.037
          focus.z+=(shot.reverse?1:-1)*4.6*(t-hit)
        }
        goal.lerp(v(x-pos.x-working*cos(pitch),h-pos.y-working*sin(pitch),.04+.39*lateral),contact)
      }else if(prior){
        const sweep=kind==='sweep'
        focus=v(range,sweep?.232:height*.827,-3.7*(t-first))
        const pitch=sweep?-.631:-.17-.69*plan.low
        goal.lerp(v(range-plan.working*cos(pitch),focus.y-pos.y-plan.working*sin(pitch),.063),prior)
        weight=prior
      }
    }else if(magic)weight=pulse(t,hit,.167,.421,.341)
    else if(barrel){
      // Seat the butt against the right shoulder or the reed against
      // the lips. Let the firing hand follow the actual character rig.
      weight=musket?ease(.23,.625,t)*(1-ease(release,release+.08,t)):
        ease(.19,.578,t)*(1-ease(release+.135,release+.46,t))
      const rest=reed?toGroup(head,v(0,.101,lipDepth)):
        toGroup(right.upper).add(v(0,.058,-.043))
      const sight=target.clone().sub(rest).normalize()
      goal.lerp(rest.addScaledVector(sight,reed?.154:.264).sub(pos),weight)
    }else if(!sling)weight=pulse(t,release,.383,.216,.062)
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
    if(item)orient(item,group,axis,archer||spike,kind==='spin'||kind==='smash'?1.48:kind==='sword'?.25:.07,take)
    const {goal:guard,drive}=freeHand(kind,t,first,shield,height,turn,advance,lean)
    if(shot.block){
      guard.y+=.11*drive
      guard.z-=.195*drive
    }
    if(take?.off&&!shield&&!twoHands)guard.lerp(take.m.off,take.weight*.73)
    let support,muzzle
    if(archer){
      const tension=(bow?ease(.17,.59,t):1)*(1-ease(release,release+.054,t))
      item.morphTargetInfluences[0]=tension
      if(t<=release){
        const rest=bow?v(.034,.063,.135+.269*tension):v(0,.116,-.082)
        bolt.position.copy(toGroup(item,rest))
        bolt.quaternion.copy(group.getWorldQuaternion(new T.Quaternion()).invert()).multiply(item.getWorldQuaternion(new T.Quaternion()))
      }
      if(bow){
        support=item.localToWorld(v(.034,.063,.135+.269*ease(.17,.59,t)))
        support.lerp(world(v(.123,1.507,.196)),ease(release,release+.122,t))
        support.lerp(world(guard),ease(release+.25,release+1.083,t))
      }else support=item.localToWorld(v(0,.03,-.29))
    }else if(barrel||sling){
      muzzle=toGroup(item,musket?v(-.023,.613,0):reed?v(0,.561,0):v(0,.317,.034))
      if(barrel&&!shield)support=item.localToWorld(v(0,musket?.278:.136,0))
      if(t<=release){
        bolt.position.copy(muzzle).addScaledVector(axis,-projectile.shaft)
        bolt.quaternion.setFromUnitVectors(forward,axis)
      }
      // A dart stays embedded. Round shot disappears into the impact.
      bolt.visible=(sling||t>release)&&(reed||t<hit+(musket?.29:0))
    }else if(throwing){
      item.visible=t<=release
      bolt.visible=t>release
      if(t<=release){
        bolt.position.copy(hand)
        bolt.quaternion.copy(group.getWorldQuaternion(new T.Quaternion()).invert()).multiply(item.getWorldQuaternion(new T.Quaternion()))
      }
    }else if(twoHands&&!shield)support=item.localToWorld(v(0,weapon===602?-.102:.112,0))
    reach(other,support??world(guard),world(v(.093,.78,bow?.735:-.735)))
    if(shield)orient(shield,group,v(1,.038,shot.block?-.77:-.44*(1-drive)).normalize().applyAxisAngle(up,angle),true)
    const off=shield?toGroup(shield,v(0,0,-.153)):group.worldToLocal(avatar.palms()[1].clone())
    const tip=lash?lash(t,hand,axis):spike?toGroup(item,v(0,0,-edge)):
      item?toGroup(item,archer?(bow?v(.034,.063,0):v(0,.116,-.552)):v(0,edge,0)):hand.clone().addScaledVector(axis,edge)
    if(melee||(throwing||sling)&&t<release){
      trail.push({t,tip,base:hand.clone().lerp(tip,lash?.87:.18)})
    }
    while(trail.length&&t-trail[0].t>.135)trail.shift()
    const flight=projectile?.move(t)
    if(projectile&&t>=release)released=true
    return {tip:muzzle??tip,muzzle,hand,axis,trail,bolt,prop:item,shield,off,flight}
  }
  let released=false
  function dispose(){
    if(archer||barrel||sling)for(const obj of archer?[item,bolt]:[bolt]){
      obj.removeFromParent()
      obj.geometry.dispose()
      obj.material.dispose()
    }
    if(throwing)bolt.removeFromParent()
    avatar.dispose()
  }
  return {update,model,target,dispose,pin:(foe,socket)=>projectile?.attach(foe,socket)}
}
