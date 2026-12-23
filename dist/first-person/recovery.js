// Only Exult decides whether an injury is fatal and where the party goes.
// A healthy actor asleep in a bed or under a spell is a separate case.
export function recoveryStage(s,previous){
  if(!s?.ready)return null;
  if(s.dead)return 'fallen';
  if(s.hp<=0)return 'down';
  if(previous&&s.asleep)return 'returning';
  return null;
}
// The combat toggle can stay on after a fight. Match the nearby roster
// to the actors actually on Exult's combat schedule (0).
function recoveryHint(s,available){
  const lines=[];
  if(s && !s.dead && s.hp<=0){
    const party=s.companions??[];
    const fighters=party.filter(p=>p.id>0&&p.near&&p.hp>0&&!p.asleep&&!p.paralyzed&&!p.charmed&&
      s.objects?.some(o=>o.id===p.id&&o.actor&&o.party&&o.schedule===0&&!o.asleep&&!o.hostile));
    const poisoned=party[0]?.id===0&&party[0].poisoned;
    const health=s.hp<0?'−'+Math.abs(s.hp):'0';
    lines.push(health+' HP · '+(1-s.hp)+' more needed to wake at 1 HP');
    const help=poisoned?'Poison blocks natural healing.':'You can wait for healing.';
    const status=fighters.length===1?fighters[0].name+' is still fighting.':
      fighters.length>1?fighters.length+' allies are still fighting.':
      s.combat?'No allies are fighting nearby.':'';
    lines.push(status?status+' '+help:help);
  }
  if(available)lines.push('F9 · Load a save');
  return lines.join('\n');
}

export function showRecovery(el,stage,available=false,state){
  if(!stage){
    if(!el.hidden){el.hidden=true;delete el.dataset.stage;}
    return;
  }
  const hint=stage==='down'?recoveryHint(state,available):'';
  if(el.dataset.stage===stage&&el.lastElementChild.lastElementChild.textContent===hint)return;
  el.dataset.stage=stage;
  const caption=el.lastElementChild;
  caption.firstElementChild.textContent=stage==='down'?'Unconscious':stage==='fallen'?'Fallen':'Awakening';
  caption.lastElementChild.textContent=hint;
  el.hidden=false;
}

const position=(s,place)=>({x:s.x,y:s.y,z:s.z,map:s.map,place,dungeon:s.dungeon});
const distance=(a,b)=>a.map===b.map?Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y)):Infinity;

// Time is active play time. The clock stops in menus and conversations
// cannot create a save. Keep at most one pending reason through hazards.
export function checkpointPlan(){
  let anchor,last,region,settled,previous,previousTime,calm,earliest,retry,reason,battle,walked;
  function reset(s,place,now){
    anchor=position(s,place);
    region=place;
    last=settled=previousTime=calm=retry=now;
    earliest=now;
    reason='';
    walked=battle=false;
  }
  function observe(s,place,now,minutes,free){
    const changed=!previous||s.revision!==previous.revision;
    const prev=previous;
    previous=s;
    if(changed||!minutes){
      reset(s,place,now);
      return;
    }
    if(s.recovery||prev.recovery){
      // Original resurrection can move the whole party to a new town.
      // That trip is not progress. Preserve the pre-fight checkpoints.
      reset(s,place,now);
      earliest=now+60;
      return;
    }
    if(region!==place){region=place;settled=now;}
    if(s.wizardEye||prev.wizardEye||s.vision)return;
    if(s.combat&&(s.opponent||s.swing!==prev.swing||s.hp<prev.hp))battle=true;
    if(s.combat||s.hp<prev.hp||s.fireFrom!=null||s.generatorCharge!=null){
      calm=now+7;
    }
    if(!s.combat&&battle){battle=false;reason='After combat';}
    if(prev.ship&&!s.ship)reason='Back on land';
    if(s.rested)reason='After resting';
    if(s.arrival)reason='Journey begins';
    if(distance(anchor,s)>=8)walked=true;
    if(s.moving||distance(prev,s)||!free)previousTime=now;
    if(!free||now<retry||now<earliest||now<calm||now-previousTime<.8||now-settled<1.5||
        s.moving||s.locked||s.combat||s.ship||s.jump||s.waitHours||s.dialog||s.gump||
        s.spellPending||s.asleep||s.attackMs||s.guard||s.hp*3<s.maxHp||
        !s.companions?.length||s.companions.some(p=>p.hp<=0||p.asleep||p.poisoned||p.charmed||
          p.paralyzed||p.food!=null&&p.food<=0))return;
    const arrived=anchor.map!==s.map||anchor.dungeon!==s.dungeon||
      (region!==anchor.place&&distance(anchor,s)>=16);
    // An unsafe arrival can be refused on the engine tick. Re-evaluate
    // the location on retry in case the traveller has already left.
    const eligible=reason||(arrived?'Arrival':walked&&now-last>=minutes*60?'On the road':'');
    if(!eligible)return;
    retry=now+4;
    return eligible;
  }
  return {
    observe,
    committed(s,place,now){
      reset(s,place,now);
      earliest=now+30;
    },
    failed(now){retry=now+60;}
  };
}

export function checkpointIndicator(el){
  let timer;
  return mode=>{
    clearTimeout(timer);
    el.dataset.mode=mode;
    el.lastElementChild.textContent=mode==='writing'?'Saving…':mode==='done'?'Autosaved':
      'Autosave failed · Check browser storage';
    el.hidden=false;
    timer=setTimeout(()=>{el.hidden=true;},mode==='done'?2200:5000);
  };
}
