import {inside,gateDirections} from './gate-route.js';

// Roofed approaches to the chapel and the Throne of Many Changes.
// The two pink platforms on the long route are in separate map regions.
const switchRoom=[2880,2673,2895,2699];
const chapel=[2866,2640,2909,2672];
const statue=[2880,2590,2895,2639];
const maze=[2802,2577,2849,2590];
const upperMaze=[2816,2562,2849,2576];
const lowerMaze=[2820,2591,2849,2603];
const carpet=[2850,2560,2893,2589];
const platforms=[2788,2548,2811,2576];
const spiders=[2864,2504,2911,2559];
const westPad=[2881,2450,2926,2503];
const northHall=[2880,2192,2957,2365];
const rooms=[switchRoom,chapel,statue,maze,upperMaze,lowerMaze,carpet,platforms,spiders,westPad];
// Follow the bends of the northern passage without picking up the
// neighbouring underground rooms beyond the outer wall.
const inNorth=({x,y})=>inside({x,y},northHall)&&(
  y<2226?x<=2893:y<2238?x<=2909:y<2256?x>=2898&&x<=2909:
  y<2272?x>=2898&&x<=2925:y<2338?x>=2914&&x<=2925:x>=2914);
export const inChapel=at=>at.dungeon&&(inNorth(at)||rooms.some(room=>inside(at,room)));

const route=(bounds,x,y,blocked)=>({bounds,goals:[[x,y]],blocked});
// Never cut diagonally across the switch room's pink teleporter.
// Its destination is the far end of a different passage.
const offPad=(x,y)=>x>=2885&&x<=2888&&y>=2677&&y<=2680;
const lever=route(switchRoom,2883,2679,offPad);
const entry=route(switchRoom,2883,2682);
const north=route([2880,2671,2895,2699],2887,2671,offPad);
// The podium occupies (2888,2650..2651), just south of the altar.
const podium=(x,y)=>x===2888&&(y===2650||y===2651);
const altar=route(chapel,2887,2649,podium);
const lock=route([2866,2622,2909,2672],2887,2624,(x,y)=>podium(x,y)||
  x>=2887&&x<=2888&&y>=2646&&y<=2647);
const curtain=route([2848,2560,2893,2625],2848,2584,(x,y)=>x<=2882&&y>=2590);
const throughMaze=route([2802,2562,2849,2603],2807,2578);
const throne=route(platforms,2797,2553);
const firstPad=route([2864,2450,2926,2559],2888,2456);
const lastPad=route(northHall,2887,2197);

export function chapelPassage(step,at){
  const {x,y,objects=[]}=at;
  const {find,near,stop,walk,guide,wait}=gateDirections(step,at);
  // Stop at the edge. The player's next step onto the platform starts
  // the native teleport. A green pad next to it is the return route.
  function platform(path,u,v){
    if(!near(u,v,2))return guide(path,'pink teleporter');
    return stop('Walk straight onto the pink platform to teleport.',Math.atan2(u-x,y-v));
  }
  if(inside(at,platforms))return platform(throne,2797,2551);
  if(inNorth(at)){
    const field=y<=2224&&objects.find(o=>o.shape===768&&o.x>=2884&&o.x<=2892&&o.y>=2202&&o.y<=2216&&o.y<=y);
    if(field){
      if(y>field.y+4)return walk({x:2887,y:field.y+3,range:0},'energy barrier');
      return stop('Cast Dispel Field on the energy barrier to the north.',0,
        {id:field.id,x:field.x-((field.w??1)-1)/2,y:field.y,height:1.2});
    }
    return platform(lastPad,2887,2195);
  }
  if(inside(at,westPad)||inside(at,spiders))return platform(firstPad,2886,2456);
  if(inside(at,maze)||inside(at,upperMaze)||inside(at,lowerMaze)){
    if(x>=2806&&x<=2809&&y<=2579){
      if(!find(935,2809,2577)){
        if(y===2578)return wait(2809,2577);
        return walk({x:2807,y:2578,range:0},'metal gate');
      }
      return walk({x:2807,y:2575,range:0},'pink teleporter');
    }
    return guide(throughMaze,'gate beyond the invisible maze');
  }
  if(inside(at,carpet)||y<=2622)return guide(curtain,'southwestern tapestry');
  const door=find(270,2889,2622);
  if(inside(at,switchRoom)){
    const wall=find(876,2889,2673);
    if(wall&&wall.frame!==4)return wait(2889,2673);
    if(x>=2889&&y>=2677&&y<=2680)return walk({x:2890,y:2675,range:0},'north side of the platform');
    if(x>=2885&&y>=2681)return guide(entry,'west side of the platform');
    if(!wall){
      if(x<2885&&y>=2677)return walk({x:2883,y:2675,range:0},'chapel');
      return guide(north,'chapel');
    }
    if(x>=2885&&y<=2676)return walk({x:2883,y:2675,range:0},'west side of the platform');
    if(!near(2881,2679,3)||Math.abs(y-2679)>1||x<=2881)return guide(lever,'wall switch west of the platform');
    const button=find(788,2881,2679,1);
    return stop('Press E on the wall switch to open the chapel.',-Math.PI/2,
      button&&{id:button.id,x:2881.65,y:2679,height:.75});
  }
  if(y>2640){
    const wall=find(876,2887,2640)??find(876,2891,2640);
    if(wall){
      const jewel=find(955,2888,2647,2);
      if(!jewel||jewel.hidden||jewel.invisible||wall.frame!==4)return wait(wall.x,2640);
      if(!near(2888,2647,3)||podium(x,y))return guide(altar,'chapel altar');
      return stop('Press R to take the Fellowship Medallion and open the north wall.',0,
        {id:jewel.id,x:2888,y:2647,height:1.12});
    }
  }
  if(!near(2887,2622,3))return guide(lock,'door beyond the altar');
  if(!door)return guide(curtain,'passage behind the statue');
  const locked=door.locked??door.frame%4===2;
  return stop(locked&&!door.matchingKey?'Press U to pick the lock, then E to open the door.':
    'Press E to open the door beyond the altar.',0,{id:door.id,x:2887.5,y:2622,height:1.35});
}
