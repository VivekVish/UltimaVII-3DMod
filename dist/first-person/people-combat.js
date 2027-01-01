import {Box3,MathUtils,Ray,Vector3} from 'three';
import {anatomy} from './finishers/anatomy.js';
import {isProne} from './people-stance.js';

const {damp,smoothstep}=MathUtils;

// Only Exult can start a stroke or confirm a hit. The smith's hammer
// uses the same sprite frames as combat even while the party is fighting.
export function battlePose(entry,state,dt){
  const o=entry.o,stance=o.frame&15,telegraph=o.incomingMs>=0;
  const down=o.incapacitated||isProne(o);
  const swing=o.shape!==529&&o.schedule!==13&&stance>=4&&stance<=9&&(state.combat||o.hostile||o.guest);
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

const lane=new Ray(),obstacle=new Box3(),contact=new Vector3();

// Exult measures reach to the nearest occupied tile in either axis. A
// three-tile sword can therefore land from nearly five tiles away across
// a troll's diagonal. Walk the visible fighter in during the native windup.
// Its navigation anchor, attack clock and hit roll remain Exult's.
export function meleeStep(entry,people,solids,move,dt){
  const {o,model,anchor}=entry;
  if(!o.meleeTarget&&!entry.press)return;
  if(move.warp||!o.party||o.aboard||o.hop||o.incapacitated||isProne(o)){
    entry.press=undefined;
    return;
  }
  const striking=o.meleeTarget&&o.meleeMs>=0&&o.weapon&&!o.ranged;
  const foe=people.get(striking?o.meleeTarget:entry.press?.id);
  const target=foe?.model.position;
  const inReach=target&&Math.abs(target.y-anchor.y)<.65;
  if(!entry.press){
    if(!striking||!inReach)return;
    entry.press={position:model.position.clone(),speed:0,yaw:model.rotation.y};
  }
  const step=entry.press,p=step.position;
  const closing=striking&&inReach;
  if(closing){
    if(step.weapon!==o.weapon){
      const item=model.getObjectByName('Readied item');
      if(item&&!item.geometry.boundingBox)item.geometry.computeBoundingBox();
      const length=item?.geometry.boundingBox.max.y??.42;
      step.reach=MathUtils.clamp(.45+.84*length,.68,1.56);
      step.weapon=o.weapon;
    }
    step.id=o.meleeTarget;
    step.rest=0;
  }else step.rest+=dt;

  // Stand ground between strokes. Retrace the approach only when the
  // opponent disengages or the party moves on, never on every swing.
  const holding=!closing&&inReach&&step.rest<1.75&&!move.travel&&o.weapon===step.weapon&&!o.ranged&&
    Math.hypot(target.x-p.x,target.z-p.z)<step.reach+anatomy(foe.o).radius+.55;
  if(!closing&&(holding||step.rest<.27)){
    move.travel=0;
    step.speed=0;
    return step;
  }
  let x=anchor.x,z=anchor.z;
  if(closing){
    const dx=target.x-x,dz=target.z-z;
    const range=Math.hypot(dx,dz);
    const stop=step.reach+anatomy(foe.o).radius;
    let travel=Math.max(0,range-stop);
    if(travel>.01){
      lane.origin.set(x,anchor.y+.81,z);
      lane.direction.set(dx/range,0,dz/range);
      for(const {o:wall,box} of solids){
        if(!wall.solid||box.max.y<=lane.origin.y||box.min.y>lane.origin.y)continue;
        obstacle.copy(box).expandByScalar(.21);
        if(obstacle.containsPoint(lane.origin)){travel=0;break;}
        if(lane.intersectBox(obstacle,contact))
          travel=Math.min(travel,contact.distanceTo(lane.origin));
      }
      x+=lane.direction.x*travel;
      z+=lane.direction.z*travel;
    }
    step.yaw=Math.atan2(target.x-p.x,target.z-p.z);
  }

  const dx=x-p.x,dz=z-p.z,distance=Math.hypot(dx,dz);
  const pace=closing?MathUtils.clamp(distance/Math.max(.1,o.meleeMs*.001-.32),2.6,9):4.1;
  step.speed=Math.min(step.speed+27*dt,pace,Math.sqrt(52*distance));
  move.travel=Math.min(distance,step.speed*dt);
  if(move.travel>0){
    move.heading=Math.atan2(dx,dz);
    move.bearing=move.heading-step.yaw;
    p.x+=dx*(move.travel/distance);
    p.z+=dz*(move.travel/distance);
  }
  p.y=anchor.y;
  if(!closing&&distance<=move.travel+.001)entry.press=undefined;
  return step;
}
