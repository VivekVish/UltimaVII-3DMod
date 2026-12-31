import {lostForestItem} from './forest-items.js';
import {caveContact} from './journal-caves.js';

const blorn=[208,'Blorn',{x:2193,y:1250,name:'The Gilded Lizard'}];
const miner=[211,'Lap-Lem',{x:2149,y:1077,name:'Vesper'}];
export const amuletFlags=[0x283,0x280,0x299,0x282,0x281,0x2df];
export const vesperEntrance={name:'Vesper mine',x:2151,y:929};
const workface=p=>p&&p.x>=2016&&p.x<=2143&&p.y>=934&&p.y<=972;
// The locked storeroom extends west of the miners’ work area.
export const inVesperMine=p=>p?.map===0&&p.dungeon&&p.x>=2000&&p.x<=2165&&p.y>=911&&p.y<=972;

// The western passages continue beyond the area labelled Vesper mine.
// Keep both the miner's shift and the trip home active in these galleries.
export const inMineTunnels=at=>inVesperMine(at)||at.map===0&&at.dungeon&&(
  at.x>=2128&&at.x<2192&&at.y>=880&&at.y<928||
  at.x>=2000&&at.x<=2080&&at.y>972&&at.y<=1023||
  at.x>=1952&&at.x<2000&&at.y>=1008&&at.y<=1055||
  at.x>=1920&&at.x<1968&&at.y>=1040&&at.y<=1087||
  at.x>=1872&&at.x<1920&&at.y>=1056&&at.y<=1087);
// The machines and rock outcrops sit on otherwise walkable terrain.
// At the lead machine the only way back out is around its north edge.
export const mineRoute=(x,y)=>({bounds:[1872,880,2191,1087],goals:[[x,y]],
  blocked:(x,y)=>x>=2043&&x<=2047&&y>=918&&y<=922||
    x>=2037&&x<=2040&&y>=918&&y<=921||
    x>=1883&&x<=1887&&y>=1077&&y<=1081||
    x>=1877&&x<=1880&&y>=1077&&y<=1084});
const entrance=mineRoute(2151,927);
const work=mineRoute(2040,952);

export function leaveVesperMine(step,at){
  delete step.point;
  step.leaveMine=true;
  step.localHint=at.caveMarker?.name==='Cave marker'?'Clear your cave marker in J to follow the exit route.':
    at.x>=2150&&at.x<=2153&&at.y>=925?'Walk south out of the mine.':'Press P to return to the mine entrance.';
  if(at.z!==0||at.caveMarker)return;
  step.caveTurn=at.y===927&&at.x>=2150&&at.x<=2153?{pause:step.localHint,face:Math.PI}:
    at.caveGuide?.(at,entrance);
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
  }else if(inMineTunnels(at)){
    delete step.contact;
    if(!mining)return leaveVesperMine(step,at);
    const target=step.point;
    delete step.point;
    if(at.z!==0||at.caveMarker)return;
    const here='Look for the gargoyle miner in the western galleries.';
    step.caveTurn=caveContact(at,target,step.text||'Speak to the gargoyle miner.')??
      at.caveGuide?.(at,work)??{pause:here};
    step.localHint=step.caveTurn.pause||here;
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
