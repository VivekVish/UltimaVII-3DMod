import {doorFrame,hinged} from './door-motion.js';

// Slot order follows the installed Black Gate spell functions 0x640–0x687.
// These are short interface hints. All dialogue, effects and spell costs
// come from the live game.
export const circles=['Linear','First','Second','Third','Fourth','Fifth','Sixth','Seventh','Eighth'];
export const ingredients=['Black pearl','Blood moss','Nightshade','Mandrake root','Garlic','Ginseng','Spider silk','Sulfurous ash'];
export const spells=[
  ['Awaken','Rouse a sleeper.'],
  ['Change Weather','Call for a change in the weather.'],
  ['Douse','Put out a nearby flame.'],
  ['Fireworks','Send a shower of sparks into the sky.'],
  ['Glimmer','Call forth a brief glow of magical light.'],
  ['Help','Appeal for aid from Lord British.'],
  ['Ignite','Light a torch, candle or other suitable object.'],
  ['Thunder','Call down a peal of thunder.'],

  ['Create Food','Conjure food for the party.'],
  ['Cure','Draw the poison from one creature.'],
  ['Detect Trap','Reveal nearby traps.'],
  ['Great Douse','Extinguish nearby flames.'],
  ['Great Ignite','Kindle nearby lights.'],
  ['Light','Illuminate the area around you.'],
  ['Locate','Learn your position in Britannia.'],
  ['Awaken All','Rouse nearby sleepers.'],

  ['Destroy Trap','Remove a trap within reach.'],
  ['Enchant','Imbue suitable ammunition with magic.'],
  ['Fire Blast','Hurl a burst of flame at a target.'],
  ['Great Light','Illuminate your surroundings for longer.'],
  ['Mass Cure','Draw poison from the party.'],
  ['Protection','Place a protective enchantment on one creature.'],
  ['Telekinesis','Use a distant object through magic.'],
  ['Wizard Eye','Scout from above. Move with WASD and press Esc to return.'],

  ['Curse','Weaken one creature.'],
  ['Heal','Mend the wounds of one creature.'],
  ['Swarm','Summon a swarm of insects.'],
  ['Protect All','Extend magical protection to the party.'],
  ['Paralyze','Try to hold a creature in place.'],
  ['Peer','See the land from above.'],
  ['Poison','Inflict poison on one creature.'],
  ['Sleep','Lull a creature to sleep.'],

  ['Conjure','Summon animals to your side.'],
  ['Lightning','Call lightning down upon a target.'],
  ['Mark','Save your current location on a Virtue Stone.'],
  ['Mass Curse','Weaken a group of foes.'],
  ['Recall','Take your party to the place marked on a Virtue Stone.'],
  ['Reveal','Expose what magic has hidden.'],
  ['Seance','Seek communion with the dead.'],
  ['Unlock Magic','Break a magical lock.'],

  ['Charm','Try to turn a foe into an ally.'],
  ['Dance','Compel nearby creatures to dance.'],
  ['Dispel Field','Unravel a magical field.'],
  ['Explosion','Create a sudden blast at a chosen spot.'],
  ['Great Heal','Mend grievous wounds in one creature.'],
  ['Invisibility','Hide a creature from sight.'],
  ['Fire Field','Raise a wall of flame.'],
  ['Mass Sleep','Lull a group of foes to sleep.'],

  ['Cause Fear','Send nearby foes fleeing in terror.'],
  ['Clone','Create a double of a living creature.'],
  ['Fire Ring','Surround a spot with a ring of flame.'],
  ['Flame Strike','Call down a storm of fire.'],
  ['Magic Storm','Unleash a magical storm.'],
  ['Poison Field','Raise a poisonous barrier.'],
  ['Sleep Field','Raise a field that induces sleep.'],
  ['Tremor','Shake the earth around you.'],

  ['Create Gold','Transmute lead into gold.'],
  ['Death Bolt','Cast a bolt of deadly magic.'],
  ['Delayed Blast','Set a magical blast to erupt after a delay.'],
  ['Energy Field','Raise a barrier of magical energy.'],
  ['Energy Mist','Release a cloud of destructive energy.'],
  ['Mass Charm','Try to turn nearby foes into allies.'],
  ['Mass Might','Bolster the strength of the party.'],
  ['Restoration','Heal the party and purge poison.'],

  ['Armageddon','Bring ruin to Britannia. This spell has lasting consequences.'],
  ['Death Vortex','Unleash a deadly vortex.'],
  ['Mass Death','Strike down creatures around you.'],
  ['Invisibility All','Hide the party from sight.'],
  ['Resurrect','Restore life to the fallen.'],
  ['Summon','Call a powerful creature to your side.'],
  ['Swordstrike','Call a magical strike upon one target.'],
  ['Time Stop','Suspend the passage of time.']
];

// Black Gate spells that ask for one click_on_item when cast manually.
// Checked against all 72 installed functions in first-person-spells.test.mjs.
const targeted=new Set([
  0,2,6, 9, 16,17,18,21,22, 24,25,28,30,31, 33,34,36,39,
  40,42,43,44,45,46, 49,50,53,54, 56,57,58,59,60, 65,68,70
]);
export const spellNeedsTarget=id=>targeted.has(id);
export const markSpell=34,recallSpell=36;
export const stoneSpell=id=>id===markSpell||id===recallSpell;
export const stoneRequirement=id=>id===markSpell
  ?'You need a Virtue Stone from the Royal Museum in Britain.'
  :'You need a marked Virtue Stone. Cast Mark on a stone first.';

// Read the words from the installed copy, including its exact spelling.
// Never copy arbitrary script text or execute usecode while browsing.
export function incantations(bytes) {
  const result=[],decode=new TextDecoder('windows-1252');
  const u16=i=>bytes[i]|bytes[i+1]<<8;
  for(let p=0;p+6<=bytes.length;) {
    const fn=u16(p),end=p+4+u16(p+2),data=p+6;
    if(fn>=0xfffe||end>bytes.length||end<data)break;
    p=end;
    if(fn<0x640||fn>=0x688)continue;
    const limit=data+u16(data-2),zero=bytes.indexOf(0,data);
    if(limit>end||zero<data||zero>=limit||zero-data>48)continue;
    const words=decode.decode(bytes.subarray(data,zero)).replaceAll('@','').trim();
    if(/^[a-z ]+$/i.test(words))result[fn-0x640]=words;
  }
  return result;
}

// The book is a snapshot. Counts are estimates for repeated casts, while
// Exult's can_do_spell decides whether the Cast button is available.
export function requirements(book,spell) {
  const needs=[];
  let count=spell.cost?Math.floor(book.mana/spell.cost):Infinity;
  for(let frame=0;frame<8;frame++)if(spell.mask&(1<<frame)) {
    const have=book.reagents[frame];
    needs.push({frame,name:ingredients[frame],have});
    if(!book.unlimited)count=Math.min(count,have);
  }
  const missing=needs.filter(r=>!r.have&&!book.unlimited);
  const reason=spell.needsStone?stoneRequirement(spell.id):spell.ready?'':book.suppressed?'Magic suppressed':spell.cost>book.level?'Requires level '+spell.cost:
    spell.cost>book.mana?'Not enough mana':missing.length?'Missing '+missing.map(r=>r.name.toLowerCase()).join(', '):
    'Cannot cast now';
  return {needs,reason,count:reason?0:count};
}

// Ask about the same book B would open. A negative slot follows its bookmark.
export function spellStatus(engine,slot=-1){
  return JSON.parse(engine.ccall('u7_fp_spell_status','string',['number'],[slot]));
}

export const unlockMagic=39;

// The two halves of a double gate have separate locks. Never propose
// spending another set of reagents if there is already a passage.
export function unlockPrompt(door,objects,status){
  if(!door?.door||!door.magicLock)return;
  for(const o of objects){
    if(!o.door||o.locked||o.magicLock||o.z!==door.z)continue;
    const {frame,open}=hinged(o)?doorFrame(o,objects):{frame:o};
    if(door.w===4&&frame.w===4&&frame.y===door.y&&Math.abs(frame.x-door.x)===4||
       door.d===4&&frame.d===4&&frame.x===door.x&&Math.abs(frame.y-door.y)===4)
      return {hint:open?'The other half is open':'Use the unlocked half of the gate'};
  }
  if(!status?.book||!status.learned)return {hint:'Requires Unlock Magic · Circle 4'};
  const {reason}=requirements(status,status);
  return reason?{hint:'Unlock Magic · '+reason}:{hint:'Cast Unlock Magic · '+status.cost+' mana',cast:true};
}

export function castBookmark(engine,world){
  return castShortcut(engine,world,-1);
}

export function castShortcut(engine,world,slot){
  const status=spellStatus(engine,slot);
  if(!status)return 'Cannot cast now.';
  if(!status.book)return 'No one in the party is carrying a spellbook.';
  if(!status.learned)return slot===-1?'Open your spellbook with B and bookmark a spell with F.':
    spells[slot][0]+' · Not learned in the party’s spellbook.';
  const {reason}=requirements(status,status);
  if(reason==='Not enough mana'&&world?.manaPeriod&&status.mana===world.mana&&status.cost<=world.maxMana){
    const seconds=Math.ceil(((status.cost-status.mana)*world.manaPeriod-world.manaProgress)/1000);
    return spells[status.id][0]+' · '+status.mana+' / '+status.cost+' mana · About '+seconds+'s to recover';
  }
  if(reason)return spells[status.id][0]+' · '+reason;
  if(!(slot===-1?engine._u7_fp_quick_cast(status.id):engine._u7_fp_cast_favorite(slot)))
    return 'Finish your current action before casting.';
}
