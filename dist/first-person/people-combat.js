import {MathUtils} from 'three';
import {isProne} from './people-stance.js';

const {damp,smoothstep}=MathUtils;

// Only Exult can start a stroke or confirm a hit. The smith's hammer
// uses the same sprite frames as combat even while the party is fighting.
export function battlePose(entry,state,dt){
  const o=entry.o,stance=o.frame&15,telegraph=o.incomingMs>=0;
  const down=o.incapacitated||isProne(o);
  const swing=o.shape!==529&&o.schedule!==13&&stance>=4&&stance<=9&&(state.combat||o.hostile);
  const attack=!down&&(telegraph||o.attackPhase||swing);
  if(o.id===state.counterTarget&&entry.parrySerial!==state.parries){
    entry.flinch=1;
    entry.parrySerial=state.parries;
  }
  if(!attack&&!entry.flinch&&!entry.battle)return;
  const motion=entry.battle??={pull:0,reach:0,drive:0,release:0,power:0,pose:{}};
  const p=motion.pose;
  const ready=telegraph?o.incomingMs>115:o.attackPhase===1||stance===4||stance===7;
  const wind=attack&&ready?1:0,drive=attack&&!ready?1:0;
  // A confirmed hit moves the body back over a few frames. Keep the
  // immediate pulse on creatures whose flashes share this channel.
  const hit=entry.flinch||0;
  p.flinch=o.human?damp(p.flinch||0,Math.min(1,1.4*hit),42,dt):hit;
  entry.flinch=hit>.01?hit*Math.exp(-dt*10):0;
  if(o.human&&!o.ranged){
    // Allies have no guard cue. Npc_actor holds the last strike frame
    // for another tick (200 ms) after attackPhase clears. Lead with the
    // shoulder, then extend on that tick. A timed cue always takes
    // precedence, including when the game queue pauses at contact.
    const leading=drive&&!telegraph&&swing&&o.attackPhase===2;
    const lead=leading?(stance===6||stance===9?.27:.1):0;
    const extend=drive&&!leading&&(telegraph||motion.drive<.19);
    motion.drive=drive&&!leading?(telegraph?.2:motion.drive+dt):0;
    motion.pull=damp(motion.pull,leading?1-lead:wind,wind||leading?6.5:drive?16:10,dt);
    motion.reach=damp(motion.reach,lead||+extend,leading?6.5:extend?16:10,dt);
    p.wind=smoothstep(motion.pull,0,1);
    p.thrust=smoothstep(motion.reach,0,1);
    if(extend){
      motion.power=p.thrust;
      motion.release=0;
    }else motion.release+=dt;
    if(hit>.15||down)motion.power=0;
    // Carry some speed through contact, then ease the hand back to rest.
    const pass=Math.min(1,motion.release/.11);
    p.follow=motion.power*pass*(2-pass)*(1-smoothstep(motion.release,.11,.34));
  }else{
    // Ranged and creature rigs use the native phases directly.
    p.wind=motion.pull=damp(motion.pull,wind,18,dt);
    p.thrust=motion.reach=damp(motion.reach,drive,18,dt);
    p.follow=motion.drive=motion.power=0;
  }
  if(!attack&&!entry.flinch&&Math.max(p.wind,p.thrust,p.follow,p.flinch)<.003){
    entry.battle=undefined;
    return;
  }
  return p;
}
