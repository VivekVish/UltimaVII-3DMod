import {lostForestItem} from './forest-items.js';

const blorn=[208,'Blorn',{x:2193,y:1250,name:'The Gilded Lizard'}];
const miner=[211,'Lap-Lem',{x:2149,y:1077,name:'Vesper'}];
export const amuletFlags=[0x283,0x280,0x299,0x282,0x281,0x2df];
export const vesperEntrance={name:'Vesper mine',x:2151,y:929};
const workface=p=>p.x>=2016&&p.x<=2143&&p.y>=934&&p.y<=972;
// The locked storeroom extends west of the miners’ work area.
export const inVesperMine=p=>p?.map===0&&p.dungeon&&p.x>=2000&&p.x<=2165&&p.y>=911&&p.y<=972;

export function leaveVesperMine(step,at){
  delete step.point;
  step.leaveMine=true;
  step.localHint=at.caveMarker?.name==='Cave marker'?'Clear your cave marker in J to follow the exit route.':
    at.x>=2149&&at.y>=923?'Walk south out of the mine.':'Press P to retrace your path to the mine entrance.';
}

// Lap-Lem works below the mountain. Let the outdoor guide stop at the
// entrance. If his shift ends, switch back to his current surface position.
export function mineArrival(step,at){
  if(at?.map!==0||at.vision||at.wizardEye||at.ship)return;
  const mining=step.contact?.[0]===211&&workface(step.point);
  if(!at.dungeon&&mining){
    delete step.contact;
    step.point=vesperEntrance;
    if(Math.hypot(at.x-vesperEntrance.x,at.y-vesperEntrance.y)<7)
      step.localHint='Walk north into the mine.';
  }else if(inVesperMine(at)){
    delete step.contact;
    if(!mining)return leaveVesperMine(step,at);
    delete step.point;
    if(!at.objects?.some(o=>o.npc===211&&Math.hypot(o.x-at.x,o.y-at.y)<8)){
      step.localHint='Look for the gargoyle miner in the western galleries.';
    }
  }
}

export function vesperQuest(has,heard,add,step,pack,partyHas){
  const lead=has(0x283),account=has(0x280),explained=has(0x282),returned=has(0x281),given=has(0x2df);
  if(!lead&&!account&&!explained&&!returned&&!given)return;
  const visit=(text,person)=>step(text,false,person[2],person);
  const steps=[];
  if(lead)steps.push(step('Yongi said someone attacked Blorn in Vesper.',true));
  if(account)steps.push(step('Blorn said a gargoyle attacked him.',true));
  // Blorn clears the possession flag the next time we speak after
  // the handoff. Neither his gratitude for a claimed killing nor the
  // appearance of a similar amulet is evidence of an actual return.
  if(explained||returned)steps.push(step('Lap-Lem said Blorn stole an amulet that was dear to him.',true));
  if(returned)steps.push(step('Blorn handed over the amulet.',true));
  if(given)steps.push(step('Lap-Lem has his amulet back.',true));
  else if(returned){
    if(partyHas(pack,955,3))steps.push({...visit('Give the red stone amulet to Lap-Lem.',miner),carry:955});
    else steps.push(lostForestItem(955,pack?.leftItems?.[955]));
  }else if(explained){
    steps.push(visit(heard(208,'not even have room for it')?
      'Make room in your pack and ask Blorn for the amulet again.':
      'Ask Blorn to return the amulet.',blorn));
  }else if(account){
    const named=has(0x299)||heard(211,'To be known to you as Lap-Lem');
    steps.push(visit(named?'Ask Lap-Lem what happened with Blorn.':
      'Look for the gargoyle miner and hear his side of the story.',named?miner:[211,'Gargoyle miner',miner[2]]));
  }else steps.push(visit('Ask Blorn about the attack.',blorn));
  add('vesper','A dispute in Vesper','Vesper',steps);
}
