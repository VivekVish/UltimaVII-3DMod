import {localPath} from './footpath.js';

const {abs,max,min}=Math;
const directions=[[0,-1],[1,0],[0,1],[-1,0]];
const moves=[...directions,[1,-1],[1,1],[-1,1],[-1,-1]];
const center=h=>({x:h.x-h.w/2,y:h.y-h.d/2,dir:h.dir});
const same=(p,q)=>p.x===q.x&&p.y===q.y;
const at=(p,q)=>same(p,q)&&p.dir===q.dir;
const tile=(p,dx,dy,n)=>({x:p.x+dx*n,y:p.y+dy*n});
const water=n=>n!==0xffff&&!!(n&0x8000);

// Four-tile timber and stone pier sections sit one lift above the sea.
// The same floors also occur in houses, so require water underneath.
function pier(scene,o){
  if((o.shape!==367&&o.shape!==1014)||o.z!==1||o.h!==1||o.w!==4||o.d!==4)return false;
  const r=scene.radius;
  for(const x of [o.x,o.x-3])for(const y of [o.y,o.y-3]){
    if(abs(x-scene.x)>r||abs(y-scene.y)>r)continue;
    if(water(scene.cells[(y-scene.y+r)*(2*r+1)+x-scene.x+r]))return true;
  }
  return false;
}
function close(ship,o){
  return max(ship.x-ship.w+1-o.x,o.x-3-ship.x,ship.y-ship.d+1-o.y,o.y-3-ship.y)<=22;
}
export function nearPier(state,scene){
  const h=state.ship;
  return !!(h&&!h.carpet&&!state.boarding&&!state.map&&!state.combat&&scene?.cells&&
    min(h.w,h.d)===6&&max(h.w,h.d)===22&&scene.objects.some(o=>pier(scene,o)&&close(h,o)));
}

// Sum the local survey once so each turn, hull and plank clearance
// check costs four lookups. Never steer into unsurveyed water.
function clearance(state,scene){
  const r=scene.radius,size=2*r+1,stride=size+1;
  const left=scene.x-r,top=scene.y-r;
  const blocked=Uint8Array.from(scene.cells,n=>water(n)?0:1);
  function mark(o){
    if(!o.solid||o.aboard||o.id===state.ship.id||o.z>=4||o.z+o.h<=0)return;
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

// A folded panel is centred on each side of the 6 by 22 hull. Its
// three-tile extension must end exactly one step short of the pier.
function berthAt(p,dx,dy,clear,footing){
  const hinge={x:p.x+(dx===1?-7:dx===-1?4:0),y:p.y+(dy===1?-7:dy===-1?4:0)};
  const plank=tile(hinge,dx,dy,dx+dy>0?3:1);
  if(!clear(plank.x,plank.y,dx?3:4,dy?3:4))return;
  // A post or parapet may occupy one edge. Choose a clear central lane
  // with room to step off the end, checking the engine's actual lifts.
  for(const lane of [2,1]){
    const rail={x:hinge.x-lane*abs(dy),y:hinge.y-lane*abs(dx)};
    const landing=tile(rail,dx,dy,6);
    if(![4,5,6].every(n=>footing(rail.x+n*dx,rail.y+n*dy,1)===2))continue;
    const x=p.x+(dx===1?-10:dx===-1?6:-2),y=p.y+(dy===1?-10:dy===-1?6:-2);
    return {x,y,dx,dy,hinge,plank,rail,landing};
  }
}

export function planDock(state,scene,footing){
  if(!nearPier(state,scene))return null;
  const clear=clearance(state,scene),start=center(state.ship);
  const fits=(x,y,dir)=>dir%2?clear(x+11,y+3,22,6):clear(x+3,y+11,6,22);
  // Opposite headings have identical clearance and panel locations.
  const key=(x,y,dir)=>(x+4096*y)*2+(dir&1);
  const goals=new Map();
  for(const p of scene.objects){
    if(!pier(scene,p)||!close(state.ship,p))continue;
    for(const [dx,dy] of directions){
      const b=berthAt(p,dx,dy,clear,footing);
      if(b&&fits(b.x,b.y,abs(dy)))goals.set(key(b.x,b.y,abs(dy)),b);
    }
  }
  if(!goals.size)return null;
  const queue=[{...start,depth:0}],seen=new Set([key(start.x,start.y,start.dir)]);
  for(let i=0;i<queue.length;i++){
    const p=queue[i],berth=goals.get(key(p.x,p.y,p.dir));
    if(berth){
      const path=[];
      for(let q=p;q.prev;q=q.prev)path.push(q);
      return {path:path.reverse(),berth};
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
  return null;
}

// Continue the same cancellable route after the sail script gives the
// party back control on foot. Only the native scripts change the ship.
export function dockingRoute(start,scene,time,footing,use){
  const plan=planDock(start,scene,footing);
  if(!plan)return null;
  const {path,berth:b}=plan,{dx,dy}=b;
  const inboard=tile(b.rail,dx,dy,-1);
  const stop=message=>({message});
  const blocked=()=>stop('Docking blocked · Check the pier and try again');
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
      // The player may still be pushing against the pier. Give the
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
         ![4,5,6].every(n=>footing(b.rail.x+n*dx,b.rail.y+n*dy,1)===2)||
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
      if(!world.objects.some(o=>o.shape===150&&same(o,b.plank)))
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
        if(lift===1||lift===2)return lift;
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
    get label(){return {steer:'Approaching pier',furl:'Furling sails',deck:'Walking to gangplank',
      lower:'Lowering gangplank',cross:'Going ashore'}[stage];}};
}
