import {towns,atSpirituality,inDespise,inDespiseMirrors,inDeceit,deceitMeadow,insideSphere,inDenCaves} from './atlas.js';
import {mountedPrism,gateArrival} from './journal-gate.js';
import {retreatPassage,denPassage} from './retreat-trail.js';
import {prismGuarded} from './object-use.js';
import {fireFlags,fireSteps,fireArrival} from './journal-fire.js';
import {ankhQuest,ankhArrival} from './journal-ankh.js';
import {errandFlags,errandQuests} from './journal-errands.js';
import {courtFlags,courtQuests} from './journal-court.js';
import {jobFlags,jobQuests} from './journal-jobs.js';
import {destard,destardArrival} from './journal-destard.js';
import {mirrorPassage,rejoinSphere,spherePassage} from './despise-trail.js';
import {sphereReturn} from './despise-return.js';
import {westonQuests,westonArrival,royalArrival} from './journal-weston.js';
import {britainQuests,pattersonArrival} from './journal-britain.js';
import {theatreQuest} from './journal-theatre.js';
import {yewFlags,yewQuests,hermitArrival} from './journal-yew.js';
import {monumentFlags,monumentQuest,sawmillFlags,sawmillQuests} from './journal-minoc.js';
import {amuletFlags,vesperQuest,mineArrival} from './journal-vesper.js';
import {scholarsFlags,scholarsQuest} from './journal-scholars.js';
import {morzFlags,morzQuest} from './journal-morz.js';
import {rankinFlags,rankinQuest} from './journal-rankin.js';
import {terfinFlags,terfinQuest} from './journal-terfin.js';
import {statueFlags,statueQuest,rikyQuest} from './journal-hold.js';
import {jhelomFlags,jhelomQuests} from './journal-jhelom.js';
import {locketFlags,locketQuest} from './journal-locket.js';
import {denFlags,denQuests} from './journal-den.js';
import {sistersFlags,sistersQuest,sistersArrival,leaveMeadow} from './journal-sisters.js';
import {ambrosiaPassage} from './ambrosia-trail.js';
import {deceit,deceitApproach,deceitPassage} from './deceit-trail.js';
import {caveFlags,caveQuests,caveArrival} from './journal-caves.js';
import {honeyLead,honeyArrival} from './bee-cave.js';
import {formulaList,formulaArrival,mixingFormula} from './alchemy.js';
import {towerArrival} from './skara-actions.js';
import {lostForestItem,recoverForestItem} from './forest-items.js';
import {penumbraPlaque} from './signs.js';
import {inPenumbraRoom,coveredPedestals,blackrockLead,blackrockArrival} from './journal-blackrock.js';
import {insideCube,inRetreatCave,inAmbrosia,nearCube,cubeFireTraps} from './cube.js';
import {helmetReport} from './party-state.js';

// Prefer the actor's real position. The fallback is a public daytime
// destination from SCHEDULE.DAT, not the actor's bed or an assumed route.
// NPC numbers are the corresponding Black Gate conversation IDs minus 400h.
const post=(npc,role,x,y,name)=>[npc,role,{x,y,name}];
const headquarters=post(26,'Britain Fellowship',823,1328,'Fellowship headquarters');
const minocBranch=post(81,'Minoc Fellowship',1493,371,'Minoc Fellowship hall');
const king=post(23,'Lord British',936,1169,'Castle Britannia');
const miller=post(166,'Thurston',904,1718,'Paws mill');
const merchant=post(172,'Morfin',922,1815,'Paws slaughterhouse');
const shelter=post(167,'Shelter director',839,1729,'Paws shelter');
const monk=post(242,'Abbey monk',540,510,'Empath Abbey');
const emp=post(6,'Emp',1034,570,'Emp Village');
const saralek=post(98,'Saralek',1023,546,'Emp Village');
const salamon=post(101,'Salamon',1055,512,'Emp Village');
const woodcutter=post(116,'Woodcutter',480,718,'Woodcutter');
const alagner=post(246,'Alagner',2228,1894,'Alagner’s workshop');
// Ground outside the southern key-254 door (2185,1983), not the hidden book.
const storeroom={name:'Alagner’s storeroom',x:2184,y:1986};
const spine={name:'Serpent’s Spine',x:631,y:1046};
const nicodemus=post(102,'Nicodemus',375,466,'Nicodemus’s house');
const fellowshipIsland={name:'Fellowship island',x:1768,y:2928};
const denBranch=post(251,'Local Fellowship',1458,1943,'Buccaneer’s Den');
const gamesGuard=post(225,'Sintag',1513,1961,'House of Games');
const avatarIsle={name:'Isle of the Avatar',x:2720,y:2854};
const codex={name:'Shrine of the Codex',x:2720,y:2842};
const brion=post(248,'Brion',2872,1487,'Observatory');
const traveller=post(164,'Traveller',2848,1648,'The Friendly Knave');
const brother=post(249,'Brion’s brother',2703,1575,'Lycaeum');
const jillian=post(159,'Jillian',2679,1567,'Lycaeum');
const zorn=post(87,'Zorn',1456,470,'Minoc forge');
// The surface near the ruins. Jillian names the island, not the ore cave.
const ambrosia={name:'Ambrosia',x:2792,y:209};
const antiqueDealer=post(173,'Antique dealer',949,1768,'House of Items');
const penumbra={name:'Penumbra’s house',x:2728,y:1395};
const mage=[150,'Penumbra',penumbra];
const rudyom=post(74,'Rudyom',1638,1255,'Rudyom’s workshop');
const draxinusom=post(180,'Draxinusom',2068,2806,'Draxinusom in Terfin');
const sultan=post(191,'Sultan of Spektran',1834,2562,'Sultan of Spektran');
// The original entrance announcement, south of the first passage. Never
// reveal the generator's position on the surface map or inside the cave.
const tortured=post(247,'The Tortured One',298,1479,'The Tortured One');
const mordra=post(143,'Mistress Mordra',297,1623,'Mistress Mordra');
const trent=post(142,'Trent',233,1588,'Trent’s smithy');
const rowena=post(144,'Rowena',171,1380,'Rowena');
const horance=post(141,'Horance',168,1388,'Dark Tower');
const forsythe=post(147,'Mayor Forsythe',156,1387,'Dark Tower');
const well={name:'Well of Souls',x:167,y:1367};
// The eight answers checked by Forsythe. Visit the people in the
// tower together, then the smithy and the pier. Each can answer early.
const inquiries=[
  [0x19c,post(146,'Quenton',162,1384,'Dark Tower')],
  [0x19b,post(145,'Paulette',161,1391,'Dark Tower')],
  [0x19a,post(140,'Markham',173,1391,'Dark Tower')],
  [0x1a0,mordra],[0x1a1,post(247,'Caine',298,1479,'Caine’s laboratory')],
  [0x19e,trent],[0x19d,rowena],[0x199]
];
// The Wisp has no SCHEDULE.DAT shifts. NPC.DAT 256, shape 216h, calls 500.
const wisp=post(256,'Wisp',806,649,'Wisp in the forest');

// Each answer names the *next* stop. Black Gate USECODE 410, 41a, 451,
// 4a7/8d5, 478, 41a, 4d1, 4fa, 4b9, 4ca, 4fb. The last flag precedes
// the alternate answer in 4fb, so it cannot reveal a further destination.
const travellers=[
  [0x41,'Ask about the pair at Fellowship headquarters in Britain.',headquarters],
  [0x87,'Ask at the Fellowship branch in Minoc.',minocBranch],
  [0x105,'Ask at the Fellowship shelter in Paws.',shelter],
  [0x217,'Ask the mayor of Jhelom about the travellers.',post(120,'Mayor of Jhelom',504,2474,'Jhelom')],
  [0x16b,'Ask at headquarters about their return to Britain.',headquarters],
  [0x88,'Ask the mayor of Vesper about their visit.',post(209,'Mayor of Vesper',2165,1146,'Vesper')],
  [0x284,'Follow the lead to the Fellowship in Moonglow.',post(250,'Moonglow Fellowship',2776,1491,'Moonglow Fellowship hall')],
  [0x1ef,'Make inquiries at the Fellowship branch in Terfin.',post(185,'Terfin Fellowship',2150,2840,'Terfin Fellowship hall')],
  [0x243,'Ask at the Meditation Retreat near Serpent’s Hold.',post(202,'Retreat director',1768,2928,'Meditation Retreat')],
  [0x264,'Ask the Fellowship in Buccaneer’s Den about the pair.',denBranch]
];

export const questFlags=[
  0x5a,0x3c,0x48,0x3e,0x43,0x64,0x3f,0x5b,0x40,0x5d,0x63,0x44,0x45,0x42,0x3d,0x57,0x86,
  0xd1,0x6f,0x11f,0x10a,0x104,0x135,0x92,0x7b,0x7d,0x7e,0x67,0x68,0xcb,0x6a,0xde,
  ...yewFlags,...monumentFlags,...sawmillFlags,...amuletFlags,...scholarsFlags,...morzFlags,...rankinFlags,...terfinFlags,0x80,0x81,
  ...travellers.map(([flag])=>flag),0x2a8,
  0x8f,0x109,0x102,0x11e,0x8e,0x97,0x8d,0x91,
  0x100,0x138,0x154,0x132,0x130,0x12a,0x12b,0x131,0x158,0x155,0x156,
  0x150,0x133,0x17c,0x196,0x157,0x134,0x1d4,0x194,
  0x1b3,0x1bc,0x1aa,0x1a5,0x1cf,0x1a8,0x1c0,0x1bf,0x1d0,0x1af,
  0x1d3,0x1d2,0x00,0x01,0x02,0x07,0x03,0x04,0x12,0x08,0x05,0x13,0x211,0x12d,0x1f6,0x106,0x2c7,
  0x1f8,0x1df,0x1e2,0x65,0x1e0,0x23b,0x257,0x1e1,
  0x1dd,0x1ee,0x1ed,0x1f0,0x09,0x2e7,
  ...fireFlags,...errandFlags,...courtFlags,...jobFlags,
  0x21a,0x21d,0x216,0x21b,0x231,0x212,0x225,0x220,0x224,0x22a,0x22b,0x236,0x213,0x234,0x237,0x218,
  0xcd,0xcc,...statueFlags,...jhelomFlags,...locketFlags,...denFlags,...sistersFlags,...caveFlags,0x277,0x278,0x1ae,0x1a6,
  0x198,0x19f,0x1a2,0x1a3,0x1ab,...inquiries.map(([flag])=>flag)
];

function step(text,done,place,contact) {
  const target=typeof place==='string'?towns.find(t=>t.name===place):place;
  if(!target)return {text,done};
  const {x,y,name}=target;
  const result={text,done,point:{x,y,name}};
  if(contact&&!done)result.contact=contact;
  return result;
}

// Usecode 0334, event 3 checks item shapes by plaque quality. The mod
// accepts all rings for the third clue, even though it says gold.
const penumbraOfferings={
  7:'a hammer (ordinary, two-handed or juggernaut)',
  8:'a lockpick',
  9:'any ring (even one of protection or invisibility)',
  10:'a spindle of thread',
  11:'a gold coin, gold nugget or gold bar'
};

// The loaded scene can contain the bed and key while the party is still
// outside. Keep the compass on the approach until the threshold is crossed.
function penumbraArrival(step,{x,y,objects=[]}){
  if(inPenumbraRoom({x,y})){
    delete step.point;
    const woman=objects.find(o=>o.npc===150);
    if(woman?.asleep)step.localHint='Penumbra is asleep. Look around her room for a way to wake her.';
    else if(woman)step.contact=mage;
    return;
  }
  if(Math.abs(x-2728)>6||y<1391||y>1401)return;
  const door=objects.find(o=>o.door&&o.x===2729&&o.y===1391&&o.z===0);
  const plaque=objects.find(penumbraPlaque);
  if(door?.shape===270&&(!door.locked||door.matchingKey))
    step.approach={...step.point,z:0,range:0,focus:{id:door.id,x:2727.5,y:1391,height:1.4}};
  if(door&&!door.locked)step.localHint=door.shape===376?'Enter Penumbra’s house.':'Open the door with E.';
  else if(step.key)step.localHint='Use E on the door. Your party has the key.';
  else if(plaque)step.localHint=`Place ${penumbraOfferings[plaque.quality]} beside the plaque. `+(plaque.quality===9?
    'Unequip it first, then press R to choose it. You can take it back afterward.':
    'Press R to choose from the party’s packs, or use Place in inventory (I).');
  else if(objects.some(o=>o.shape===641&&o.frame===0&&o.x===2728&&o.y===1393&&o.z===0))
    step.localHint='Take the key with E where the plaque stood.';
}

function palaceArrival(step,{x,y,z,objects=[]}){
  if(x<1824||x>1842||y<2530||y>2582||z>2)return;
  if(y>2571){
    step.localHint='Approach the centre of the metal wall. The palace opens as you step forward.';
    return;
  }
  if(!step.vault)return;
  if(y>2550){
    step.localHint='Follow the middle aisle north past the throne. Approach the metal wall in the centre.';
    return;
  }
  if(y<2538){
    delete step.point;
    step.localHint='Aim at the stone pedestal and press E or R to take the Ethereal Ring.';
    return;
  }
  const door=objects.find(o=>o.door&&o.x===1833&&o.y===2538&&o.z===0);
  if(door?.shape===270&&(!door.locked||door.matchingKey))
    step.approach={...step.point,z:0,focus:{id:door.id,x:1831.5,y:2538,height:1.4}};
  if(door&&!door.locked)step.localHint='Enter the vault through the north door.';
  else if(step.key)step.localHint='Use E on the vault door. Your party has the key.';
  else if(objects.some(o=>o.body&&o.shape===762&&(o.frame&31)===20&&Math.abs(o.y-y)<14)){
    delete step.point;
    step.localHint='Search the fallen guardian with E. Check the bag for the vault key.';
  }else if(step.awake&&objects.some(o=>o.npc===261&&o.hostile)){
    delete step.point;
    step.localHint='Face the stone guardian. C for combat · Y to lock on · T to guard.';
  }else step.localHint='Look for the vault door at the north end of the gallery.';
}

// Each leaf of these double doors is a separate object. A single cast
// clears a way through. Don't keep suggesting a spell for the other leaf.
function deceitDoor(step,{x,y,z,objects=[]}){
  if(z!==0)return;
  for(const [left,row] of [[2743,1068],[2663,940],[2727,894]]){
    if(y<=row||y>row+4||x<left-3||x>left+4)continue;
    const pair=objects.filter(o=>o.door&&o.z===0&&o.y===row&&(o.x===left||o.x===left+4)&&o.w===4);
    if(pair.length===2&&pair.some(o=>o.magicLock)){
      step.magicDoor=pair.every(o=>o.magicLock);
      step.localHint=step.magicDoor?'Aim at one half and press U to cast Unlock Magic. N shows spell requirements.':
        'Open the unlocked half with E. One passage is enough.';
    }
  }
}

// The generator has a separate triangular floor on map 0 (U7CHUNKS
// terrain 18). Part of it lies north of the ordinary Deceit passages.
// Neither a nearby loaded chamber nor 0039 (companions waiting, also
// used elsewhere and never set when solo) proves that we entered.
function tetrahedronFloor({x,y,map}){
  const width=Math.floor((y-802)/2);
  return map===0&&y>=802&&y<=847&&x>=2664-width&&x<=2665+width;
}

function tetrahedronArrival(step,at){
  const {x,y,objects=[]}=at;
  if(at.wizardEye||at.vision)return;
  if(tetrahedronFloor(at)){
    delete step.point;
    // 03c8 routes only frame 2 to 0803. Wait for this scene's objects
    // after the move. The previous scene may be visible for one update.
    const core=objects.find(o=>o.shape===968&&o.frame===2&&o.x===2664&&o.y===831);
    if(!core){
      step.localHint='Explore the inside of the Tetrahedron.';
      return;
    }
    if(prismGuarded(core,at.actors??objects)){
      step.text='Defeat the ethereal creature inside the Tetrahedron.';
      if(at.weapon===0)step.localHint='Equip a magical or elemental weapon in inventory (I) to fight the ethereal creature.';
      else if(at.weather===3)step.localHint='Spells fail here. Fight the ethereal creature with a magical or elemental weapon.';
      else step.localHint=step.text+' C for combat · Y to lock on.';
    }else{
      step.text='Approach the enclosed prism inside the Tetrahedron.';
      step.localHint=step.text+' Press E to reach for it.';
    }
    if(!at.caveMarker)step.caveTurn={pause:step.localHint};
    return;
  }
  if(step.lostRing){
    if(inDeceit(at)&&!at.caveMarker)step.caveTurn={pause:step.text};
    return;
  }
  const inside=inDeceit(at);
  if(inside){
    delete step.point;
    const route=deceitPassage(at,'generator');
    if(route)step.caveTurn=route.caveTurn;
    deceitDoor(step,at);
    if(step.localHint)return;
    // 06a6 records discovery, even on an earlier visit. 06df checks
    // the Avatar's fingers only on crossing the two-tile boundary.
    if(step.discovered&&y>=880&&objects.some(o=>o.shape===244&&o.x===2743&&o.y===879)&&
        Math.max(Math.abs(x-2743),Math.abs(y-879))<=10){
      const crossed=Math.max(Math.abs(x-2743),Math.abs(y-879))<=2;
      if(!at.etherealRing)step.localHint='Equip the enchanted Ethereal Ring on the Avatar in inventory (I).';
      else step.localHint=crossed?'Step away from the Tetrahedron, then approach again with the ring on.':
        'Walk up to the Tetrahedron with the ring on. Your companions will wait outside.';
      if(step.caveTurn?.pause)step.caveTurn.pause=step.localHint;
      return;
    }
    if(route){
      step.localHint=route.localHint;
      return;
    }
  }
  if(step.point)deceitApproach(step,at);
  if(!at.etherealRing)step.localHint='Equip the enchanted Ethereal Ring on the Avatar before entering the Tetrahedron.';
  else if(inside)step.localHint='Find the Tetrahedron. Keep the ring on. Your companions will wait outside the generator.';
  else if(step.point&&!step.localHint)step.localHint='The ring is equipped. Find the Tetrahedron in Dungeon Deceit, north of Moonglow.';
}

function sphereArrival(step,at){
  const {map,x,y,z,objects=[]}=at;
  if(map!==0||at.wizardEye||at.vision)return;
  // 06d4 takes the Avatar to a separate chamber. 364 is anchored on
  // its southeast corner. Only the platform underfoot counts, since the
  // enclosed prize can be loaded even from the starting island.
  if(insideSphere(at)){
    const island=objects.find(o=>o.shape===364&&o.x>=x&&o.x<x+6&&o.y>=y&&o.y<y+6);
    if(island){
      delete step.point;
      const goal=island.x===602&&island.y===1258&&objects.some(
        o=>o.shape===968&&o.frame===0&&o.x===600&&o.y===1255);
      if(goal)step.localHint='Look down at the enclosed spherical prism and press E.';
      else if(objects.some(o=>o.shape===231))step.localHint=
        'Watch the lights after the yellow flash. Follow their pattern through the moongates.';
      else step.localHint='Look for a pattern among the moongates inside the Sphere.';
      if(!at.caveMarker)step.caveTurn={pause:step.localHint};
      return;
    }
  }
  if(inDespiseMirrors(at)&&z===0&&!at.ship){
    delete step.point;
    return Object.assign(step,mirrorPassage(at));
  }
  // The tower uses surface navigation. Its north doorway leads back
  // into the same side passage, much closer than the world-map pin.
  if(!at.dungeon&&!at.ship&&x>=672&&x<=703&&y>=1184&&y<=1215){
    step.point={name:'Despise · North passage',x:696,y:1181};
    step.approach={...step.point,z:0,range:0};
    step.localHint='Leave the mirror tower through the north door. Press P again inside Despise.';
    return;
  }
  if(!inDespise(at)){
    if(!at.dungeon&&z===0&&Math.abs(x-spine.x)<6&&Math.abs(y-spine.y)<8)
      step.localHint='Walk north through the cave mouth into Dungeon Despise.';
    return;
  }
  delete step.point;
  const passage=spherePassage(at,step.enchanted,step.prism);
  if(passage)return Object.assign(step,passage);
  const approach=Math.abs(x-535)<=6&&y>=1119&&y<=1138;
  if(at.caveMap&&!at.ship&&!at.caveMarker&&z===0&&!(approach&&y<=1126))
    return Object.assign(step,rejoinSphere(at.caveMap,at,step.enchanted));
  if(!step.enchanted){
    step.localHint='Find the Sphere in Dungeon Despise. J shows the passages you’ve explored.';
    return;
  }
  // 06cf checks the whole party on crossing the first gate. The
  // hourglass's own Use action (0347) only works after the rescue.
  if(approach&&y<1126)step.localHint='Continue north to the foot of the Sphere.';
  else if(approach&&objects.some(o=>o.shape===776&&o.x===537&&o.y===1126))
    step.localHint='Walk north through the red moongate. The hourglass works from your pack.';
  else step.localHint='Carry the enchanted hourglass through the Sphere’s moongate. J shows explored passages.';
}

const inCrater=({x,y,z})=>x>=2707&&x<=2732&&y>=368&&y<=396&&z<=2;
function ambrosiaArrival(step,at){
  if(at.ship)return;
  delete step.localHint;
  const {x,y,objects=[]}=at;
  if(at.dungeon){
    delete step.point;
    ambrosiaPassage(step,at,false);
  }else if(inCrater(at)){
    delete step.point;
    const distance=o=>Math.hypot(o.x-x,o.y-y);
    const ore=objects.filter(o=>o.shape===728&&o.movable&&!o.hidden&&!o.invisible&&inCrater(o))
      .sort((a,b)=>distance(a)-distance(b))[0];
    if(ore){
      step.point={name:'Caddellite',x:ore.x,y:ore.y};
      step.approach={...step.point,z:ore.z,range:2,focus:{id:ore.id,x:ore.x,y:ore.y,height:.2}};
      step.localHint='Press P to face a chunk of Caddellite and R to take it.';
    }
  }else if(step.pit||step.hydra||step.metHydra){
    // Keep the arch ahead of the party, even between the ruins and
    // the cave threshold. A repeat visit can already know the Hydra.
    const entering=x>=2806&&x<=2809&&y>=192&&y<=201;
    step.point={name:'Ambrosia Caverns',x:2807,y:entering&&y<199?192:199};
    step.localHint=entering?'Walk north through the ruined arch into Ambrosia Caverns.':
      'Press P to approach the ruined arch, then walk north.';
  }else{
    const fairy=(at.actors??objects).find(o=>o.actor&&o.npc===151&&!o.remains&&!o.body&&
      !o.hostile&&!o.asleep&&(o.hp??1)>0&&Math.hypot(x-o.x,y-o.y)<=24);
    if(fairy){
      step.point={name:'Kissme',x:fairy.x,y:fairy.y};
      step.contact=[151,'Kissme',step.point];
      step.localHint='Ask Kissme about her job, then Ambrosia and the lost isle.';
    }
  }
  if(step.localHint&&step.tally)step.localHint+=' '+step.tally;
  step.localHint??=step.gather||'Search Ambrosia for signs of the meteorites.';
}

// The actor's name here is the title learned from the lead, even if a
// formal introduction has not taken place yet. Keep the regional pin as
// fallback for an unavailable contact. Look up only the current objective.
export function guideToContact(quest,locate,at,tracked){
  const step=quest.steps.find(s=>!s.done);
  if(step?.carry==='ankh')return ankhArrival(step,at);
  if(quest.id==='sisters'){
    sistersArrival(step,at,locate);
    if(step?.caveTurn?.y<at?.y)deceitDoor(step,at);
    return;
  }
  if(quest.id==='cosmo'||quest.id==='garok')return caveArrival(step,at,locate);
  if(quest.id==='generators'&&step&&at&&deceitMeadow(at)&&!at.wizardEye&&!at.vision&&
      (step.tetrahedron||step.etherRestored||step.prism))return leaveMeadow(step);
  if(step?.etherRestored&&at&&inDeceit(at)&&!at.wizardEye&&!at.vision){
    // Keep the next objective on the world map. Prefer the recorded
    // trail to the south mouth, with turn guidance for partial notebooks.
    step.leaveDeceit=true;
    step.caveTurn=deceitPassage(at,'exit')?.caveTurn;
    step.localHint=at.caveMarker?.name==='Cave marker'?'Clear your marker in J to follow the exit route.':
      at.y===1103&&at.x>=2710&&at.x<=2713?'Walk south out of Dungeon Deceit.':
      step.caveTurn?.pause?step.caveTurn.pause:
      at.walkingRoute?'Follow the trail out of Deceit. Watch for traps.':
        'Press P to retrace your path out of Deceit. Watch for traps.';
    return;
  }
  if(step?.tower&&tracked===quest.id&&at?.map===0&&!at.dungeon&&!at.ship&&!at.wizardEye&&!at.vision)
    towerArrival(step,at);
  if(step?.formula&&tracked===quest.id&&at?.map===0&&!at.dungeon&&!at.ship&&!at.wizardEye&&!at.vision&&
    formulaArrival(step,at))return;
  if(step?.recover&&at&&!at.wizardEye&&!at.vision)return recoverForestItem(step,at);
  if(step?.honey&&at?.map===0&&!at.wizardEye&&!at.vision)honeyArrival(step,at);
  if(quest.id==='hermits'&&step&&at?.map===0&&!at.wizardEye&&!at.vision)hermitArrival(step,at);
  if(step&&quest.id==='patterson'&&tracked===quest.id&&at?.map===0&&!at.dungeon&&!at.ship&&!at.wizardEye&&!at.vision)
    pattersonArrival(step,at);
  if(step?.ceremony&&at?.map===0&&!at.dungeon&&!at.ship&&!at.wizardEye&&!at.vision&&
      Math.abs(at.x-823)<24&&Math.abs(at.y-1325)<24&&Number.isInteger(at.hour)){
    if(at.hour>=21&&at.hour<24){
      step.localHint='Speak to Batlin at the evening meeting.';
      step.contact=[26,'Batlin',step.point];
    }else step.localHint='The meeting starts at 21:00. Press K to feed the party or wait.';
  }
  if(step?.destard&&at?.map===0&&!at.wizardEye&&!at.vision&&destardArrival(step,at))return;
  if(step&&quest.id==='weston'&&tracked==='weston'&&at?.map===0&&!at.wizardEye&&!at.vision)westonArrival(step,at);
  if(step?.royalStore&&tracked===quest.id&&at?.map===0&&!at.wizardEye&&!at.vision)royalArrival(step,at);
  if(step?.fire&&at?.map===0&&!at.wizardEye&&!at.vision)return fireArrival(quest,step,at);
  if(step?.blackGate&&at?.map===0&&!at.wizardEye&&!at.vision){
    gateArrival(step,at);
    return denPassage(step,at);
  }
  if(step?.contact===denBranch&&at?.map===0&&!at.wizardEye&&!at.vision){
    step.denVoyage=true;
    if(inRetreatCave(at)){
      // Ian's lead about Elizabeth and Abraham shares this route with Hook.
      // Keep the tracked objective when adding the way out.
      step.leaveRetreat=true;
      step.localHint=at.y>=2859&&Math.abs(at.x-1783)<6?'Walk south through the cave mouth.':
        at.caveMarker?.name==='Cave marker'?'Clear your marker in J to follow the exit route.':
        at.walkingRoute?'Follow the trail back to the Meditation Retreat.':
          step.text+' Press P to retrace your steps out of the cave.';
      retreatPassage(step,at);
    }
  }
  if(step?.contact===gamesGuard&&at?.map===0&&!at.dungeon&&!at.wizardEye&&!at.vision&&
     !at.ship&&at.x>=1408&&at.x<1792&&at.y>=1792&&at.y<2048){
    // 04e1 answers the question at work (shop schedule 7). Avoid
    // following him home between the sleeping and eating shifts.
    const sintag=(at.actors??at.objects)?.find(o=>o.actor&&o.npc===225);
    const offDuty=sintag?.schedule!=null?sintag.schedule!==7:at.hour>=3&&at.hour<15;
    if(offDuty){
      step.point={...gamesGuard[2]};
      delete step.contact;
      step.localHint=at.hour>=3&&at.hour<15?
        'Sintag works from 15∶00 to 03∶00. Press K to wait or return later.':
        'Look for Sintag inside the House of Games when he takes his post.';
      return;
    }
  }
  if(step?.quarters&&at&&!at.wizardEye&&!at.vision&&inDenCaves(at)){
    delete step.point;
    const nearChest=at.x>=1473&&at.x<=1480&&at.y>=2017&&at.y<=2026;
    const chest=nearChest&&at.objects?.find(o=>[522,800].includes(o.shape)&&o.x===1474&&o.y===2018);
    step.localHint=chest?.locked?(step.picks?
      'Aim at the chest and press U to try a lockpick.':
      'You need a lockpick. Search the adjoining room for supplies.'):
      chest?'Search the chest for the key and two scrolls. Space takes all three.':
      'Search the catacombs for Hook’s quarters. J shows the passages you have explored.';
    return denPassage(step,at);
  }
  if(step?.tetrahedron&&at)return tetrahedronArrival(step,at);
  if(step?.cube&&at?.map===0&&!at.wizardEye&&!at.vision){
    if(step.search&&inDespise(at))return sphereReturn(step,at);
    if(inRetreatCave(at)&&step.contact?.[0]===248){
      step.leaveRetreat=true;
      step.localHint=at.y>=2859&&Math.abs(at.x-1783)<6?'Walk south through the cave mouth.':
        at.caveMarker?.name==='Cave marker'?'Clear your marker in J to follow the exit route.':
        at.walkingRoute?'Follow the trail back to the Meditation Retreat.':
          'Ask Brion about Caddellite. Press P to retrace your steps to the exit.';
    }
    if(inAmbrosia(at)&&step.contact?.[0]===87&&!at.ship){
      const errand='Bring the Caddellite to Zorn in Minoc. ';
      if(at.dungeon){
        step.leaveAmbrosia=true;
        ambrosiaPassage(step,at,true);
        step.localHint=errand+(step.localHint??'Follow the trail back to the ruined arch.');
      }else if(inCrater(at)){
        delete step.contact;
        step.point={name:'Ambrosia Caverns',x:2711,y:368};
        step.localHint=errand+'Leave the crater through the passage to the north.';
        return;
      }
    }
    if(insideCube(at)){
      delete step.point;
      const core=at.x>=1851&&at.x<=1859&&at.y>=2811&&at.y<=2819&&
        at.objects?.some(o=>o.shape===968&&o.frame===1&&o.x===1855&&o.y===2815);
      const fire=cubeFireTraps.find(([x,y])=>y===2810?x===at.x&&Math.abs(at.y-y+.5)<4:
        y===at.y&&Math.abs(at.x-x+.5)<4);
      step.localHint=core?'Use E on the enclosed cube-shaped prism.':
        fire?.[1]===2810?'The last grate is a dead end. Turn back as soon as the bridge changes.':
        fire&&at.difficulty<2?'Glowing grates erupt in flame. Sprint and jump from the edge with Shift + W + Space.':
        fire?'Watch for glowing grates. Keep moving through the flames.':
        'Find the small Cube. Watch for bridges opening behind you at dead ends. J shows your trail.';
      if(!at.caveMarker&&(core||fire))step.caveTurn={pause:step.localHint};
      return;
    }
    if(step.point?.name===ambrosia.name&&inAmbrosia(at)&&(at.dungeon||at.z<=2))return ambrosiaArrival(step,at);
    if(inRetreatCave(at)&&!step.prism){
      if(step.point?.name===fellowshipIsland.name){
        delete step.point;
        step.localHint=step.protected?'Wear the helmets and find the Cube. J shows explored passages.':
          'Search the dungeon for the last generator. J shows explored passages.';
      }
      if(nearCube(at)){
        if(step.protected)step.localHint='The whole party is protected. Walk to the southern face of the Cube.';
        else if(step.localHint&&step.fit)step.localHint='Stop before the noise. '+step.localHint;
        else if(step.noise)step.localHint='Step back from the noise. '+step.text;
        else if(step.search)step.localHint='Approach the last generator carefully.';
        else if(!step.leaveRetreat)step.localHint='Keep back from the Cube’s noise. '+step.text;
      }
    }
    if(inRetreatCave(at))retreatPassage(step,at);
    if(inRetreatCave(at)&&!at.caveMarker&&!step.caveTurn&&(step.noise||step.fit))
      step.caveTurn={pause:step.localHint||step.text};
  }
  if(step?.prism&&at){
    if(!step.cube&&!step.tetrahedral&&inDespise(at)&&!at.wizardEye&&!at.vision&&!at.ship&&!at.caveMarker){
      const gem=at.objects?.find(o=>o.shape===981&&o.frame===0&&!o.actor);
      if(gem&&Math.max(Math.abs(at.x-gem.x),Math.abs(at.y-gem.y))<=3){
        step.localHint='Take the spherical prism from the ground with R.';
        step.caveTurn={pause:step.localHint,focus:{id:gem.id,x:gem.x,y:gem.y,height:gem.z*.5+.2}};
      }else if(gem&&at.caveMap?.connects(at,gem)){
        step.caveTurn={x:gem.x,y:gem.y,range:2,rejoin:true};
      }else sphereArrival(step,at);
    }
    if(step.tetrahedral&&!at.wizardEye&&!at.vision){
      if(step.point?.name===deceit.name)deceitApproach(step,at);
      const route=deceitPassage(at,'prism');
      if(route)Object.assign(step,route);
    }
    const here=inDeceit(at)?deceit:inDespise(at)?spine:inRetreatCave(at)?fellowshipIsland:null;
    if(here&&!at.wizardEye&&!at.vision){
      if(step.point?.name===here.name)delete step.point;
      step.localHint??=step.text;
    }
    return;
  }
  if(step?.shrine&&at&&inDespise(at)&&!at.caveMarker&&!at.wizardEye&&!at.vision&&!at.ship&&at.canUseOrb){
    // Once the Sphere repels the party, P must not explore the loop
    // around the gate while the journal is pointing to the Time Lord.
    step.caveTurn={face:-Math.PI/4,pause:'Use the Orb to reach the Time Lord. Press O, then P to aim northwest and E to open the gate.'};
    return;
  }
  if(step?.shrine&&at&&atSpirituality(at)){
    step.localHint=step.fixMagic?'P aims at the time barrier. Ask the Time Lord how to fix magic.':
      'Face the figure above the altar with P. Press E to speak through the time barrier.';
    return;
  }
  if(step?.point?.name===penumbra.name&&at&&atSpirituality(at)){
    delete step.point;
    step.localHint='Walk through the blue gate to the north. Find Penumbra in Moonglow.';
    return;
  }
  if(step?.contact===nicodemus&&at&&atSpirituality(at)){
    delete step.point;
    step.localHint='Walk north through the blue gate to Moonglow. On open ground, use the Orb east for Yew.';
    return;
  }
  if(step?.visitHouse&&at?.map===0&&!at.dungeon)penumbraArrival(step,at);
  if((step?.vault||step?.contact===sultan)&&at?.map===0&&!at.dungeon)palaceArrival(step,at);
  if(step?.gatherStones||step?.placeStones)blackrockArrival(step,at);
  if(step?.contact===nicodemus&&step.magicDoor&&at?.z===0&&!at.dungeon&&
      (at.x>=383&&Math.abs(at.y-457)<6||at.y>=479&&Math.abs(at.x-377)<6))
    step.localHint='Cast Unlock Magic on a door to Nicodemus’s house. N shows spell requirements.';
  if(step?.point?.name===spine.name&&at)return sphereArrival(step,at);
  if(step?.point?.name===fellowshipIsland.name&&at?.map===0&&!at.wizardEye&&!at.vision&&!at.dungeon&&
      at.x>=1712&&at.x<=1832&&at.y>=2864&&at.y<=2992&&at.z<=2){
    // Ian's warning identifies the cave behind the hall. Do not suggest
    // its exact position just because the carpet touched down nearby.
    if(step.knownRetreat&&!at.ship)step.point={name:'Retreat Cave',x:1783,y:2872};
    else delete step.point;
    step.localHint=at.x>=1782&&at.x<=1785&&at.y<=2875?'Walk north through the cave mouth.':
      step.point?'Press P to follow the path behind the Meditation Retreat.':
      'Look for the cave behind the Meditation Retreat.';
    return;
  }
  // The entrance is the limit of the directions the sage gave. Inside
  // the maze the compass shouldn't steer you back out or reveal the shelf.
  if(step?.point?.name===storeroom.name&&at?.map===0&&!at.dungeon&&
      at.x>2176&&at.x<2223&&at.y>1936&&at.y<1983){
    delete step.point;
    step.localHint=at.y<1953&&at.z<6?
      'Search the loft. G moves furniture. Jump forward with W + Space.':
      'Search Alagner’s storeroom for his notebook.';
    return;
  }
  if(!step?.contact)return;
  const [npc,name,fallback]=step.contact;
  const pos=locate(npc);
  const x=pos%4096,y=Math.floor(pos/4096);
  if(Number.isInteger(pos)&&pos>=0&&x<3072&&y<3072)step.point={name,x,y};
  else if(fallback)step.point={...fallback};
  if(quest.id==='vesper')mineArrival(step,at);
}

// Both journal entries should follow the same lead in Skara Brae. Caine
// (4f7) requires his own agreement even if the Liche is already gone.
function alagnerQuestion(has,heard,nearby,packOf){
  const visit=(text,actor)=>step(text,false,actor[2],actor);
  if(has(0x196))return step('Learn the Tortured One’s answer about life and death.',true);
  if(!has(0x1bc)){
    // A learned spell can be short of mana or reagents. An active cast
    // also lets the party speak to spirits without carrying the book.
    const spell=!has(0x1b3)&&packOf?.seance;
    if(spell&&!spell.learned){
      if(!spell.book){
        if(!packOf.royalGift)return {...visit('Ask Lord British about equipment to get a spellbook for Seance.',king),seance:true};
        return {...step('Get a spellbook from the castle storeroom before buying Seance.',false,'Castle Britannia'),
          royalStore:true,study:!partyHas(packOf,641,29,236),seance:true};
      }
      return {...visit('Buy Seance from Rudyom in Cove. Look under Fourth Circle.',rudyom),seance:true};
    }
    // 4f6:025b grants the question. The directions are optional (0287).
    if(heard(246,'Seek him out in Skara Brae.'))return {...visit(
      'Use Seance in Skara Brae. Ask the Tortured One his name, then ask about life and death.',tortured),seance:true};
    return {...step('Seek the Tortured One and ask about life and death.',false),witness:247};
  }
  if(has(0x1aa))return visit('The Liche is gone. Return to the Tortured One and ask about life and death.',tortured);
  // 0x133 marks the mixing complete while the new formula is still
  // underneath the nozzle. A carried vial no longer appears on the floor.
  if(has(0x1d0)&&mixingFormula(nearby))
    return step('Wait for the vial under the nozzle to fill.',false,{name:'Caine’s formula',x:298,y:1478});
  if(has(0x1d0)&&nearby.some(o=>o.shape===754&&o.frame===5&&o.x===298&&o.y===1478&&o.z===0))
    return step('Take the filled vial from beneath the nozzle with R.',false,{name:'Caine’s formula',x:298,y:1478});
  if(has(0x1a5)&&!has(0x1a8)){
    // 8ef takes a single bar from the party and queues 617. The smith
    // can still be at his anvil for several seconds after the handoff.
    if(has(0x1cf))return visit('Wait for Trent to finish the Soul Cage.',trent);
    if(partyHas(packOf,264))return visit('Bring the iron bar to Trent and ask “What next?”',trent);
    if(heard(142,'Several can be found in the town cemetery')){
      // Keep the destination name stable as the cemetery enters view.
      // Switching names mid-walk would cancel the active route.
      const distance=o=>Math.hypot(o.x-273,o.y-1651);
      const iron=nearby.filter(o=>o.shape===264&&distance(o)<28).sort((a,b)=>distance(a)-distance(b))[0];
      return step('Take one iron bar from the town cemetery with R.',false,
        {name:'Town cemetery',x:iron?.x??273,y:iron?.y??1651});
    }
    return visit('Ask Trent what he needs to finish the Soul Cage.',trent);
  }
  // 48f and 8c0 can both direct the Avatar to the alchemist. The
  // ingredient list and the instructions are separate conversations.
  if(has(0x1c0)&&!has(0x1d0)){
    if(!heard(143,'The ingredients necessary'))return visit(
      'Ask Mistress Mordra for the ingredients of the formula.',mordra);
    const instructions=has(0x1bf)&&heard(247,'First thou wilt need the three potions.');
    const formula=formulaList(instructions,(shape,frame)=>partyHas(packOf,shape,frame),nearby);
    const next=instructions?step('At Caine’s apparatus, use E to fit the three potions beneath the tubes and the empty vial under the nozzle. Light the burner.',
      false,{name:'Caine’s apparatus',x:297,y:1482}):
      visit('Ask Caine how to prepare the formula against the Liche.',tortured);
    return {...next,formula};
  }
  if(has(0x1a8)){
    const cage=nearby.find(o=>o.shape===747&&o.frame===1);
    if(cage)return step('Take the finished Soul Cage with R.',false,{name:'Soul Cage',x:cage.x,y:cage.y});
    // Script 617 sets the flag before Trent finishes his walk. Keep the
    // destination here until the frame changes and his last line plays.
    if(has(0x1cf)&&nearby.some(o=>o.shape===747&&o.frame===2)&&
        nearby.some(o=>o.npc===142&&o.schedule===29))
      return visit('Wait for Trent to finish the Soul Cage.',trent);
    if(!heard(143,'The Soul Cage must be empowered'))return visit(
      'Tell Mistress Mordra the Soul Cage is ready and ask how to use it.',mordra);
    if(!has(0x1d0))return visit('Ask Mistress Mordra about the formula for the Liche.',mordra);
    if(has(0x1af))return {...step('Pour the formula on the Liche inside the Soul Cage.',false),tower:'pour'};
    if(partyHas(packOf,747,0))
      return {...step('At midnight, use the empowered Soul Cage on the sleeping Liche.',false,
        {name:'Dark Tower',x:169,y:1395}),tower:'sleep'};
    return step('Use the Soul Cage on the Well of Souls in the Dark Tower. Save the empowered cage for midnight.',false,well);
  }
  if(heard(144,'She takes a ring from her slender finger')){
    const ring=nearby.find(o=>o.shape===295&&o.quality===0);
    if(ring)return step('Pick up Rowena’s wedding ring with R.',false,{name:'Wedding ring',x:ring.x,y:ring.y});
    return visit('Bring Rowena’s ring to Trent.',trent);
  }
  if(heard(142,'I gave her a music box for our wedding')){
    const box=nearby.find(o=>o.shape===752);
    if(box)return step('Take the music box Trent gave Rowena with R.',false,{name:'Music box',x:box.x,y:box.y});
    return visit('Play Trent’s music box near Rowena while Seance is active.',rowena);
  }
  if(has(0x1d0))return visit('Ask the town smith about the iron cage and his wife.',post(142,'Town smith',233,1588,'Smithy'));
  return visit('Ask Mistress Mordra about her job and the townspeople’s lives. Ask about Caine.',mordra);
}

function wellSteps(has,pack){
  const visit=(text,who)=>step(text,false,who[2],who);
  if(has(0x1a3))return [step('Free the spirits trapped in the Well.',true),
    step('Return to Horance after the spirits are released.',has(0x1ab),horance[2],horance)];
  // 0493 clears the commission when Forsythe joins. A full party
  // can finish all eight inquiries without taking him along.
  if(pack?.party?.has(147))return [step(
    'Bring Forsythe to the Well of Souls. Speak to him at the Well.',false,well)];
  if(!has(0x198)&&!has(0x1a2))return [
    visit('Tell Horance that Rowena and Trent are together.',horance)];
  if(!has(0x19f)&&!has(0x1a2))return [
    visit('Ask Mayor Forsythe about the sacrifice.',forsythe)];
  const full=pack?.members?.length>=8;
  const steps=inquiries.map(([flag,who])=>step(
    'Ask '+(who?.[1]??'the Ferryman')+' about the sacrifice.',has(flag),
    who?.[2]??{name:'The Ferryman',x:447,y:1624},who));
  if(steps.every(s=>s.done))steps.push(visit(full?
    'Make room in the party and speak to Mayor Forsythe again.':
    'Return to Mayor Forsythe and ask about the sacrifice again.',forsythe));
  return steps;
}

// Only carried contents count, never the container currently being looted.
function partyHas(packOf,shape,frame=-1,quality=-1){
  if(!packOf)return false;
  if(packOf.has)return packOf.has(shape,frame,quality);
  const matches=o=>o.shape===shape&&(frame<0||o.frame===frame)&&(quality<0||o.quality===quality);
  const contains=items=>items?.some(item=>matches(item)||contains(item.contents));
  const avatar=packOf(0);
  return contains(avatar?.items)||avatar?.party?.some(({id})=>id!==0&&contains(packOf(id)?.items));
}

export const pedestalDirections='pedestals at the north, south, east, and west';

function shieldPenumbra(has,heard,packOf,nearby){
  const placed=coveredPedestals(nearby)??packOf?.blackrock?.placed??null;
  if(placed===4||placed===null&&has(0x1e2))return null;
  // 0496:0230 follows even a wrong answer or refusal. She describes
  // the pedestals separately, on the next visit's blackrock topic.
  const instructions=heard(150,pedestalDirections);
  const count=packOf?.count?.(914);
  let lead;
  if(!instructions)lead={...step('Ask Penumbra about the four pieces of blackrock she needs.',false,penumbra,mage),shield:true};
  else if(count!=null&&count+(placed??0)>=4)
    lead={...step('Aim at each of Penumbra’s four pedestals and press E to place blackrock.',false,penumbra),placeStones:true};
  else lead=blackrockLead(packOf?.blackrock);
  // The tracker compares objective text to announce quests. Keep live
  // counts separate so moving each stone doesn't trigger another alert.
  const counts=[];
  if(count!=null)counts.push(count+' carried');
  if(instructions&&placed!=null)counts.push(placed+'/4 placed');
  if(counts.length){
    lead.progress=' '+counts.join(' · ');
    lead.localHint=lead.text+lead.progress;
  }
  return lead;
}

function ringLead(has,heard,packOf){
  // 0496:02f2 records the replacement. Losing the new ring does
  // not reset the flag and the mage cannot re-enchant a second ring.
  if(has(0x1e1)){
    const discovered=has(0);
    if(!partyHas(packOf,759,1))return {...step('Recover the enchanted Ethereal Ring.',false),tetrahedron:true,lostRing:true};
    const known=heard(150,'Try Dungeon Deceit.');
    const where=known?' in Dungeon Deceit':
      heard(150,'a large object in a dungeon north of here')?' north of Moonglow':'';
    return {...step('Wear the enchanted Ethereal Ring and enter the Tetrahedron'+where+' alone.',false,known?deceit:null),
      tetrahedron:true,discovered};
  }
  if(partyHas(packOf,759,0))return step('Bring the Ethereal Ring to Penumbra for enchantment.',false,penumbra,mage);
  // 04b4:0119 grants the actual topic in 04bf. The sale alone is
  // insufficient and doesn't establish the location of the ring.
  if(has(0x23b)){
    if(heard(191,'It is in my vault.'))return {
      ...step('Recover the Ethereal Ring from the Sultan’s vault on Spektran.',false,
        {name:'Spektran vault',x:1832,y:2538}),
      vault:true,awake:has(0x257),key:partyHas(packOf,641,-1,252)
    };
    return step('Ask the Sultan of Spektran about the Ethereal Ring.',false,sultan[2],sultan);
  }
  // The ring is not in Draxinusom’s initial list. Each answer opens a
  // new topic. Don't infer the sale just because he mentioned the move.
  const ask=text=>step(text,false,draxinusom[2],draxinusom);
  if(heard(180,'sold most to the Sultan of Spektran'))return ask('Ask Draxinusom about the Sultan of Spektran.');
  if(heard(180,'regret selling my Ethereal Ring'))return ask('Ask Draxinusom about selling the Ethereal Ring.');
  if(heard(180,'give up many much when we moved'))return ask('Ask Draxinusom what he had to give up when he moved.');
  if(heard(180,'the shrines here in Terfin'))return ask('Ask Draxinusom about Terfin.');
  if(heard(150,'find him on the island of Terfin')){
    if(heard(180,'to those in The Fellowship'))return ask('Ask Draxinusom in Terfin about the Fellowship.');
    return ask('Find Draxinusom in Terfin. Ask about his job to learn what became of the Ethereal Ring.');
  }
  return step('Ask Penumbra where to find Draxinusom, the last known owner of the Ethereal Ring.',false,penumbra,mage);
}

function etherLead(has,heard,packOf,nearby){
  if(has(0x03))return step('Restore the ether.',true);
  if(has(0x1e0)||has(0x1e1))return ringLead(has,heard,packOf);
  if(!has(0x1f8)){
    const text=has(0x07)?'Ask Penumbra in Moonglow about the Tetrahedron’s defenses.':
      'Find Penumbra in Moonglow and ask how to repair the ether.';
    return {...step(text,false,penumbra),visitHouse:true,key:partyHas(packOf,641,-1,237)};
  }
  if(has(0x1df)){
    const shield=shieldPenumbra(has,heard,packOf,nearby);
    if(shield)return shield;
  }
  // 0496 offers "ring" immediately if it was acquired before her
  // directions, without setting 1e0 or requiring the detour to Terfin.
  if(heard(150,'The ethereal ring must be enchanted.'))
    return partyHas(packOf,759,0)?step('Ask Penumbra to enchant the Ethereal Ring.',false,penumbra,mage):
      step('Recover the Ethereal Ring and bring it to Penumbra.',false);
  if(heard(150,'a large object shaped like a tetrahedron')||heard(150,'a large object in a dungeon north of here'))
    return step('Ask Penumbra about the ether, then the Tetrahedron.',false,penumbra,mage);
  if(!has(0x1df)&&!has(0x1e2)&&heard(150,'find a way to protect me'))
    return step('Ask Penumbra about the ether and how to protect her.',false,penumbra,mage);
  return step('Ask Penumbra about the ether.',false,penumbra,mage);
}

// 0803 leaves the transformed object on the floor. 0621:0517 specifically
// checks for 981/2 across the party before warning that it was left behind.
// Neither a destroyed generator nor another prism counts as possession.
function tetrahedronPrism(has,heard,packOf,nearby){
  if(!has(0x03)||!packOf)return;
  if(partyHas(packOf,981,2)||mountedPrism(nearby,2))return step('Recovered the tetrahedral prism.',true);
  if(has(0x04))return;
  const loose=nearby.find(o=>o.shape===981&&o.frame===2&&!o.actor);
  // No permanent pickup flag exists. A later enchantment is still
  // valid if the prism was put away. Don't displace that new lead.
  if(!loose&&(!has(0)||has(0x12d)))return;
  const place=loose?{x:loose.x,y:loose.y,name:'Tetrahedral prism'}:heard(150,'Try Dungeon Deceit.')?deceit:null;
  const lead={...step('Recover the tetrahedral prism.',false,place),prism:true,tetrahedral:true};
  if(loose)lead.localHint='Take the tetrahedral prism from the ground with R.';
  return lead;
}

// 0269 gives the name first and the location only on request. The
// purchase in 04ad leaves the original object on the dealer's table.
// 0466 replaces frame 0 with 1, which 06cf checks across the party.
function sphereLead(has,heard,packOf,nearby){
  const visit=(text,actor)=>step(text,false,actor[2],actor);
  if(has(0x04))return step('Overcome the Sphere’s defense and free the Time Lord.',true);
  if(partyHas(packOf,839,1))return {...step(
    'Take the enchanted hourglass back to the Sphere in Dungeon Despise.',false,spine),enchanted:true};
  if(has(0x12d))return recoverHourglass(nearby);
  const plain=partyHas(packOf,839,0);
  // The refusal in 0466 and the "fix magic" answer in 0269 do not
  // set flag 07. That flag belongs to the later ethereal defense.
  if(plain&&!has(0x03)&&heard(102,'Repair the blinking ether'))
    return {...step('Use the Orb northwest. Ask the Time Lord how to fix magic.',false),shrine:true,fixMagic:true};
  if(has(0x211)&&!plain){
    const glass=nearby.find(o=>o.shape===839&&o.frame===0&&!o.actor);
    if(glass)return step('Take the hourglass you paid for with R.',false,{name:'Hourglass',x:glass.x,y:glass.y});
    return step('Collect the hourglass you paid for at the House of Items in Paws.',false,antiqueDealer[2]);
  }
  if(!plain&&(heard(102,'antique dealer in Britain. Or Paws.')||heard(102,'antique dealer in Paws.')))
    return visit('Ask the antique dealer in Paws about the hourglass. The shop opens at noon.',antiqueDealer);
  if(heard(284,'west of the forest of Yew.')||heard(102,'Mine old hourglass')||heard(102,'antique dealer')||
      plain&&heard(102,'Repair the blinking ether')){
    const lead=visit(plain?'Ask Nicodemus to enchant the hourglass.':
      'Ask Nicodemus about the hourglass. He lives west of the forest of Yew.',nicodemus);
    const outer=nearby.filter(o=>o.door&&o.z===0&&
      (o.x===383&&o.y===457||o.x===377&&o.y===479));
    if(outer.length&&outer.every(o=>o.magicLock))lead.magicDoor=true;
    return lead;
  }
  return {...step('Ask the Time Lord about Nicodemus and his hourglass. Use the Orb northwest to return.',false),shrine:true};
}

function recoverHourglass(nearby){
  const glass=nearby.find(o=>o.shape===839&&o.frame===1&&!o.actor);
  if(glass)return step('Take the enchanted hourglass with R.',false,
    {name:'Enchanted hourglass',x:glass.x,y:glass.y});
  return step('Recover the enchanted hourglass.',false);
}

// 0805 turns the enclosed prize into 981/0 at the outside landing.
// 061b calls the Time Lord on a timer, independent of the pickup.
// Follow 0621:04aa's exact party check even after hearing his message.
function sphericalPrism(has,packOf,nearby){
  if(!packOf)return;
  if(partyHas(packOf,981,0)||mountedPrism(nearby,0))return step('Recovered the spherical prism.',true);
  const loose=nearby.find(o=>o.shape===981&&o.frame===0&&!o.actor);
  if(!loose&&(!has(0x01)||has(0x05)||has(0x08)))return;
  const place=loose?{name:'Spherical prism',x:loose.x,y:loose.y}:spine;
  const lead={...step('Recover the spherical prism where you freed the Time Lord in Dungeon Despise.',false,place),prism:true};
  if(loose)lead.localHint='Take the spherical prism from the ground with R.';
  return lead;
}

// 0269:004c follows the complete rescue speech. The discovery egg 06a8
// adds "noise", but only the subsequent answer tells us about Brion.
function cubeLead(has,heard,packOf,nearby){
  if(has(0x05))return step('Destroy the last generator.',true);
  // 06cc tests the actual head slot of every party member, not possession
  // of a helmet, party proximity, or having paid a visit to Zorn.
  const party=packOf?.members,total=party?.length;
  const hats=packOf?.count?.(638)??0,ore=packOf?.count?.(728)??0;
  if(total&&party.every(p=>p.headgear===638))
    return {...step('Return to the Fellowship island with everyone wearing a Caddellite helmet.',false,fellowshipIsland),protected:true};
  if(total&&hats>=total)return {...step('Equip a Caddellite helmet on every party member.',false),
    fit:true,localHint:helmetReport(party)+'. Open Party (K) and choose Equip party (E).'};
  if(has(0x08)){
    const ask=(text,actor)=>step(text,false,actor[2],actor);
    // 04f8:019b adds "helmet" only for this conversation. Its answer
    // unlocks the North East sea topic in 04f9 and 049f.
    if(has(0x1f6)||has(0x106)){
      // 0457:01e8 counts the whole party again and takes *all* chunks
      // on success, even if some members already have helmets.
      if(total&&ore>=total)return ask('Bring the Caddellite to Zorn in Minoc. Ask about Caddellite, then a helmet.',zorn);
      if(heard(159,'called Ambrosia')||heard(151,'Ambrosia')||heard(87,'island of Ambrosia')){
        const lead=step('Look for Caddellite on Ambrosia in the North East sea.',false,ambrosia);
        lead.metHydra=has(0x2c7);
        lead.hydra=!lead.metHydra&&heard(151,'protective of their Caddellite');
        lead.pit=!lead.metHydra&&heard(151,'pit where the hydra sits');
        if(total){
          lead.gather='Gather Caddellite for Zorn. '+ore+' / '+total+' chunks for the party.';
          if(ore)lead.tally=ore+' / '+total+' chunks.';
          if(ore||hats)lead.localHint=lead.gather+' Search Ambrosia in the North East sea.';
        }
        return lead;
      }
      if(heard(249,'speak with Jillian'))return ask('Ask Jillian about her job, then the North East sea.',jillian);
      return ask('Ask Brion’s brother at the Lycaeum about the North East sea.',brother);
    }
    if(heard(248,'it only comes from meteorites'))return ask(
      'Ask Brion about Caddellite, then about a helmet.',brion);
    return ask('Ask Brion at the Observatory about Caddellite for helmets against the Cube’s noise.',brion);
  }
  if(has(0x02)){
    if(packOf&&!partyHas(packOf,839,1))return recoverHourglass(nearby);
    return {...step('Use the enchanted hourglass (Shift + O). Ask the Time Lord about the noise.',false),noise:true};
  }
  return {...step('Search for the last generator in a dungeon on the Fellowship island east of Serpent’s Hold.',false,fellowshipIsland),search:true};
}

// A previous answer from Danag can outlast the party's possession of the Cube.
function askWithCube(carryingCube,text,done=false){
  if(!done&&!carryingCube)return step('Recover the cube-shaped prism before questioning the Fellowship.',false);
  return step(text,done,denBranch[2],denBranch);
}

// No read flags in 031d for Hook's papers. Possession is enough to
// suggest reading them, never to attribute the contents to the player.
function blackGateLead(has,heard,packOf,clues){
  const {key,orders,readOrders,complex,danag,carryingCube}=clues;
  const threshold=has(9),advice=has(0x12);
  const island=readOrders||danag||complex||heard(16,'being built on the Isle of the Avatar');
  if(!threshold&&!island&&!orders)return [];
  const steps=[];
  if(!island&&!threshold)return [step('Read the Crown Jewel sailing orders in your inventory (I).',false)];
  if(readOrders)steps.push(step('The Crown Jewel’s orders name the Isle of the Avatar.',true));
  if(complex)steps.push(step('Danag named the Shrine of the Codex and a locked barrier.',true));
  if(danag&&!key&&!threshold&&!complex)return [...steps,askWithCube(carryingCube,
    'With the Cube, ask the local Fellowship about the secret complex on the Isle of the Avatar.')];
  if(!key&&!threshold&&complex){
    if(!heard(251,'Hook probably keeps his key'))return [...steps,askWithCube(carryingCube,
      'With the Cube, ask the local Fellowship about the complex and its key.')];
    return [...steps,{...step('Find the key in Hook’s quarters behind the House of Games.',false,
      {name:'Gaming room door',x:1512,y:1965}),quarters:true,picks:partyHas(packOf,627)}];
  }
  const wand=partyHas(packOf,771);
  const known=packOf?.read?.(642,-1,3)||heard(74,'that wand-like thing')||heard(74,'damned transmuter');
  const blackGate={blackGate:true,threshold,advice,wand,key,
    prisms:threshold&&[0,1,2].map(i=>partyHas(packOf,981,i)),virtue:has(0x2e7),
    clue:packOf?.read?.(797,-1,41),scroll:partyHas(packOf,797,-1,41),
    innerKey:partyHas(packOf,641,-1,226),northKey:partyHas(packOf,641,-1,227),
    wellKey:partyHas(packOf,641,-1,60),juggernautKey:partyHas(packOf,641,-1,61)};
  // 0269:003b specifically names the workshop, not a required bargain
  // with its owner. The notebook (0282, quality 3) identifies the device.
  if(advice&&packOf&&!threshold){
    if(!wand){
      steps.push({...step(known?'Find Rudyom’s blackrock transmuter in his workshop in Cove.':
        'The Time Lord spoke of a device that can destroy blackrock. Search Rudyom’s workshop in Cove.',
        false,rudyom[2]),...blackGate,workshop:true,experiments:has(0x65)});
      return steps;
    }
    steps.push(step(known?'The party has Rudyom’s blackrock transmuter.':'The party has the wand for destroying blackrock.',true));
  }
  if(blackGate.clue)steps.push(step('The scroll by the underground lake links the thrones of Change and Virtue.',true));
  const lead=threshold?'Return to the Black Gate and decide its fate.':
    complex?'Take the key to the Shrine of the Codex on the Isle of the Avatar.':
    danag?'Find the Fellowship’s underground complex on the Isle of the Avatar.':
    readOrders?'Follow the Crown Jewel’s trail to the Isle of the Avatar.':'Search the Isle of the Avatar for the Black Gate.';
  steps.push({...step(lead,false,complex?codex:avatarIsle),...blackGate});
  return steps;
}

// The encounter on the Paws road (06c6) waits for five introductions.
// Offer only the next missing witness, without naming a suspect early.
function pawsLead(has){
  if(has(0x236))return step('Speak with the shelter director about the theft.',false,'Paws',shelter);
  if(!has(0x220))return step('Meet the director at the Fellowship shelter.',false,'Paws',shelter);
  if(!has(0x224))return step('Speak to the boy from the shelter.',false,'Paws',
    post(171,'Shelter boy',856,1684,'Paws village'));
  if(!has(0x22a))return step('Meet the farmer in northwest Paws.',false,'Paws',
    post(177,'Farmer',808,1648,'Farm in Paws'));
  if(!has(0x22b))return step('Speak to the farmer’s son.',false,'Paws',
    post(178,'Farmer’s son',807,1656,'Farm in Paws'));
  return step('Follow the road through Paws for news of the theft.',false,
    {name:'Paws road',x:856,y:1676});
}

// Recompute from this save only. Dialogue, encounters and objects can all
// occur out of sequence. Never infer discoveries from the order of a guide.
export function quests(flags,hasKey=false,talks=[],packOf,nearby=[]) {
  const has=n=>flags.has(n);
  const heard=(face,phrase)=>talks.some(t=>t.lines.some(line=>!line.reply&&line.face===face&&line.text.includes(phrase)));
  const entries=[];
  function add(id,title,region,steps) {
    if(steps.length)entries.push({id,title,region,complete:steps.every(s=>s.done),steps});
  }

  // 885:0045 can skip 5a on a direct answer. The 6a4 egg (3c) records
  // proximity, not the key. 281:0093 records unlocking, not taking loot.
  const report=has(0x63)||has(0x44)||has(0x45);
  const commissioned=has(0x5a)||has(0x48)||report;
  const mayor=[12,'Finnigan'],stables={x:1069,y:2206,name:'Trinsic stables'};
  if(commissioned) {
    const steps=[];
    if(has(0x3c)||(!has(0x48)&&!report))
      steps.push(step('Visit the stables in Trinsic.',has(0x3c),stables));
    if(has(0x48)||!report){
      if(hasKey||has(0x48)||has(0x3e))
        steps.push(step('Tell Finnigan about the key.',has(0x48),'Trinsic',mayor));
      else steps.push(step('Search the scene and tell Finnigan what you found.',false,
        has(0x3c)?{name:'Inside the stables',x:1069,y:2198}:stables));
    }
    if(has(0x43)||(has(0x48)&&!report))
      steps.push(step('Ask Christopher’s son what he saw.',has(0x43),'Trinsic',[2,'Christopher’s son']));
    if(has(0x3e))steps.push(step('Unlock Christopher’s chest.',true));
    if(has(0x64))steps.push(step('Discuss the evidence with Spark.',true));
    if(has(0x3f))steps.push(step('Ask about Christopher’s ties to the Fellowship.',true));
    if(has(0x5b)||(has(0x48)&&!report))
      steps.push(step('Ask Finnigan about the murders.',has(0x5b),'Trinsic',mayor));
    if(has(0x40)||(has(0x5b)&&!report))
      steps.push(step('Question Gilberto about his watch.',has(0x40),'Trinsic',[13,'Gilberto']));
    if(report||has(0x5d)||has(0x5b))
      steps.push(step('Report your findings to Finnigan.',report,'Trinsic',mayor));
    // 884 accepts the report before checking capacity for the reward.
    if(has(0x45)&&!has(0x44))steps.push(step('Make room and collect your reward from Finnigan.',false,'Trinsic',mayor));
    add('trinsic','The murders in Trinsic','Trinsic',steps);
  }
  // Guard helper 834 marks permission before the portcullis even moves.
  if(report||has(0x42)||has(0x3d)) {
    // 040c:04e1 remembers even a premature request. On later visits the
    // password branch needs 0044, including after a deferred payment.
    const password=has(0x3d)||has(0x44)?'Obtain the gate password from Finnigan.':
      has(0x45)?'Make room and collect Finnigan’s reward before asking for the gate password.':
      'Finish the murder investigation and report to Finnigan before asking for the gate password.';
    const steps=[step(password,has(0x3d),'Trinsic',mayor)];
    if(has(0x3d))steps.push(step('Give the password to a gate guard.',has(0x57),
      {x:1017,y:2097,name:'Trinsic north gate'}));
    add('gates','The town gates','Trinsic',steps);
  }
  // 40d:013b suggests Britain. Clint's response at 439:0235 does not
  // name a new port. Neither meeting a shipwright nor visiting the quay counts.
  if(has(0x40)||has(0x86))add('ship','The Crown Jewel','Britain',[
    step(has(0x86)?'Britain’s shipwright has not seen the Crown Jewel in a long time.':
      'Ask at Britain’s shipyard about the Crown Jewel.',has(0x86),'Britain',
      post(57,'Britain shipwright',936,1467,'Britain shipyard'))
  ]);
  // 0419 starts The Game but only a win in 0862 awards the scroll.
  // The six false leads are part of the joke. Keep the destination out
  // of the compass, journal and atlas until the signed page is visible.
  const clueRead=!!packOf?.read?.(797,-1,1);
  if(has(0x6f)||clueRead||heard(25,'I could give thee a clue')||heard(25,'play The Game to get the clue')){
    const won=has(0x6f)||clueRead;
    const steps=[step(won?'Won Chuckles’ game.':'Play The Game with Chuckles for a clue.',won,
      'Castle Britannia',post(25,'Chuckles',933,1204,'Castle Britannia'))];
    if(won)steps.push(step(clueRead?'Read the signed page of Chuckles’ clue scroll.':
      partyHas(packOf,797,-1,1)?'Open Chuckles’ clue scroll in Inventory and read to the end.':
      'Find the scroll Chuckles gave you and read to the end.',clueRead));
    if(clueRead)steps.push(step(has(0x100)?'Margareta told your fortune.':'Ask Margareta to tell your fortune.',
      has(0x100),'Minoc',post(83,'Margareta',1779,517,'Minoc camp')));
    add('jester','The jester’s game','Castle Britannia',steps);
  }
  // Finnigan 40c:035e recalls the earlier case. Lord British 417:0333
  // names Patterson. 42b:008c proves a meeting, not a specific question.
  if(has(0x5b)||has(0xd1)) {
    const referral=has(0xd1);
    const steps=[step(referral?'Lord British referred you to Patterson.':
      heard(23,'The body was mutilated in a ritualistic fashion')?
        'Ask Lord British about “murder in Britain” again, then choose “ritualistic”.':
        'Ask Lord British about the “murder in Britain” Finnigan recalled.',referral,'Castle Britannia',king)];
    if(referral){
      const mayor=post(43,'Patterson',970,1297,'Britain town hall');
      const account=heard(43,'No one was ever arrested for the crime');
      const opinions=account||heard(43,'Finster was a nobleman');
      const body=opinions||heard(43,'a man named Finster');
      steps.push(step(body?'Patterson identified the victim as Finster.':
        'Ask Patterson, the mayor of Britain, about the body.',body,'Britain',mayor));
      if(body)steps.push(step(opinions?'Patterson recalled Finster’s political views.':
        'Ask Patterson about the body, then about Finster’s opinions.',opinions,'Britain',mayor));
      if(opinions)steps.push(step(account?'The murder went unsolved.':
        'Ask Patterson about Finster’s enemies. Start with “body”, then “opinions”.',account,'Britain',mayor));
    }
    add('britain','The earlier murder','Britain',steps);
  }
  errandQuests(has,heard,add,step,packOf,partyHas,nearby);
  courtQuests(has,heard,add,step,packOf,partyHas,nearby);
  jobQuests(has,heard,add,step,talks,packOf,partyHas);
  westonQuests(has,heard,add,step,king);
  britainQuests(has,heard,add,step);
  theatreQuest(has,heard,add,step,packOf,partyHas);
  yewQuests(has,heard,add,step,packOf,partyHas,monk,emp);
  // 0417 offers the key verbally. Match the exact key authorised by
  // u7_fp_okay_to_take. A spellbook obtained elsewhere also suffices.
  if(packOf?.royalGift){
    const book=partyHas(packOf,761),key=partyHas(packOf,641,29,236);
    const steps=[step('Lord British offered equipment from his locked storeroom.',true)];
    if(!book||key)steps.push({...step(key?'The party has the study key.':
      'Look for the key in the king’s study.',key,'Castle Britannia'),study:true,royalStore:true});
    if(key||book)steps.push({...step(book?'The party has a spellbook.':
      'Find the spellbook in the castle storeroom. Track for directions through the passages.',book,'Castle Britannia'),royalStore:true});
    add('royal-store','The king’s equipment','Castle Britannia',steps);
  }

  // Spark's Fellowship account or his evidence discussion (402) gives
  // a reason to visit the branch, but only Klog (410:01d5) names the pair.
  const trail=[];
  const known=travellers.filter(([flag])=>has(flag));
  const answered=has(0x2a8);
  if(has(0x3f)||has(0x64))trail.push(step('Ask at Trinsic’s Fellowship hall about Christopher.',
    known.length>0||answered,'Trinsic',post(16,'Trinsic Fellowship',1029,2227,'Trinsic Fellowship hall')));
  for(const [i,[flag,text,contact]] of known.entries()) {
    if(flag===0x264&&answered)continue;
    trail.push(step(text,answered||i<known.length-1,contact[2],contact));
  }
  if(answered)trail.push(step('The Fellowship in Buccaneer’s Den reported the pair’s arrival from the retreat.',true,'Buccaneer’s Den'));
  const named=known.length>0||answered;
  add('travellers',named?'Elizabeth and Abraham':'Christopher and the Fellowship',named?'Britannia':'Trinsic',trail);

  // Several townsfolk set 11f when asked about Minoc. William (45d:011f)
  // and Rutherford (45c:029b) are separate witnesses. The latter's topic
  // requires Spark's description, not just news of trouble in Minoc.
  if(has(0x11f)||has(0x10a)) {
    const steps=[step('Ask at the sawmill what happened in Minoc.',has(0x10a),
      'Minoc',post(93,'Minoc sawyer',1658,472,'Minoc sawmill'))];
    if(has(0x43)||has(0x104))steps.push(step(has(0x104)?
      'The barkeep knows Hook from Buccaneer’s Den.':'Ask the barkeep about the man with the hook.',
      has(0x104),'Minoc',post(92,'Minoc barkeep',1539,428,'The Checquered Cork')));
    add('minoc','Trouble in Minoc','Minoc',steps);
  }
  monumentQuest(has,heard,add,step,packOf,partyHas);
  sawmillQuests(has,heard,add,step,packOf,partyHas,nearby);
  vesperQuest(has,heard,add,step,packOf,partyHas);
  scholarsQuest(has,heard,add,step,packOf,partyHas);
  morzQuest(has,heard,add,step,talks);
  rankinQuest(has,heard,add,step,packOf,partyHas);
  terfinQuest(has,heard,add,step,packOf,partyHas);
  jhelomQuests(has,heard,add,step,packOf,partyHas,nearby);
  locketQuest(has,heard,add,step,packOf,partyHas,nearby);
  denQuests(has,heard,add,step,packOf,partyHas);
  sistersQuest(has,heard,add,step);
  caveQuests(has,heard,add,step);

  // 851/451, 41a, 6c5, 84d/84f. A visit to Destard need not be for
  // Batlin. An invitation and actual induction are separate events.
  if(has(0x8f)||has(0x8e)||has(0x8d)||has(0x91)) {
    const delivered=has(0x109)||has(0x102)||has(0x11e);
    const invited=has(0x8d)||has(0x91);
    const steps=[];
    const batlin=[26,'Batlin',headquarters[2]];
    if(has(0x8f))steps.push(step(delivered?'Delivered Batlin’s package to Elynor in Minoc.':
      'Deliver Batlin’s package to Elynor in Minoc. Ask about her job again if “deliver” is missing.',
      delivered,'Minoc',[81,'Elynor',minocBranch[2]]));
    if(delivered)steps.push(step('Report the delivery to Batlin.',has(0x8e)||invited,'Britain',batlin));
    if(has(0x8e)) {
      const visited=has(0x97);
      steps.push({...step(visited?'Visit Dungeon Destard.':
        'Look for Fellowship funds in Destard, west of Trinsic. A staff marks the chest.',visited,destard),destard:'seek'});
      if(visited)steps.push({...step('Tell Batlin about the chest in Destard.',invited,'Britain',batlin),destard:'report'});
    }
    // Follow the meeting site, not Batlin's daytime errands (21h, type 28).
    if(invited)steps.push({...step('Attend the evening induction in Britain at 21:00.',has(0x91),
      {name:'Fellowship meeting hall',x:823,y:1315}),ceremony:true});
    add('induction','Joining the Fellowship','Britain',steps);
  }

  // Margareta's reading (8ba) points to the monks. Only Taylor's wisps
  // topic (4f2:01c7) links the Emps to this search. The honey story and
  // Trellek's directions are optional answers with no separate flags.
  const exchanged=has(0x157)||has(0x134);
  const metWisp=has(0x150)||has(0x133)||exchanged;
  const empLead=has(0x138)||has(0x155)||has(0x156);
  const question=has(0x17c)&&alagnerQuestion(has,heard,nearby,packOf);
  if(has(0x100)||empLead||metWisp) {
    const steps=[];
    if(has(0x100)&&(has(0x138)||(!metWisp&&!empLead)))steps.push(step(
      'Ask the monks at Empath Abbey about the Wisps of Yew.',has(0x138),monk[2],monk));
    if(empLead){
      // 154 is shared by several Emps. 132 can also follow Salamon's
      // request. Only 155 proves Saralek suggested a whistle. Either
      // answer to her can lead to receiving one from Trellek (406:030f).
      const leads=[
        [0x138,'Gain the trust of the Emps.',emp],
        [0x154,has(0x132)?'Ask Trellek to come with you.':'Ask an Emp how to contact the Wisps.',emp],
        [0x132,'Ask Saralek if Trellek can come with you.',saralek],
        [0x130,'Seek Salamon’s permission for Trellek to leave.',salamon],
        [0x12a,'Ask the woodcutter about his job and Silverleaf. Explain you have another reason for coming, then ask him to sign the contract.',woodcutter],
        [0x12b,'Take the signed contract back to Salamon.',salamon],
        [0x131,'Tell Saralek that Salamon gave permission.',saralek],
        [has(0x155)?0x155:0x158,has(0x155)?'Ask Trellek to make a whistle.':'Tell Trellek that Saralek refused permission.',
          [6,'Trellek',emp[2]]],
        [0x156,'Use the whistle near a Wisp in the forest.',wisp]
      ].filter(([flag])=>has(flag));
      for(const [i,[flag,text,contact]] of leads.entries()){
        const last=i===leads.length-1;
        if(last&&metWisp&&flag!==0x156)continue;
        if(last&&flag===0x138){
          steps.push(honeyLead(step,heard,partyHas(packOf,772),monk,emp));
          continue;
        }
        const current=step(text,!last||metWisp,contact[2],contact);
        // An offer can fail if every party pack is full. Neither script
        // records the gift flag until the item actually enters a bag.
        if(!current.done&&flag===0x130&&heard(101,'There is not enough room in your equipment for the contract'))
          current.text='Make room for the contract, then ask Salamon about Trellek again.';
        if(!current.done&&(flag===0x155||flag===0x158)&&heard(6,'Fewer items must be carried by you to take this whistle'))
          current.text='Make room for the whistle, then speak to Trellek again.';
        if(!current.done&&packOf){
          if(flag===0x12a||flag===0x12b){
            if(!partyHas(packOf,797,-1,3)){
              steps.push(lostForestItem(797,packOf.leftItems?.[797]));
              continue;
            }
            current.carry=797;
            current.signed=flag===0x12b;
          }
          if(flag===0x156){
            if(!partyHas(packOf,693,1)&&!partyHas(packOf,693,33)){
              steps.push(lostForestItem(693,packOf.leftItems?.[693]));
              continue;
            }
            current.carry=693;
          }
        }
        steps.push(current);
      }
    }
    // 500:0135 records the offer even on refusal. A notebook exchange
    // (157) can bypass it and does not prove the message (134) was heard.
    if(has(0x150)&&(!exchanged||has(0x133)))steps.push(step(
      'Ask the Wisp about its job, then about trading information.',has(0x133),wisp[2],wisp));
    if(has(0x133)&&(!exchanged||has(0x17c)))steps.push(step(
      'Ask Alagner about borrowing his notebook.',has(0x17c),alagner[2],alagner));
    if(has(0x133)&&has(0x17c)&&!exchanged){
      steps.push({...question});
      if(has(0x196)){
        // 840:007a follows a successful handover. Neither knowing the
        // answer nor promising to return the book proves key delivery.
        const directions=heard(246,'Here is the key to my storeroom, the first building to the south');
        // 500:0049 accepts quality 2 in any frame, including after a drop.
        const carrying=partyHas(packOf,642,-1,2);
        const entrusted=directions||heard(246,'Then go find it! Thou hast the key!');
        const leftBook=packOf?.leftItems?.[642];
        if(entrusted||(!carrying&&!leftBook))steps.push(step(
          'Tell Alagner what the Tortured One said about life and death.',entrusted,alagner[2],alagner));
        if(!carrying&&leftBook)steps.push(lostForestItem(642,leftBook));
        else if(directions)steps.push(step('Find the notebook in the first building south of Alagner’s workshop.',!!carrying,storeroom));
        else if(entrusted&&!carrying)steps.push(step('Find Alagner’s notebook.',false));
        if(carrying){
          const returnBook=step(has(0x156)?'Use the whistle again and show Alagner’s notebook to the Wisp.':
            'Show Alagner’s notebook to the Wisp.',false,wisp[2],wisp);
          if(has(0x156)&&packOf?.leftItems?.[693]&&!partyHas(packOf,693,1)&&!partyHas(packOf,693,33))
            steps.push(lostForestItem(693,packOf.leftItems[693]));
          else steps.push({...returnBook,carry:642});
        }
      }
    }
    if(has(0x157)){
      steps.push(step('Show Alagner’s notebook to the Wisp.',true));
      // 500 adds "message" only after "notebook" in the same exchange.
      steps.push(step('Ask the Wisp for its message. Show the notebook again if needed.',has(0x134),wisp[2],wisp));
    }
    if(has(0x134))steps.push({...step(has(0x04)?
      'Speak with the Time Lord.':'Use the Orb of the Moons (O) on open ground northwest of you. Meet the Time Lord at the Shrine of Spirituality.',
      has(0x1d4)||has(0x12)||has(0x13)),shrine:!has(0x04)});
    add('wisps','The Wisps','Britannia',steps);
  }
  if(question)add('alagner','Alagner’s question','New Magincia',[question]);
  // 500 allows the book to be returned. This promise is independent
  // of the Time Lord's summons. 6c1 prepares the scene on approach.
  if(has(0x157)&&has(0x196)&&heard(256,"may now return the item 'notebook'")){
    const visited=has(0x194)&&packOf?.workshop!==false;
    add('loan','Alagner’s notebook','New Magincia',[
      step(visited?'Returned to Alagner’s workshop.':'Bring the notebook back to Alagner’s workshop.',
        visited,{name:'Alagner’s workshop',x:2230,y:1910})
    ]);
  }
  // Time Lord (269) gives each piece of advice separately. 803, 805
  // and 807 are the three generator outcomes, not arrival triggers.
  const generators=[];
  // The greeting sets 1d4 and closes the Wisps' summons. Leaving before
  // asking about the mission (0269:025f) must still leave a way back.
  if(has(0x1d4)&&!has(0x1d3)&&!has(0x04)&&!has(0x12)&&!has(0x13))
    generators.push({...step('Use the Orb northwest to return to the Time Lord. Ask about his mission if you agree to help.',false),shrine:true});
  if(has(0x07)||has(0x1d3)&&has(0x03)&&has(0)||
      !has(0x04)&&(heard(284,'Penumbra in Moonglow')||has(0x1d3)&&has(0x1f8))){
    if(has(0x1e1))generators.push(step('Penumbra enchanted the Ethereal Ring.',true));
    if(has(0)&&(has(0x1e1)||has(0x03)||has(0x07)))generators.push(step('Found the Tetrahedron.',true));
    generators.push(etherLead(has,heard,packOf,nearby));
    const prism=tetrahedronPrism(has,heard,packOf,nearby);
    if(prism)generators.push(prism);
  }
  if(has(0x1d3)){
    // 06a7 records discovering the defense. Wait for 0269 to actually
    // give the advice before mentioning the device or its maker.
    // 0466 also offers enchantment to the bearer of a plain hourglass
    // without 1d2. A previous personal refusal is sufficient evidence.
    if(has(0x12d))generators.push(step('Nicodemus enchanted the hourglass.',true));
    if(has(0x1d2)||has(0x12d)||has(0x03)&&heard(102,'Repair the blinking ether')){
      const lead=sphereLead(has,heard,packOf,nearby);
      if(!lead.fixMagic||!generators.length)generators.push(lead);
    }
    else if(has(0x01)&&!has(0x04))generators.push({...step(
      'Tell the Time Lord about the Sphere’s defense. Use the Orb northwest to return and choose “Moongate”.',false),shrine:true});
    else generators.push(step('Search Dungeon Despise northwest of Britain. Destroy the Sphere to free the Time Lord.',has(0x04),spine));
  }
  if(has(0x04)&&(has(0x1d3)||has(0x12d)||has(0x12))){
    const prism=sphericalPrism(has,packOf,nearby);
    if(prism)generators.push(prism);
    const advised=has(0x12)||has(0x13);
    const summon=!advised&&heard(284,'summon me by using the hourglass');
    if(summon&&packOf&&!partyHas(packOf,839,1))generators.push(recoverHourglass(nearby));
    generators.push(step(summon?'Use the enchanted hourglass in the Avatar’s inventory (I) to speak with the freed Time Lord.':
      'Speak with the freed Time Lord.',advised));
  }
  const carryingCube=has(5)&&partyHas(packOf,981,1);
  if(has(0x08)||has(0x12)){
    const lead=cubeLead(has,heard,packOf,nearby);
    if(lead.search||lead.protected)lead.knownRetreat=has(2)||heard(202,'The cave is off-limits to attendees');
    generators.push({...lead,cube:true});
    if(has(5)&&packOf){
      // 0807 leaves the prize two tiles north of the return point.
      // 061d summons the Time Lord whether or not the player took it.
      const loose=nearby.find(o=>o.shape===981&&o.frame===1&&!o.actor);
      if(carryingCube||mountedPrism(nearby,1))generators.push(step('Recovered the cube-shaped prism.',true));
      else if(loose||packOf.members?.length){
        const lead={...step('Recover the cube-shaped prism where the last generator stood.',false,
          loose?{name:'Cube-shaped prism',x:loose.x,y:loose.y}:fellowshipIsland),cube:true,prism:true};
        if(loose)lead.localHint='Take the cube-shaped prism from the ground with R.';
        generators.push(lead);
      }
    }
  }
  if(has(0x05)&&(has(0x08)||has(0x12)))generators.push(step(has(0x12)?
    'Use the hourglass to speak with the Time Lord again.':'Seek the Time Lord’s counsel again.',has(0x13)));
  // The first destination after collecting the prism depends on the
  // party's earlier conversations. It need not be Nicodemus.
  const onward=generators.find(s=>!s.done);
  if(has(3)&&onward&&!onward.prism)onward.etherRestored=true;
  add('generators','The Time Lord’s mission','Britannia',generators);

  // 061d can start before the pickup. Danag (4fb) and Sintag (4e1)
  // use separate topic checks and reveal their leads only with the Cube.
  if(has(0x13)&&has(5)){
    const canAsk=has(0x104)||has(0x135);
    const chamber=heard(225,'locked door from the gaming room');
    const guard=chamber||heard(251,'asking Sintag the guard')||heard(230,'Talk to Sintag.');
    const gate=heard(251,'building the Black Gate');
    const complex=heard(251,'dungeon within the Shrine of the Codex');
    const key=!!partyHas(packOf,641,2,246);
    const readOrders=!!packOf?.read?.(797,-1,9),readList=!!packOf?.read?.(797,-1,7);
    const orders=readOrders||partyHas(packOf,797,-1,9);
    const evidence=!!(key&&orders&&(readList||partyHas(packOf,797,-1,7)));
    if(evidence||guard||gate||carryingCube){
      const hunt=[];
      if(!evidence||guard||gate)hunt.push(askWithCube(carryingCube,
        canAsk?'Take the Cube to Buccaneer’s Den. Ask the local Fellowship about Hook.':
          'Take the Cube to Buccaneer’s Den. Ask the Fellowship about Abraham and his work.',
        evidence||guard||(!canAsk&&gate)));
      if(!evidence&&!canAsk&&gate&&!guard)hunt.push(has(0x43)&&has(0x10a)?
        step('Ask the barkeep in Minoc about the man with the hook.',false,'Minoc',post(92,'Minoc barkeep',1539,428,'The Checquered Cork')):
        step('Look for someone who knows the man with the hook.',false));
      if(guard){
        if(!evidence||chamber)hunt.push(step('Ask Sintag about Hook while he is working at the House of Games.',chamber,
          gamesGuard[2],gamesGuard));
        if(chamber){
          const gamingKey=!!partyHas(packOf,641,10,234);
          if(!evidence||gamingKey)hunt.push(step('Get the gaming room key from Sintag.',gamingKey,gamesGuard[2],gamesGuard));
          if(gamingKey&&!evidence)hunt.push({...step(
            'Open the locked door in the gaming room with E. Search Hook’s quarters beyond it.',false,
            {name:'Gaming room door',x:1512,y:1965}),quarters:true,picks:partyHas(packOf,627)});
        }
      }
      if(evidence)hunt.push(step(readOrders&&readList?
        'Found Hook’s key and read the list of names and sailing orders.':
        'Found Hook’s key and both scrolls. Read them in your inventory.',true));
      add('hook','The search for Hook','Buccaneer’s Den',hunt);
    }
    add('black-gate','The Black Gate','Britannia',blackGateLead(has,heard,packOf,{key,orders,readOrders,complex,danag:gate,carryingCube}));
  }

  ankhQuest(has,talks,add,step,packOf,partyHas,nearby);
  // Rudyom mentions his carpet before offering it. Only the account
  // of its loss in 044a gives permission to find and keep it.
  if(heard(74,'thou couldst keep it')&&heard(74,'vicinity of the Lost River')){
    const found=!!packOf?.carpetFound;
    add('lost-carpet','Rudyom’s flying carpet','Serpent’s Spine',[
      step('Rudyom said you could keep the carpet lost near the Lost River.',true),
      step(found?'Recovered the flying carpet.':'Find the blue carpet near Serpent’s Spine. Step onto it and press E to fly.',
        found,{name:'Flying carpet',x:625,y:1054})
    ]);
  }
  add('shrines','The three shrines','Isle of Fire',
    fireSteps(has,heard,(...args)=>!!partyHas(packOf,...args),step,king,has(0x2fe)&&packOf?.sailedAnkh));

  // Local requests. 4c3 sets 25e even on refusal, when it also sets 260.
  if(has(0x21a))add('wheat','Camille’s delivery','Paws',[
    step('Take Camille’s wheat to Thurston at the mill.',has(0x21d),'Paws',miller)
  ]);
  // Thurston 4a6:02b2 and Polly 4b3:0213 unlock each other's topics.
  if(has(0x216)){
    const steps=[step('Speak to Polly at the Salty Dog about Thurston.',has(0x21b),
      'Paws',post(179,'Polly',992,1822,'The Salty Dog'))];
    if(has(0x21b))steps.push(step('Tell Thurston what Polly said.',has(0x231),'Paws',miller));
    add('polly','The miller and the innkeeper','Paws',steps);
  }
  // Feridwyn names Camille, who points to Morfin. His lead (4ac:05a2)
  // is not a confession. Only 4ab:0245 establishes what actually happened.
  if(has(0x212)||has(0x213)) {
    const solved=has(0x218),steps=[];
    // 225 is only a first encounter, even on Morfin's curt dismissal.
    if(has(0x212)&&(!has(0x213)&&!solved||has(0x225)))
      steps.push(step('Meet Morfin, the merchant who was robbed.',has(0x225),'Paws',merchant));
    if(has(0x234)||(has(0x213)&&!solved&&!has(0x237)))
      steps.push(step('Speak to Camille about the accusation against Tobias.',has(0x234),
        'Paws',post(177,'Camille',808,1648,'Camille’s farm')));
    if(has(0x237)||(has(0x234)&&!solved))
      steps.push(step('Ask Morfin about the accusation.',has(0x237),'Paws',merchant));
    // The original dialogue checks the red-stoppered vial, even when it
    // is in a companion's bag. The other venom frame proves nothing.
    const evidence=partyHas(packOf,649,1);
    // Morfin says this on successful removal, even before a confession.
    // Missing evidence alone can also mean the party left it elsewhere.
    const returned=heard(172,'returning my snake venom.');
    if(solved){
      steps.push(step('Garritt admitted stealing the venom.',true));
      if(returned)steps.push(step('Returned the stolen venom to Morfin.',true));
      else if(evidence)steps.push(step('Return the stolen venom to Morfin.',false,'Paws',merchant));
    }else if(returned&&!evidence){
      steps.push(step('Morfin has the vial. The theft remains unsolved.',false));
    }else if(has(0x237)){
      steps.push(evidence?step('Ask Garritt about the venom you found.',false,'Paws',
        post(171,'Garritt',856,1684,'Paws village')):
        step('Search Garritt’s belongings at the shelter with Morfin’s key.',false,
          {name:'Shelter quarters',x:821,y:1730}));
    }else if(!has(0x213)&&has(0x225))steps.push(pawsLead(has));
    add('venom','The theft in Paws','Paws',steps);
  }
  statueQuest(has,heard,add,step,packOf,partyHas);
  rikyQuest(has,heard,add,step,packOf,partyHas,nearby);
  if(has(0x1ae)){
    const reunited=has(0x1a6),escort=packOf?.party?.has(144);
    const lead=escort?trent:rowena;
    add('rowena','A reunion','Skara Brae',[
      step(reunited?'Rowena and Trent are together again.':escort?
        'Bring Rowena to the smithy and speak to Trent.':
        'Speak to Rowena in the Dark Tower and offer to take her to Trent.',reunited,lead[2],lead)
    ]);
  }
  if(has(0x1a6)&&has(0x1ae))add('well','The Well of Souls','Skara Brae',wellSteps(has,packOf));
  // 4f8:0354 sets 1dd before the player answers. A refusal sets 1ee,
  // which remains set even after a later Yes. Older saves can lack the
  // transcript, so retain an unrefused offer after the conversation.
  const bought=has(0x1ed),received=has(0x1f0);
  if(has(0x1dd)||bought||received){
    const accepted=heard(248,'I still need one more crystal')||
      !has(0x1ee)&&!heard(248,'Wouldst thou like to have this to view mine orrery');
    const handed=heard(248,'Thou hast the crystal? Excellent.');
    const steps=[];
    if(bought||handed||received){
      steps.push(step('Bought a crystal for Brion’s orrery viewer.',true));
      // 4f8:03a7 clears 1ed and removes the traveller. The 3D overlay
      // restores the offer on return. 1f0 follows delivery of 770/1.
      if(received)steps.push(step(partyHas(packOf,770,1)?
        'Brion gave you the orrery viewer. Use it to check the planets’ positions.':
        'Brion gave you the completed orrery viewer.',true));
      else if(handed)steps.push(step('Brion fitted the crystal. Make room for the viewer, then speak to him again and choose “want crystal”.',
        false,brion[2],brion));
      else if(packOf&&!partyHas(packOf,746)){
        const loose=nearby.find(o=>o.shape===746&&!o.actor);
        steps.push(step('Recover the crystal you bought for Brion.',false,
          loose&&{name:'Crystal',x:loose.x,y:loose.y}));
      }else steps.push(step('Make room for the viewer. Tell Brion “have crystal”, then choose “want crystal”.',
        false,brion[2],brion));
    }else if(accepted){
      // 4a4:0098 adds “crystal” after “job” on a first meeting. Only
      // the actual offer reveals the price, not an earlier visit.
      const price=heard(164,'I will sell it to thee for 20 gold');
      steps.push(step(price?'Make room in your pack. Buy the traveller’s crystal at the Friendly Knave for 20 gold.':
        'At the Friendly Knave in Moonglow, ask a traveller about his job, then about a crystal for Brion.',
        false,traveller[2],traveller));
    }
    add('orrery','Brion’s orrery viewer','Moonglow',steps);
  }
  return entries;
}
