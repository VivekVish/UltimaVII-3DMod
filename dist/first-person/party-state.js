import {requirements,spells} from './spells.js';

// The engine excludes dead actors from the nearby party roster. Living
// companions can be unconscious and still losing health to poison.
export function canTreat(p){
  return !!(p?.near||p?.spellReach)&&(p.hp>0||!!(p.id&&p.asleep&&p.hp<=0));
}

// A spell on the party panel has a single explicit recipient. Leave
// area spells, potions and resurrection to their regular controls.
export function treatments(p,lookup){
  if(!lookup||!canTreat(p))return [];
  const options=[];
  for(const id of [9,25]){
    if(id===9?!p.poisoned:p.hp>=p.maxHp)continue;
    const status=lookup(id);
    if(!status?.book||!status.learned||status.id!==id)continue;
    const {needs,reason}=requirements(status,status);
    options.push({id,name:spells[id][0],cost:status.cost,reason,
      ingredients:status.unlimited?[]:needs.map(r=>r.name)});
  }
  return options;
}

// The Cube tests everyone in the active party, including those waiting
// out of sight. A helmet anywhere but the wearer's head doesn't count.
export function helmetReport(members) {
  const unprotected=members.filter(p=>p.headgear!==638);
  const count=members.length-unprotected.length;
  const label=count+' / '+members.length+' wearing Caddellite';
  if(!unprotected.length)return label+' · All protected';
  const first=unprotected[0];
  return label+' · '+(first.near?'Check '+first.name+'’s gear':'Regroup with '+first.name);
}

// The thresholds match Actor::use_food, say_hunger_message and mend_wounds.
export function hunger(food) {
  if (food == null) return '';
  return food <= 0 ? 'Starving' : food <= 4 ? 'Famished' : food <= 9 ? 'Hungry' : '';
}

// Preview only. The installed 0x179 script owns consumption, limits and effects.
const rations = [4,6,2,5,3,3,1,12,24,16,24,24,4,8,16,6,2,3,2,1,4,3,1,24,3,1,9,2,31,8,6,0];
export function nutrition(frame) {
  return rations[frame & 31];
}

export function foodValue({shape,frame}) {
  if(shape===377)return nutrition(frame);
  return shape===842&&(frame&31)===4?2:0;
}

// The original eating script (0x813) refuses another serving above 24.
// A traveller can still reach 31 by eating a large meal while hungry.
export const canEat=food=>food!=null&&food<=24;

// The compass is north-up. This is a straight bearing, including when
// an intervening wall puts someone nearby out of reach.
export function awayLocation({dx,dy,dz}){
  const distance=Math.round(Math.hypot(dx,dy));
  if(!Number.isFinite(distance))return 'Away';
  if(distance<=3&&Math.abs(dz)>=4)return dz>0?'Above you':'Below you';
  if(!distance)return 'Away';
  const direction=['N','NE','E','SE','S','SW','W','NW'][(Math.round(Math.atan2(dx,-dy)*4/Math.PI)+8)%8];
  return 'Away · '+distance+' '+(distance===1?'tile':'tiles')+' '+direction;
}

export function conditions(p,outsideCube=false,bearings=true) {
  return [
    p.hp <= 0 ? 'Down' : p.asleep && 'Asleep', p.poisoned && 'Poisoned',
    p.paralyzed && 'Paralyzed', p.charmed && 'Charmed', hunger(p.food),
    !p.near && (outsideCube?'Outside the Cube':bearings?awayLocation(p):'Away')
  ].filter(Boolean);
}

export function partyRows(members, targeting, waiting=false, outsideCube=false, bearings=true) {
  return members.flatMap((p,i) => {
    const status = conditions(p,outsideCube,bearings);
    const critical = p.hp <= p.maxHp * .35;
    if(waiting&&!targeting&&!p.near&&status.length===1&&!critical)return [];
    // Only the Avatar already has a separate health bar.
    if (!i && !targeting && !status.length) return [];
    return [{...p, key:i+1, critical, status:status.join(' · ')}];
  });
}

export function clockAt({hour, minute}, hours = 0) {
  const time = String((hour + hours) % 24).padStart(2, '0') + ':' + String(minute).padStart(2,'0');
  return time + (hour + hours >= 24 ? ' tomorrow' : '');
}

export const blockers = ['', 'You cannot wait here.', 'Leave combat to wait.', 'Enemies are close.',
  'Cure the poison first.', 'A companion is under a spell.', 'The party is hungry. Check supplies with K.',
  'Someone is starving. Find food before waiting.', 'Wait for everyone to recover before sleeping.',
  'A player is in danger or was just hurt.', 'Finish all conversations before sleeping.',
  'Move closer to an accessible bed.', 'That bed is occupied.'];

export function sleepReason(code){
  return ({2:'A player is in combat.',3:'Enemies are close to a player.',4:'Someone is poisoned.',
    5:'Someone is under a spell or unable to move.',6:'Someone is hungry. Eat first or sleep for up to three hours.'})[code]||blockers[code];
}
