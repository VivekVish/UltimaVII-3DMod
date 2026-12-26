import {localPath} from './footpath.js';
import {shipObstacle,bridgeExit} from './ship-clearance.js';

const {abs,max,min}=Math;
const directions=[[0,-1],[1,0],[0,1],[-1,0]];
const moves=[...directions,[1,-1],[1,1],[-1,1],[-1,-1]];
const center=h=>({x:h.x-h.w/2,y:h.y-h.d/2,dir:h.dir});
const same=(p,q)=>p.x===q.x&&p.y===q.y;
const at=(p,q)=>same(p,q)&&p.dir===q.dir;
const tile=(p,dx,dy,n)=>({x:p.x+dx*n,y:p.y+dy*n});
const water=n=>n!==0xffff&&!!(n&0x8000);
const reach=22;
function cell(scene,x,y){
  const r=scene.radius;
  if(abs(x-scene.x)>r||abs(y-scene.y)>r)return 0xffff;
  return scene.cells[(y-scene.y+r)*(2*r+1)+x-scene.x+r];
}
const dry=(scene,x,y)=>!(cell(scene,x,y)&0x8000);

// Four-tile timber and stone pier sections sit one lift above the sea.
// The same floors also occur in houses, so require water underneath.
function pier(scene,o){
  if((o.shape!==367&&o.shape!==1014)||o.z!==1||o.h!==1||o.w!==4||o.d!==4)return false;
  for(const x of [o.x,o.x-3])for(const y of [o.y,o.y-3]){
    if(water(cell(scene,x,y)))return true;
  }
  return false;
}
function close(ship,o){
  return max(ship.x-ship.w+1-o.x,o.x-3-ship.x,ship.y-ship.d+1-o.y,o.y-3-ship.y)<=reach;
}
function canDock(state,scene){
  const h=state.ship;
  return !!(h&&!h.carpet&&!state.boarding&&!state.map&&!state.combat&&scene?.cells&&
    min(h.w,h.d)===6&&max(h.w,h.d)===22);
}
export function nearPier(state,scene){
  return canDock(state,scene)&&scene.objects.some(o=>pier(scene,o)&&close(state.ship,o));
}

// Sum the local survey once so each turn, hull and plank clearance
// check costs four lookups. Never steer into unsurveyed water.
function clearance(state,scene){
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

// The whole lip of a beach landing must meet land. Keep both middle
// lanes clear so walking straight back at the plank works from either.
// A raised pier can have posts or rails beside the chosen aisle.
function walkable(scene,footing,{hinge,rail,dx,dy,shore}){
  const z=shore?0:2;
  function laneClear(start,end){
    for(let n=4;n<=end;n++){
      const {x,y}=tile(start,dx,dy,n);
      if(shore&&!dry(scene,x,y))return false;
      if(footing(x,y,z)!==z||n===4&&footing(x,y,1)!==z)return false;
    }
    return true;
  }
  if(!shore)return laneClear(rail,6);
  for(let lane=0;lane<4;lane++){
    const start=tile(hinge,abs(dy),abs(dx),-lane);
    if(!laneClear(start,lane===0||lane===3?4:6))return false;
  }
  return true;
}

// Once the real plank has unfolded, check the step back up from the
// beach (or down from a quay) and the rest of the way to the rail.
function canReturn(footing,{rail,dx,dy,shore}){
  let lift=shore?0:2;
  for(let n=3;n>=0;n--){
    const {x,y}=tile(rail,dx,dy,n);
    lift=footing(x,y,lift);
    if(lift!==1)return false;
  }
  return true;
}

// A saved or manually lowered plank may touch the beach at just one
// corner. If W points straight at it across a gap, line up on land,
// one checked step at a time. Never walk on water or move the ship.
export function boardingStep(state,scene,dx,dy,footing){
  if(state.z!==0||state.ship||state.combat||state.map||state.dungeon||state.wizardEye||!scene?.cells||
     abs(dx)+abs(dy)!==1||!dry(scene,state.x,state.y))return;
  const next=tile(state,dx,dy,1);
  if(!water(cell(scene,next.x,next.y))||footing(next.x,next.y,0)!==-1)return;
  const clear=p=>dry(scene,p.x,p.y)&&footing(p.x,p.y,0)===0;
  function reachesTip(p,gap){
    for(let n=1;n<=gap;n++)if(!clear(tile(p,dx,dy,n)))return false;
    const tip=tile(p,dx,dy,gap+1);
    return footing(tip.x,tip.y,0)===1;
  }
  for(const o of scene.objects){
    if(o.shape!==150||o.z!==0||o.w!==(dx?3:4)||o.d!==(dy?3:4))continue;
    const [outX,outY]=directions[(o.frame+1)%4];
    if(dx!==-outX||dy!==-outY)continue;
    // The southeast anchor is at the far end when facing east or south.
    const gap=(o.x-state.x)*dx+(o.y-state.y)*dy-(dx+dy>0?3:1);
    const lane=dx?o.y-state.y:o.x-state.x;
    if(gap<1||gap>3||lane<0||lane>3)continue;
    for(const side of [-1,1]){
      const x=dy?side:0,y=dx?side:0;
      const available=side>0?lane:3-lane;
      for(let i=1;i<=available;i++){
        const p=tile(state,x,y,i);
        if(!clear(p))break;
        if(reachesTip(p,gap))return [x,y];
      }
    }
  }
}

export function planDock(state,scene,footing){
  if(!canDock(state,scene))return null;
  const h=state.ship,start=center(h);
  let clear;
  const fits=(x,y,dir)=>dir%2?clear(x+11,y+3,22,6):clear(x+3,y+11,6,22);
  // Opposite headings have identical clearance and panel locations.
  const key=(x,y,dir)=>(x+4096*y)*2+(dir&1);
  const goals=new Map();
  // Work back from the first step off the plank to the folded panel
  // on the rail, then to the centre of the 6 by 22 hull.
  function offer(edge,dx,dy,lane,shore){
    const rail=tile(edge,dx,dy,-4);
    const hinge={x:rail.x+lane*abs(dy),y:rail.y+lane*abs(dx)};
    const x=hinge.x-(dx===1?3:dx===-1?-2:2),y=hinge.y-(dy===1?3:dy===-1?-2:2);
    const k=key(x,y,abs(dy));
    if(goals.has(k))return;
    const plank=tile(hinge,dx,dy,dx+dy>0?3:1);
    const berth={x,y,dx,dy,hinge,plank,rail,landing:tile(edge,dx,dy,2),shore};
    clear??=clearance(state,scene);
    if(!clear(plank.x,plank.y,dx?3:4,dy?3:4)||!fits(x,y,abs(dy))||
       !walkable(scene,footing,berth))return;
    goals.set(k,berth);
  }
  for(const p of scene.objects){
    if(!pier(scene,p)||!close(h,p))continue;
    for(const [dx,dy] of directions)for(const lane of [2,1]){
      const x=p.x-(dx===1?3:dx===-1?0:lane),y=p.y-(dy===1?3:dy===-1?0:lane);
      offer({x,y},dx,dy,lane,false);
    }
  }
  const piers=goals.size;
  for(let y=h.y-h.d+1-reach;y<=h.y+reach;y++)for(let x=h.x-h.w+1-reach;x<=h.x+reach;x++){
    if(!dry(scene,x,y))continue;
    for(const [dx,dy] of directions)if(water(cell(scene,x-dx,y-dy)))offer({x,y},dx,dy,2,true);
  }
  if(!goals.size)return null;
  // Keep the closest beach as a fallback if the pier is unreachable.
  const exit=bridgeExit(h,scene.objects,(x,y)=>clear(x,y,h.w,h.d));
  if(!exit)return null;
  let root={...start,depth:0};
  for(const {dx,dy} of exit)
    root={x:root.x+dx,y:root.y+dy,dir:h.dir,dx,dy,maneuver:true,prev:root,depth:root.depth+1};
  const queue=[root],seen=new Set([key(root.x,root.y,root.dir)]);
  let fallback=null;
  for(let i=0;i<queue.length;i++){
    const p=queue[i],berth=goals.get(key(p.x,p.y,p.dir));
    if(berth&&(!fallback||!berth.shore)){
      const path=[];
      for(let q=p;q.prev;q=q.prev)path.push(q);
      const plan={path:path.reverse(),berth};
      if(!piers||!berth.shore)return plan;
      fallback=plan;
    }
    if(p.depth>=36)continue;
    function visit(dx,dy,dir){
      const x=p.x+dx,y=p.y+dy,k=key(x,y,dir);
      if(seen.has(k)||!fits(x,y,dir))return;
      if(dx&&dy&&(!fits(p.x,y,dir)||!fits(x,p.y,dir)))return;
      seen.add(k);
      queue.push({x,y,dir,dx,dy,maneuver:dir===p.dir,prev:p,depth:p.depth+1});
    }
    for(const [dx,dy] of moves)visit(dx,dy,p.dir);
    // The helm rotates about the integer centre, then advances one
    // tile in the new direction. Check both footprints before turning.
    if(fits(p.x,p.y,p.dir+1))for(const dir of [(p.dir+1)%4,(p.dir+3)%4])
      visit(...directions[dir],dir);
  }
  return fallback;
}

// The HUD runs every frame. Only repeat the search after a helm step
// or a new scenery survey. Pressing L always plans with live actors.
const hints=new WeakMap();
export function landingHint(state,scene,footing){
  if(!canDock(state,scene))return '';
  const ship=state.ship,previous=hints.get(scene);
  if(previous&&at(previous,ship))return previous.label;
  const berth=planDock(state,scene,footing)?.berth;
  const label=berth?(berth.shore?'Shore nearby':'Pier nearby'):'';
  hints.set(scene,{x:ship.x,y:ship.y,dir:ship.dir,label});
  return label;
}

// Continue the same cancellable route after the sail script gives the
// party back control on foot. Only the native scripts change the ship.
export function dockingRoute(start,scene,time,footing,use){
  const plan=planDock(start,scene,footing);
  if(!plan)return null;
  const {path,berth:b}=plan,{dx,dy}=b;
  const inboard=tile(b.rail,dx,dy,-1);
  const stop=message=>({message});
  const blocked=()=>stop('Docking blocked · Check the landing and try again');
  const hold={dx:0,dy:0,slow:true};
  let stage='steer',step=0,lastMove=time,previous=start,position=center(start.ship);
  let braking=!!start.ship.blocked,nextStep,recheck=0;
  function update(state,now,world){
    const h=state.ship;
    if(state.map||state.combat||state.locked||state.boarding||state.revision!==start.revision||
      state.hp<previous.hp||state.fireFrom!=null||h&&h.id!==start.ship.id||
      state.companions?.some(p=>p.hp<previous.companions?.find(q=>q.id===p.id)?.hp)||
      state.objects?.some(o=>o.hostile&&!o.fleeing&&o.hp>0&&!o.party&&
        (o.aboard||max(abs(o.x-state.x),abs(o.y-state.y))<=12)))
      return stop('Docking interrupted');
    if(!same(previous,state)){lastMove=now;nextStep=null;}
    previous=state;
    if(stage==='steer'){
      if(!h)return stop('Docking interrupted');
      // The player may still be pushing against land. Give the
      // released helm a tick to clear that previous failed step.
      if(braking&&h.blocked&&now-time<.5)return hold;
      braking=false;
      const current=center(h);
      if(!at(position,current)){
        if(!path[step]||!at(path[step],current))return blocked();
        position=path[step++];
        lastMove=now;
      }
      if(h.blocked||now-lastMove>2)return blocked();
      if(step<path.length){
        const move=path[step];
        return {dx:move.dx,dy:move.dy,maneuver:move.maneuver,slow:true};
      }
      // The regular survey can lag several helm steps. Confirm the
      // current hinge and approach before committing to furl the sails.
      if(!world.ship||!at(center(world.ship),current))return {...hold,survey:true};
      if(!world.objects.some(o=>o.aboard&&o.shape===781&&same(o,b.hinge))||
         !clearance(state,world)(b.plank.x,b.plank.y,dx?3:4,dy?3:4)||
         !walkable(world,footing,b)||
         !use(h.sail))return blocked();
      stage='furl';
      lastMove=now;
      return hold;
    }
    if(stage==='furl'){
      if(h)return now-lastMove>3?stop('Furl the sails with E'):hold;
      stage='deck';
      lastMove=now;
    }
    if(h)return stop('Docking interrupted');
    if(stage==='lower'){
      if(!world.objects.some(o=>o.shape===150&&same(o,b.plank))||
         !walkable(world,footing,b)||!canReturn(footing,b))
        return now-lastMove>1.5?stop('Gangplank blocked · Check the landing'):{...hold,survey:true};
      stage='cross';
      lastMove=now;
    }
    const end=stage==='deck'?inboard:b.landing;
    if(same(state,end)){
      if(stage==='cross')return stop('Ashore');
      const panel=world.objects.find(o=>o.shape===781&&same(o,b.hinge));
      if(!panel||!use(panel.id))return stop('Gangplank unavailable');
      stage='lower';
      lastMove=now;
      return {...hold,survey:true};
    }
    // Walk the real aisle and plank. A blocked step can be a follower
    // changing seats. Give them a moment, then leave control on deck.
    if(now-lastMove>2.5)return stop('Way blocked · Continue on foot');
    if(!nextStep||now>=recheck){
      // As on a walking route, allow Exult to ask a companion to step
      // aside if the party fills the only open aisle.
      const search=throughParty=>localPath(state,end,(x,y,z)=>{
        const lift=footing(x,y,z);
        if(lift===1||lift===2||stage==='cross'&&b.shore&&lift===0&&dry(world,x,y))return lift;
        return throughParty&&state.objects?.some(o=>o.party&&o.x===x&&o.y===y&&o.z===z)?z:-1;
      },()=>10,new Set(),0,22,null,500);
      let route=search(false);
      if(!route.length||!same(route.at(-1),end))route=search(true);
      nextStep=hold;
      if(route.length&&same(route.at(-1),end)){
        const i=route[0].x-state.x,j=route[0].y-state.y;
        nextStep={dx:i,dy:j,slow:true,bearing:Math.atan2(i,-j)};
      }
      recheck=now+.35;
    }
    return nextStep;
  }
  return {docking:true,update,get furling(){return stage==='furl';},
    get label(){return {steer:b.shore?'Approaching shore':'Approaching pier',furl:'Furling sails',deck:'Walking to gangplank',
      lower:'Lowering gangplank',cross:'Going ashore'}[stage];}};
}
