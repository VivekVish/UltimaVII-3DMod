// The simulation decides when a strike lands and whether it connects. Keep
// only the physical press and a short end-of-recovery buffer in the browser.
export const chargeTime=470;
export const facing=yaw=>(Math.round(4*yaw/Math.PI)%8+8)%8;

// An occupied bed can put a sleeper several tiles from the engine's
// saved position. Only combat uses the contact point on the mattress.
export const strikeX=o=>o.strikeX??o.x;
export const strikeY=o=>o.strikeY??o.y;

// An ally in combat won't yield like a following companion. For a
// locked forward approach, try one adjacent heading that still closes
// the distance. Ask the engine for a clear, level tile. Aiming, strafing,
// backing off and jumps always use the player's own direction.
export function approachStep(s,id,step,footing){
  const [dx,dy]=step;
  if(!s.combat||s.ranged||s.jump||s.locked||s.ship||s.targeting||!id)return step;
  const foe=s.objects.find(o=>o.id===id&&o.hostile&&o.hp>0);
  if(!foe)return step;
  const x=strikeX(foe),y=strikeY(foe);
  if(Math.max(s.x-x,x-foe.w+1-s.x,s.y-y,y-foe.d+1-s.y)<=1)return step;
  const occupied=(u,v)=>s.objects.some(o=>o.party&&o.solid&&o.hp>0&&o.x===s.x+u&&o.y===s.y+v&&o.z===s.z);
  if(!occupied(dx,dy))return step;
  const clear=(u,v)=>!occupied(u,v)&&footing(s.x+u,s.y+v,s.z)===s.z;
  const tx=x-(foe.w-1)*.5-s.x,ty=y-(foe.d-1)*.5-s.y;
  let best=step,distance=tx*tx+ty*ty;
  for(const side of [-1,1]){
    const u=Math.sign(dx-side*dy),v=Math.sign(dy+side*dx);
    const next=(tx-u)**2+(ty-v)**2;
    if(next>=distance||!clear(u,v))continue;
    best=[u,v];distance=next;
  }
  // Three companions abreast can fill the whole forward fan. Only
  // step sideways if the very next diagonal gets around their flank
  // and closer to the target. Avoid shuffling between two blocked rows.
  if(best===step&&!(dx&&dy)&&occupied(dx-dy,dy+dx)&&occupied(dx+dy,dy-dx)){
    for(const side of [-1,1]){
      const u=dy?-side*dy:0,v=dx?side*dx:0;
      const next=(tx-dx-2*u)**2+(ty-dy-2*v)**2;
      if(next>=distance||!clear(u,v)||!clear(dx+2*u,dy+2*v))continue;
      best=[u,v];distance=next;
    }
  }
  return best;
}

export function attackTarget(o,forcedId){
  if(!o||o.party||o.body||o.actor&&o.hp<=0&&!(o.hostile&&o.downed))return 0;
  return o.hostile||o.id===forcedId?o.id:0;
}

// Keep the same hostile as the player circles it. Losing the target never
// silently transfers a held attack to the next actor in the crowd.
export function focusOpponent(s,yaw,preferred,clear,lockedId=0,skipId=0){
  return s.combat?pickOpponent(s,yaw,preferred,clear,lockedId,skipId):null;
}

// A deliberate lock may also draw the weapon. Only that input can
// select a foe while exploring. Tracking still requires combat mode.
export function pickOpponent(s,yaw,preferred,clear,lockedId=0,skipId=0){
  if(s.locked||s.targeting||s.jump)return null;
  let best=null,score=Infinity;
  for(const o of s.objects){
    if(!o.actor||!o.hostile||!attackTarget(o)||o.z>=s.skipLift||Math.abs(o.z-s.z)>5)continue;
    if(o.id===skipId||lockedId&&o.id!==lockedId)continue;
    // Allow a direct challenge or an existing lock on a knockout. Never
    // divert a target switch or a search for an attacker to the floor.
    if(o.downed&&o.id!==preferred&&o.id!==lockedId)continue;
    const dx=strikeX(o)-(o.w-1)/2-s.x,dy=strikeY(o)-(o.d-1)/2-s.y;
    const range=Math.hypot(dx,dy);
    if(range>(lockedId?16:12)||range<.1)continue;
    const angle=Math.atan2(dx,-dy)-yaw;
    const off=Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)));
    if(!lockedId&&!skipId&&off>1.12)continue;
    const rating=skipId?off*.4+range*.3+(o.obstructed?5:0):
      off+range*.054-(preferred===o.id?2:0)+(o.obstructed?1:0);
    if(rating>=score||!clear(o))continue;
    best=o;score=rating;
  }
  return best;
}

export function beyondReach(s,o,aimed){
  const range=!aimed&&s.throwBeyond!=null?s.throwBeyond:s.reach;
  const x=strikeX(o),y=strikeY(o);
  const dx=Math.max(s.x-x,x-o.w+1-s.x);
  const dy=Math.max(s.y-y,y-o.d+1-s.y);
  return Math.max(dx,dy)>range;
}

// Lock-on and close melee should follow the visible body. The original
// collision height can be well below a flying bat or above a low animal.
export function aimHeight(o){
  if(o.downed||o.asleep)return o.shape===505?.48:.24;
  if(o.shape===493||o.shape===661||o.shape===517)return 1.06;
  if(o.shape===536||o.shape===492||o.shape===530)return .32;
  return Math.min(1.45,o.h*.32);
}

// A low creature can pass under an eye-level reticle during a swing.
// Only help with a near miss in melee. Ranged attacks, deliberate aim
// and the decision to enter combat all stay under direct player control.
export function closeOpponent(s,yaw,pitch,clear){
  if(!s.combat||s.ranged||s.targeting||s.locked)return null;
  const reach=Math.min(3,s.throwBeyond??s.reach??1);
  const ax=Math.sin(yaw),ay=-Math.cos(yaw);
  let best=null,score=Infinity;
  for(const o of s.objects){
    if(!o.hostile||!o.actor||o.hp<=0||o.party||o.body||o.z>=s.skipLift)continue;
    const rx=(o.w-1)/2,ry=(o.d-1)/2,dx=strikeX(o)-rx-s.x,dy=strikeY(o)-ry-s.y;
    const distance=Math.max(Math.abs(dx)-rx,Math.abs(dy)-ry);
    if(distance>reach||Math.abs(o.z-s.z)>3)continue;
    const forward=dx*ax+dy*ay;
    if(forward<=0)continue;
    const off=Math.abs(Math.atan2(dy*ax-dx*ay,forward));
    const level=Math.atan2((o.z-s.z)*.5+aimHeight(o)-1.72,Math.hypot(dx,dy));
    const vertical=Math.abs(level-pitch);
    if(off>.26+.36/Math.max(1,distance)||vertical>.36+.74/Math.max(1,distance))continue;
    const rating=off+vertical*.28+distance*.09;
    if(rating>=score||!clear(o))continue;
    score=rating;best=o;
  }
  return best;
}

export function createFight({attack,guard,now=()=>performance.now()}) {
  let press=null,queued=null,guardKey=null,lastHeading=-1;
  function cancel(){
    press=queued=null;
    if(guardKey!==null)guard(0,0);
    guardKey=null;lastHeading=-1;
  }
  function begin(key,state,hover,force=false){
    if(guardKey!==null||press||queued||!state.combat&&!hover?.hostile)return false;
    // Explicit consent to hit a non-hostile applies to this exact target.
    press={key,at:now(),inCombat:!!state.combat,forcedId:force&&state.combat&&!hover?.party?hover?.id:0};
    return true;
  }
  function release(key,state,hover) {
    if(key===guardKey){cancel();return true;}
    if(press?.key!==key)return false;
    const {at,forcedId,inCombat}=press;
    press=null;
    if(inCombat&&!state.combat)return true;
    const id=attackTarget(hover,forcedId);
    const action={id,heavy:+(now()-at>=chargeTime),force:+!!(id&&forcedId===id)};
    if(state.combat||id) {
      if(!fire(action)&&state.attackMs>0&&state.attackMs<=160)
        queued={...action,expires:now()+185};
    }
    return true;
  }
  function fire({id,heavy,force}){return attack(id,heavy,force);}
  function raise(key,yaw){
    if(guardKey!==null)return;
    press=queued=null;
    guardKey=key;lastHeading=facing(yaw);
    guard(1,lastHeading);
  }
  function update(state,yaw,hover) {
    if(!state.combat){
      if(guardKey!==null||queued||press?.inCombat)cancel();
      return;
    }
    if(guardKey!==null&&lastHeading!==facing(yaw))guard(1,lastHeading=facing(yaw));
    if(queued){
      if(now()>queued.expires||queued.id&&attackTarget(hover,queued.force?queued.id:0)!==queued.id)
        queued=null;
      else if(!state.attackMs&&fire(queued))queued=null;
    }
  }
  function cancelPress(key){
    if(press?.key===key)press=null;
  }
  return {begin,release,cancel,cancelPress,update,raise,
    get busy(){return !!press||!!queued||guardKey!==null;},
    get charge(){return press?Math.min(1,Math.max(0,(now()-press.at)/chargeTime)):0;}
  };
}
