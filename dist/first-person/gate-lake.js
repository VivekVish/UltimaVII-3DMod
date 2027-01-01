import {inside,gateDirections} from './gate-route.js';
import {partitionHeight} from './arch-shutters.js';

const entry=[2784,2722,2827,2734],hall=[2820,2735,2827,2767];
const lair=[2833,2718,2862,2767],lake=[2817,2668,2879,2717];
const gates=[2820,2768,2843,2779];
const trap=[2803,2690,2816,2712];
const rooms=[entry,hall,gates,lair,lake,trap];
export const inLake=at=>at.dungeon&&rooms.some(room=>inside(at,room));

const westSwitch={bounds:entry,goals:[[2788,2727]]};
const passage=[2784,2722,2843,2779];
const switches=[[2771,2829,'left'],[2768,2832,'right']].map(([row,x,side])=>
  ({row,x,side,bounds:passage,goals:[[x,2774]]}));
const throughGates={bounds:passage,goals:[[2839,2767]]};
// The western trap ends at x=2816. The mirror is north of y=2668.
// Route around the full boulder footprint and the beam on the narrow
// north crossing. Tiles 84 and 14 are dry rock among the water tiles.
const bounds=[2817,2668,2879,2767];
const blocked=(x,y,read)=>read(x,y)===8||x>=2836&&x<=2840&&y>=2693&&y<=2697||
  x>=2841&&x<=2842&&y>=2686&&y<=2687;
const scroll={bounds,blocked,goals:[[2839,2699]]};
const east={bounds,blocked,goals:[[2879,2694]]};
const escapeLever={bounds:trap,goals:[[2806,2705]]};
const escape={bounds:[2803,2690,2818,2712],goals:[[2818,2691]]};

export function lakePassage(step,at){
  const {x,y}=at;
  const {find,stop,guide,wait}=gateDirections(step,at);
  // Never lead the party into the fire trap. If already caught inside,
  // aim from short of the trigger, then use the opening above the grate.
  if(inside(at,trap)){
    if(find(845,2816,2693))return guide(escape,'opening above the grate');
    if(find(936,2816,2697)){
      step.caveTurn={x:2818,y:2695,range:0};
      step.localHint='Leave through the open gate to the east.';
      return;
    }
    const handle=find(787,2806,2709);
    if(!handle)return stop('Look for a way out through the east wall.',Math.PI/2);
    if(x!==2806||y!==2705)return guide(escapeLever,'lever in the south of the room');
    return stop('The floor is trapped. Use Telekinesis on the lever or risk fire with E.',Math.PI,
      {id:handle.id,x:2806,y:2709,height:.32});
  }
  if(inside(at,entry)||inside(at,hall)||inside(at,gates)){
    const eastWall=find(303,2798,2729);
    if(x<2798&&eastWall){
      if(eastWall.frame!==4)return wait(2798,2729,Math.PI/2);
      if(x!==2788||y!==2727)return guide(westSwitch,'switch on the west wall');
      const button=find(788,2785,2727,1);
      return stop('Press E to open the passage east.',-Math.PI/2,
        button&&{id:button.id,x:2785.735,y:2727,height:partitionHeight});
    }
    // Each switch controls an independent row. Once the party passes
    // through a gate, it can close behind them.
    for(const lever of switches){
      if(x>=2836&&y<=lever.row)continue;
      const wall=find(876,2839,lever.row)??find(876,2843,lever.row);
      if(!wall)continue;
      if(x!==lever.x||y!==2774)return guide(lever,lever.side+' switch by the dragon gates');
      if(wall.frame!==4)return wait(wall.x,wall.y,0);
      const button=find(788,lever.x,2771,1);
      return stop('Press E on the '+lever.side+' switch to lower the gates.',0,
        button&&{id:button.id,x:lever.x,y:2771.735,height:partitionHeight});
    }
    return guide(throughGates,'dragon’s lair. The gates close behind you');
  }
  const note=find(797,2840,2697,3);
  if(!step.clue&&!step.scroll&&(note||Math.max(Math.abs(x-2840),Math.abs(y-2697))>40)){
    if(x!==2839||y!==2699)return guide(scroll,'scroll on the island');
    return stop('Press E to read the scroll on the boulder.',0,{id:note.id,x:2839.5,y:2696.5,height:1.74});
  }
  if(x>=2877&&y>=2692&&y<=2695){
    if(find(936,2880,2695)){
      step.localHint='Follow the passage east to the chapel switch.';
      step.caveTurn={x:2882,y:2694,range:0};
      return;
    }
    if(x===2879)return wait(2880,2695,Math.PI/2);
  }
  guide(east,'east gate by the lake');
}
