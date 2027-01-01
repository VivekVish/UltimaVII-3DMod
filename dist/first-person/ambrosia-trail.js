const turn=(x,y,range=1)=>({x,y,range});
const pause=(pause,face,focus)=>({pause,face,focus});

// The northern grid folds back on itself. The westernmost lane ends
// at bars on row 207. Use the next lane east to cross between rows
// 199 and 215, including when starting inside either end of the spur.
function gardenPassage(x,y,back){
  if(y<180){
    if(x<=2763)return turn(2759,199);
    if(x>=2788&&x<=2795)return turn(2791,183);
    if(x>=2796)return turn(2791,168);
    if(x<2772||x>=2780)return turn(2775,168);
    return turn(2775,183);
  }
  if(y<196){
    if(x<=2763){
      if(x>=2748&&x<2756)return turn(2759,183);
      return turn(x<=2747?2743:2759,199);
    }
    if(x>=2806&&y>=188){
      if(!back)return turn(2807,183);
      return y===191?pause('Walk south through the ruined arch.',Math.PI):turn(2807,191,0);
    }
    if(back)return x>=2806&&x<=2809?turn(2807,191,0):turn(2807,183);
    return x<=2779?turn(2775,198):turn(2775,183);
  }
  // The small locked room off the east end is a dead end.
  if(x>=2756&&y>=220)return turn(2759,215);
  if(y<204){
    if(back)return x>=2772?turn(2775,183):turn(2775,198);
    return x>=2740&&x<=2747?turn(2743,215):turn(2743,199);
  }
  if(y<212){
    if(x<2740)return turn(2727,y<207?199:215);
    return turn(x<=2747?2743:2759,back?199:215);
  }
  if(back)return x>=2740&&x<=2747?turn(2743,199):turn(2743,215);
  return x>=2724&&x<=2731?turn(2727,236):turn(2727,215);
}

// The passage wraps around three sides of the Hydra's chamber. Its
// eastern and western alcoves cannot enter through the side walls.
// Approach the carved panel from the middle, clear of its eastern pivot.
function hydraPassage({x,y,objects=[]},back){
  if(x>=2718&&y>=292&&y<=296)return turn(back?2727:2711,294);
  if(y>=293&&x<=2686)return turn(2683,286);
  if(y>=293&&x>=2705){
    if(!back)return turn(2711,286);
    return y<=296?turn(2727,294):turn(2711,294);
  }
  if(y<293&&!back||y>293&&back){
    if(x<2694||x>2696)return turn(2695,back?302:286);
    const panel=objects.find(o=>o.shape===845&&o.x===2697&&o.y===293&&o.z===0&&o.quality===0);
    if(panel){
      if(Math.abs(y-293)<=3&&Math.abs(x-2695)<=1)
        return pause('Push the carved panel with E, then press P.',back?0:Math.PI,
          {id:panel.id,x:2695.5,y:293,height:1.35});
      return turn(2695,back?295:291);
    }
    return turn(2695,back?286:304);
  }
  if(back){
    if(y>=290&&x<2697)return turn(2695,286);
    return x>=2705?turn(2711,294):turn(2711,286);
  }
  // Align before passing the open leaf. From the east, aiming straight
  // down the next corridor can leave the party against the hinge.
  return turn(2695,x<2694||x>2696?308:331);
}

// The native trigger normally introduces the Hydra just beyond the
// panel. A resumed game may already be inside, past the trigger.
function meetHydra({x,y,actors,objects=[]}){
  const inside=(x,y)=>x>=2688&&x<=2703&&y>=294&&y<=318;
  if(!inside(x,y))return;
  const hydra=(actors??objects).find(o=>o.actor&&o.npc===149&&o.shape===381&&
    !o.hostile&&!o.asleep&&o.hp>0&&inside(o.x,o.y));
  if(!hydra)return;
  if(Math.max(Math.abs(hydra.x-x),Math.abs(hydra.y-y))>3)return turn(hydra.x,hydra.y,3);
  return pause('Speak to the brothers about Caddellite with E.',undefined,
    {id:hydra.id,x:hydra.x,y:hydra.y,height:1.2});
}

function nextTurn(at,back){
  const {x,y}=at;
  if(y<220||x>=2756&&y<=235)return gardenPassage(x,y,back);
  if(y<254){
    // Rejoin through the gap in the northeast corner of the bunk room.
    if(y>=244&&x<=2718)return turn(2717,240);
    if(back)return turn(2727,x<2724||x>2731?233:215);
    if(y<237||x<2725||x>2727)return turn(2726,241);
    return turn(2726,265);
  }
  if(x>=2720){
    if(back)return x<2724&&y>=292?turn(2727,294):turn(2726,241);
    return y>=292&&y<=296?turn(2711,294):turn(2727,294);
  }
  if(y<319)return hydraPassage(at,back);
  if(y<356)return turn(2695,back?304:359);
  if(back){
    if(y>=364)return turn(2711,359);
    return x>=2700?turn(2696,359):turn(2695,331);
  }
  if(x<2708)return turn(2711,359);
  if(y===367&&x>=2710&&x<=2713)return pause('Walk south into the crater to gather Caddellite.',Math.PI);
  return turn(2711,367,0);
}

export function ambrosiaPassage(step,at,back){
  const {x,y,z,objects=[]}=at;
  // A body or low prop can raise the party one lift at a fork. Keep
  // the same quest turn and let the walker check the step down.
  if(at.ship||(z!==0&&z!==1))return;
  if(at.caveMarker){
    if(back&&at.caveMarker.x===2807&&at.caveMarker.y===192){
      if(x>=2806&&x<=2809&&y>=188)step.localHint='Walk south through the ruined arch.';
    }else step.localHint='Clear your marker in J to follow the quest.';
    return;
  }
  const next=step.caveTurn=(!back&&!step.metHydra&&meetHydra(at))||nextTurn(at,back);
  const gate=objects.find(o=>o.door&&o.magicLock&&o.z===0&&
    (o.x===2728&&o.y===254||o.x===2697&&o.y===319||o.x===2761&&o.y===220)&&
    Math.abs(x-(o.x-1.5))<=4.5&&Math.abs(y-o.y)<=4&&(o.y-y)*(o.y-next.y)<0);
  if(gate){
    step.magicDoor=true;
    step.localHint=at.weather===3?'Move out of the storm before casting Unlock Magic.':
      'Aim at the door and press U to cast Unlock Magic. E to open.';
  }else if(next.pause)step.localHint=next.pause;
  else{
    const dx=next.x-x,dy=next.y-y;
    const direction=Math.abs(dx)>Math.abs(dy)?(dx>0?'east':'west'):(dy>0?'south':'north');
    const goal=back?'the ruined arch':step.metHydra?'the crater':step.pit||step.hydra?'the Hydra':'the meteorites';
    step.localHint='Follow the passage '+direction+' toward '+goal+'.';
  }
}
