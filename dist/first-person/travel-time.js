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
    check(state,exposed,sailing=false){
      if(!previous)return;
      const before=previous;
      previous=state;
      if(state.x!==before.x||state.y!==before.y)stationary=0;
      if(!state.ready||state.locked||state.boarding||state.recovery||state.loot||state.dialog||
         state.gump||state.waitHours||state.vision||state.wizardEye||state.map!==before.map||
         state.revision!==before.revision||state.ship?.id!==before.ship?.id)
        return {message:'Travel interrupted'};
      // A charted voyage can try another approach. Keep checking danger
      // during the maneuver, even while the helm is stopped.
      if(state.ship?.blocked&&(!sailing||state.ship.carpet))
        return {message:state.ship.carpet?'Flight blocked · Change course':'Passage blocked · Change course'};
      if(state.combat||state.hp<before.hp||state.fireFrom!=null||
         state.companions?.some(p=>p.hp<=0||p.paralyzed||p.asleep||p.charmed||
           p.hp<before.companions?.find(q=>q.id===p.id)?.hp))
        return {message:'Party in danger · Route paused'};
      // Fly over hostiles unless the party is actually hurt or in combat.
      if(state.ship?.carpet)return;
      // Schedule 0 is combat. Hostile includes neutral actors who have
      // turned on the party, even before the first blow connects.
      for(const o of state.objects??[]){
        if(!o.hostile||o.party||o.fleeing||!(o.hp>0))continue;
        const d=Math.max(Math.abs(o.x-state.x),Math.abs(o.y-state.y));
        if(Number.isFinite(o.incomingMs)&&o.incomingMs>=0||o.aboard||o.schedule===0&&d<=24||
           d<=12&&(state.ship||Math.abs(o.z-state.z)<5&&(d<=4||exposed(o,state))))
          return {threat:o};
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
