import {fireVision} from './fire-isle.js';
import {useOriginalModel} from './model-selection.js';
export const orreryVision=state=>state.x===2892&&state.y===1420;

// display_area paints a 320 x 200 window at eight pixels per tile and
// skips lifts >= 4. Its focus is a map coordinate, often several tiles
// away from the participants. Keep the actors in that window in shot.
export function visionFrame(state){
  // The portable viewer calls 0x302 at the centre of Brion’s 21-tile
  // dial. Its focus never changes when somebody walks through the room.
  if(orreryVision(state))return {x:2895.18,z:1421.1,span:21.96,yaw:-.53};
  if(fireVision(state))return {x:2191.5,z:1552,span:22,yaw:-.24,pitch:-.77};
  const cast=state.objects.filter(o=>o.actor&&o.z<state.skipLift&&
    o.x>=state.x-20&&o.x<state.x+20&&o.y>=state.y-12&&o.y<state.y+12);
  if(!cast.length)return {x:state.x,z:state.y,span:12};
  const xs=cast.map(o=>o.x),zs=cast.map(o=>o.y);
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs);
  return {x:(left+right)/2,z:(top+bottom)/2,span:Math.max(8,Math.hypot(right-left,bottom-top)+2.5)};
}

// Only a fitted stand-in borrows the sage's rig. The original models
// have their own faces and robes on shape 227.
export function visionActor(o){
  if(o.shape!==227||(o.npc!==270&&o.npc!==272))return o;
  if(useOriginalModel('npc-'+o.npc))return {...o,human:1};
  return {...o,castNpc:o.npc,npc:246,shape:318,human:1};
}
