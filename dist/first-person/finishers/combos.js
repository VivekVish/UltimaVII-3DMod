import {anatomy} from './anatomy.js'
import {weaponFamily} from './library.js'
import {strikes} from './strike-keys.js'
import {isShield} from '../people-gear.js'
import {hasEyes} from './eyes.js'

// The victory roll is upstream. Count only shots that actually made it
// to the screen. A due combo stays due through any number of solo shots.
export function comboClock(random=Math.random){
  let left,last
  function restore(saved){
    left=Number.isInteger(saved?.left)&&saved.left>=1&&saved.left<=5?saved.left:4+(random()<.5?0:1)
    last=saved?.last
  }
  restore()
  return {
    restore,capture:()=>({left,last}),
    get due(){return left===1},
    options(state,kill){
      if(left!==1)return []
      const options=comboOptions(state,kill)
      for(let i=options.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1))
        ;[options[i],options[j]]=[options[j],options[i]]
      }
      // Prefer a new pairing when more than one can be staged.
      return options.sort((a,b)=>Number(a.combo===last)-Number(b.combo===last))
    },
    shown(combo){
      if(combo)restore({last:combo})
      else if(left>1)left--
    }
  }
}

function describe(actor){
  const {weapon,ranged}=actor
  const type=weaponFamily(weapon,ranged)
  const blade=type==='blade'||type==='black'
  const sharp=blade||type==='axe'
  const point=blade||type==='knife'||type==='pole'
  const archer=(type==='bow'||type==='bolt')&&!actor.explosive&&(actor.ammo||actor.outfit?.[11])!==554
  const shield=isShield(actor.shield)&&![548,562,589,600,601,602,603,618,620,625,626].includes(weapon)
  return {actor,type,blade,sharp,point,archer,guard:shield&&['blade','black','knife','axe','blunt','hammer','pole'].includes(type)}
}

// The lethal blow can be either role. The partner list is a snapshot
// of actual combat targets immediately before Exult clears those links.
export function comboOptions(state,kill){
  if(!kill.victory||!kill.assists?.length||!kill.killer?.party||kill.explosive&&kill.weapon!==553)return []
  const victim=kill.victim,body=anatomy(victim)
  const standing=['human','skeleton','troll'].includes(body.family)&&body.height>=1.15
  const killer={...kill.killer,weapon:kill.weapon,shield:kill.shield,ranged:kill.ranged,explosive:kill.explosive}
  const ready=a=>a.party&&a.npc>=0&&a.weapon&&!a.asleep&&!a.downed&&!a.incapacitated&&!a.aboard&&
    (a.hp==null||a.hp>0)&&Math.abs(a.z-victim.z)<=1&&Math.abs(a.z-state.z)<=2
  if(!ready(killer))return []
  const options=[],seen=new Set([killer.id,victim.id])
  for(const other of kill.assists){
    if(!other||!other.id||seen.has(other.id)||other.npc===killer.npc||!ready(other))continue
    seen.add(other.id)
    const one=describe(killer),two=describe(other)
    function offer(combo,a,b,kind,support){
      options.push({combo,lead:a.actor,partner:b.actor,kind,support})
    }
    if(standing&&body.decap&&one.sharp&&two.sharp)offer('crosscut',one,two,'spin','spin')
    if(one.archer&&two.archer&&hasEyes(victim))offer('eyes',one,two,one.type,two.type)
    for(const [a,b] of [[one,two],[two,one]]){
      if(!standing)continue
      if(a.point&&b.guard)offer('guard',a,b,a.type==='pole'?'impale':'stab','bash')
      if(a.sharp&&b.type==='fire')offer('inferno',a,b,'cleave','fire')
      if(a.sharp&&(b.type==='storm'||b.actor.weapon===549))
        offer('thunder',a,b,'sword',b.actor.weapon===549?'lash':'storm')
      if(a.sharp&&b.archer&&body.decap)offer('kneel',a,b,'sword',b.type)
    }
  }
  return options
}

// Shots share one impact clock. Each fighter samples the original
// motion at its own release/contact key, including mixed bow/crossbow shots.
export function comboCue(combo,body){
  const hit=1.5
  const waist=body.family==='troll'?(body.radius>.3?1.20:1.35):.96
  switch(combo){
    case 'crosscut':return {combo,hit}
    case 'guard':return {combo,hit,first:.65}
    case 'kneel':return {combo,hit,first:.77,neck:body.neck-.47}
    case 'eyes':return {combo,hit,release:.67}
    case 'inferno':return {combo,hit,first:.62}
    case 'thunder':return {combo,hit,first:.65,height:waist,decap:false}
  }
}

export function motionTime(shot,t){
  const cue=strikes[shot.kind]
  if(shot.block){
    // Hold the shield at full extension, then recover without sampling
    // the solo bash's follow-up sword thrust.
    if(t<=shot.hit)return t*cue.first/shot.hit
    return .66+.071*Math.min(1,(t-shot.hit)*4)+.42*Math.min(1,Math.max(0,(t-1.56)*1.45))
  }
  if(t>=shot.hit)return cue.hit+t-shot.hit
  if(shot.release){
    if(t<shot.release)return cue.release*t/shot.release
    return cue.release+(cue.hit-cue.release)*(t-shot.release)/(shot.hit-shot.release)
  }
  return cue.hit*t/shot.hit
}

export function supportShot(duo,body){
  const {combo,partner,kind:lead,support:kind}=duo
  const cue=comboCue(combo,body)
  const distance=body.radius+({guard:1.45,crosscut:strikes[lead].distance,eyes:4.8,kneel:3.78,
    inferno:2.96,thunder:kind==='lash'?2.08:2.94})[combo]
  const angle={guard:3.075,crosscut:Math.PI,eyes:-.52,kneel:-1.23,inferno:-2.57,thunder:-2.69}[combo]
  return {...body,kind,weapon:partner.weapon,shield:partner.shield,ammo:partner.ammo,
    combo:combo==='eyes'?combo:undefined,
    black:partner.weapon===707,distance,angle,hit:cue.first??cue.hit,
    release:combo==='eyes'?cue.release:combo==='kneel'?.31:undefined,
    height:combo==='kneel'?.43:body.height,reverse:combo==='crosscut',block:combo==='guard'}
}
