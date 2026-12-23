import {scrollStop,optics} from './infinity.js';

// 0356 shares the same actorless face between the three stone figures.
// Its portrait frames are in a different order from shape 854's frames.
const keepers=[
  {name:'Truth',frame:16,x:2191,y:1479,dx:0,dy:1},
  {name:'Love',frame:14,x:2183,y:1487,dx:1,dy:0},
  {name:'Courage',frame:15,x:2200,y:1487,dx:-1,dy:0}
];
// 06f9 places the party a few steps in front of the figure. Keep the
// path on that clear tile, but face the carving on arrival.
export const shrineStops=keepers.map((k,i)=>{
  const distance=i===2?5:4;
  return {name:'Shrine of '+k.name,x:k.x+distance*k.dx,y:k.y+distance*k.dy};
});
export function keeperTarget(to){
  if(to)return keepers[shrineStops.findIndex(p=>p.x===to.x&&p.y===to.y&&p.name===to.name)];
}
// The journal's saved pins predate floor information. Both portal
// chambers and the study approaches are below a walkable roof.
export const lovePortal={name:'Portal of Love',x:2182,y:1502,z:0};
export const couragePortal={name:'Portal of Courage',x:2201,y:1502,z:0};
export const lovePassage={...lovePortal,x:2174,y:1507};
export const couragePassage={...couragePortal,x:2211,y:1506};
export const portalStop=to=>[lovePortal,couragePortal,lovePassage,couragePassage]
  .some(p=>p.x===to?.x&&p.y===to.y&&p.name===to.name);
// A restored journal marker has only a name and coordinates. The
// shrine hall and these rooms all have a walkable floor six lifts up.
const groundRooms=[
  scrollStop,...optics,
  {name:'Museum of Britannia',x:895,y:1339},
  {name:'Western study',x:2166,y:1516},
  {name:'Eastern chamber',x:2216,y:1510},
  {name:'Castle forge',x:2192,y:1530},
  {name:'Dark Core',x:2216,y:1518}
];
export const castleGroundStop=to=>portalStop(to)||!!keeperTarget(to)||
  groundRooms.some(p=>p.x===to?.x&&p.y===to.y&&p.name===to.name);
export const studyWall=o=>o.shape===828&&o.x===2175&&o.y===1508&&o.z===0;
export const studyTarget=to=>to?.x===lovePassage.x&&to.y===lovePassage.y&&to.name===lovePassage.name?
  {x:2175,y:1506.5}:undefined;
export function shrineFigure(o){
  if(o?.shape===854&&!o.actor&&o.z===2)
    return keepers.find(k=>o.frame===k.frame&&o.x===k.x&&o.y===k.y);
}
export function shrineSpeaker(face,frame){
  return face===287?keepers[frame]:undefined;
}
// 0890 and 0894 use portraits for actors with no permanent NPC number.
// Do not reveal a name before the original introductions.
export function golemName(face,engine){
  if(face===289)return engine._u7_fp_flag?.(0x31d)?'Bollux':'Golem';
  if(face===288)return engine._u7_fp_flag?.(0x31b)?'Adjhar':'Golem';
}
// The Test of Courage creates a temporary dragon. Portrait 293 is
// unrelated to the NPC with that number. 0311 follows her introduction.
export function trialDragon(o){
  return o?.hp>0&&dragonInHall(o);
}
// Her return audience leaves her hostile. Let the player invoke the
// equipped item without initiating a second duel. The original script
// still handles the choice of power, target, reach and outcome.
export function dragonAudience(state,o,engine){
  return !state.map&&!state.combat&&trialDragon(o)&&state.outfit?.[3]===707&&
    !!engine._u7_fp_flag(0x330)&&!engine._u7_fp_flag(0x2ef);
}
export function courageReward(o,objects){
  const reward=t=>t?.shape===955&&t.frame===9&&t.x===2311&&t.y===1575&&t.z===3;
  if(reward(o))return o;
  if(o?.shape===718&&o.x===2312&&o.y===1576&&o.z===1)return objects.find(reward);
}

// On the way out, the original script walks the Avatar a few tiles
// north beyond the portcullis. Keep physical movement keys down across
// that short walk, never across the moongate or a conversation.
export function crossingDragonDoor(from,to){
  return from?.dungeon&&to.dungeon&&!from.map&&!to.map&&from.z===0&&to.z===0&&
    !to.dialog&&!to.gump&&!to.loot&&!to.combat&&!to.recovery&&!to.wizardEye&&
    from.x>=2310&&from.x<=2313&&to.x>=2310&&to.x<=2313&&
    from.y>=1482&&from.y<=1487&&to.y>=1482&&to.y<=1485&&from.y>=to.y;
}
// 01F8 sets the tournament loser asleep with negative HP before the
// concession. Only her active portrait can frame that actor as speaking.
function dragonInHall(o){
  return o?.actor&&o.shape===504&&Math.hypot(o.x-2313,o.y-1500)<21;
}
export function dragonSpeaker(o,concession){
  return dragonInHall(o)&&(o.hp>0||concession&&o.asleep&&o.hp<=0);
}
export function dragonName(face,engine){
  if(face===293)return engine._u7_fp_flag?.(0x311)?'Dracothraxus':'Dragon';
}
export function arcadionName(face,engine){
  if(face===290)return engine._u7_fp_flag?.(0x313)?'Arcadion':'Voice in the mirror';
  if(face===291||face===292)return 'Arcadion';
}
// Shape 154 lives in the monster table, has no permanent NPC number,
// and uses human chairs, gestures and conversation portrait 286.
export function castleMage(o){
  return o?.actor&&o.shape===154&&o.npc===-1&&o.x>=2152&&o.x<2232&&o.y>=1472&&o.y<1558;
}
// Temporary actors all share -1. Route to this specific character
// without inventing a permanent number or changing his script identity.
export function isContact(o,who){
  return who==='castleMage'?castleMage(o):o?.actor&&o.npc===who;
}
export function mageName(face,engine){
  if(face===286)return engine._u7_fp_flag?.(0x310)?'Erethian':'Mage';
}
export function presentCastleMage(state,engine){
  if(state.map||Math.abs(state.x-2192)>90||Math.abs(state.y-1512)>90)return;
  const mage=state.objects.find(castleMage);
  if(!mage)return;
  mage.human=1;
  mage.name=mageName(286,engine);
}
// 009A moves the party into the workshop while it is being conjured.
// Frame 18 represents the Avatar in the overhead version of that scene.
export const forgeStandIn=o=>o.shape===854&&o.frame>=18&&o.x===2192&&o.y===1530&&o.z===0;
export function forgeCaster(state){
  if(!state.locked||state.map||state.x!==2192||state.y!==1530||state.z!==0)return;
  return state.objects.find(o=>castleMage(o)&&o.x===2192&&o.y===1525&&o.z===0);
}
export function castleMirror(o){
  return o?.shape===848&&o.x===2216&&o.y===1506&&o.z===1&&!o.actor&&o.frame>=3&&o.frame<=9;
}
export function mirrorView(face,state,objects){
  if(face!==290||state.map||state.vision||Math.hypot(state.x-2215.5,state.y-1506)>10||
      !objects?.some(o=>castleMirror(o)&&o.frame<9))return;
  return {id:'mirror',x:2215.38,z:1507.85,yaw:.077,pitch:-.035};
}
export function mirrorAction(o,items,recognized){
  if(!castleMirror(o))return;
  if(o.frame===9)return {label:'Shattered mirror'};
  if(o.frame!==3||!recognized)return;
  const item=items.find(i=>i.shape===760&&i.frame===12);
  if(!item)return;
  return item.slot===3?{item,verb:'use',label:'Use Ether Gem on mirror'}:
    {item,verb:'equip',label:'Ready Ether Gem',hint:'Replaces your left-hand item'};
}
// The reticle and locked target use the actor. The unpinned combat bar
// uses a separate opponent record, which has only an ID and a name.
export function nameTrialDragon(state,engine){
  if(state.map||Math.abs(state.x-2313)>55||Math.abs(state.y-1500)>55)return;
  const dragon=state.objects.find(trialDragon);
  if(!dragon)return;
  dragon.name=dragonName(293,engine);
  if(state.opponent&&state.opponent.id===dragon.id)state.opponent.name=dragon.name;
}
export function shrineView(face,frame,state,objects){
  const k=shrineSpeaker(face,frame);
  if(!k||state.map||state.vision||Math.hypot(state.x-k.x,state.y-k.y)>10||
    !objects?.some(o=>shrineFigure(o)===k))return;
  // Close three-quarter shot in the open aisle, below the low ceiling.
  // Keep the carved head in the upper third above the reply panel.
  const x=k.x+2.08*k.dx-.45*k.dy,z=k.y+2.08*k.dy+.45*k.dx;
  return {id:k.name,x,z,yaw:Math.atan2(k.x-x,z-k.y),pitch:-.035,target:k};
}
export function firePlace({map,x,y,dungeon}){
  if(map)return;
  if(dungeon){
    // The three passages share the mountain range. 06f9 sends the
    // player to (2168,1637), (2216,1637) or (2439,1495). Courage
    // continues north past the two pedestals into the dragon's hall.
    if(x>=2096&&x<2176&&y>=1584&&y<1696)return 'Test of Truth';
    if(x>=2400&&x<2496&&y>=1472&&y<1616)return 'Test of Love';
    if(x>=2208&&x<2384&&y>=1584&&y<1696||
       x>=2240&&x<2384&&y>=1440&&y<1584)return 'Test of Courage';
    if(x>=2128&&x<2240&&y>=1440&&y<1584)return 'Isle of Fire';
    return;
  }
  if(x>=2152&&x<2232&&y>=1472&&y<1558)return 'Castle of Fire';
  if(x>=2128&&x<2272&&y>=1440&&y<1600)return 'Isle of Fire';
  // Both the Tree of Life and the courtyard beyond the dragon's
  // portal are open to the sky, surrounded by underground passages.
  if(x>=2400&&x<2528&&y>=1664&&y<1760||
     x>=2400&&x<2448&&y>=1536&&y<1584)return 'Test of Love';
  if(x>=2288&&x<2336&&y>=1552&&y<1600)return 'Test of Courage';
}
export const fireVision=s=>!s.map&&s.x===2191&&s.y===1552;
export const truthShutter=o=>o.shape===876&&o.x===2121&&o.y===1611&&o.z===0;
export const truthLever=o=>o.shape===788&&o.x===2115&&o.y===1613&&o.z===1;

// The controls are almost a room apart from their rotating walls.
// Use the loaded mechanism, never remember a pull across a restore.
export function courageLever(o){
  return o?.shape===787&&o.z===0&&o.y===1639&&(o.x===2280||o.x===2341);
}
export function courageWall(o){
  return (o?.shape===828||o?.shape===845)&&o.z===0&&
    (o.x===2276&&o.y===1659&&o.quality===5||o.x===2282&&o.y===1658&&o.quality===6);
}

// The rug overlaps the stone floor. Only the marked tile is over
// 070c, which checks the dropped object and trades the crystal for a key.
export const exchangeFloor=o=>o?.shape===189&&o.frame===13&&o.x===2249&&o.y===1624&&o.z===0;
export const exchangeRug=o=>o.shape===750&&o.z===0&&[2245,2249,2253].includes(o.x)&&[1620,1624,1626].includes(o.y);
export const exchangeCrystal=o=>o.shape===729&&o.frame===0&&o.x===2248&&o.y===1619&&o.z===2;
export const exchangeKey=o=>o.shape===641&&o.frame===30&&o.x===2248&&o.y===1619&&o.z===2;
export function glassOffering(o,objects){
  if(exchangeFloor(o)&&objects.some(exchangeCrystal))
    return {x:2248,y:1623,z:0,shape:604,frame:-1,name:'Glass Sword'};
}

// 070d checks the exact top tile of each stand, even though the
// pedestals are two tiles wide. Let the player lift a misplaced helm
// before offering the one from the other room.
export function helmStand(o,objects){
  if(o?.shape!==718||o.z!==0||o.y!==1541||o.x!==2280&&o.x!==2344)return;
  const west=o.x===2280,shape=west?541:383;
  const top=objects.find(t=>t.x===o.x&&t.y===o.y&&t.z===2&&(t.shape===383||t.shape===541));
  return {x:o.x,y:o.y,z:2,shape,frame:-1,name:west?'Great Helm':'Magic Helm',
    occupied:top,filled:top?.shape===shape};
}
export function trialHelm(o){
  return (o?.shape===541||o?.shape===383)&&o.z===2&&o.y===1541&&(o.x===2280||o.x===2344);
}
