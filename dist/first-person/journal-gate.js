import {inIsleDungeon,atCodex,guardianHall,throneRooms} from './atlas.js';
import {caveTerrain,hallPlank} from './atlas-caves.js';
import {inPrison,prisonPassage} from './gate-cells.js';

// 03d5 places a specific prism on a specific socket. 082e checks the
// coordinates, two lifts of separation, and the frame, then removes
// 168 only when all three match. A loose item next to a base isn't set.
const sockets=[[2600,2588],[2593,2600],[2607,2600]];
const prismNames=['spherical','cube-shaped','tetrahedral'];
export function mountedPrism(objects,frame){
  const [x,y]=sockets[frame];
  const here=o=>o.frame===frame&&o.x===x&&o.y===y&&!o.actor;
  return objects.some(o=>o.shape===577&&o.z===1&&here(o))&&
    objects.some(o=>o.shape===981&&o.z===3&&here(o));
}

function chamberHint(step,at){
  const objects=at.objects||[],actors=at.actors||objects;
  const inRoom=o=>o.x>=2584&&o.x<2616&&o.y>=2580&&o.y<2624;
  if(!step.threshold||!inRoom(at))return;
  // Hook's death, not Batlin's health, advances 01fa. An unconscious
  // guard can remain in the room after the confrontation is over.
  const hook=actors.find(o=>o.npc===291&&o.shape===506&&o.hostile&&inRoom(o));
  if(hook?.asleep)return 'Hook is down but still alive. Use Y to lock on to him and X to strike.';
  const batlin=actors.some(o=>o.actor&&o.shape===403&&inRoom(o));
  if(actors.some(o=>o.hostile&&inRoom(o)&&(o.hp??1)>0&&
    (batlin||hook||Math.max(Math.abs(o.x-at.x),Math.abs(o.y-at.y))<=5)))return hook?
    'Defeat Hook and defend your party at the Black Gate.':'Defend yourself against the attackers at the Black Gate.';
  // 0608 and 06a9 are independent triggers. Crossing the threshold is
  // neither victory nor evidence that any of the defenders have left.
  if(batlin)return 'Confront the Fellowship at the Black Gate.';
  const bases=objects.filter(o=>o.shape===577&&o.z===1&&
    sockets[o.frame]?.[0]===o.x&&sockets[o.frame]?.[1]===o.y);
  if(bases.length!==3)return;
  const vacant=bases.filter(o=>!mountedPrism(objects,o.frame));
  if(vacant.length){
    const missing=vacant.find(o=>!step.prisms[o.frame]);
    if(missing){
      const name=prismNames[missing.frame];
      return objects.some(o=>o.shape===981&&o.frame===missing.frame&&inRoom(o))?
        'Pick up the '+name+' prism with R before fitting it.':'Find the missing '+name+' prism for the empty socket.';
    }
    return (3-vacant.length)+' / 3 prisms fitted. Face an empty socket and press E to fit the matching prism.';
  }
  if(objects.some(o=>o.shape===168&&inRoom(o)))return 'All three prisms are in place. Wait for the barrier to fall.';
  // 0303 can end the story. The original alternative, crossing the
  // gate (06dc), remains available. Never select or mark either ending.
  if(!objects.some(o=>o.shape===305&&o.x===2601&&o.y===2594))return;
  return step.wand&&step.advice?
    'To destroy the Gate, aim at it and press E to ready Rudyom’s Wand. You can also choose Use in your inventory.':
    'The way is clear. Decide what to do at the Black Gate.';
}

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

function passageHint(step,at){
  const {x,y,z,objects=[]}=at;
  const close=(a,b,r=5)=>Math.abs(x-a)<=r&&Math.abs(y-b)<=r;
  const seen=(shape,a,b)=>close(a,b)&&objects.some(o=>o.shape===shape&&o.x===a&&o.y===b);
  if(guardianHall(at))return hallHint(at);
  if(!step.innerKey&&seen(400,2596,2726))return 'Search the body at the end of the blood trail with E.';
  if(!step.northKey&&seen(801,2604,2550))return 'Check the backpack near the southern wall.';
  if(objects.some(o=>o.door&&o.locked&&o.z===0&&close(o.x,o.y)&&
    (o.x===2713&&o.y===2761||o.x===2777&&o.y===2197))){
    const ready=close(2713,2761)?step.innerKey:step.northKey;
    return ready?'The party has a matching key. Press E at the locked door.':
      'This door needs another key. Check the rooms you have passed.';
  }
  if(seen(797,2840,2697)&&!step.clue)return 'Read the scroll in this room with E.';
  if(z===0&&step.clue){
    // Watch the walls themselves. A lever can be thrown again and the
    // party may already own a Fellowship Medallion from another source.
    const wall=(a,b)=>objects.find(o=>o.x===a&&o.y===b&&o.z===0&&(o.shape===876||o.shape===935));
    if(x>=2881&&x<=2896&&y>=2673&&y<=2683){
      const north=wall(2889,2673);
      if(north?.shape===935)return 'The wall has lowered. Go north into the chapel.';
      if(north?.shape===876&&north.frame===4&&seen(788,2881,2679))
        return 'Face the western switch and press E. Watch the wall to the north.';
    }
    if(x>=2883&&x<=2894&&y>=2640&&y<=2652){
      const gates=[wall(2887,2640),wall(2891,2640)];
      if(gates.every(o=>o?.shape===935))return 'Both passages are open. Continue north through the chapel.';
      if(gates.every(o=>o?.shape===876&&o.frame===4)&&close(2888,2647)&&
        objects.some(o=>o.shape===955&&o.frame===1&&o.x===2888&&o.y===2647&&o.z===2&&!o.invisible&&!o.hidden))
        return 'Aim at the Fellowship Medallion on the altar and press R to take it.';
    }
  }
  if(seen(820,2839,2773)||seen(820,2855,2670))return 'Read the nearby plaque with E before going on.';
  if(!throneRooms(at))return;
  if(!step.clue&&step.scroll)return 'Read the scroll you found in the dungeon in your inventory.';
  if(seen(292,2775,2180))return step.virtue?'Return to the Throne of Many Changes.':
    'Inspect this throne and its plaque. Press E at the seat to sit down.';
  if(objects.some(o=>o.shape===292&&o.frame===22&&close(o.x,o.y))){
    if(step.clue&&!step.virtue)return 'The scroll mentions Change and Virtue. Explore each room before sitting again.';
    return 'Look for differences between the throne rooms. Press E at the seat to sit down.';
  }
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
const chapel={bounds:[2864,2641,2911,2703],goals:[[2884,2679]]};
const altar={bounds:chapel.bounds,goals:[[2888,2650]]};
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
  let route;
  if(step.clue&&x>=2868&&x<=2907&&y>=2641&&y<=2699){
    if(y>=2673&&objects.some(o=>o.shape===876&&o.x===2889&&o.y===2673)){
      if(x<=2885&&x>=2882&&Math.abs(y-2679)<=3)return stop('Face the western switch and press E.',-Math.PI/2);
      route=chapel;
    }else{
      if(Math.abs(x-2888)<=3&&y<=2651)return stop(step.localHint,0);
      route=altar;
    }
  }
  if(route&&at.caveGuide)step.caveTurn=at.caveGuide(at,route)??{pause:step.localHint};
}

export function gateArrival(step,at){
  const entrance=at.y>=2785&&at.y<=2801&&at.x>=2630&&at.x<=2654;
  const shrine=atCodex(at);
  const door=at.z<=2&&isleDoorHint(at,step.key);
  const approach=!step.workshop&&step.key&&shrineApproach(at);
  if(approach){
    step.approach=approach;
    const {x,y,name}=approach;
    step.point={x,y,name};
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
    const action=chamberHint(step,at)||passageHint(step,at);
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
    if(!step.caveTurn&&at.dungeon&&!at.caveMarker&&(throneRooms(at)||step.threshold||action))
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
