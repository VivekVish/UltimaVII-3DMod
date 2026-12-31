import * as T from 'three'
import {createPerson} from '../people.js'
import {anatomy} from './anatomy.js'
import {fracture} from './fracture.js'
import {sever,scatterShins} from './sever.js'
import {slash} from './slash.js'

const {PI,sin,cos}=Math
const {smoothstep,clamp,lerp}=T.MathUtils
const pulse=(t,start,peak,end)=>smoothstep(t,start,peak)*(1-smoothstep(t,peak,end))
const arc=(t,a,b)=>sin(PI*smoothstep(t,a,b))

// The tailored people, depths monsters and older speaking creatures have
// different joint orders, but share a pelvis, spine and two articulated legs.
function biped(skin,{shape},family){
  const bones=skin.skeleton?.bones
  if(!['human','skeleton','troll'].includes(family)||!bones)return
  const tailored=bones.length===14
  const depths=[528,533,952].includes(shape)
  if(!tailored&&bones.length!==16)return
  const [root]=bones,back=bones[tailored||depths?1:2],head=bones[tailored||depths?2:3]
  const limbs=[-1,1].map((side,i)=>{
    const arm=depths?7+i*6:(tailored?4:6)+i*5
    const leg=depths?arm-3:arm+2
    return {side,arm:bones[arm],elbow:bones[arm+1],hip:bones[leg],knee:bones[leg+1],foot:bones[leg+2]}
  })
  // Restore the actor's own pose before asking the animated rig for its next
  // frame. Some joints (such as the neck socket) are ordinarily stationary.
  const poses=bones.map(b=>({b,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}))
  function reset(){
    for(const {b,p,q,s} of poses){
      b.position.copy(p)
      b.quaternion.copy(q)
      b.scale.copy(s)
    }
  }
  return {skin,root,back,head,limbs,tailored,reset}
}

function buckle(rig,model,shot,age,first,stagger,flinch){
  const {skin,root,back,head,limbs}=rig
  const {kind,family}=shot
  const sweep=kind==='sweep',spin=kind==='spin',bash=kind==='bash'
  const cut=kind==='reap'||kind==='sword'||kind==='lash'||spin
  const driven=kind==='impale'||kind==='stab'||kind==='spike'||bash
  const crush=kind==='hammer'||kind==='cleave'||kind==='smash'||kind==='sling'
  const lift=kind==='uppercut'||kind==='brand'
  // Sweep time is measured between the two contacts. Catch the chest partway
  // down, then let the return stroke spin the shoulders into the ground.
  const fall=sweep?first/(shot.hit-shot.first)+Math.max(0,age)*1.85:age-(driven?.225:spin?.195:crush?.048:.105)
  const drop=smoothstep(fall,.035,sweep?1.79:.78)
  const bend=arc(fall,0,sweep?1.48:.642)
  const land=arc(fall,sweep?1.79:.78,sweep?2.33:.97)
  const jab=sweep?pulse(age,0,.084,.32):0
  const opened=kind==='uppercut'?pulse(age,-.104,.066,.52):0
  const recoil=sweep?0:flinch
  const hit=stagger*(bash?1:.68)+recoil
  const pitch=PI*.5*drop
  const floor=family==='troll'?.252:family==='skeleton'?.17:.188
  const hipY=skin.position.y+root.position.y*skin.scale.y
  const height=hipY*cos(pitch)+floor*skin.scale.y*sin(pitch)
    -(crush?.225:sweep?.132:.06)*bend-.052*jab+.043*land
  root.position.y=(height-skin.position.y)/skin.scale.y
  root.rotation.x=-pitch+.073*land
  back.rotation.x=lerp(back.rotation.x,.016,drop)+(crush?.47:driven?.37:-.17)*recoil
    +(sweep?.24:.21)*bend-.24*stagger-.11*jab-.22*opened
  back.rotation.y=lerp(back.rotation.y,cut?.145:-.035,drop)+
    (cut?.67:.17)*recoil+(bash?-.35:.51)*stagger+.46*jab-.23*opened
  back.rotation.z=lerp(back.rotation.z,.054,drop)+.09*hit
  head.rotation.x=lerp(head.rotation.x,.134,drop)-.45*hit+.37*bend-.36*jab-.21*opened
  head.rotation.y=lerp(head.rotation.y,-.47,drop)-.56*hit
  for(const {side,arm,elbow,hip,knee,foot} of limbs){
    // The first heel flies forward, the other catches briefly. The arms
    // open during the fall, then slap down beside the grounded chest.
    const slip=sweep?arc(fall,side<0?0:.073,side<0?1.23:1.435):0
    const kick=(side>0?.22:.11)*land+(side<0?.14:.06)*jab
    hip.rotation.x=lerp(hip.rotation.x,side<0?-.45:-.168,drop)
      -(crush?.83:.57)*bend-1.21*slip-kick-.13*stagger
    hip.rotation.z=side*(.168*drop+.22*slip)
    knee.rotation.x=lerp(knee.rotation.x,side<0?.81:.26,drop)
      +(crush?1.65:.94)*bend+.44*slip+.193*stagger+kick*.7
    foot.rotation.x=lerp(foot.rotation.x,side<0?-.34:-.1,drop)-.32*bend
    arm.rotation.x=lerp(arm.rotation.x,.094,drop)-.59*bend-.27*jab-.31*hit-.38*opened
    arm.rotation.z=lerp(arm.rotation.z,side*(side<0?.64:.91),drop)+side*(.57*hit+.52*bend+.54*opened+.23*jab)
    elbow.rotation.x=lerp(elbow.rotation.x,-.18,drop)-.29*hit-.17*bend
  }
  if(sweep){
    // Account for tall trolls and different pelvis heights. Translate the
    // whole model rather than stretching the spine to reach the blade.
    const focus=smoothstep(fall,.25,.97)*(1-smoothstep(age,0,.34))
    model.position.x+=.21*smoothstep(age,0,.41)
    if(focus>0){
      const chest=back.getWorldPosition(new T.Vector3()).lerp(head.getWorldPosition(new T.Vector3()),.48)
      model.parent.worldToLocal(chest)
      model.position.x+=focus*(shot.distance+.12-chest.x)
      model.position.y+=focus*(.73-1.04*age-chest.y)
    }
    model.position.z+=.24*smoothstep(age,0,.39)
  }else{
    const shove=lift?.66:crush?.185:driven?.47:.386
    model.position.x+=shove*smoothstep(fall,-.054,.69)+(bash?.26:.125)*stagger
  }
  model.position.y+=(lift?.37:driven?.105:0)*arc(fall,-.07,.625)+.087*stagger
  const yaw=spin?-.78:cut?.72:driven?-.232:sweep?.074:.32
  model.rotation.y+=yaw*drop+.12*stagger+(sweep?.59*smoothstep(age,0,.35):0)
}

function creature(model,actor,shot,age,stagger,thrust){
  const {family,kind}=shot
  const skin=model.children[0]
  const root=skin.skeleton?.bones[0]
  const lift=kind==='uppercut'||kind==='brand'
  const shock=arc(age,0,.55),down=smoothstep(age,.15,.83)
  const drive=1-(1-smoothstep(age,.01,.76))**2
  const mass=['dragon','hydra','serpent'].includes(family)
  if(family!=='plant')model.position.x+=stagger*(mass?.075:.2)
  switch(family){
    case 'ghost':
      model.position.set(shot.distance-.35*thrust+.29*drive,.135*down,0)
      model.rotation.y+=.36+.58*drive
      if(actor.shape===337)skin.scale.y=1-.114*smoothstep(age,.471,.88)
      else if(actor.shape!==230){
        const vanish=smoothstep(age,.18,.92)
        model.position.y+=vanish
        model.scale.setScalar(1-.999*vanish)
        model.visible=vanish<1
      }
      break
    case 'slime': {
      const ripple=arc(age,0,.317)-.37*arc(age,.317,.54)
      const spread=1+.33*down+.22*ripple
      model.scale.set(spread,1-.26*ripple-(actor.shape===491?.84*down:0),spread)
      break
    }
    case 'gazer':
    case 'flying': {
      const eye=family==='gazer'
      model.position.x+=.11*(1-smoothstep(age,-1.6,-.04))+.59*drive
      model.position.y+=(eye?.23:0)*(1-down)+(lift?.45:.24)*arc(age,.03,.66)
      model.rotation.y+=.18*smoothstep(age,-1.6,0)+.59*drive
      if(eye){
        root.rotation.x-=.54*arc(age,0,.763)
        root.rotation.z+=.32*arc(age,.06,.73)+.082*down
      }else model.rotation.z=.69*arc(age,.01,.69)
      break
    }
    case 'spider':
    case 'gremlin': {
      const jump=smoothstep(age,-.32,-.045),tuck=smoothstep(age,.02,.52)
      const toss=clamp((age-.029)/.831,0,1)
      model.position.x+=-.155*jump+.51*(1-(1-toss)**2)
      model.position.y=.16*jump*(1-toss)+(lift?2.01:1.35)*toss*(1-toss)+.066*arc(age,.86,1.084)
      model.rotation.set(.068*tuck,-PI/2+.27*tuck,.54*sin(tuck*PI)-.08*tuck,'YXZ')
      break
    }
    case 'plant':
      model.rotation.set(-.52*shock+.09*down,-PI/2+.52*down,.24*shock,'YXZ')
      break
    case 'dragon':
    case 'hydra':
    case 'serpent':
      // Keep the feet/tail planted. Each neck and the folding wings use
      // the creature's own rigged death pose under this initial recoil.
      model.position.x+=.105*drive
      model.rotation.set(-.09*shock,-PI/2+(family==='hydra'?-.29:.14)*drive,.075*shock,'YXZ')
      break
    default:
      model.position.x+=(lift?.58:.33)*drive
      model.position.y+=(lift?.28:.086)*shock
      model.rotation.y+=(family==='gargoyle'?-.48:.31)*drive
      if(actor.shape===537){
        root.rotation.z=PI*.5*down
        root.position.set(.53*down,.187*down,0)
      }
  }
}

export function createReaction(stage,victim,shot){
  const actor={...victim,id:victim.id??1,npc:victim.npc??-1,actor:1,hp:20,frame:0,
    asleep:false,body:false,downed:false,remains:false,fallVariant:undefined}
  shot={...anatomy(victim),...shot}
  const {kind,family,hit,distance}=shot
  const model=createPerson(actor)
  let rig,split,cut,shins,wound,disposed=false
  function dispose(){
    if(disposed)return
    disposed=true
    model.removeFromParent()
    try{(split??cut??wound)?.dispose()}finally{model.userData.dispose()}
  }
  try{
    stage.add(model)
    rig=biped(model.children[0],actor,family)
    if(family==='golem')split=fracture(stage,model)
    else if(kind==='spin'&&rig&&shot.decap)cut=sever(stage,model,rig.head,rig.tailored)
    else if(kind==='sweep'&&rig&&actor.shape===528)shins=scatterShins(stage,rig.limbs)
    if(rig&&(kind==='sweep'||kind==='uppercut')&&shot.height>=1.15&&
      (family==='human'||family==='troll'))wound=slash(stage,model,rig,shot)
  }catch(error){
    dispose()
    throw error
  }
  const delay=family==='ghost'?.484:family==='gazer'?.31:
    kind==='impale'||kind==='stab'||kind==='bash'?.244:.17
  const ctx={actor,battle:{},distance:split?30:2,watch:0}
  function update(t){
    if(disposed)return
    const age=t-hit,first=t-(shot.first??hit)
    if(shins&&first>0&&!shins.ready)update(shot.first)
    const stagger=shot.first!=null&&kind!=='sweep'?pulse(first,0,.147,.64):0
    const flinch=pulse(age,0,.087,.41)
    const wind=pulse(first,-1.042,-.29,.04)
    const thrust=pulse(first,-.325,-.06,.21)
    actor.hp=!rig&&!split&&age>delay?0:20
    actor.frame=actor.hp?0:13
    ctx.battle.wind=family==='gazer'?.62*(1-smoothstep(age,-.08,.05)):split?.69*wind:wind
    ctx.battle.thrust=family==='gazer'?.03:split?.06*thrust:thrust
    ctx.battle.flinch=flinch+stagger
    model.position.set(distance,0,0)
    model.rotation.set(0,-PI/2,0,'YXZ')
    rig?.reset()
    model.userData.animate(.68+t*.79,false,0,actor.frame,false,ctx)
    if(split){
      model.position.x+=.087*stagger
      split(age)
    }else if(rig){
      buckle(rig,model,shot,age,first,stagger,flinch)
      cut?.(age)
      if(shins&&first>=0)shins(first)
      return wound?.(age)
    }else creature(model,actor,shot,age,stagger,thrust)
  }
  return {model,update,dispose}
}
