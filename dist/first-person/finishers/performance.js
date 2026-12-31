import {MathUtils} from 'three'
import {weaponClips,weaponMotion} from './weapon-motion.js'

const {lerp,clamp,smoothstep}=MathUtils
const takes={sweep:'lowsweep',reap:'doublecut',cleave:'diagonal',
  hammer:'sword7',uppercut:'sword9',bow:'bow',sword:'sword8'}

// A stepping backhand suits a gap to close. The wider forehand needs
// room on the weapon side. Short thrusts and magic retain their own poses.
export function performanceFor(shot,cue){
  const {kind,height,radius=0}=shot
  const id=kind==='sword'&&shot.approach?'turncut':takes[kind]
  if(!id)return
  const clip=weaponClips[id],hit=cue.release??cue.hit
  const beats=[[0,0]]
  if(clip.first)beats.push([cue.first,clip.first])
  beats.push([hit,clip.hit],[hit+(kind==='bow'?.91:kind==='uppercut'?1.12:.87),1])
  const start=weaponMotion(id,0)
  // Feet are relative to the hips. Keep each planted boot stationary
  // through the weight transfer, then allow the game to settle the stance.
  const step=(m,side)=>{
    const p=m[side],rest=start[side]
    return {
      forward:clamp(rest.x*.65+(p.x-rest.x+m.root.x)*.8,-.256,.31),
      lift:clamp(p.y-rest.y,0,.105),
      width:clamp(Math.abs(p.z)-.12,-.035,.095)
    }
  }
  return t=>{
    const i=beats.findIndex(([time])=>time>t)
    if(i<1)return
    const [a,u]=beats[i-1],[b,v]=beats[i]
    const m=weaponMotion(id,lerp(u,v,(t-a)/(b-a)))
    const mix=1-smoothstep(t,hit+.36,beats.at(-1)[0])
    const off=id==='turncut'||id==='sword8'||id==='sword9'
    // Convert captured hip-relative wrist targets to the reach solver's
    // stage coordinates. Leave the final few inches to the actual weapon.
    m.hand.x+=.5*m.root.x
    if(off)m.off.x+=.5*m.root.x
    if(!off&&kind!=='bow')m.hand.z+=.075
    const weight=mix*(height<.8?.50:radius>1.3?.64:.84)
    return {m,mix,weight,off,feet:[step(m,'rightFoot'),step(m,'leftFoot')]}
  }
}
