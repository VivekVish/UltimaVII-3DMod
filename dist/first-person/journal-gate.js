import {inIsleDungeon,atCodex,guardianHall,throneRooms,gateChamber} from './atlas.js';
import {caveTerrain,hallPlank} from './atlas-caves.js';
import {inPrison,prisonPassage} from './gate-cells.js';
import {inPartitions,partitionPassage} from './gate-partitions.js';
import {inSouth,southPassage} from './gate-south.js';
import {inLake,lakePassage} from './gate-lake.js';
import {entryApproach} from './gate-entry.js';
import {chamberPassage} from './gate-chamber.js';
import {thronePassage} from './gate-thrones.js';
import {inChapel,chapelPassage} from './gate-chapel.js';
export {mountedPrism} from './gate-chamber.js';

// The two paired doors on the shrine steps and the western entrance all
// take 246. Opening one leaf rotates and sometimes moves only that leaf
// (010e/0178/01b0/01b1). The locked half left beside it isn't an obstacle.
function isleDoorHint(at,key){
  const west=at.x>=2634&&at.x<=2640&&Math.abs(at.y-2793)<=6;
  const row=!west&&Math.abs(at.x-2720)<=6&&at.y>=2832&&at.y<=2845?(at.y>=2839?2839:2832):0;
  if(!west&&!row)return;
  const closed=at.objects?.filter(o=>o.door&&o.z===0&&o.frame%4>=2&&
    (west?o.x===2634&&(o.y===2791||o.y===2795):o.y===row&&(o.x===2719||o.x===2723)));
  if(!closed?.length)return;
  if(closed.length===1)return west?'Go west through the open side of the doorway.':
    row===2839?'Go through the open side to the second pair of doors.':'Go north through the open side of the doorway.';
  if(closed.every(o=>o.locked)&&!key)return 'The barrier is locked. Look for the key in Hook’s quarters in Buccaneer’s Den.';
  return (row===2832?'Face the second pair':'Face either door')+' and press E. One open side is enough to pass.';
}

// Only guide to the two visible doors from the approach. The western
// entrance and the secrets beyond it remain for the player to find.
export function shrineApproach(at){
  if(at.map!==0||at.dungeon||at.ship||at.vision||at.wizardEye||at.z>2||
     at.x<2702||at.x>2737||at.y<2832||at.y>2860)return;
  let east=at.x>=2720;
  for(const y of [2839,2832]){
    if(at.y<y)continue;
    const closed=at.objects?.filter(o=>o.door&&o.z===0&&o.y===y&&
      (o.x===2719||o.x===2723)&&o.frame%4>=2);
    if(!closed?.length)continue;
    if(closed.length===1){
      // The hinge can move the open half out of this row.
      east=closed[0].x===2719;
      continue;
    }
    const door=closed.find(o=>o.x===(east?2723:2719));
    if(!door?.id)return;
    return {name:y===2839?'Outer shrine doors':'Inner shrine doors',x:east?2720:2719,y:y+2,
      z:0,range:0,focus:{id:door.id,x:east?2721:2718,y,height:1.42}};
  }
}

const raisedGate=o=>o.shape===935&&o.z===0&&o.y===2776&&(o.x===2615||o.x===2619);
// The open hall uses the surface walker. Face the passable tapestry
// before the switch is pulled, then line up with the lowered gate.
function hallApproach({x,y,z,objects=[],dungeon,ship}){
  if(dungeon||ship||z>1||x<2600||y<=2776)return;
  const gate=objects.find(raisedGate);
  if(gate)return {name:'Open gates',x:gate.x-2,y:2777,z:0,range:0,turn:0};
  if(objects.some(o=>o.shape===876&&o.z===0&&o.y===2776&&(o.x===2615||o.x===2619))&&
    objects.some(o=>o.shape===293&&o.z===0&&o.x===2600&&o.y===2781))
    return {name:'Tapestry by the bloodstains',x:2602,y:2779,z:0,range:0,turn:-Math.PI/2};
}

// The curtain on the eastern bank is the edge of the underground
// chart. Only offer a return once both approaches have been walked.
export function hallReturn(chart,at,step){
  if(!step?.blackGate||!guardianHall(at)||!at.dungeon||at.vision||at.wizardEye||at.ship||
      at.z>1||at.x>2599||Math.abs(at.y-2777)>4||!at.objects?.some(raisedGate))return;
  if(at.caveMarker&&!at.caveMarker.instruction)return;
  if(!at.objects.some(hallPlank)||![2594,2596,2599].every(x=>caveTerrain(chart,x,2777)==='trail'))return;
  const leg=at.caveMarker??chart.connected(at,(x,y)=>x===2599&&y===2777&&
    {x,y,name:'Tapestry',dungeon:true,turn:Math.PI/2,instruction:'Go east through the tapestry, then north through the open gates.'});
  if(!leg)return;
  step.leg=leg;
  step.localHint=at.x===leg.x&&at.y===leg.y?leg.instruction:at.walkingRoute?
    'Following your trail back to the tapestry.':'Press P to retrace your steps across the plank.';
}

function hallHint({x,y,objects=[]}){
  // The twin metal walls really change shape. Looking at the lever
  // alone can't establish whether the way north has opened.
  const walls=objects.filter(o=>o.z===0&&o.y===2776&&(o.x===2615||o.x===2619));
  const open=walls.some(raisedGate),shut=walls.some(o=>o.shape===876);
  if(open&&y>=2776){
    if(x>=2600)return 'Go through the opening in the north wall of the hall.';
    if(x>=2596)return 'Go east through the tapestry.';
    return objects.some(hallPlank)?'Follow the blood trail back east across the plank.':
      'Find a way back across the water to the east.';
  }
  if(!shut||y<2773)return;
  if(x<=2582&&objects.some(o=>o.shape===788&&o.x===2577&&o.y===2776&&o.frame===2))
    return 'Face the switch on the western wall and press E.';
  if(x<2593)return 'Follow the traces of blood west.';
  if(x<=2605&&y<=2782&&objects.some(o=>o.shape===912&&o.x===2601&&o.y===2780))
    return 'Walk west through the tapestry beside the bloodstains. Cross the plank.';
  return 'The twin gates are shut. Look for blood by the tapestry in the northwest corner of the hall.';
}

// The hall has no dungeon ceiling east of the tapestry. Do not issue
// an underground route across that boundary, a moving wall or a throne.
const barracks={bounds:[2612,2808,2683,2891],goals:[[2614,2808],[2617,2808]]};
// A short turn can end on the closed half of a double door before
// the room beyond comes into view. Aim at the open half if charted.
function barracksTurn(at){
  const turn=at.caveGuide?.(at,barracks);
  if(!turn||!at.caveMap||caveTerrain(at.caveMap,turn.x,turn.y)!=='door')return turn;
  const {x,y}=turn;
  const lanes=y===2810?[[2614,y],[2617,y]]:y===2847?[[2630,y],[2633,y]]:x===2639?[[x,2838],[x,2841]]:[];
  for(const [u,v] of lanes){
    const kind=caveTerrain(at.caveMap,u,v);
    if(kind==='trail'||kind==='floor')return {...turn,x:u,y:v};
  }
  return turn;
}
function gatePassage(step,at){
  const {x,y,objects=[]}=at;
  if(!at.dungeon||at.caveMarker||at.z>1)return;
  const stop=(pause,face)=>{step.localHint=pause;step.caveTurn={pause,face};};
  if(guardianHall(at)&&x<2600&&y>=2772&&y<=2782){
    const back=objects.some(raisedGate);
    if(back&&x===2599&&y===2777)return stop('Go east through the tapestry.',Math.PI/2);
    if(!back&&x<=2581&&Math.abs(y-2776)<=2){
      stop('Press E on the wall switch to open the twin gates.',-Math.PI/2);
      const button=objects.find(o=>o.shape===788&&o.x===2577&&o.y===2776);
      if(button)step.caveTurn.focus={id:button.id,x:button.x,y:button.y,height:.8};
      return;
    }
    if(!objects.some(hallPlank)&&(back?x<2595:x>2595))
      return stop('Find a way across the water before following the blood trail.');
    step.caveTurn={x:back?2599:2580,y:2777,range:0};
    return;
  }
  if(inPrison(at))return prisonPassage(step,at);
  if(!at.ship&&inSouth(at))return southPassage(step,at);
  if(!at.ship&&inPartitions(at))return partitionPassage(step,at);
  if(at.z!==0)return;
  if(x>=2612&&x<=2683&&y>=2808&&y<=2891&&!at.ship){
    if(y<=2809&&x<=2619)return stop(objects.some(raisedGate)?
      'Go north around the throne and through the open gates.':
      'Go north around the left side of the throne. Look for blood by the far tapestry.',0);
    step.caveTurn=barracksTurn(at);
    if(!step.caveTurn)return stop('Check the passage back to the barracks on the local map with J.');
    step.localHint=at.walkingRoute?'Returning through the barracks to the throne room.':
      'Press P to return through the barracks to the Guardian’s throne room.';
    return;
  }
}

export function gateArrival(step,at){
  const entrance=at.y>=2785&&at.y<=2801&&at.x>=2630&&at.x<=2654;
  const shrine=atCodex(at);
  const door=at.z<=2&&isleDoorHint(at,step.key);
  const approach=!step.workshop&&step.key&&(shrineApproach(at)??entryApproach(at,step));
  if(step.caveTurn)return;
  if(approach){
    step.approach=approach;
    const {x,y,name}=approach;
    step.point={x,y,name};
    if(!approach.focus){
      step.localHint=at.x===x&&at.y===y&&approach.hint||
        (at.walkingRoute?'Walking to the ':'Press P to reach the ')+name.toLowerCase()+'.';
      return;
    }
    step.localHint=at.x===x&&at.y===y?'Press E to open the door with the key in your pack.':
      at.walkingRoute?'Following the path to the shrine doors.':
      y===2841?'Press P to approach the doors to the north.':'Press P to approach the second pair of doors.';
    return;
  }
  if(door){
    delete step.point;
    step.localHint=door;
    if(at.dungeon&&!at.caveMarker)step.caveTurn={pause:door,face:-Math.PI/2};
    return;
  }
  if(inIsleDungeon(at)){
    delete step.point;
    if(!at.ship&&!at.caveMarker){
      if(gateChamber(at))return chamberPassage(step,at);
      if(inChapel(at))return chapelPassage(step,at);
      if(throneRooms(at))return thronePassage(step,at);
      if(inLake(at))return lakePassage(step,at);
    }
    const action=guardianHall(at)&&hallHint(at);
    const hall=guardianHall(at)&&hallApproach(at);
    if(hall){
      step.approach=hall;
      const {x,y,name}=hall;
      step.point={x,y,name};
      step.localHint=at.x===x&&at.y===y?action:
        (at.walkingRoute?'Walking to the ':'Press P to reach the ')+name.toLowerCase()+'.';
      return;
    }
    step.localHint=action||(at.dungeon?
      'Search the dungeon for the Black Gate. J shows the passages you have explored.':
      'Search for a way deeper into the complex.');
    gatePassage(step,at);
    if(!step.caveTurn&&at.dungeon&&!at.caveMarker&&(step.threshold||action))
      step.caveTurn={pause:step.localHint};
    return;
  }
  if(step.workshop){
    if(at.dungeon||Math.abs(at.x-1628)>16||Math.abs(at.y-1249)>14)return;
    const device=at.objects?.find(o=>o.shape===771&&!o.actor&&Math.abs(o.x-at.x)<=6&&Math.abs(o.y-at.y)<=6);
    delete step.point;
    step.localHint=device?'Look for Rudyom’s Wand. Press R to take it.':
      step.experiments?'Ask Rudyom about blackrock and his experiments, or look for his notebook.':
        'Search Rudyom’s workshop for his notes on blackrock.';
    return;
  }
  if(at.dungeon||at.z>2)return;
  const south=at.x>=2702&&at.x<=2737&&at.y>=2848&&at.y<=2860;
  const west=at.x>=2640&&at.x<2696&&at.y>=2776&&at.y<=2825;
  if(!entrance&&!shrine&&!south&&!west)return;
  delete step.point;
  if(entrance)step.localHint='Follow the passage west into the dungeon.';
  else if(south||shrine&&at.y>=2839)step.localHint='Approach the doors to the north.';
  else if(shrine)step.localHint='Search the shrine grounds for a dungeon entrance. Look west beyond the columns.';
  else step.localHint='Search the western side of the shrine grounds for a passage into the rock.';
}
