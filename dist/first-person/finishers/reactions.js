import * as T from 'three'
import {createPerson} from '../people.js'
import {anatomy,beheads,burns,shocks,crushes} from './anatomy.js'
import {fracture} from './fracture.js'
import {sever,scatterShins} from './sever.js'
import {slash,fit} from './slash.js'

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

// The centre spike seats against the outside of the actual tunic or
// breastplate. Keep that same point fixed as the face recoils above it.
function catchSpike(rig,model,shot,age){
  const hold=smoothstep(age,-.18,0)*(1-smoothstep(age,.13,.39))
  if(!hold)return
  const {back,head,root,skin}=rig
  if(!rig.chest){
    const h=(shot.height-skin.position.y)/skin.scale.y-root.position.y-back.position.y
    const y=clamp(h,.27*head.position.y,.74*head.position.y)
    const line=[0,-1,1,-2,2].map(u=>({x:0,y:y+.021*u,z:0,u}))
    const depth=fit(model,back,line)?line[0].z:shot.radius/skin.scale.z
    rig.chest=new T.Vector3(0,y,depth)
  }
  back.rotation.x=lerp(back.rotation.x,.095+.10*pulse(age,0,.13,.31),hold)
  back.rotation.y*=1-hold
  const at=model.parent.worldToLocal(back.localToWorld(rig.chest.clone()))
  const goal=new T.Vector3(shot.distance-shot.radius,shot.height,0)
  model.position.addScaledVector(goal.sub(at),hold)
}

// Three staggered contractions on the animation clock. Their offsets are
// carried down the limbs so the last discharge runs out through the hands.
const jolt=t=>pulse(t,0,.09,.21)+.86*pulse(t,.245,.32,.42)+.71*pulse(t,.474,.56,.70)

function ignite({back,head,limbs,root},model,age,blast){
  // Throw the arms up, sweep one hand back across the burning tunic and
  // twist away. A detonating missile knocks the feet out much sooner.
  const t=blast?age*1.57:age
  const flare=pulse(t,0,.17,.41),clutch=arc(t,.155,.805),release=arc(t,.45,.96)
  model.position.x+=(blast?.36:.19)*(1-(1-clamp(age/(blast?.3:.47),0,1))**2)
  model.position.y+=(blast?.165:.052)*arc(age,0,blast?.49:.37)
  model.rotation.y+=.41*clutch-.27*release
  root.position.y-=.125*clutch
  back.rotation.x+=-.27*flare+.49*clutch-.32*release
  back.rotation.z+=.22*clutch-.14*release
  head.rotation.x+=-.23*flare+.31*clutch-.41*release
  head.rotation.y+=.38*clutch+.47*release
  for(const {side,arm,elbow,hip,knee} of limbs){
    const shield=side<0?flare:arc(t,0,.35)
    const flail=side<0?release:arc(t,.24,.875)
    arm.rotation.x=lerp(arm.rotation.x,-1.87,shield)-.68*flail
    arm.rotation.z=lerp(arm.rotation.z,side*.78,shield)+side*1.24*flail
    elbow.rotation.x=lerp(elbow.rotation.x,-.95,shield)-.48*flail
    hip.rotation.x-=.34*clutch
    knee.rotation.x+=.657*clutch
    if(side<0){
      arm.rotation.set(lerp(arm.rotation.x,-.37,clutch),lerp(arm.rotation.y,.97,clutch),
        lerp(arm.rotation.z,-.05,clutch))
      elbow.rotation.x=lerp(elbow.rotation.x,-1.96,clutch)
    }
  }
}

function seize({back,head,limbs,root},model,age){
  const tense=smoothstep(age,0,.093)*(1-smoothstep(age,.54,.743))
  const kick=jolt(age)
  model.position.x+=.125*smoothstep(age,0,.31)
  model.position.y+=.054*kick
  root.rotation.z+=.084*tense*sin(age*19)
  back.rotation.x=lerp(back.rotation.x,-.225,tense)-.217*kick
  head.rotation.x=lerp(head.rotation.x,-.16,tense)-.33*kick
  head.rotation.y+=.34*tense*sin(29*age)
  for(const {side,arm,elbow,hip,knee} of limbs){
    const snap=jolt(age-(side<0?.021:.049))
    arm.rotation.x=lerp(arm.rotation.x,-.72,tense)-.44*snap
    arm.rotation.z=lerp(arm.rotation.z,side*(1.07+.19*side),tense)+side*.36*snap
    elbow.rotation.x=lerp(elbow.rotation.x,-.16,tense)-1.17*snap
    hip.rotation.x=lerp(hip.rotation.x,-.095,tense)
    knee.rotation.x=lerp(knee.rotation.x,.16,tense)
  }
}

function buckle(rig,model,shot,age,first,stagger,flinch,element){
  const {skin,root,back,head,limbs}=rig
  const {kind,family}=shot
  const sweep=kind==='sweep',spin=kind==='spin',bash=kind==='bash'
  const cut=kind==='reap'||kind==='sword'||kind==='lash'||spin
  const driven=kind==='impale'||kind==='stab'||kind==='spike'||bash
  const crush=kind==='hammer'||kind==='cleave'||kind==='smash'||kind==='sling'
  const lift=kind==='uppercut'||kind==='brand'
  // Sweep time is measured between the two contacts. Catch the chest partway
  // down, then let the return stroke spin the shoulders into the ground.
  const delay=element==='fire'?.62:element==='blast'?.335:element==='storm'?.575:
    driven?.225:spin?.195:crush?.048:.105
  const fall=sweep?first/(shot.hit-shot.first)+Math.max(0,age)*1.85:age-delay
  const drop=smoothstep(fall,.035,sweep?1.79:.78)
  const bend=arc(fall,0,sweep?1.48:.642)
  const land=arc(fall,sweep?1.79:.78,sweep?2.33:.97)
  const jab=sweep?pulse(age,0,.084,.32):0
  const opened=kind==='uppercut'?pulse(age,-.104,.066,.52):0
  const recoil=sweep?0:element ? .46*flinch : flinch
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
  if(shot.combo==='thunder'||shot.combo==='inferno'){
    // The spell lands first. Keep the feet near the original mark and
    // clear the belt line as both arms lock up above the sword.
    if(shot.combo==='inferno'){
      ignite(rig,model,first,false)
      model.position.x-=.19*smoothstep(first,.14,.72)
    }else{
      seize(rig,model,first)
      model.position.x-=.125*smoothstep(first,.12,.64)
      const lock=smoothstep(first,0,.27)
      for(const {side,arm,elbow} of limbs){
        arm.rotation.x=lerp(arm.rotation.x,-1.34,lock)
        arm.rotation.z=lerp(arm.rotation.z,side*1.05,lock)
        elbow.rotation.x=lerp(elbow.rotation.x,-1.22,lock)
      }
    }
  }else if(shot.combo==='kneel'){
    // The arrow takes the leading knee. Fold the hips under the chest
    // before the returning blade passes the newly lowered neck.
    const kneel=smoothstep(first,.025,.57)*(1-smoothstep(age,.14,.74))
    root.position.y-=.47*kneel/skin.scale.y
    limbs[0].hip.rotation.x+=.19*kneel
    limbs[0].knee.rotation.x+=1.44*kneel
    limbs[1].hip.rotation.x-=1.29*kneel
    limbs[1].knee.rotation.x+=1.21*kneel
    back.rotation.x+=.23*arc(first,.05,.69)
    head.rotation.x-=.25*kneel
  }else if(shot.combo==='guard'){
    // Meet the shield, then jerk backwards onto the other fighter's point.
    model.rotation.y+=3.075
    const drive=pulse(first,-.44,0,.36)
    model.position.x+=.16*drive-.105*stagger
    const {arm,elbow}=limbs[0]
    arm.rotation.x=lerp(arm.rotation.x,-1.58,drive)
    elbow.rotation.x=lerp(elbow.rotation.x,-.4,drive)
    back.rotation.x+=.27*drive-.34*flinch
  }else if(shot.combo==='eyes'){
    model.rotation.y-=.26
    const shock=pulse(age,0,.085,.62)
    head.rotation.x-=.63*shock
    for(const {arm,elbow} of limbs){
      arm.rotation.x-=.91*shock
      elbow.rotation.x-=1.35*shock
    }
  }else if(kind==='spike')catchSpike(rig,model,shot,age)
  else if(element==='storm')seize(rig,model,age)
  else if(element)ignite(rig,model,age,element==='blast')
}

function creature(model,actor,shot,age,stagger,thrust,element){
  const {family,kind}=shot
  const skin=model.children[0]
  const root=skin.skeleton?.bones[0]
  const lift=kind==='uppercut'||kind==='brand'
  const electric=element==='storm'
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
        if(electric){
          // Charge runs through the central eye, then out along each
          // stalk. Release the creature's own folded death pose last.
          const kick=jolt(age)
          model.position.y+=.16*kick+.23*(down-smoothstep(age,.65,1.01))
          root.rotation.z+=.31*kick*sin(15*age)
          const {bones}=skin.skeleton
          for(let j=0;j<5;j++){
            const a=PI+2*PI*j/5,i=4+j*5
            const snap=jolt(age-.028-j*.011)
            bones[i].rotation.x-=.31*snap*cos(a)
            bones[i].rotation.z+=.31*snap*sin(a)
            bones[i+1].rotation.x-=.34*snap*cos(a)
            bones[i+1].rotation.z+=.34*snap*sin(a)
            bones[i+3].rotation.z+=.65*jolt(age-.11)*sin(a)
          }
        }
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
  const element=shocks(shot)?'storm':shot.explosive&&kind!=='fire'?'blast':burns(shot)?'fire':null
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
    else if(rig&&beheads(shot))cut=sever(stage,model,rig.head,rig.tailored)
    else if(kind==='sweep'&&rig&&actor.shape===528)shins=scatterShins(stage,rig.limbs)
    if(rig&&(kind==='sweep'||kind==='uppercut')&&shot.height>=1.15&&
      (family==='human'||family==='troll'))wound=slash(stage,model,rig,shot)
  }catch(error){
    dispose()
    throw error
  }
  const delay=family==='ghost'?.484:family==='gazer'?(element==='storm'?.661:.31):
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
    // A biped uses the staged fall while its rig still has positive HP.
    // Let the eyes go dark without starting a second collapse.
    ctx.defeated=age>delay
    actor.frame=actor.hp?0:13
    ctx.battle.wind=family==='gazer'?.62*(1-smoothstep(age,-.08,.05)):split?.69*wind:wind
    ctx.battle.thrust=family==='gazer'?.03:split?.06*thrust:thrust
    ctx.battle.flinch=flinch+stagger
    model.position.set(distance,0,0)
    model.rotation.set(0,-PI/2,0,'YXZ')
    rig?.reset()
    ctx.battle.crush=crushes(shot)?age:undefined
    model.userData.animate(.68+t*.79,false,0,actor.frame,false,ctx)
    if(split){
      model.position.x+=.087*stagger
      split(age)
    }else if(rig){
      buckle(rig,model,shot,age,first,stagger,flinch,element)
      cut?.(age)
      if(shins&&first>=0)shins(first)
      return wound?.(age)
    }else if(ctx.battle.crush==null){
      creature(model,actor,shot,age,stagger,thrust,element)
      if(family!=='gazer'&&family!=='ghost'){
        if(element==='storm'){
          model.rotation.z+=.112*jolt(age)
          model.rotation.y+=.16*jolt(age+.019)*sin(age*16)
        }else if(element){
          model.rotation.x-=.18*pulse(age,0,.109,.46)
          model.position.x+=(element==='blast'?.24:.09)*smoothstep(age,0,.34)
        }
      }
    }
  }
  // A very early skip can freeze the actor before the fitted coat or
  // head has arrived. Let its owner reapply cuts to these new meshes.
  const ready=split?null:model.userData.castReady??model.userData.monsterReady
  let fitted=!ready
  ready?.then(()=>{fitted=true})
  return {model,rig,update,dispose,get fitting(){return fitted?null:ready}}
}
