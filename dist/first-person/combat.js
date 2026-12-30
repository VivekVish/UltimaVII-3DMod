import {strikeX,strikeY} from './fight.js';

// A deliberate lock can precede the first attack. Hovering alone should
// never change the opponent or infer a hit from where the camera points.
const directions = ['Ahead', 'Ahead to the right', 'Right', 'Behind to the right',
  'Behind', 'Behind to the left', 'Left', 'Ahead to the left'];

function directionFor(bearing) {
  return directions[(Math.round(bearing * 4 / Math.PI) + 8) % 8];
}

export function fireSource(state,yaw){
  const from=state.deathBolt??state.wallArrows??state.incomingFire??state.fireFrom;
  if(!Number.isInteger(from)||from<0||from>7||state.locked)return null;
  const d=from*Math.PI/4-yaw;
  const bearing=Math.atan2(Math.sin(d),Math.cos(d));
  return {bearing,direction:directionFor(bearing)};
}

export function dangerWarning(threat, state, yaw) {
  const angle = Math.atan2(threat.x - state.x, state.y - threat.y) - yaw;
  const where = directionFor(Math.atan2(Math.sin(angle), Math.cos(angle)));
  return (threat.name || 'Danger') + ' · ' + where + ' · Route paused';
}

// Exult supplies a deadline only while an NPC is actually winding up
// against the Avatar. Do not infer attacks from proximity or sprite frames.
export function incomingAttack(state,yaw) {
  if(!state.combat||state.locked)return null;
  let foe;
  for(const o of state.objects||[]){
    if(!o.hostile||o.party||!(o.hp>0)||!Number.isFinite(o.incomingMs)||o.incomingMs<0||o.incomingMs>650||
      o.z>=state.skipLift||foe&&foe.incomingMs<=o.incomingMs)continue;
    foe=o;
  }
  if(!foe)return null;
  const dx=foe.x-(foe.w-1)/2-state.x,dy=foe.y-(foe.d-1)/2-state.y;
  const angle=Math.atan2(dx,-dy)-yaw;
  const bearing=Math.atan2(Math.sin(angle),Math.cos(angle));
  return {id:foe.id,bearing,direction:directionFor(bearing),
    imminent:foe.incomingMs<=state.parryWindow,progress:1-foe.incomingMs/650};
}

export function combatReading(state, yaw, previous, lock=0) {
  if (!state.combat) return null;
  const tracked=lock&&state.objects?.find(o=>o.id===lock&&o.actor&&o.hostile&&!o.party&&(o.hp>0||o.downed));
  const foe=tracked?{...tracked,dx:strikeX(tracked)-(tracked.w-1)*.5-state.x,
    dy:strikeY(tracked)-(tracked.d-1)*.5-state.y}:state.opponent;
  const lost = previous ? Math.max(0, previous.hp - state.hp) : 0;
  if (!foe) return {hp:state.hp, lost};
  const {id, name, dx, dy, hp, splitHp=0} = foe;
  // A sleep-immune foe loses the extra combat reserve on the death
  // frame. Keep the same scale for that last hit and its damage number.
  const maxHp=hp<=0&&previous?.id===id&&previous.maxHp>foe.maxHp?previous.maxHp:foe.maxHp;
  const angle = dx || dy ? Math.atan2(dx, -dy) - yaw : 0;
  const bearing = Math.atan2(Math.sin(angle), Math.cos(angle));
  const direction = directionFor(bearing);
  const health = maxHp > 0 ? Math.max(0, hp) : null;
  // Keep the parent's live health bar. Only the loss number discounts
  // health transferred to new slimes since the last displayed frame.
  const shared = Math.max(0, splitHp - (previous?.splitHp ?? 0));
  const hurt = previous?.id === id && health !== null ? Math.max(0, previous.health - health - shared) : 0;
  return {hp:state.hp, lost, id, name, health, maxHp, hurt, splitHp, bearing, direction};
}

// Damage from a trap, poison or ambush can precede combat mode. A load,
// scripted sequence or change in maximum health is never a fresh hit.
export function healthReading(s,prior) {
  if(s.locked||s.recovery||s.wizardEye||s.waitHours||s.hp<=0||!s.maxHp)return null;
  const {hp,maxHp,revision}=s;
  const delta=prior&&prior.revision===revision&&prior.maxHp===maxHp?prior.hp-hp:0;
  return {hp,maxHp,revision,delta,critical:hp*3<=maxHp};
}

function loss(element, amount) {
  for (const animation of element.getAnimations()) animation.cancel();
  if (!amount) return;
  element.textContent = '−' + amount;
  element.animate([{opacity:1}, {opacity:1, offset:.55}, {opacity:0}], 950);
}

// A cancelled swing (-5) can also mean a lost target or changed equipment.
// Only short attack effects have a known duration. Scripted conditions
// have no countdown, even when they use the same underlying flags.
export function recoveryTime(avatar) {
  if(!avatar||avatar.id!==0||avatar.hp<=0||!(avatar.asleep||avatar.paralyzed)||
     !(avatar.recoveryMs>0)||!Number.isFinite(avatar.recoveryMs))return '';
  return (Math.ceil(avatar.recoveryMs/100)/10).toFixed(1)+' s';
}

export function controlChanges(show) {
  let previous='';
  return state=>{
    const avatar=state?.companions?.[0];
    const active=state?.combat&&!state.locked&&state.hp>0&&avatar?.id===0&&avatar.hp>0;
    const condition=!active?'':avatar.asleep&&avatar.paralyzed?'Asleep and paralyzed':
      avatar.asleep?'Asleep':avatar.paralyzed?'Paralyzed':'';
    if(condition!==previous){
      const recovered=!!previous&&!condition&&!!active&&!avatar.charmed;
      show(condition,recovered);
      previous=condition;
    }
    return !!condition;
  };
}

// Weapon_data::Damage_type. This is a weapon's base damage school,
// not a prediction of extra effects from powers or special ammunition.
const damageTypes=['Physical','Fire','Magic','Lightning','Ethereal','Sonic'];
export const damageTypeName=type=>Number.isInteger(type)?damageTypes[type]:undefined;

// A connected swing can still do zero damage. Only confirm a damaging
// melee hit, and let a simultaneous guard take priority over the swing.
export function strikeFeedback(result,{parried,blocked,counter,previous,target,resistedType}) {
  if(parried)return {effect:'parry',text:'Parried'};
  if(blocked)return {effect:'block',text:'Blocked'};
  if(result===1)return {effect:'hit',text:counter?'Counter hit':''};
  const type=damageTypeName(resistedType);
  if(result===-7&&type)return {effect:null,text:'Immune to '+type.toLowerCase()+' damage · I to change weapons'};
  const text=result===-2?'Out of reach':result===-3?'Obstructed':
    result===-4?'No ammunition':result===-5&&previous?'Attack interrupted':
    result===-6?'Out of reach · Hold Z to throw':result===-7?'Immune to this damage':
    result===-8?'No damage':result===-1&&target?'Miss':'';
  return {effect:null,text};
}

export function createCombatHud(hud) {
  const hint = hud.querySelector('#combat');
  hint.innerHTML = '<kbd>C</kbd> End combat';
  hint.hidden = true;
  const panel = document.createElement('div');
  panel.id = 'opponent';
  panel.hidden = true;
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', 'Combat target');
  panel.innerHTML = `
    <div class="foe-heading" role="img"></div>
    <span class="foe-name"></span>
    <span class="foe-score"></span>
    <div role="meter" aria-valuemin="0" aria-label="Target health"><i></i></div>
    <small class="hp-loss" aria-hidden="true"></small>`;
  const [arrow, name, score, meter, hurt] = panel.children;
  const lossHint = hurt.cloneNode();
  hud.querySelector('#vitals').append(lossHint);
  const health=hud.querySelector('#vitals .hp');
  const recent=document.createElement('i');
  recent.setAttribute('aria-hidden','true');
  health.append(recent);
  hud.append(panel);
  const sight=document.createElement('div');
  sight.id='fightSight';
  sight.hidden=true;
  sight.innerHTML=`
    <svg viewBox="-32 -32 64 64" aria-hidden="true">
      <circle r="23" pathLength="1"/>
      <path class="guard" d="M-19 4 Q-18 18 0 25 Q18 18 19 4"/>
      <path class="confirm" d="M-18 -18 -9 -9 M18 -18 9 -9 M-18 18 -9 9 M18 18 9 9"/>
    </svg><span></span>
    <svg class="incoming" viewBox="-44 -44 88 88" role="img">
      <path d="M-21 -28 Q0 -42 21 -28 L7 -31 L0 -27 L-7 -31 Z"/>
      <path class="point" d="M-6 -42 L0 -39 L6 -42 L0 -34 Z"/>
    </svg><i class="opening"></i>`;
  const arc=sight.querySelector('circle'),confirm=sight.querySelector('.confirm');
  const feedback=sight.querySelector('span');
  const incoming=sight.querySelector('.incoming'),opening=sight.querySelector('.opening');
  const status=document.createElement('div');
  status.className='combat-status';
  status.setAttribute('role','status');
  status.setAttribute('aria-atomic','true');
  const countdown=document.createElement('b');
  countdown.setAttribute('aria-hidden','true');
  sight.append(status);
  const damage=document.createElement('div');
  damage.id='wound';
  const fire=document.createElement('div');
  fire.id='fireSource';
  fire.innerHTML='<b aria-hidden="true">➤</b><span></span>';
  fire.hidden=true;
  hud.append(sight,damage,fire);
  function pulse(el,ms=490){
    for(const a of el.getAnimations())a.cancel();
    el.animate([{opacity:1},{opacity:1,offset:.28},{opacity:0}],ms);
  }
  const controls=controlChanges((condition,recovered)=>{
    for(const el of [status,feedback,confirm])for(const a of el.getAnimations())a.cancel();
    sight.classList.toggle('impaired',!!condition);
    status.textContent=condition?condition+'\nYou can’t move or attack':recovered?'You can act again':'';
    if(condition)status.append(countdown);
    if(recovered)pulse(status,1320);
  });
  let last,serial,blocks,result,parries,previousHealth;

  function updateHealth(state){
    const now=healthReading(state,previousHealth);
    const reset=!now||!previousHealth||previousHealth.revision!==now.revision||previousHealth.maxHp!==now.maxHp;
    if(reset||now.delta){
      if(previousHealth){
        for(const a of recent.getAnimations())a.cancel();
        if(reset)for(const a of damage.getAnimations())a.cancel();
        loss(lossHint,now?.delta>0?now.delta:0);
      }
      if(now?.delta>0){
        pulse(damage,370);
        const amount=Math.min(now.delta,now.maxHp-now.hp);
        if(amount>0){
          recent.style.width=100*amount/now.maxHp+'%';
          recent.animate([{opacity:1},{opacity:1,offset:.32},{opacity:0}],740);
        }
      }
    }
    previousHealth=now;
    health.classList.toggle('critical',!!now?.critical);
    const score=now&&(state.combat||now.critical)?now.hp+' / '+now.maxHp:'';
    if(health.dataset.score!==score)health.dataset.score=score;
  }

  return (state, yaw, selecting, charge=0, aim=null, sound, volume, lock=0) => {
    updateHealth(state);
    const source=!selecting&&fireSource(state,yaw);
    fire.hidden=!source;
    if(source){
      fire.firstElementChild.style.transform='rotate('+(source.bearing-Math.PI/2)+'rad)';
      const bolt=state.deathBolt!=null;
      fire.classList.toggle('bolt',bolt);
      const kind=bolt?'Death bolt':state.wallArrows!=null?'Arrow trap':state.incomingFire==null?'Fire':'Incoming fire';
      const guard=!bolt?(state.jumpFire&&state.wallArrows==null?' · Space Jump':''):!state.combat?' · C Combat':Math.abs(source.bearing)>Math.PI*3/8?' · Turn':
        state.guard?' · Guarding':' · T Guard';
      fire.lastElementChild.textContent=kind+' · '+source.direction+guard;
    }
    const next = selecting || state.locked ? null : combatReading(state, yaw, last, lock);
    const impaired=controls(next?state:null);
    if(impaired){
      const time=recoveryTime(state.companions[0]);
      if(countdown.textContent!==time)countdown.textContent=time;
    }
    const newSwing=state.swing!==serial;
    const impact=state.strike&&(newSwing||result!==state.strike);
    const blocked=blocks!=null&&blocks!==state.blocks;
    const parried=parries!=null&&parries!==state.parries;
    parries=state.parries;
    serial=state.swing;blocks=state.blocks;result=state.strike;
    if (!next && !last) return;
    if (!!last !== !!next) {
      hint.hidden = !next;
      sight.hidden = !next;
      for(const el of [confirm,feedback])for(const a of el.getAnimations())a.cancel();
    }
    if(next){
      const threat=incomingAttack(state,yaw);
      incoming.style.display=threat?'':'none';
      if(threat){
        incoming.style.transform='rotate('+threat.bearing+'rad) scale('+(1.28-.28*threat.progress)+')';
        incoming.setAttribute('aria-label','Incoming attack · '+threat.direction);
        incoming.classList.toggle('imminent',threat.imminent&&!impaired);
      }else incoming.removeAttribute('aria-label');
      const ready=!impaired&&!!state.counterMs&&!state.ranged;
      opening.hidden=!ready;
      if(ready)opening.textContent=state.guard?'Release guard':aim?.id===state.counterTarget?'Counter · X':'Aim to counter';
      const recovering=state.attackMs>0&&state.attackDuration>0;
      const fill=charge|| (recovering ? 1-state.attackMs/state.attackDuration : 0);
      arc.style.strokeDashoffset=String(1-fill);
      sight.classList.toggle('primed',charge>=1);
      sight.classList.toggle('draw',!!charge);
      sight.classList.toggle('defending',!!state.guard);
      sight.classList.toggle('danger',!!aim?.hostile);
      if(!impaired&&(blocked||impact)){
        const {effect,text}=strikeFeedback(result,{parried,blocked,counter:state.counter,previous:last,target:next.id,resistedType:state.resistedType});
        if(effect){
          pulse(confirm,270);
          sound?.contact(effect,!blocked&&(state.heavy||state.counter),volume);
        }else for(const a of confirm.getAnimations())a.cancel();
        // A quick follow-up hit must clear the previous miss or immunity.
        feedback.textContent=text;
        if(text)pulse(feedback,result===-7&&!blocked?1350:780);
        else for(const a of feedback.getAnimations())a.cancel();
      }
      if(!impaired&&newSwing&&!state.weapon)sound?.contact('rush',state.heavy,volume);
    }
    if (next?.id !== last?.id) {
      panel.hidden = !next?.id;
      hud.classList.toggle('engaged', !panel.hidden);
      loss(hurt, 0);
    }
    if (next?.id) {
      if (next.name !== last?.name) name.textContent = next.name || 'Target';
      if (next.bearing !== last?.bearing) arrow.style.transform = 'rotate(' + next.bearing + 'rad)';
      if (next.direction !== last?.direction) arrow.setAttribute('aria-label', next.direction);
      if (next.health !== last?.health || next.maxHp !== last?.maxHp || next.id !== last?.id) {
        // A scenery target has no actor health or strength.
        meter.hidden = score.hidden = next.health === null;
        if (!meter.hidden) {
          score.textContent = next.health + ' / ' + next.maxHp;
          meter.setAttribute('aria-valuemax', next.maxHp);
          meter.setAttribute('aria-valuenow', Math.min(next.health, next.maxHp));
          meter.firstElementChild.style.width = Math.min(100, 100 * next.health / next.maxHp) + '%';
          if (next.hurt) loss(hurt, next.hurt);
        }
      }
    }
    last = next;
  };
}
