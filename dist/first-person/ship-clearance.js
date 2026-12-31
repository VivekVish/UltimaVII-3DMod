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

export const water=n=>n!==0xffff&&!!(n&0x8000);

// Sum the local survey once so each turn, hull and plank clearance
// check costs four lookups. Never steer into unsurveyed water.
export function clearance(state,scene){
  const {min,max}=Math;
  const r=scene.radius,size=2*r+1,stride=size+1;
  const left=scene.x-r,top=scene.y-r;
  const blocked=new Uint8Array(scene.cells.length);
  for(let i=0;i<blocked.length;i++)if(!water(scene.cells[i]))blocked[i]=1;
  function mark(item){
    const o=shipObstacle(state.ship,item);
    if(!o)return;
    const x=o.x-left,y=o.y-top,l=max(0,x-o.w+1),end=min(size,x+1);
    if(l>=end)return;
    for(let j=max(0,y-o.d+1);j<=min(y,size-1);j++)blocked.fill(1,j*size+l,j*size+end);
  }
  for(const o of scene.objects)if(!o.actor)mark(o);
  for(const o of state.objects??[])if(o.actor)mark(o);
  const sums=new Uint16Array(stride*stride);
  for(let y=0;y<size;y++){
    let count=0;
    for(let x=0;x<size;x++){
      count+=blocked[y*size+x];
      const i=(y+1)*stride+x+1;
      sums[i]=count+sums[i-stride];
    }
  }
  return (x,y,w,d)=>{
    const b=x-left+1,v=y-top+1,a=b-w,u=v-d;
    return a>=0&&u>=0&&b<=size&&v<=size&&
      sums[v*stride+b]-sums[v*stride+a]===sums[u*stride+b]-sums[u*stride+a];
  };
}

// Keep the scenery survey between helm steps, but check moving traffic
// against the latest positions, even before the next scenery refresh.
export function sailingClearance(ship,scene){
  const clear=clearance({ship},scene);
  return (x,y,w,d,objects)=>clear(x,y,w,d)&&!objects?.some(o=>
    o.actor&&o.x>x-w&&o.x-o.w<x&&o.y>y-d&&o.y-o.d<y&&shipObstacle(ship,o));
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
