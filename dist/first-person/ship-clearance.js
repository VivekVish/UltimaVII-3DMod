import {bridgeRail} from './arch-bridge.js';

// Keep this in sync with barge_clearance in barge.cc. The road and
// railings at the crown of a stepped bridge start at lift four.
export const bridgeLift=4,shipHeight=bridgeLift+1;

// The prow and rudder overhang the hull. Leave one tile around raised
// bridge rails on the chart, including when plotting a turn.
export function bridgeMargin(o){
  return o.z===bridgeLift&&!o.actor&&bridgeRail(o.shape)?1:0;
}

export function shipObstacle(ship,o){
  if(!o.solid||o.aboard||o.id!=null&&o.id===ship.id||!(o.z<shipHeight&&o.z+o.h>0))return;
  const m=bridgeMargin(o);
  return m?{...o,x:o.x+m,y:o.y+m,w:o.w+2*m,d:o.d+2*m}:o;
}

// An older save can have part of the ship under a bridge. Withdraw
// straight along the keel without turning. Within one hull length the
// final footprint covers every newly entered tile, so checking it also
// checks the entire retreat. Prefer backing out for equal distances.
export function bridgeExit(ship,objects,clear){
  const {x,y,w,d,dir}=ship;
  if(!objects.some(item=>{
    if(item.z!==bridgeLift||item.actor)return false;
    const o=shipObstacle(ship,item);
    return o&&o.x>x-w&&o.x-o.w<x&&o.y>y-d&&o.y-o.d<y;
  }))return [];
  const [u,v]=[[0,1],[-1,0],[0,-1],[1,0]][dir];
  for(let n=1;n<=(u?w:d);n++)for(const sign of [1,-1]){
    const dx=sign*u,dy=sign*v;
    if(!clear(x+n*dx,y+n*dy))continue;
    const path=[];
    for(let i=1;i<=n;i++)path.push({x:x+i*dx,y:y+i*dy,dx,dy});
    return path;
  }
  return null;
}
