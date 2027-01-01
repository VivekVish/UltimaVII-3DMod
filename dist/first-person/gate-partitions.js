import {gateDirections} from './gate-route.js';
import {partitionHeight} from './arch-shutters.js';

// Four sets of linked shutters flank the central lever. Each switch
// opens some lanes while closing others. Read the shutters themselves,
// since the two switches for the same circuit can have different frames.
// A positive bit opens a link, a negative bit closes it.
const links=[
  ['west','near',-1,2764,2756,1,8],
  ['near','center',8,2771,2756,1,8],
  ['center','far',8,2780,2756,1,8],
  ['far','east',-1,2787,2756,1,8],
  ['east','cells',8,2796,2756,1,8]
];
for(const [side,outer,inner,gap] of [['north',2748,2755,2740],['south',2771,2764,2772]]){
  links.push(
    ['west',side+'West',1,2756,inner,8,1],
    [side+'West',side,-4,2764,gap,1,8],
    [side,side+'Switch',2,2772,outer,8,1],
    [side+'Switch','center',-2,2772,inner,8,1],
    [side,'east',4,2787,gap,1,8]);
}
const controls=[
  ['west',1,2753,2755],['near',2,2766,2755],
  ['northSwitch',4,2771,2750],['southSwitch',4,2771,2768],
  ['east',8,2787,2750]
];
const open=(state,bit)=>bit>0?!!(state&bit):!(state&-bit);
function room(x,y){
  if(x>=2796)return 'cells';
  if(x>=2787)return 'east';
  if(y>=2756&&y<=2763)return x<=2763?'west':x<=2771?'near':x<2780?'center':'far';
  const side=y<2756?'north':'south';
  if(x<=2763)return side+'West';
  return y>=2749&&y<=2770?side+'Switch':side;
}

// Search by number of pulls. A connected hallway costs no pull, so
// starting halfway around a bend still selects the same next control.
function nextControl(start,state,goal){
  const queue=[{start,state}],seen=new Set();
  for(const node of queue){
    const rooms=new Set([node.start]);
    for(const from of rooms)for(const [a,b,bit] of links){
      if(open(node.state,bit)&&(from===a||from===b))rooms.add(from===a?b:a);
    }
    if(rooms.has(goal))return node.first;
    for(const control of controls){
      const [from,bit]=control;
      if(!rooms.has(from))continue;
      const changed=node.state^bit,key=from+changed;
      if(seen.has(key))continue;
      seen.add(key);
      queue.push({start:from,state:changed,first:node.first??control});
    }
  }
}

// Keep each distance field stable while the party walks. The chart
// still checks every live tile, including followers and moving shutters.
const routes=new Map();
function path(state,u,v){
  const key=state+','+u+','+v;
  if(!routes.has(key)){
    const walls=links.filter(([,,bit])=>!open(state,bit));
    routes.set(key,{bounds:[2713,2732,2815,2787],goals:[[u,v]],
      blocked:(x,y)=>walls.some(([,,,a,b,w,h])=>x>=a&&x<a+w&&y>=b&&y<b+h)||
        x===2793&&y<=2734||x===2793&&y>=2782||x>=2774&&x<=2775&&y>=2759&&y<=2760});
  }
  return routes.get(key);
}
export const inPartitions=({x,y})=>x>=2713&&x<=2749&&y>=2753&&y<=2765||
  x>=2750&&x<=2787&&y>=2739&&y<=2780||x>=2788&&x<=2814&&y>=2734&&y<=2785;

export function partitionPassage(step,at){
  const {x,y,objects=[]}=at;
  // One pull can both raise and lower shutters. If P was pressed
  // mid-animation, wait for either end state before solving again.
  const moving=objects.find(o=>(o.shape===303||o.shape===876)&&o.z===0&&o.frame<4&&
    o.x>=2750&&o.x<=2796&&o.y>=2743&&o.y<=2779);
  if(moving){
    step.localHint='Waiting for the metal walls to finish moving.';
    step.caveTurn={x,y,waitForGate:{x:moving.x,y:moving.y,settle:true}};
    return;
  }
  const find=(u,v)=>objects.find(o=>o.x===u&&o.y===v&&o.z===0&&
    [303,876,935,936,828,845].includes(o.shape));
  const down=(u,v)=>[935,936].includes(find(u,v)?.shape);
  const state=+down(2759,2755)+2*down(2775,2748)+4*down(2787,2743)+8*down(2771,2759);
  const {stop,guide}=gateDirections(step,at);
  const walk=(u,v,name)=>guide(path(state,u,v),name);
  function handle(u,v){
    const center=u===2775,east=u===2771||u===2787||u===2801;
    const name=center?'central lever':'wall switch';
    const standX=u+(u===2801?3:east?2:0),standY=v+(east?0:2);
    if(x!==standX||y!==standY)return walk(standX,standY,name);
    const o=objects.find(o=>o.x===u&&o.y===v&&o.shape===(center?787:788));
    const focus=o&&{id:o.id,x:u+(east?.735:0),y:v+(east||center?0:.735),height:center?1.32:partitionHeight};
    if(u===2801)return stop('The switch is trapped. Use Telekinesis or risk poison with E.',-Math.PI/2,focus);
    stop(center?'Press E on the central lever to open the north and south passages.':
      'Press E on the wall switch. When the walls stop moving, press P.',east?-Math.PI/2:0,focus);
  }
  if(x<2750){
    if(!down(2750,2761))return handle(2743,2753);
    return walk(2752,2759,'switch puzzle');
  }
  const solved=find(2793,2734)?.shape===828;
  // A player who picked the south cell lock has chosen the well
  // branch. Face its switch from outside the poison trigger.
  if(solved&&x>=2802&&y>=2770){
    if(!down(2793,2798))return handle(2801,2775);
    const door=objects.find(o=>o.door&&o.shape===270&&o.x===2809&&o.y===2769);
    if(door){
      if(x!==2808||y!==2771)return walk(2808,2771,'cell door');
      return stop('Press E to open the cell door.',0,{id:door.id,x:2807.5,y:2769,height:1.35});
    }
  }
  // The northern path avoids the trapped lockpick rooms. Continue
  // south for a party that already opened the well passage.
  const south=solved&&down(2793,2798)&&y>=2756;
  const control=nextControl(room(x,y),state,solved?'east':'center');
  if(control){
    const [,,u,v]=control;
    return handle(u,u===2787&&y>=2764?2769:v);
  }
  if(!solved)return handle(2775,2760);
  if(south)return walk(2791,2787,'south passage to the well');
  return walk(2791,2732,'passage north of the switches');
}
