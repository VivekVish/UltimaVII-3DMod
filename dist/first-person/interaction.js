import {Box3,MathUtils,Matrix4,Vector3} from 'three';
import {gateMasonry,gateRecess} from './arch-details.js';
import {sawmillVictim} from './sawmill.js';
import {isChristopher} from './stable-layout.js';
import {paintingPlacement} from './arch-layout.js';
import {gateThrone} from './arch-thrones.js';
import {partitionSwitch,partitionHeight,mountainSwitch} from './arch-shutters.js';
import {doorOpen} from './door-motion.js';
import {isCurtain} from './curtain.js';
import {gameTable,gamePiece,gamingHall,reelX,reelPitch} from './den-games.js';
import {truthLever,courageLever,exchangeFloor,trialHelm} from './fire-isle.js';
import {museumLens} from './infinity.js';
import {ritualStone,stoneHeart} from './castambre.js';
import {caineDevice} from './alchemy.js';
import {destardRemains} from './relics.js';

const lower=new Vector3(),upper=new Vector3();
// A companion's tile box includes empty space beside the head and
// above the shoulders. Use a rounded torso and a smaller head there.
// The full box remains available for a near miss with nobody behind it.
export function companionHit(ray,model){
  const height=model?.userData.eyeHeight;
  if(!(height>1))return true;
  upper.copy(model.position);
  upper.y+=height;
  if(ray.distanceSqToPoint(upper)<.218**2)return true;
  lower.copy(model.position);
  lower.y+=.284;
  upper.y-=.48;
  const radius=height<1.5?.284:.345;
  return ray.distanceSqToSegment(lower,upper)<radius*radius;
}

// These light patches have no visible fixture. Their 7x5 area would
// otherwise take focus from objects on the cave floor.
export function lightPatch(o) {
  return o.shape===198&&o.w===7&&o.d===5&&!o.h&&!o.solid&&!o.movable&&!o.actor;
}

// A route stops opposite the tile it planned to enter. At the end of a
// wide doorway that ray may hit the stone jamb. Centre it on the leaf at
// the correct lift, without enlarging the pick box or bypassing walls.
export function doorwayAim(from,objects,step) {
  if(!step?.door||!step.range||step.turn==null)return step;
  const x=Math.round(from.x+Math.sin(step.turn)*step.range);
  const y=Math.round(from.y-Math.cos(step.turn)*step.range);
  const o=objects?.find(o=>o.door&&o.z===from.z&&x>o.x-o.w&&x<=o.x&&y>o.y-o.d&&y<=o.y);
  if(!o)return step;
  const dx=o.x-(o.w-1)/2-from.x,dy=o.y-(o.d-1)/2-from.y;
  return {...step,turn:Math.atan2(dx,-dy),range:Math.hypot(dx,dy),doorId:o.id};
}

export function paintingBox(o,objects) {
  const frame=paintingPlacement(o,objects);
  if(!frame)return;
  const {cx,cz,w,d}=frame;
  return new Box3().setFromCenterAndSize(new Vector3(cx,o.z*.5+o.h*.25,cz),new Vector3(w,o.h*.5,d));
}

export function switchBox(o){
  if(o.shape===809&&gamePiece(o)==='reel'){
    // The winding gear on the west end belongs to the first reel.
    const x=reelX(o.x),left=o.x===1515?o.x-.5:x-reelPitch/2;
    return new Box3(new Vector3(left,0,o.y-.5),new Vector3(x+reelPitch/2,.54,o.y+.5));
  }
  const mount=mountainSwitch(o);
  if(mount)return new Box3().setFromCenterAndSize(
    new Vector3(mount.x-(mount.east?.23:0),mount.y,mount.z-(mount.east?0:.23)),
    new Vector3(mount.east?.62:.68,.56,mount.east?.68:.62));
  // The handle reaches above the half-metre base and tilts in Z.
  if(courageLever(o))return new Box3().setFromCenterAndSize(
    new Vector3(o.x,.41,o.y),new Vector3(.64,.82,.94));
  if(truthLever(o))return new Box3().setFromCenterAndSize(
    new Vector3(o.x+.716,.75,o.y),new Vector3(.58,.56,.68));
  if(o.shape!==788||o.z!==1||o.x<2577||o.x>2881||o.y<2679||o.y>2856)return;
  // The switch shares its tile with the mounting wall. The clickable
  // volume must be on the room side of the masonry, in either orientation.
  const east=!!(o.frame&2);
  if(partitionSwitch(o))return new Box3().setFromCenterAndSize(
    new Vector3(o.x+(east?.735:0),partitionHeight,o.y+(east?0:.735)),
    new Vector3(east?.65:1.04,1.11,east?1.04:.65));
  return new Box3().setFromCenterAndSize(
    new Vector3(o.x+(east?.65:0),o.z*.5+.25,o.y+(east?0:.65)),
    new Vector3(east?.58:.68,.56,east?.68:.58));
}

// The paired hangings over the false walls are passable. Keep their
// decoration out of the way of a deliberate aim at the passage behind.
export const partedDrape=o=>o.shape===293&&o.z===0&&(
  o.x===2600&&o.y===2781||o.x===2849&&o.y===2585);

// Usecode 0817 pulses one wheel, then resets its animation. It also
// stores a persistent selector, which remains meaningful after a reload.
export function winchSelected(o,flag){
  if(o.shape!==949||o.y!==2691||o.z!==0)return false;
  const index=[2644,2648,2652].indexOf(o.x);
  return index!==-1&&!!flag(0x2e4+index);
}

export function throneSeat(o,objects){
  if(o.shape!==897||o.z!==0||o.x<2600||o.x>2800||o.y<2180||o.y>2516||o.frame>1)return;
  // The two halves form one throne. Only the western seat owns 0124.
  return objects.find(s=>s.x===o.x-1&&s.y===o.y&&s.frame===(o.frame?22:18)&&gateThrone(s));
}

// Keep the original walk as a placement surface but let rays pass
// under its recessed underside. Only the deck can support an item.
export function gateOccluders(gate) {
  const local=new Matrix4().makeRotationY(gate.frame&1?-Math.PI/2:0);
  local.setPosition(gate.x-(gate.w-1)/2,gate.z/2,gate.y-(gate.d-1)/2);
  const deck=new Box3(new Vector3(-2,gateRecess,-2),new Vector3(2,.5,2)).applyMatrix4(local);
  const blocks=[{o:gate,box:deck,active:false}];
  gateMasonry((material,color,x,y,z,w,h,d,roll=0)=>{
    const corners=new Box3().setFromCenterAndSize(new Vector3(),new Vector3(w,h,d));
    const box=corners.applyMatrix4(new Matrix4().makeRotationZ(roll).setPosition(x,y,z).premultiply(local));
    const center=box.getCenter(new Vector3());
    const o={x:center.x,y:center.z,z:box.min.y*2,w:box.max.x-box.min.x,d:box.max.z-box.min.z,solid:true};
    blocks.push({o,box,active:false});
  });
  return blocks;
}

// Usecode 0x216 forwards even unnamed forest Wisps to 0x500. The whistle
// script moves nearby Wisps from the shy schedule (20) to talk (3).
export const quietWisp=o=>!!(o?.actor&&o.shape===534&&o.schedule===20&&!o.hostile&&o.hp>0);

// Smith and Lasher have their own conversations. The one fixed sheep,
// type-2 NPC 284, is anonymous and uses the ordinary sheep shape script.
const herd=new Set([727,796,500,502,970,498]);
// Account for the step a walking speaker takes between seeing their
// prompt and pressing E. Only used after direct hits and before a
// fresh line-of-sight check to the closest point on the actual body.
export function talkMargin(s,o,walking,distance){
  if(!walking||!o.actor||!o.human||!(o.npc>0)||o.party||o.hostile||o.asleep||!(o.hp>0)||
      s.combat||s.targeting||s.wizardEye||s.ship||s.locked||distance>5)return 0;
  return Math.min(.32,.11*distance);
}

export const greetingAnimal=o=>!!(o?.actor&&herd.has(o.shape)&&o.hp>0&&
  (o.npc<0||o.npc===284&&o.shape===970)&&!o.party&&!o.hostile&&!o.asleep&&
  !o.dead&&!o.body&&!o.remains&&!o.aboard&&!o.mounted);

export function canGreet(s,o,clearTo){
  if(!greetingAnimal(o)||s.combat||s.locked||s.recovery||s.ship||s.wizardEye||s.targeting)return false;
  // Aim at the centre of the same footprint used to place the model.
  // A horse's native coordinates are its southeast corner.
  const dx=o.x-(o.w-1)/2-s.x,dy=o.y-(o.d-1)/2-s.y;
  return Math.abs(o.z-s.z)<5&&Math.hypot(dx,dy)<=6.4&&clearTo(o,s);
}

export function greetingWeight(age){
  return MathUtils.smoothstep(age,0,.32)*(1-MathUtils.smoothstep(age,1.1,2));
}

// A Wisp can move upstairs between arrival and the next keypress. Its
// whistle is audible across the ruin. Never take E from a door or item.
export function wispToCall(s,hover,contact){
  if(s.combat||s.locked||s.ship||s.targeting||s.wizardEye)return;
  if(hover)return quietWisp(hover)?hover:undefined;
  if(contact===256)return s.objects.find(o=>o.npc===contact&&quietWisp(o)&&
    Math.hypot(o.x-s.x,o.y-s.y)<=24);
}

// Trinsic's guards operate the portcullises. At the Retreat, Ian gives
// eligible visitors a key, so the door takes priority once we have it.
export function gateConversation(s,gate){
  if(!gate||gate.z!==0||s.map!==0||s.combat||s.ship||s.targeting||s.wizardEye)return;
  let watch;
  if(gate.shape===272&&gate.x===1017&&gate.y===2097)watch=[257];
  else if(gate.shape===272&&gate.x===1017&&gate.y===2334)watch=[258];
  else if(gate.shape===271&&gate.x===1102&&gate.y===2217)watch=[13,14];
  else if(gate.shape===270&&gate.x===1769&&gate.y===2935&&gate.frame===6&&
    gate.door&&gate.locked&&!gate.matchingKey)watch=[202];
  else return;
  const speaker=s.objects.find(o=>o.actor&&watch.includes(o.npc)&&
    o.z===0&&o.hp>0&&!o.hostile&&!o.asleep&&
    Math.max(Math.abs(o.x-gate.x),Math.abs(o.y-gate.y))<=10);
  if(gate.door&&!speaker)return;
  return {speaker};
}

// 33c/34d only respond to touch at quality zero. The numbered panels
// belong to lever puzzles. Leave them indistinguishable from ordinary walls.
export const touchPanel=o=>(o.shape===828||o.shape===845)&&o.quality===0;

// A follower can stand right against a waist-high table. A shallow
// downward ray to a bottle crosses their oversized body box. Keep a
// deliberate aim at a nearby object, except when selecting a spell target.
export function preferItem(choice,state,vertical,distance){
  if(state.combat||state.targeting||!choice)return false;
  if(vertical<-.09&&distance<5&&gamingHall(state)&&(gameTable(choice)||gamePiece(choice)))return true;
  if(distance>=3.8)return false;
  // A companion can stop on the narrow strip between a switch and
  // the moving wall. Keep eye-level conversation and spell aim intact.
  if(vertical<-.1&&partitionSwitch(choice))return true;
  if(caineDevice(choice))return true;
  // The replacement heart is above eye level on a root. The ray can
  // skim a follower's bounding box even with a clear view of the item.
  if(stoneHeart(choice)||ritualStone(choice)&&vertical<-.28)return true;
  if(courageLever(choice)&&vertical<-.23)return true;
  if(exchangeFloor(choice)&&vertical<-.3)return true;
  if(!choice.actor&&[651,261,820,718].includes(choice.shape)&&vertical<-.17)return true;
  if(choice.movable&&!choice.container&&vertical<-.075)return true;
  return vertical<-.34&&!!(choice.movable||choice.body||choice.container);
}

// Game_window::double_clicked activates unlocked doors and containers
// even during combat. Party members show their gear in combat.
// These fixtures have no activation script (the firepit returns immediately).
// Leave the neighbouring bellows, anvil, workpiece and trough to usecode.
export function hearthStatus(o){
  if(o.actor||o.container||o.door||o.body)return;
  switch(o.shape){
    case 739:return ['Banked embers','Glowing coals','Rising flames','Blazing'][o.frame&3];
    case 664:case 872:return o.frame&1?'Fire lit':'Cold grate';
    case 442:return 'Fire lit';
    case 995:return ['Empty','Clear water','Stew','Green liquid','Violet liquid','Broken'][o.frame&31];
  }
}

// In 02A3, the gavel, parrot and abacus have activation branches.
// These four desk tools and the sealed paper have none. Keep those
// distinct from 642 books and 797 scrolls with readable text.
export function stationeryDetail(o){
  if(!o||o.shape!==675||o.actor||o.container||o.body||o.door)return;
  if(o.frame===6||o.frame===13)return 'Red wax seal · No readable text';
  if(!(o.x>=2673&&o.x<=2717&&o.y>=1561&&o.y<=1581))return;
  if(o.frame===4&&o.x===2714&&o.y===1564&&o.z===3)return 'Gold maple leaf';
  return ({2:'Brass rim',3:'Carved serpent',4:'Woven bookmark with a tassel',5:'Letter opener'})[o.frame];
}

const vaultRing=o=>o.shape===759&&o.frame===0&&o.x===1831&&o.y===2534&&o.z===2&&!!o.movable&&!o.actor;
export const takeOnUse=o=>o.shape===641||trialHelm(o)||museumLens(o)||vaultRing(o)||
  (o.shape===772||o.shape===728)&&!!o.movable&&!o.actor;

// The tiny stone on top is hard to pick at the vault threshold. Use the
// same object when aiming at its stand, never the rings on the shelf.
export function pedestalRing(state,stand,objects,visible){
  if(stand?.shape!==718||stand.x!==1831||stand.y!==2534||stand.z!==0||
      state.combat||state.locked||state.ship||state.map||state.dungeon||
      state.y>=2538||state.z>2||Math.max(Math.abs(state.x-stand.x),Math.abs(state.y-stand.y))>4)return;
  const ring=objects.find(vaultRing);
  if(ring&&visible(state,{x:ring.x,y:ring.y,focus:{id:ring.id,height:1.22}}))return ring;
}

// The wheel, loom and cloth still have their own double-click scripts.
// U starts with the carried material or tool and answers its target prompt.
export function textileRecipe(o){
  if(!o||o.actor||o.body||o.container)return;
  if(o.shape===651)return {shape:653,label:'Spin wool',need:'Carry wool to spin thread'};
  if(o.shape===261)return {shape:654,label:'Weave thread',need:'Carry thread to weave cloth'};
  if(o.shape===851&&o.movable)return {shape:698,label:'Cut a bandage',need:'Carry shears to cut a bandage'};
}

// 035f chooses the flour position, 032a walks to the pile and 0292
// starts the oven timer. Use the original inventory item and target.
export function bakingRecipe(o){
  if(!o||o.actor||o.body||o.container)return;
  if(o.shape===1018||o.shape===1003)
    return {shape:863,frames:[0],label:'Spread flour',need:'Carry an open flour sack'};
  if(o.shape===658&&o.frame===0&&!o.theft)
    return {shape:810,frames:[1],label:'Add water to flour',need:'Carry a bucket of water'};
  if(o.shape===831)
    return {shape:658,frames:[1,2],label:'Bake dough',need:'Carry wet or rolled dough'};
}

export function craftPrompt(recipe,supplies){
  const item=supplies.find(o=>o.shape===recipe.shape&&(!recipe.frames||recipe.frames.includes(o.frame)));
  // A normal table in somebody's house shouldn't prompt for baking supplies.
  if(!item&&recipe.shape===863&&!supplies.some(o=>o.shape===863&&(o.frame===13||o.frame===14)))return;
  return {craft:true,item,label:item?recipe.label:recipe.need};
}

// The baker and player can use the same spot on a table or oven. Break
// ties at that exact lift in favour of the player's work, with a finished
// loaf ahead of the next piece of dough. Never suppress a theft warning
// by changing ownership or substituting a neighbouring object.
export function bakeryTarget(hit,objects){
  if(!hit?.movable||hit.actor||!(hit.shape===658||hit.shape===377&&hit.theft))return hit;
  let choice=hit;
  for(const o of objects){
    if(o.x!==hit.x||o.y!==hit.y||o.z!==hit.z||o.actor||!o.movable||o.theft)continue;
    if(o.shape===377&&o.frame===0)return o;
    if(choice.theft&&o.shape===658)choice=o;
  }
  return choice;
}

// Both scripts drop a physical object one tile southeast of the machine
// anchor. Exclude existing goods during crafting. An explicit R at the
// wheel may also retrieve an unclaimed spindle left on the output tile.
export function textileOutput(station,objects,existing){
  const shape=station.shape===651?654:station.shape===261?851:null;
  if(!shape||station.actor)return;
  return objects.find(o=>o.shape===shape&&o.movable&&!o.actor&&!o.theft&&o.x===station.x+1&&
    o.y===station.y+1&&o.z===station.z&&!existing?.has(o.id));
}

// 062d walks to the east end of the wheel, even in a shop with no chair.
export const atWheel=(on,state)=>on.shape===651&&!on.actor&&state.x===on.x+1&&state.y===on.y&&state.z===on.z;

export function interactionVerb(o,combat,guarded=false,objects,usable=o.usable) {
  if(o.shape===730&&!o.actor)return 'Check on';
  if(combat&&o.party)return 'Inventory ·';
  if(!combat&&takeOnUse(o))return 'Take';
  if(!combat&&greetingAnimal(o))return 'Greet';
  if(!combat&&o.shape===155&&!o.actor)return 'Talk to';
  if(combat&&!o.body&&!((o.door||o.container)&&!o.locked))return 'Attack';
  if(destardRemains(o))return 'Search';
  if(touchPanel(o))return 'Push';
  if(gateThrone(o))return 'Sit on';
  if(!combat&&(sawmillVictim(o)||hearthStatus(o)||stationeryDetail(o)||o.shape===330&&o.destination))return 'Inspect';
  if(!combat&&o.shape===178&&!o.actor)return 'Unfold';
  if(o.shape===431&&!o.actor&&!combat)return 'Pump';
  if(isCurtain(o))return o.frame&1?'Open':'Close';
  if(o.actor||guarded)return 'Talk to';
  if(o.body)return 'Search';
  if(o.container||o.shape===761)return 'Open';
  if(o.door)return doorOpen(o,objects)?'Close':'Open';
  if([642,715,797].includes(o.shape))return 'Read';
  // Christopher's discovery uses a scene trigger in the Trinsic stables.
  if(isChristopher(o)&&o.z===0)return 'Use';
  return usable?'Use':null;
}
