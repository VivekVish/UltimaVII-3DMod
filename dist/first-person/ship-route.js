import {fixedChunks} from './fixtures.js';

// A ship's native anchor is its southeast tile. Keep the heading fixed so
// the hull and every passenger translate together, even when moving astern.
const size=3072;
const inside=p=>p&&Number.isInteger(p.x)&&p.x>=0&&p.x<size&&Number.isInteger(p.y)&&p.y>=0&&p.y<size;
const clamp=(x,l,r)=>Math.max(l,Math.min(x,r));
const pause=()=>globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0));
const charts=new WeakMap();

// Reduce each row of open water to runs of valid hull anchors. A vertical
// count followed by a horizontal run checks the entire w by d footprint
// in one scan, without a search node for every tile of open sea.
async function channels(read,fs,w,d){
  const tfa=fs.readFile('/blackgate/static/tfa.dat'),visit=fixedChunks(fs);
  const blocked=new Uint8Array(size*size),height=new Uint16Array(size),rows=[];
  let deadline=performance.now()+6;
  for(let y=0;y<size;y+=16){
    for(let x=0;x<size;x+=16)visit(x,y,(i,j,z,packed)=>{
      const shape=packed&1023,flags=tfa[shape*3];
      // Barge_object::step checks four lifts above the waterline.
      if(z>=4||!(flags&8)||!(flags>>5))return;
      const dims=tfa[shape*3+2],a=dims&7,b=dims>>3&7;
      const left=Math.max(0,i-(packed&0x8000?b:a));
      for(let k=Math.max(0,j-(packed&0x8000?a:b));k<=j;k++)
        blocked.fill(1,k*size+left,k*size+i+1);
    });
    if(performance.now()>deadline){await pause();deadline=performance.now()+6;}
  }
  for(let y=0;y<size;y++){
    const row=rows[y]=[];
    let run=0;
    for(let x=0;x<size;x++){
      height[x]=!blocked[y*size+x]&&(tfa[read(x,y)*3]&16)?height[x]+1:0;
      run=height[x]>=d?run+1:0;
      if(run===w)row.push({l:x,r:x,y});
      else if(run>w)row[row.length-1].r=x;
    }
    if(!(y&15)&&performance.now()>deadline){await pause();deadline=performance.now()+6;}
  }
  return {rows,tfa};
}

// Actors move between surveys. Prefer their live positions while keeping
// scenery and other vessels from the detailed scene.
function obstacles(state,scene,visit){
  const solid=o=>o.solid&&!o.aboard&&o.id!==state.ship.id&&o.z<4&&o.z+o.h>0;
  return state.objects?.some(o=>solid(o)&&visit(o))||
    scene?.some(o=>(!o.actor||!state.objects)&&solid(o)&&visit(o));
}

// A moving obstacle can close or split a channel. Apply these cuts only
// to this voyage, leaving the reusable chart intact for the next trip.
function nearby(rows,state,scene){
  const {w,d}=state.ship,open=rows.slice();
  obstacles(state,scene,o=>{
    const left=o.x-o.w+1,right=o.x+w-1;
    for(let y=Math.max(0,o.y-o.d+1);y<size&&y<o.y+d;y++){
      if(!open[y].some(p=>p.l<=right&&p.r>=left))continue;
      const row=[];
      for(const p of open[y]){
        if(p.r<left||p.l>right){row.push(p);continue;}
        if(p.l<left)row.push({...p,r:left-1});
        if(p.r>right)row.push({...p,l:right+1});
      }
      open[y]=row;
    }
  });
  return open;
}

// Search connected channels. Retain the closest reachable approach when
// the marker itself is inland. Never steer toward a disconnected lake.
function course(rows,start,goal){
  const first=rows[start.y].find(p=>p.l<=start.x&&start.x<=p.r);
  if(!first)return;
  const origin={...first,x:start.x,cost:0},queue=[origin],seen=new Map([[first,origin]]);
  let best,nearest=Infinity,travel=Infinity;
  for(let i=0;i<queue.length;i++){
    const p=queue[i],x=clamp(goal.x,p.l,p.r);
    const distance=(x-goal.x)**2+(p.y-goal.y)**2,cost=p.cost+Math.abs(x-p.x);
    if(distance<nearest||distance===nearest&&cost<travel){
      best={x,node:p};nearest=distance;travel=cost;
    }
    for(const y of [p.y-1,p.y+1])for(const row of rows[y]??[]){
      if(row.l>p.r)break;
      if(row.r<p.l)continue;
      const l=Math.max(p.l,row.l),r=Math.min(p.r,row.r);
      const entry=clamp(p.x,l,r),cost=p.cost+1+Math.abs(entry-p.x);
      if(cost>=(seen.get(row)?.cost??Infinity))continue;
      const q={...row,x:entry,cost,prev:p};
      seen.set(row,q);queue.push(q);
    }
  }
  // Work back through the overlaps to avoid sailing around the far side
  // of a channel. Diagonal moves must fit in both rows at both columns.
  const steps=[];
  let target=best.x;
  for(let p=best.node;p.prev;p=p.prev){
    const l=Math.max(p.l,p.prev.l),r=Math.min(p.r,p.prev.r);
    target=clamp(target,l,r);
    steps.push({l,r,target,y:p.y});
  }
  let {x,y}=start;
  const path=[{x,y}];
  for(const step of steps.reverse()){
    while(x<step.l||x>step.r){
      x+=Math.sign(step.target-x);
      path.push({x,y});
    }
    x+=Math.sign(step.target-x);
    y=step.y;
    path.push({x,y});
  }
  while(x!==best.x){x+=Math.sign(best.x-x);path.push({x,y});}
  return {path,nearest};
}

const failed=message=>({path:null,message,update:()=>({message})});
export async function shipRoute(start,to,time,read,fs,scene){
  const ship=start.ship;
  if(!ship||ship.carpet||!inside(start)||!inside(ship)||!inside(to)||start.map||start.dungeon||to.map||to.dungeon||
    !Number.isInteger(ship.w)||!Number.isInteger(ship.d)||ship.w<1||ship.d<1)
    return failed('No sailing route · Choose a surface waypoint');
  const {w,d,id,dir}=ship,dx=ship.x-start.x,dy=ship.y-start.y;
  let chart=charts.get(read);
  if(!chart||chart.w!==w||chart.d!==d){
    chart={w,d,ready:channels(read,fs,w,d)};
    charts.set(read,chart);
  }
  const {rows,tfa}=await chart.ready;
  const open=nearby(rows,start,scene),goal={x:to.x+dx,y:to.y+dy};
  const trip=course(open,ship,goal);
  const disconnected=trip?.nearest&&open[goal.y]?.some(p=>p.l<=goal.x&&goal.x<=p.r);
  if(!trip||disconnected||trip.nearest>Math.max(w,d)**2&&(tfa[read(to.x,to.y)*3]&16))
    return failed('No sailing route · Choose a reachable waypoint');
  const path=trip.path.map(p=>({x:p.x-dx,y:p.y-dy}));
  let index=0,lastMove=time;
  const stop=message=>({message});
  const blocked='Passage blocked · Maneuver or choose another waypoint';
  function update(state,now,objects){
    const hull=state.ship;
    if(!hull||!inside(state)||hull.id!==id||hull.carpet||hull.dir!==dir||hull.w!==w||hull.d!==d||
        state.map||state.locked||state.boarding||state.combat||state.revision!==start.revision)
      return stop('Voyage interrupted');
    if(hull.blocked)return stop(blocked);
    // A slow frame can contain several confirmed steps. Only accept a
    // position on the current leg, never skip ahead across a bend.
    const at=path[index];
    if(at.x!==state.x||at.y!==state.y){
      const next=path[index+1];
      const n=Math.max(Math.abs(at.x-state.x),Math.abs(at.y-state.y));
      if(!next||n>4||path[index+n]?.x!==state.x||path[index+n].y!==state.y||
        n*(next.x-at.x)!==state.x-at.x||n*(next.y-at.y)!==state.y-at.y)return stop('Off course · Plot a new route');
      index+=n;lastMove=now;
    }
    const remaining=path.length-1-index;
    if(!remaining)return {arrived:true,message:trip.nearest?'Nearest coast · E to furl sails':'Arrived · E to furl sails'};
    if(now-lastMove>2.5)return stop(blocked);
    const next=path[index+1],i=next.x-state.x,j=next.y-state.y;
    // New obstacles and other boats are absent from the immutable chart.
    // The native helm has the final say for every tile and every passenger.
    const x=next.x+dx,y=next.y+dy;
    if(obstacles(state,objects,o=>o.x>x-w&&o.x-o.w<x&&o.y>y-d&&o.y-o.d<y))return stop(blocked);
    const bend=path[index+2];
    const slow=remaining<=2||bend.x-next.x!==i||bend.y-next.y!==j;
    return {dx:i,dy:j,maneuver:true,bearing:Math.atan2(i,-j),remaining,slow};
  }
  return {path,update};
}
