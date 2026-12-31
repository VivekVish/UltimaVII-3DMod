// Subtract only the poison ticks since the last sample. A poisoned
// traveller can still take a separate hit in the same engine update.
function tookDamage(before,current){
  const poison=Math.max(0,(current.poisonLoss??0)-(before.poisonLoss??0));
  return before.hp-current.hp>poison;
}

// The browser engine checks fpHurry once per event loop. During travel,
// grant at most one extra simulation tick per inspected frame. A stalled
// renderer must never leave the simulation running ahead of the guide.
export function travelTime(engine){
  let previous,pulse=false,nextPulse=0,opening=false,stationary=0;
  Object.defineProperty(engine,'fpHurry',{get(){
    const advance=pulse;
    if(advance)stationary++;
    pulse=false;
    return opening||advance;
  }});
  function stop(){
    previous=null;
    pulse=false;
  }
  return {
    get active(){return !!previous;},
    get opening(){return opening;},
    set opening(value){opening=value;},
    start(state){
      previous=state;
      pulse=false;
      stationary=0;
      nextPulse=0;
    },
    stop,
    check(state,{before=previous,sailing=false}={}){
      if(!before)return;
      if(previous){
        previous=state;
        if(state.x!==before.x||state.y!==before.y)stationary=0;
        if(!state.ready||state.locked||state.boarding||state.recovery||state.loot||state.dialog||
           state.gump||state.waitHours||state.vision||state.wizardEye||state.map!==before.map||
           state.revision!==before.revision||state.ship?.id!==before.ship?.id)
          return {message:'Travel interrupted'};
        // A charted voyage can try another approach while the helm is stopped.
        if(state.ship?.blocked&&(!sailing||state.ship.carpet))
          return {message:state.ship.carpet?'Flight blocked · Change course':'Passage blocked · Change course'};
      }
      // Compare consecutive engine samples at either speed. A warning can
      // precede a miss or linger after the player resumes the route.
      if(tookDamage(before,state))return {message:'You took damage · Route paused'};
      for(const member of before.companions??[]){
        if(!member.id)continue; // The Avatar is also first in the roster.
        const current=state.companions?.find(p=>p.id===member.id);
        if(current){
          if(tookDamage(member,current))return {message:member.name+' took damage · Route paused'};
        }else{
          // A lethal hit can remove a companion before we see their last HP.
          const npc=before.objects?.find(o=>o.party&&o.id===member.id)?.npc;
          if(npc>0&&engine._u7_fp_dead(npc))return {message:member.name+' died · Route paused'};
        }
      }
    },
    advance(now,remaining=0){
      // Allow slow diagonal helm steps. If a tile cannot be crossed,
      // leave the guide's retries and blocked-path timeout at normal speed.
      if(!previous||stationary>=3||now<nextPulse)return;
      // Leave part of a stride to draw while waiting for the next tile.
      // Ships and carpets have their own continuous helm interpolation.
      if(!previous.ship&&remaining>.7)return;
      pulse=true;
      nextPulse=now+30;
    }
  };
}
