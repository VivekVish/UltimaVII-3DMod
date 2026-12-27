import {fixedChunks} from './fixtures.js';
import {shipObstacle,bridgeExit,bridgeLift,bridgeMargin,shipHeight} from './ship-clearance.js';

// A ship's native anchor is its southeast tile. Its centre stays put
// during a turn, but both the anchor and the captain's seat move.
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
  const blocked=new Uint8Array(size*size),height=new Uint16Array(size),rows=[],across=[],spans=[];
  function block(i,j,z,packed){
    const shape=packed&1023,flags=tfa[shape*3];
    if(z>=shipHeight||!(flags&8)||!(flags>>5))return;
    const dims=tfa[shape*3+2],a=dims&7,b=dims>>3&7;
    const width=(packed&0x8000?b:a)+1,depth=(packed&0x8000?a:b)+1;
    let margin=0;
    if(z===bridgeLift){
      const span={x:i,y:j,z,w:width,d:depth,h:flags>>5,solid:true,shape};
      spans.push(span);
      margin=bridgeMargin(span);
    }
    const left=Math.max(0,i-width+1-margin),right=Math.min(size,i+1+margin);
    for(let k=Math.max(0,j-depth+1-margin);k<=j+margin&&k<size;k++)
      blocked.fill(1,k*size+left,k*size+right);
  }
  // A terrain rock can cover water north and west of its map tile.
  // Mark it alongside fixed scenery before counting open hull positions.
  const terrain=read.packed??read;
  let deadline=performance.now()+6;
  for(let y=0;y<size;y++){
    if(!(y&15))for(let x=0;x<size;x+=16)visit(x,y,block);
    for(let x=0;x<size;x++){
      const packed=terrain(x,y),flags=tfa[(packed&1023)*3];
      if(!(flags&16))blocked[y*size+x]=1;
      if(flags>>5)block(x,y,0,packed);
    }
    if(!(y&15)&&performance.now()>deadline){await pause();deadline=performance.now()+6;}
  }
  for(let y=0;y<size;y++){
    const row=rows[y]=[],turned=across[y]=[];
    let run=0,side=0;
    for(let x=0;x<size;x++){
      height[x]=blocked[y*size+x]?0:height[x]+1;
      run=height[x]>=d?run+1:0;
      if(run===w)row.push({l:x,r:x,y});
      else if(run>w)row[row.length-1].r=x;
      side=height[x]>=w?side+1:0;
      if(side===d)turned.push({l:x,r:x,y});
      else if(side>d)turned[turned.length-1].r=x;
    }
    if(!(y&15)&&performance.now()>deadline){await pause();deadline=performance.now()+6;}
  }
  return {rows,across,tfa,w,spans};
}

// Actors move between surveys. Prefer their live positions while keeping
// scenery and other vessels from the detailed scene.
function obstacles(state,scene,visit){
  function check(item){
    const o=shipObstacle(state.ship,item);
    return o&&visit(o);
  }
  return state.objects?.some(check)||scene?.some(o=>(!o.actor||!state.objects)&&check(o));
}

// A moving obstacle can close or split a channel. Apply these cuts only
// to this voyage, leaving the reusable chart intact for the next trip.
function nearby(rows,state,scene,w,d,rejected){
  const open=rows.slice();
  function cut(y,left,right){
    if(!open[y]?.some(p=>p.l<=right&&p.r>=left))return;
    const row=[];
    for(const p of open[y]){
      if(p.r<left||p.l>right){row.push(p);continue;}
      if(p.l<left)row.push({...p,r:left-1});
      if(p.r>right)row.push({...p,l:right+1});
    }
    open[y]=row;
  }
  obstacles(state,scene,o=>{
    const left=o.x-o.w+1,right=o.x+w-1;
    for(let y=Math.max(0,o.y-o.d+1);y<size&&y<o.y+d;y++)cut(y,left,right);
  });
  // A native refusal without a visible obstacle rules out just that
  // anchor and footprint. The same water may be clear after a turn.
  for(const p of rejected)if(p.w===w&&p.d===d)cut(p.y,p.x,p.x);
  return open;
}

// Search connected channels. Retain the closest reachable approach when
// the marker itself is inland. Never steer toward a disconnected lake.
function reachable(chart,ship,approach){
  const {rows,ox,oy}=chart,x=ship.x+ox,y=ship.y+oy;
  const first=rows[y]?.find(p=>p.l<=x&&x<=p.r),seen=new Map();
  if(first)seen.set(first,{...first,x,cost:0});
  else if(approach){
    // A ship moored against the bank may have to slide or back out
    // before turning. Start each channel at its cheapest reachable
    // overlap, comparing both footprints about the same hull centre.
    for(const p of approach.values())for(const row of rows[p.y+oy]??[]){
      const l=Math.max(p.l+ox,row.l),r=Math.min(p.r+ox,row.r);
      if(l>r)continue;
      const entry=clamp(p.x+ox,l,r),cost=p.cost+Math.abs(entry-p.x-ox);
      if(cost<(seen.get(row)?.cost??Infinity))seen.set(row,{...row,x:entry,cost});
    }
  }
  if(!seen.size)return;
  const queue=[...seen.values()];
  for(let i=0;i<queue.length;i++){
    const p=queue[i];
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
  return seen;
}

function course(seen,goal){
  let best,nearest=Infinity,travel=Infinity;
  for(const p of seen.values()){
    const x=clamp(goal.x,p.l,p.r);
    const distance=(x-goal.x)**2+(p.y-goal.y)**2,cost=p.cost+Math.abs(x-p.x);
    if(distance<nearest||distance===nearest&&cost<travel){
      best={x,node:p};nearest=distance;travel=cost;
    }
  }
  // Work back through the overlaps to avoid sailing around the far side
  // of a channel. Diagonal moves must fit in both rows at both columns.
  const steps=[];
  let target=best.x,p=best.node;
  while(p.prev){
    const l=Math.max(p.l,p.prev.l),r=Math.min(p.r,p.prev.r);
    target=clamp(target,l,r);
    steps.push({l,r,target,y:p.y});
    p=p.prev;
  }
  let {x,y}=p;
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

const axes=[[0,-1],[1,0],[0,1],[-1,0]];

// Chart coordinates throughout a trip use the original anchor. Convert
// to the real footprint and seat for each possible heading. Characters
// rotate about the half-tile centre, just like the other deck objects.
function headings(start,open,across){
  const h=start.ship,result=[];
  let x=start.x-h.x+(h.w-1)/2,y=start.y-h.y+(h.d-1)/2;
  for(let i=0;i<4;i++){
    const dir=(h.dir+i)%4,w=i%2?h.d:h.w,d=i%2?h.w:h.d;
    const ox=(w-h.w)/2,oy=(d-h.d)/2,rows=i%2?across:open;
    result[dir]={dir,w,d,ox,oy,rows,px:x-(h.w-1)/2,py:y-(h.d-1)/2};
    // Odd-sized barges have a different native pivot on each turn.
    if(h.w%2||h.d%2)break;
    [x,y]=[-y,x];
  }
  return result;
}

function fits(h,x,y){
  const a=x+h.ox;
  return h.rows[y+h.oy]?.some(row=>row.l<=a&&row.r>=a);
}

function clearStep(h,p,q){
  return fits(h,q.x,q.y)&&(p.x===q.x||p.y===q.y||fits(h,p.x,q.y)&&fits(h,q.x,p.y));
}

// The renderer can follow a diagonal between the four native angles.
// Only swing the ends of the ship out over a clear square of water.
function roomToSwing(vertical,p){
  const extra=(vertical.d-vertical.w)/2,x=p.x+vertical.ox;
  return vertical.rows[p.y+vertical.oy]?.some(r=>r.l<=x-extra&&r.r>=x+extra);
}

// Keep the least costly way of reaching each heading along the channel.
// Prefer facing ahead, but retain the original safe course through
// narrows. A turn must fit *before* the helm advances its first tile.
function steer(points,heads,initial,finish){
  let choices=[{...points[0],h:initial,cost:0}];
  for(let i=1;i<points.length;i++){
    const p=points[i-1],q=points[i],dx=q.x-p.x,dy=q.y-p.y;
    // Get_direction4 resolves both diagonal ties along the east-west axis.
    const forward=dx?(dx>0?1:3):(dy>0?2:0);
    const next=[];
    for(const h of heads){
      if(!h||!fits(h,p.x,p.y)||!clearStep(h,p,q))continue;
      const [u,v]=axes[h.dir],dot=dx*u+dy*v;
      let best;
      for(const prev of choices){
        const turn=prev.h!==h;
        let cost=prev.cost+(dot>0?1:dot===0?3:5),parent=prev;
        if(turn){
          cost+=4;
          if(h.dir!==forward){
            // Approach from one tile astern. The native helm turns
            // and advances in a single command, so doing this in the
            // opposite order would make the ship back up after a turn.
            const via={x:q.x-u,y:q.y-v};
            if(dot<0||!clearStep(prev.h,p,via)||!fits(h,via.x,via.y))continue;
            const [a,b]=axes[prev.h.dir];
            cost+=3-((via.x-p.x)*a+(via.y-p.y)*b);
            parent={...via,h:prev.h,prev};
          }
        }
        if(!best||cost<best.cost)best={...q,h,cost,prev:parent};
      }
      if(best)next.push(best);
    }
    if(!next.length)return;
    choices=next;
  }
  const end=choices.find(p=>p.h===finish);
  if(!end)return;
  const steps=[];
  for(let p=end;p;p=p.prev)steps.push(p);
  return {steps:steps.reverse(),cost:end.cost};
}

// Reuse the water chart, but start each approach at the live helm.
// A newly sighted ship can require a different final heading at the pin.
function plotVoyage(start,to,scene,water,rejected){
  const ship=start.ship,{w,d,dir}=ship;
  const open=nearby(water.w===w?water.rows:water.across,start,scene,w,d,rejected);
  const turned=nearby(water.w===w?water.across:water.rows,start,scene,d,w,rejected);
  const heads=headings(start,open,turned),initial=heads[dir];
  const clear=(x,y)=>fits(initial,x,y);
  const exit=clear(ship.x,ship.y)?[]:bridgeExit(ship,water.spans.concat(scene??[],start.objects??[]),clear);
  if(!exit)return;
  const origin=exit.at(-1)??ship;
  // Plot the final approach for each seat offset. Prefer an exact pin
  // over saving a turn, and the closest reachable coast for inland pins.
  let trip;
  function plot(chart,approach){
    const seen=reachable(chart,origin,approach);
    if(!seen)return;
    for(const finish of heads){
      if(!finish)continue;
      const x=to.x-finish.px,y=to.y-finish.py;
      const line=course(seen,{x:x+chart.ox,y:y+chart.oy});
      if(line.nearest&&fits(finish,x,y)||trip&&line.nearest>trip.nearest)continue;
      let points=chart===initial?line.path:line.path.map(p=>({x:p.x-chart.ox,y:p.y-chart.oy}));
      // Let steer check the whole departure, including the turn and
      // the first tile after it, as a single sequence of helm orders.
      if(approach&&(points[0].x!==origin.x||points[0].y!==origin.y))
        points=course(approach,points[0]).path.concat(points.slice(1));
      const plan=steer(points,heads,initial,finish);
      if(plan&&(!trip||line.nearest<trip.nearest||plan.cost<trip.cost))
        trip={...plan,nearest:line.nearest};
    }
    return seen;
  }
  const approach=plot(initial);
  // A narrow inlet may admit the ship only after a quarter turn.
  const other=heads[(dir+1)%4];
  if(other&&trip?.nearest!==0)plot(other,approach);
  if(!trip)return;
  if(exit.length){
    const prefix=[ship,...exit.slice(0,-1)].map(({x,y})=>({x,y,h:initial,withdrawing:true}));
    trip.steps=prefix.concat(trip.steps);
  }
  const vertical=w<=d?initial:other;
  const path=trip.steps.map(p=>({x:p.x+p.h.px,y:p.y+p.h.py}));
  return {...trip,heads,vertical,path};
}

const failed=message=>({path:null,message,update:()=>({message})});
export async function shipRoute(start,to,time,read,fs,scene){
  const ship=start.ship;
  if(!ship||ship.carpet||!inside(start)||!inside(ship)||!inside(to)||start.map||start.dungeon||to.map||to.dungeon||
    !Number.isInteger(ship.w)||!Number.isInteger(ship.d)||ship.w<1||ship.d<1)
    return failed('No sailing route · Choose a surface waypoint');
  const {w,d,id}=ship;
  let chart=charts.get(read);
  if(!chart||!(chart.w===w&&chart.d===d||chart.w===d&&chart.d===w)){
    chart={w,d,ready:channels(read,fs,w,d)};
    charts.set(read,chart);
  }
  const water=await chart.ready,rejected=[];
  const offshore=water.tfa[read(to.x,to.y)*3]&16;
  let trip=plotVoyage(start,to,scene,water,rejected);
  if(!trip||offshore&&trip.nearest>Math.max(w,d)**2)return failed('No sailing route · Choose a reachable waypoint');
  let index=0,lastMove=time,braking=!!ship.blocked,retryAt=0,attempts=0;
  const stop=message=>({message});
  const blocked='Passage blocked · Maneuver or choose another waypoint';
  const hold={dx:0,dy:0,slow:true};
  function replot(state,now,objects){
    if(now<retryAt)return hold;
    if(++attempts>6)return stop(blocked);
    const alternative=plotVoyage(state,to,objects,water,rejected);
    // Don't claim arrival at the current position or abandon a reachable
    // pin for a blocked approach. Give moving traffic a moment to clear.
    if(!alternative||alternative.steps.length<2||offshore&&alternative.nearest>trip.nearest){
      retryAt=now+.4;
      return {...hold,survey:true};
    }
    trip=alternative;
    index=0;
    braking=false;
    return command();
  }
  function command(){
    const {steps,vertical}=trip,at=steps[index],next=steps[index+1],h=next.h;
    const remaining=steps.length-1-index,i=next.x-at.x,j=next.y-at.y;
    const bend=steps[index+2],bearing=Math.atan2(i,-j);
    const slow=remaining<=2||h!==at.h||bend.h!==h||bend.x-next.x!==i||bend.y-next.y!==j;
    const [u,v]=axes[h.dir];
    const diagonal=i&&j&&i*u+j*v>0&&vertical&&roomToSwing(vertical,next);
    const sailingBearing=diagonal?bearing:h.dir*Math.PI/2;
    return {dx:i,dy:j,maneuver:h===at.h,bearing,sailingBearing,remaining,slow};
  }
  function update(state,now,objects){
    const {heads,steps,path}=trip;
    const hull=state.ship;
    const current=hull&&heads[hull.dir];
    if(!current||!inside(state)||hull.id!==id||hull.carpet||hull.w!==current.w||hull.d!==current.d||
        state.map||state.locked||state.boarding||state.combat||state.revision!==start.revision)
      return stop('Voyage interrupted');
    // A slow frame can contain several confirmed steps. Only accept a
    // position on the current leg, never skip ahead across a bend.
    const at=steps[index],x=hull.x-current.ox,y=hull.y-current.oy;
    const expected=steps[index+1];
    // The helm turns before stepping. It can stay turned after a failed
    // step, or slide in the old heading if the turn itself was refused.
    const missedTurn=expected&&expected.h!==at.h&&current===at.h&&x===expected.x&&y===expected.y;
    if(!missedTurn&&(x!==at.x||y!==at.y)){
      const n=Math.max(Math.abs(at.x-x),Math.abs(at.y-y));
      if(!expected||n>4||expected.h!==current||steps[index+n]?.h!==current||
        steps[index+n].x!==x||steps[index+n].y!==y||
        n*(expected.x-at.x)!==x-at.x||n*(expected.y-at.y)!==y-at.y)return stop('Off course · Plot a new route');
      index+=n;lastMove=now;
      // A short sidestep isn't enough to rule out getting stuck in a
      // loop. Reset the retry budget after sailing a full hull length.
      if(attempts&&index>=Math.max(w,d)){attempts=0;rejected.length=0;}
    }
    if(x+current.px!==state.x||y+current.py!==state.y||
       steps[index].h!==current&&!((hull.blocked||braking)&&expected?.h===current))return stop('Voyage interrupted');
    const remaining=path.length-1-index;
    if(!remaining)return {arrived:true,message:trip.nearest?'Nearest coast · E to furl sails':'Arrived · E to furl sails'};
    if(now-lastMove>2.5)return stop(blocked);
    const next=steps[index+1],h=next.h,i=next.x-x,j=next.y-y;
    if(braking)return hull.blocked?hold:replot(state,now,objects);
    if(hull.blocked||missedTurn){
      const failedAt=current===h?next:steps[index];
      rejected.push({x:failedAt.x+h.ox,y:failedAt.y+h.oy,w:h.w,d:h.d});
      braking=true;
      // Release the previous command for a native tick and refresh the
      // scenery before trying a different approach.
      return {...hold,survey:true};
    }
    // New obstacles and other boats are absent from the immutable chart.
    // The native helm has the final say for every tile and every passenger.
    const occupied=(o,a,b)=>o.x>a+h.ox-h.w&&o.x-o.w<a+h.ox&&o.y>b+h.oy-h.d&&o.y-o.d<b+h.oy;
    if(obstacles(state,objects,o=>{
      if(steps[index].withdrawing&&o.z===bridgeLift&&!o.actor&&occupied(o,x,y))return false;
      return occupied(o,next.x,next.y)||h!==current&&occupied(o,x,y)||
        i&&j&&(occupied(o,x,next.y)||occupied(o,next.x,y));
    }))return replot(state,now,objects);
    return command();
  }
  return {sailing:true,get path(){return trip.path;},update};
}
