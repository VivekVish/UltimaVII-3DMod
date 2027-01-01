import {caveTerrain,caveHazard,deceitExposure} from './atlas-caves.js';
import {passage,passageBend} from './passage.js';
import {closedCrossings,crossingStop} from './bridge-control.js';
import {keeperTarget,studyTarget} from './fire-isle.js';
import {doorFrame,doorOpen,hinged} from './door-motion.js';
import {marshEdgeCost} from './roads.js';

// World routes know the permanent landscape. Only the engine can say
// where the party can actually take the next step in this adventure.
const {abs,min,max,hypot,sign,atan2}=Math;
const liveRadius=52;
const offsets=[[0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1]];
const key=(x,y,z=0)=>(z*4096+y)*4096+x;
const distance=(a,b)=>max(abs(a.x-b.x),abs(a.y-b.y));
const length=(a,b)=>hypot(a.x-b.x,a.y-b.y);
const estimate=(x,y)=>max(abs(x),abs(y))+.37*min(abs(x),abs(y));
// A seated contact or a low step can put two lifts between speakers.
// A landing directly above them is a different floor, even when the
// roof is cut away. Ordinary atlas pins have no specified height.
const liftGap=(p,to)=>to.z==null?0:abs((p.z??0)-to.z);
function inReach(p,to){
  if(distance(p,to)>(to.range??2)||liftGap(p,to)>2)return false;
  // The eastern approach is five tiles out. A stop two tiles short
  // would leave the carving out of the six-tile interaction range.
  const keeper=keeperTarget(to);
  return !keeper||distance(p,keeper)<=6;
}

function push(q,p){
  let i=q.length;
  while(i>0){
    const j=(i-1)>>1;
    if(q[j].score<=p.score)break;
    q[i]=q[j];i=j;
  }
  q[i]=p;
}
function pop(q){
  const p=q[0],last=q.pop();
  if(q.length){
    let i=0;
    for(let child=1;child<q.length;child=2*i+1){
      if(child+1<q.length&&q[child+1].score<q[child].score)child++;
      if(last.score<=q[child].score)break;
      q[i]=q[child];i=child;
    }
    q[i]=last;
  }
  return p;
}

// A short bounded search also handles stairs and bridges. Closed usable
// doors are possible waypoints. Only the live walker may open them.
// Negative checks include locked gates, solid scenery and unloaded chunks.
export function localPath(start,end,footing,cost,avoid=new Set(),range=1,span=45,visible,limit=3650){
  const nodes=new Map(),examined=new Map(),queue=[];
  const base={x:start.x,y:start.y,z:start.z||0,g:0,score:0};
  // Only a final surface approach knows the target's lift. Intermediate
  // road points, bridge crossings and charted passages remain planar.
  const tracked=visible&&end.z!=null&&!end.dungeon;
  const gap=p=>tracked?liftGap(p,end):0;
  const startGap=gap(base);
  let best=base,least=distance(base,end)+startGap,count=0;
  const check=(x,y,z)=>{
    const k=key(x,y,z);
    if(!examined.has(k))examined.set(k,avoid.has(key(x,y))?-1:footing(x,y,z));
    return examined.get(k);
  };
  push(queue,base);nodes.set(key(base.x,base.y,base.z),base);
  while(queue.length&&count<limit){
    const p=pop(queue);
    if(p.closed)continue;
    p.closed=true;count++;
    const d=distance(p,end),vertical=gap(p),remaining=d+vertical;
    // A crowd can leave only a partial path. Never end that fallback
    // farther from the speaker's floor. Still explore the entire stair
    // in case it connects to a complete route through another level.
    if(vertical<=startGap&&(remaining<least||remaining===least&&p.g<best.g)){best=p;least=remaining;}
    if(d<=range&&vertical<=2&&(!visible||p.door||visible(p,end))){best=p;break;}
    for(const [dx,dy] of offsets) {
      const x=p.x+dx,y=p.y+dy;
      if(abs(x-base.x)>span||abs(y-base.y)>span||x<0||y<0||x>=3072||y>=3072)continue;
      const height=check(x,y,p.z);
      if(height<0&&height!==-2)continue;
      const door=height===-2,z=door?p.z:height;
      const k=key(x,y,z),prev=nodes.get(k);
      if(prev?.closed)continue;
      if(dx&&dy&&(door||check(p.x,y,p.z)<0||check(x,p.y,p.z)<0))continue;
      const weight=cost(x,y);
      const turn=p.prev&&(p.x-p.prev.x!==dx||p.y-p.prev.y!==dy);
      // Keep the surface planner's clearance here. Otherwise the live
      // approach cuts back across the edge of the same swamp.
      const terrainCost=weight===marshEdgeCost?weight/10:max(1,min(2.5,weight?weight/10:1.75));
      const g=p.g+(dx&&dy?1.38:1)*terrainCost+
        (door?11:0)+(turn?.37:0)+abs(p.z-z)*.65;
      if(prev&&prev.g<=g)continue;
      if(prev)prev.closed=true;
      const h=estimate(x-end.x,y-end.y)+(tracked?.65*abs(z-end.z):0);
      const next={x,y,z,door,g,score:g+1.14*h,prev:p};
      nodes.set(k,next);push(queue,next);
    }
  }
  const path=[];
  for(let p=best;p.prev;p=p.prev)path.push({x:p.x,y:p.y,z:p.z,door:p.door});
  return path.reverse();
}

const caveArrival=(caves,from,to)=>distance(from,to)===0||
  abs(from.x-to.x)+abs(from.y-to.y)===1&&caveTerrain(caves,to.x,to.y)==='threshold';

// Use the same corner, turn and door costs as a short walk, but search
// the explored cave as a whole for pins. A marked passage can double back
// well outside the active chunks and needs a complete trail.
function cavePath(caves,from,to,gateLeaves,avoid,advance=false){
  const base={x:from.x,y:from.y,z:from.z};
  const terrain=(x,y)=>caveTerrain(caves,x,y);
  const destination=terrain(to.x,to.y);
  // A manual step may have put us in a firing lane. Allow walking out.
  if((!advance&&!destination)||(!caveTerrain(caves,base.x,base.y,true)&&!caves.underLeaf(from)))return null;
  function floor(x,y,z){
    const tile=terrain(x,y);
    if(!tile||tile==='threshold')return -1;
    if(tile==='door'&&gateLeaves.get(key(x,y,z))?.locked&&(advance||x!==to.x||y!==to.y))return -1;
    return tile==='door'?-2:z;
  }
  // A line that misses a flame by a single square can drag the party
  // through it on the inside of a turn. Prefer the middle of an aisle
  // where space permits. An unavoidable narrow gap remains traversable.
  const costs=new Map();
  function cost(x,y){
    const k=key(x,y);
    if(costs.has(k))return costs.get(k);
    let weight=terrain(x,y)==='trail'?10:11;
    if(deceitExposure(x,y))weight+=15;
    if(from.companions?.length>1){
      let radius=4;
      for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
        const d=max(abs(dx),abs(dy));
        if(d<radius&&caveHazard(caves,x+dx,y+dy))radius=d;
      }
      weight+=[15,14,6,2,0][radius];
    }
    costs.set(k,weight);
    return weight;
  }
  // A journal direction only guides the next few steps. Aim along the
  // lane, stopping at the edge of explored floor until more is charted.
  if(advance){
    const toward=(a,b)=>a+max(-10,min(10,b-a));
    const ahead={x:toward(base.x,to.x),y:toward(base.y,to.y)};
    return [base,...localPath(base,ahead,floor,cost,avoid,0,12)];
  }
  const range=destination==='threshold'?1:0;
  const path=localPath(base,to,floor,cost,avoid,range,3072,p=>caveArrival(caves,p,to),65536);
  return caveArrival(caves,path.at(-1)??base,to)?[base,...path]:null;
}

// A short forward bias anticipates a turn without pointing across the
// wall between parallel corridors. The camera itself eases toward this.
function caveHeading(s,steps){
  let dx=0,dy=0,p=s;
  for(let i=0;i<min(4,steps.length);i++){
    const q=steps[i],x=q.x-p.x,y=q.y-p.y;
    const weight=(4-i)/hypot(x,y);
    dx+=x*weight;dy+=y*weight;
    p=q;
  }
  return atan2(dx,-dy);
}

export function walkingRoute(roads,checkTile,visible=()=>true,caves,useDoor,vehicles){
  // A person on the other side of a wall may be just one tile away.
  // Use the same check for the map, the compass and the last few steps.
  const arrived=(from,to)=>from.dungeon&&caves?
    !!to?.dungeon&&caveArrival(caves,from,to):inReach(from,to)&&visible(from,to);
  // Spektran has two sliding walls. These aren't usable doors. Stepping
  // on the middle tile on either side starts the native opening script.
  // Only divert routes actually crossing a loaded palace threshold.
  let gates=[],cages=[],magicDoors=[],sliders=[],bridges=[],waitingAt;
  const fenceTops=new Set();
  const hingeTiles=new Set();
  const doorTiles=new Map();
  const gateLeaves=new Map();
  let scene=[],opening;
  const usable=o=>o?.id&&hinged(o)&&!o.hidden&&!o.invisible&&!o.magicLock&&(!o.locked||o.matchingKey);
  const panels=new Set();
  let openPanel;
  function threshold(from,to){
    if(!sliders.length||from.map||from.dungeon||from.ship||from.z>2||
        from.x<1812||from.x>1851||from.y<2530||from.y>2584)return;
    // The side chambers share the south exit. A carpet immediately
    // outside their wall is closer in tiles than the actual doorway.
    const inside=p=>p.x>1812&&p.x<1851&&p.y>2529&&p.y<2571;
    if(!inside(from)&&!inside(to))return;
    const north=to.y<from.y;
    const across=sliders.filter(y=>(north?from.y>y&&to.y<y:from.y<y&&to.y>y)&&checkTile(1832,y,0)<0);
    if(!across.length)return;
    const y=north?max(...across):min(...across);
    return {x:1832,y:y+(north?1:-1)};
  }
  function survey(objects){
    const closed=closedCrossings(objects);
    if((closed.length||bridges.length)&&closed.map(c=>c.deck.id).join()!==bridges.map(c=>c.deck.id).join()){
      segment=[];
      if(!active)clear();
    }
    bridges=closed;
    sliders=objects.filter(o=>o.shape===876&&o.x===1833&&o.z===0&&o.solid&&
      (o.y===2550||o.y===2571)).map(o=>o.y);
    gates=objects.filter(o=>!o.actor&&(o.shape===776||o.shape===777));
    // A route to Horance must not climb over the occupied beds in the
    // sleeping chamber or get stranded on Trent's two-lift cage.
    cages=objects.filter(o=>o.solid&&(o.shape===747||o.shape===1011&&o.x>=157&&o.x<=180&&o.y>=1383&&o.y<=1390));
    // At a low corner beside a step or rock, the engine can walk up
    // onto a fence and follow it for dozens of tiles. A two-lift drop
    // at the far end requires a jump. Keep the guide on the ground.
    fenceTops.clear();
    for(const o of objects)if(!o.actor&&o.solid&&o.h>=2&&
        (o.shape===420||o.shape===421||o.shape===422)){
      for(let i=0;i<o.w;i++)for(let j=0;j<o.d;j++)
        fenceTops.add(key(o.x-i,o.y-j,o.z+o.h));
    }
    magicDoors=objects.filter(o=>o.door&&o.magicLock);
    // The two side passages at Serpent's Hold are panels, not doors.
    // Native usecode turns 828 into 845 across the last row on a push.
    // Approach the middle, leaving that row free for the moving stone.
    panels.clear();openPanel=undefined;
    for(const o of objects)if((o.shape===828||o.shape===845)&&o.quality===0&&o.solid&&o.z===0&&
        (o.x===1408||o.x===1519)&&o.y===2745){
      if(o.shape===845){openPanel=o.x;continue;}
      for(const y of [2743,2744])panels.add(key(o.x,y));
    }
    // Exult reports every tile across a shut door as usable. The hinge
    // remains solid after opening, so approach on the handle side.
    scene=objects;
    hingeTiles.clear();doorTiles.clear();gateLeaves.clear();
    const leaves=new Map();
    for(const o of objects)if(hinged(o)){
      const {pivotX,pivotZ,open,frame}=doorFrame(o,objects);
      hingeTiles.add(key(pivotX,pivotZ,o.z));
      const canUse=!!useDoor&&usable(o);
      if(caves&&!o.hidden&&!o.invisible)leaves.set(key(frame.x,frame.y,frame.z),{frame,open,canUse});
      if(open||!canUse)continue;
      for(let i=0;i<o.w;i++)for(let j=0;j<o.d;j++){
        if(o.x-i!==pivotX||o.y-j!==pivotZ)doorTiles.set(key(o.x-i,o.y-j,o.z),o);
      }
    }
    // Deceit's double gates unlock one leaf at a time. Compare the
    // original openings even after a leaf swings against its jamb.
    // Leave a fully locked gate in the route so P can explain the lock.
    for(const {frame:f,open,canUse} of leaves.values()){
      if(open)continue;
      const x=f.x-(f.w===4?4*f.hingeSide:0),y=f.y-(f.d===4?4*f.hingeSide:0);
      const other=leaves.get(key(x,y,f.z));
      if(!other||other.frame.w!==f.w||other.frame.hingeSide===f.hingeSide)continue;
      if(!other.open&&(!other.canUse||canUse))continue;
      // A shut, usable leaf is still an option if a hazard blocks the gap.
      const gate={locked:!canUse,axis:f.w===4?'y':'x'};
      for(let i=0;i<f.w;i++)for(let j=0;j<f.d;j++)gateLeaves.set(key(f.x-i,f.y-j,f.z),gate);
    }
    // A passerby can open a door or close it on a previously clear path.
    if(segment.some(p=>{
      const tile=key(p.x,p.y,p.z);
      if(!p.door)return doorTiles.has(tile);
      if(p.magic)return !magicAt(p.x,p.y,p.z);
      return !panels.has(tile)&&!doorTiles.has(tile)&&checkTile(p.x,p.y,p.z)!==-2;
    }))segment=[];
    if(planned?.cave||(gates.length||cages.length||fenceTops.size)&&segment.some(p=>avoidStep(p.x,p.y,p.z)))segment=[];
  }
  // A magical lock stays impassable in the route search. Only explain
  // the obstruction if the party ended up against that very threshold.
  function facingLock(s,to){
    for(const o of magicDoors){
      if(o.z!==s.z)continue;
      const dx=max(o.x-o.w+1,min(o.x,s.x))-s.x;
      const dy=max(o.y-o.d+1,min(o.y,s.y))-s.y;
      if(abs(dx)+abs(dy)===1&&dx*(to.x-s.x)+dy*(to.y-s.y)>1)
        return atan2(dx,-dy);
    }
  }
  // The animated footpad is walkable. Keep one tile clear for turns while
  // sprinting. A player standing just outside the gate can still walk away.
  const nearGate=(g,x,y,z,pad)=>g.z===z&&x>g.x-g.w-pad&&x<=g.x+pad&&y>g.y-g.d-pad&&y<=g.y+pad;
  // A low prop beside Trent's work lets the party step onto the cage.
  // Its two-lift drop on the far side needs a jump. Walk around it.
  const onTop=(o,x,y,z)=>z===o.z+o.h&&x>o.x-o.w&&x<=o.x&&y>o.y-o.d&&y<=o.y;
  const avoidStep=(x,y,z,escape,bed)=>fenceTops.has(key(x,y,z))||gates.some(g=>nearGate(g,x,y,z,g===escape?0:1))||
    // The upstairs mirror in the tower off Despise teleports on approach.
    z===6&&x>=673&&x<=675&&y>=1211&&y<=1213||
    cages.some(o=>o!==bed&&onTop(o,x,y,z));
  const magicAt=(x,y,z)=>magicDoors.some(o=>nearGate(o,x,y,z,0));
  function footingFrom(start,followers,to,traceLocks=false){
    // When the party arrives abreast in the buffer, the only open step
    // can be sideways. Still exclude the entire portal and other gates.
    const escape=gates.find(g=>nearGate(g,start.x,start.y,start.z,1));
    // Talking to a spirit can step the Avatar onto the foot of a bed.
    // Allow a sideways exit when the party is blocking the near edge.
    const bed=cages.find(o=>o.shape===1011&&onTop(o,start.x,start.y,start.z));
    return (x,y,z)=>{
      let lift=checkTile(x,y,z);
      // The Dark Tower's central stairs lead to a teleport trap above
      // the beds. Stay in the side aisles for ground-floor approaches.
      if(start.z<3&&(to.z??0)<3&&lift>=3&&x>=164&&x<=170&&y>=1370&&y<=1374)return -1;
      if(traceLocks&&lift===-1&&magicAt(x,y,z))lift=-2;
      // Native footing reports a locked leaf as solid even when the
      // party can open it. Never give a key the power to bypass magic.
      if(lift===-1&&(panels.has(key(x,y,z))||doorTiles.get(key(x,y,z))?.locked))lift=-2;
      if(lift===-2&&hingeTiles.has(key(x,y,z)))return -1;
      if(lift===-1&&followers?.some(p=>p.x===x&&p.y===y&&p.z===z))lift=z;
      return lift>=0&&avoidStep(x,y,lift,escape,bed)?-1:lift;
    };
  }
  // A ground click is a local walk, independent of any atlas itinerary.
  // Use the same hazard and corner checks, but never operate a door or
  // settle for the nearest reachable tile on the wrong side of a wall.
  function groundPath(from,to){
    if(!to||from.map||checkTile(to.x,to.y,to.z)!==to.z)return null;
    const floor=footingFrom(from,null,to);
    const clear=(x,y,z)=>{
      const lift=floor(x,y,z);
      return lift<0?-1:lift;
    };
    // Keep detours short enough for a local click.
    const maxSteps=distance(from,to)+8;
    const path=localPath(from,to,clear,()=>10,undefined,0,maxSteps,p=>p.z===to.z,768);
    const last=path.at(-1)??from;
    return !distance(last,to)&&last.z===to.z&&path.length<=maxSteps?path:null;
  }
  let planned=null,points=null,planning=null,cancel=null,segment=[],last,index=0;
  let distances=null,beyond=0,approach;
  const avoid=new Set();
  // Prefer an empty path. When following companions surround the Avatar
  // in a narrow space, allow a second plan through a standing companion.
  // Game_window::start_actor still checks the actual step and asks them
  // to move aside. It may refuse, in which case the stuck check replans.
  function approachPath(from,to,range,see){
    const tracked=see&&(to.z!=null||to.focus?.id!=null);
    if(tracked)range=2;
    if(see&&to.range===0)range=0;
    // A speaker or nearby atlas pin may be inside a building with its
    // only entrance on the far side. Let the final approach search the
    // full 52-tile footing radius. Intermediate road segments stay short.
    const local=tracked||see&&distance(from,to)<=39;
    const span=local?liveRadius:45;
    const search=(followers,traceLocks)=>localPath(from,to,footingFrom(from,followers,to,traceLocks),roads.cost,avoid,range,span,see,
      local?(2*span+1)**2:3650);
    const first=search();
    const complete=path=>arrived(path.at(-1)??from,to);
    // A partial path to a nearby pin may end at a wall. Try the route
    // through an adjacent follower before committing to that dead end.
    if(local?complete(first):first.length||distance(from,to)<=range)return first;
    const near=from.objects?.filter(o=>o.actor&&o.party&&o.hp>0&&!o.asleep&&!o.paralyzed&&
      o.w===1&&o.d===1&&distance(o,from)===1&&o.z===from.z);
    const retry=near?.length?search(near):null;
    if(retry&&complete(retry))return retry;
    // A wall can be nearer the speaker than the entrance. Only after
    // exhausting open paths, trace through magical locks to identify
    // the right doorway. End the visible route at its outside edge.
    if(tracked&&magicDoors.length){
      const trace=search(near,true);
      const gate=trace.findIndex(p=>p.door&&magicAt(p.x,p.y,p.z));
      if(gate>=0&&complete(trace)){
        trace[gate].magic=true;
        return trace.slice(0,gate+1);
      }
    }
    return first.length?first:retry??first;
  }
  let active=false,updated=0,progress=0,history=[],stuck=0;
  let sampled,probed=0;
  function clear(){
    cancel?.abort();
    planned=points=planning=cancel=distances=null;
    segment=[];index=0;approach=null;
  }
  function stop(){
    waitingAt=opening=null;
    active=false;sampled=last=approach=null;history=[];segment=[];avoid.clear();
    stuck=0;progress=0;
  }
  const sameMarker=(a,b)=>!!(a?.dungeon&&b?.dungeon&&a.name===b.name&&a.x===b.x&&a.y===b.y);
  function matches(from,to){
    if(planned?.cave)return !!from.dungeon&&!from.map&&planned.revision===from.revision&&
      sameMarker(planned.to,to)&&sameMarker(caves.waypoint,to)&&
      !distance(planned.from,from)&&planned.from.z===from.z;
    if(!planned||!to||from.dungeon||from.map)return false;
    return planned.name===to.name&&planned.from.z===from.z&&planned.to.z===to.z&&
      distance(planned.from,from)<=2&&distance(planned.to,to)<=2;
  }
  function plan(from,to){
    const ship=to&&!from.dungeon&&!from.map?vehicles?.shipAt(to):undefined;
    if(!from.dungeon&&matches(from,to)&&planned.ship===ship)return planning;
    clear();
    if(!to||from.map||!!from.dungeon!==!!to.dungeon)return Promise.resolve(null);
    if(from.dungeon){
      if(!sameMarker(caves?.waypoint,to)||from.wizardEye||from.vision||from.ship)return Promise.resolve(null);
      points=cavePath(caves,from,to,gateLeaves);
      if(points)planned={from:points[0],to:{...to},cave:true,revision:from.revision,name:to.name};
      return Promise.resolve(points);
    }
    const start={x:from.x,y:from.y,z:from.z},end={x:to.x,y:to.y,z:to.z,toward:to.toward,range:to.range,focus:to.focus};
    planned={from:start,to:end,name:to.name,ship};
    const controller=cancel=new AbortController();
    planning=(async()=>{
      // Guide the overland leg to the gangplank. Keep the actual ship
      // as the live goal so only native footing can take us aboard.
      const options={signal:controller.signal,openPanel,landings:ship?.landings};
      const close=distance(start,end)<=39;
      let world=close?[start,end]:await roads.plan(start,end,options);
      if(controller.signal.aborted)return null;
      if(world?.length){
        let ahead=close?1:nextIndex(world,0,start);
        const pad=threshold(from,to);
        let local=approachPath(from,pad??world[ahead],close&&!pad?1:0,close&&!pad?visible:null);
        // A nearby destination can be across a wall whose only exit is
        // outside the loaded scene. Keep the local result for blocked
        // doors and crowds unless the surface route actually leaves it.
        if(close&&!pad&&!local.at(-1)?.magic&&!arrived(local.at(-1)??start,end)&&roads.plan){
          const detour=await roads.plan(start,end,options);
          if(controller.signal.aborted)return null;
          if(detour?.some(p=>distance(start,p)>liveRadius)){
            world=detour;
            planned.detour=true;
            ahead=nextIndex(world,0,start);
            local=approachPath(from,world[ahead],0,null);
          }
        }
        if(close&&!local.length&&distance(start,pad??end)>2&&facingLock(start,end)==null&&
          !crossingStop(bridges,start,end))return null;
        const line=local.length?[start,...local,...world.slice(ahead+(distance(local.at(-1),world[ahead])<=1?1:0))]:world;
        points=line;
      }
      return points;
    })();
    return planning;
  }
  function nextIndex(steps,current,s) {
    // Limit both distance from the party and steps along the road. A
    // hairpin can put the far side of a building inside the local radius
    // before the party reaches the only doorway on its outward leg.
    const ahead=34,end=min(current+ahead,steps.length-1);
    let i=current;
    while(i<end&&distance(s,steps[i+1])<=ahead)i++;
    return i;
  }
  function measure(){
    // Keep the distance along the trail separate from the compass
    // bearing. A bend in a road may lead away from the destination.
    distances=new Float32Array(points.length);
    for(let i=points.length-2;i>=0;i--)
      distances[i]=distances[i+1]+length(points[i],points[i+1]);
  }
  function begin(s,to,time,quest){
    if(!matches(s,to)||!points)return false;
    // The atlas may have previewed this path before tracking started.
    planned.quest=quest;
    measure();
    stop();active=true;index=0;progress=Infinity;updated=time;
    return true;
  }
  function passagePath(s,plan,retry=false){
    // Rejoining from a side room may require walking away from the
    // junction first. The chart has already confirmed a complete route.
    if(plan.turn)return cavePath(caves,s,plan.turn,gateLeaves,avoid,!plan.turn.rejoin);
    const ahead=()=>passage(caves,s,plan.yaw,avoid,plan.sideBudget,
      p=>doorTiles.has(key(p.x,p.y,p.z)),p=>gateLeaves.get(key(p.x,p.y,p.z))?.axis);
    const path=ahead();
    // The chart reveals twelve tiles. Use the lane we occupied that
    // many steps ago unless we have rounded another bend since then.
    const old=history.at(-13);
    const lane=old==null?undefined:{x:old&4095,y:old>>12};
    const bend=!retry&&passageBend(caves,path,plan.yaw,plan.prior,lane);
    if(!bend)return path;
    if(bend.fork){
      plan.fork=true;
      return [path[0]];
    }
    // A circuit can be longer than the recent-step history. Stop when
    // we return to the same turn, even if the entire loop is clear.
    const here=key(s.x,s.y);
    if(plan.bends.has(here))return [path[0]];
    plan.bends.add(here);
    plan.prior=bend;
    plan.yaw=bend.yaw;plan.axis=bend.axis;plan.sideBudget=2;
    return ahead();
  }
  function explore(s,yaw,time,turn){
    if(!caves||!s.dungeon||s.map||s.wizardEye||s.vision||s.ship||s.locked||s.jump||s.loot)return false;
    stop();clear();
    const plan={cave:true,explore:true,revision:s.revision,yaw,turn,
      axis:abs(Math.sin(yaw))>abs(Math.cos(yaw))?'x':'y',sideBudget:2,bends:new Set()};
    if(turn?.waitForGate){
      if(s.z!==0||distance(s,turn))return false;
      planned={...plan,from:turn,to:turn};
      active=true;updated=time;
      return true;
    }
    if(turn?.crossing){
      // Only the final, cardinal step may enter the trigger. Never add
      // a teleport edge to the ordinary pathfinder or its detours.
      if(s.z!==0||distance(s,turn))return false;
      const bearing=turn.face??turn.turn;
      const dx=Math.round(Math.sin(bearing)),dy=-Math.round(Math.cos(bearing));
      const x=s.x+dx,y=s.y+dy;
      if(caveTerrain(caves,x,y)!=='threshold'||gates.some(g=>nearGate(g,x,y,0,0)))return false;
      planned={...plan,from:turn,to:turn,entry:{x,y,z:0},step:{dx,dy,bearing,slow:true,remaining:1,steps:[]}};
      active=true;updated=time;
      return true;
    }
    points=passagePath(s,plan);
    if(!points?.[1]&&!plan.fork)return false;
    planned={...plan,from:points[0],to:points.at(-1)};
    measure();
    active=true;index=0;progress=Infinity;updated=time;
    return true;
  }
  function crossed(s){
    const landing=active&&planned?.sent&&planned.turn.crossing;
    return !!landing&&s.dungeon&&!s.map&&s.z===0&&s.revision===planned.revision&&
      !s.vision&&!s.wizardEye&&!s.ship&&!distance(s,landing);
  }

  // Check the actual height, door and field state before each step. A
  // companion can be standing on a hazard, so the surface move-aside
  // exception is deliberately unavailable in these confined passages.
  function caveEdge(a,b){
    const probe=(x,y)=>{
      const kind=caveTerrain(caves,x,y);
      if(!kind||kind==='threshold'||gates.some(g=>nearGate(g,x,y,a.z,0)))return {x,y,blocked:true};
      const z=checkTile(x,y,a.z);
      // A follower standing on a bend keeps moving into each detour.
      // Ask for an ordinary step into that traveller's square so Exult
      // can move them aside. Never relax a diagonal side check, a door
      // or a hazard. A refused step still times out and replans below.
      if(z===-1&&kind!=='door'&&x===b.x&&y===b.y&&a.objects?.some(o=>
        o.actor&&o.party&&o.schedule===31&&o.hp>0&&!o.asleep&&!o.paralyzed&&!o.charmed&&
        o.w===1&&o.d===1&&o.x===x&&o.y===y&&o.z===a.z))
        return {x,y,z:a.z};
      if(z===-2||z===-1&&kind==='door'){
        const tile=key(x,y,a.z);
        // A player can still mark the lock itself for a spell.
        const marked=!planned.explore&&planned.to.x===x&&planned.to.y===y;
        if(hingeTiles.has(tile)||!marked&&gateLeaves.get(tile)?.locked)return {x,y,blocked:true};
        return {x,y,z:a.z,door:true,locked:z===-1};
      }
      if(!Number.isInteger(z)||z<0||abs(z-a.z)>1)return {x,y,blocked:true};
      return {x,y,z};
    };
    if(a.x!==b.x&&a.y!==b.y){
      for(const side of [probe(b.x,a.y),probe(a.x,b.y)])
        if(side.door||side.blocked)return {...side,blocked:true};
    }
    return probe(b.x,b.y);
  }
  // Use the exact leaf in the next path tile (or an explicit quest
  // approach). The native E action checks reach and runs the key script.
  // Acceptance only queues it, so hold position until the leaf turns.
  function openDoor(s,id,time,remaining){
    if(!useDoor||!id)return;
    const o=s.objects?.find(o=>o.id===id);
    if(!usable(o)||o.z!==s.z||doorOpen(o,scene))return;
    const dx=o.x-(o.w-1)/2-s.x,dy=o.y-(o.d-1)/2-s.y;
    if(hypot(dx,dy)>5||!useDoor(id))return;
    const wait={dx:0,dy:0,remaining,steps:[],bearing:atan2(dx,-dy),opening:true};
    opening={id,time,wait};
    segment=[];
    return wait;
  }
  function followCave(s,to,time,finish){
    // Only advance on the exact next step. Another strand of the same
    // trail may be adjacent across a wall or arrive via a teleporter.
    const here=points[index];
    if(distance(s,here)||s.z!==here.z){
      if(!last||distance(s,last)||s.z!==last.z)return finish('Route paused');
      // Followers can repeatedly fill the gap as the party steps
      // aside. Never let that turn into a walk down a different hall.
      if(planned.explore&&!planned.turn)planned.sideBudget=s[planned.axis]===here[planned.axis]?planned.sideBudget-1:2;
      points[++index]=last;
      last=null;segment=[];updated=time;
      // A party of six can occupy dozens of different tiles over a
      // long walk. Reconsider a detour after moving, keeping only
      // obstructions still present in the local collision window.
      for(const cell of avoid){
        const x=cell%4096,y=Math.floor(cell/4096);
        if(abs(s.x-x)>12||abs(s.y-y)>12||checkTile(x,y,s.z)>=0)avoid.delete(cell);
      }
      history.push(key(s.x,s.y));
      if(history.length>18)history.shift();
      if(history.filter(cell=>cell===history.at(-1)).length>=3)
        return finish('Path blocked · Step around the obstacle');
    }
    if(planned.explore){
      if(planned.turn&&distance(s,planned.turn)<=(planned.turn.range??0)){
        stop();
        return {replan:true};
      }
      // Recheck the last few tiles as the bend comes into sight. A
      // whole side passage can be hidden when the first leg is laid out.
      if(index>=7||!points[index+1]||!planned.turn&&index>0&&!last&&points.length-index<=5){
        points=passagePath(s,planned);
        if(planned.fork)return {...finish('Exploring · Choose a passage, face it and press P'),fork:true};
        if(!points?.[1])return finish(planned.turn?'Check the passage ahead · J for cave map':'Look along a passage · P to follow');
        index=0;measure();last=null;segment=[];
      }
    }else if(caveArrival(caves,s,to)){
      if(to.crossing){stop();return {replan:true};}
      return finish(to.instruction??'Arrived · '+to.name,to.turn);
    }
    if(!points[index+1])return finish('Passage changed · Check the cave map');
    // The renderer may run several frames per state sample. Once the
    // native actor takes the step, the live collision test sees the
    // Avatar blocking that very tile until a fresh position arrives.
    const reuse=last&&sampled===s&&segment.length&&time-probed<.05;
    let next=reuse?last:caveEdge(s,points[index+1]);
    if(!reuse){sampled=s;probed=time;}
    if(last&&time-updated>.8&&!next.door)next.blocked=true;
    // A moved object may close one side of a bend. Try another charted
    // approach, still requiring a complete connection to the same marker.
    let retries=0;
    while(next.blocked){
      if(++retries>8||avoid.has(key(next.x,next.y)))return finish('Path blocked · Check the cave map');
      avoid.add(key(next.x,next.y));
      const revised=planned.explore?passagePath(s,planned,true):cavePath(caves,s,to,gateLeaves,avoid);
      if(!revised?.[1])return finish('Path blocked · Check the cave map');
      points=revised;index=0;measure();planned.from=points[0];
      last=null;segment=[];updated=time;
      next=caveEdge(s,points[1]);
    }
    if(!segment.length||segment[0].z!==next.z||segment[0].door!==next.door){
      // Render the next few arrows on their live support lifts. Stop the
      // line at an obstruction even if more floor was charted beyond it.
      segment=[next];
      for(let i=index+2;i<min(index+14,points.length)&&!segment.at(-1).door;i++){
        const step=caveEdge(segment.at(-1),points[i]);
        if(step.blocked)break;
        segment.push(step);
      }
    }
    const dx=next.x-s.x,dy=next.y-s.y;
    const door=next.door?next:segment[1]?.door&&segment[1].x===s.x+2*dx&&
      segment[1].y===s.y+2*dy?segment[1]:null;
    if(door){
      const wait=openDoor(s,doorTiles.get(key(door.x,door.y,door.z))?.id,time,Math.round(distances[index]));
      if(wait)return wait;
      const magic=magicDoors.some(o=>nearGate(o,door.x,door.y,door.z,0));
      const message=magic?'Magically locked · Cast Unlock Magic on the door':
        door.locked?'Locked door ahead · Check the cave map':'Door ahead · Open it with E, then press P';
      return {...finish(message,atan2(dx,-dy)),range:length(s,door),door:true};
    }
    last=next;
    const prior=points[index-1];
    const turning=prior&&(prior.x!==s.x-dx||prior.y!==s.y-dy);
    const slow=turning||segment.length<4||segment.slice(1,4).some((p,i)=>
      p.door||p.z!==s.z||p.x!==s.x+(i+2)*dx||p.y!==s.y+(i+2)*dy);
    return {dx,dy,slow,bearing:caveHeading(s,segment),remaining:Math.round(distances[index]),steps:segment};
  }
  function update(s,to,time,quest){
    if(!active)return;
    const finish=(message,turn)=>{
      stop();
      return {message,turn};
    };
    let replan=false;
    const opened=opening&&s.objects?.some(o=>o.id===opening.id&&hinged(o)&&doorOpen(o,scene));
    // When the last pin is the door itself, keep facing the opening
    // after the journal removes its focus on the swinging leaf.
    const doorTurn=opened?opening.wait.bearing:undefined;
    if(planned?.cave){
      if(planned.explore?!!to:!sameMarker(planned.to,to)||!sameMarker(caves.waypoint,to))return finish('Destination changed');
      if(s.vision||s.revision!==planned.revision)return finish('Route paused');
    }else{
      if(opened&&!to)return finish('Door open',doorTurn);
      if(!planned||!to||planned.quest!==quest)return finish('Destination changed');
      const onward=planned.to.toward;
      const resume=onward&&!to.passage&&onward.name===to.name&&distance(onward,to)<=48;
      // A quest can replace a regional pin with a room, then an item.
      // Keep following nearby moving speakers without restarting each step.
      const changed=to.name!==planned.name||distance(to,planned.to)>48;
      if(changed&&!quest&&!to.passage&&!resume)return finish('Destination changed');
      replan=resume||changed;
    }
    if(s.map||!!s.dungeon!==!!planned.cave||s.ship||s.locked||s.jump||s.wizardEye||s.loot||last&&distance(last,s)>4)
      return finish('Route paused');
    if(planned.turn?.waitForGate){
      // Stay on the pressure plate until the moving wall has actually
      // become a lowered grate. Replan against the refreshed cave chart.
      const {x,y,settle}=planned.turn.waitForGate;
      if(s.z!==0||distance(s,planned.from))return finish('Route paused');
      if(scene.some(o=>o.x===x&&o.y===y&&o.z===0&&(o.shape===935||o.shape===936||
          settle&&(o.shape===876||o.shape===303)&&o.frame===4))){
        stop();
        return {replan:true};
      }
      if(time-updated>5)return finish('Gate still closed · Step back and approach the centre',planned.turn.face);
      return {dx:0,dy:0,bearing:planned.turn.face,remaining:1,steps:[],sliding:true};
    }
    if(planned.entry){
      if(crossed(s)){stop();return {replan:true,crossed:true};}
      if(s.z!==0||distance(s,planned.from))return finish('Route paused · Check the crossing');
      if(time-updated>1.5)return finish('Crossing blocked · Check the passage');
      // The native cave step is bound to its source tile. Wait out
      // a temporary obstruction without trying a neighbouring trigger.
      const {x,y}=planned.entry;
      if(!planned.sent&&checkTile(x,y,0)!==0)return {...planned.step,dx:0,dy:0};
      planned.sent=true;
      return planned.step;
    }
    if(opening){
      if(!opened){
        if(time-opening.time>2)return {...finish('Door still closed · Try E',opening.wait.bearing),door:true};
        return opening.wait;
      }
      opening=null;
      updated=time;sampled=null;segment=[];
    }
    if(planned.cave)return followCave(s,to,time,finish);
    // Continue across a guided bend. A manual map mark still cancels the walk.
    if(replan){
      stop();
      return {replan:true};
    }
    const crossing=crossingStop(bridges,s,to);
    if(crossing){stop();return crossing;}
    const left=distance(s,to);
    const pad=threshold(s,to);
    if(pad&&!distance(s,pad)){
      waitingAt??=time;
      segment=[];
      if(time-waitingAt>5)return finish('Passage blocked · Step back and approach the centre');
      return {dx:0,dy:0,bearing:to.y<s.y?0:Math.PI,remaining:left,steps:[],sliding:true};
    }
    waitingAt=null;
    if(!pad&&arrived(s,to)){
      const wait=quest&&openDoor(s,to.focus?.id,time,0);
      if(wait)return wait;
      // The pin is on an integer tile. The mast can be half a tile
      // off-centre, enough to aim at the opposite rail from the deck.
      const mast=planned.ship&&scene.find(o=>o.shape===199&&o.z===1&&
        o.x>=to.x&&o.x<=to.x+1&&o.y>=to.y&&o.y<=to.y+1);
      const target=mast?{x:mast.x-(mast.w-1)/2,y:mast.y-(mast.d-1)/2}:keeperTarget(to)??studyTarget(to)??to;
      const range=length(s,target);
      return {...finish('Arrived · '+to.name,to.turn??doorTurn??(range?atan2(target.x-s.x,s.y-target.y):undefined)),range};
    }
    const moved=!last||distance(last,s)>0||last.z!==s.z;
    if(moved) {
      updated=time;
      if(segment.length&&distance(s,segment[0])===0&&s.z===segment[0].z)segment.shift();
      else segment=[];
      // Project onto the next part of the route. No shortcut across
      // distant U-bends even when another strand lies close by.
      let near=distance(s,points[index]),advance=index;
      for(let i=index+1;i<min(points.length,index+52);i++){
        const d=distance(s,points[i]);
        if(d<=near){near=d;advance=i;}
      }
      index=advance;
      const next=key(s.x,s.y,s.z);
      history.push(next);if(history.length>22)history.shift();
      if(history.filter(p=>p===next).length>=3)return finish('Path blocked · Choose a closer waypoint');
      if(left<progress){progress=left;stuck=0;}
      last={x:s.x,y:s.y,z:s.z};
    } else if(time-updated>.65&&segment.length){
      avoid.add(key(segment[0].x,segment[0].y));
      segment=[];updated=time;
      if(++stuck>=4)return finish('Path blocked · Move around the obstacle');
    }
    // A moving witness can double back while the route is still leading
    // to their former position. Keep the last few steps up to date.
    if(!segment.length||moved&&segment.length<=6&&left>10||
        approach&&(approach.z!==to.z||left<=18&&distance(approach,to)>=2)){
      const onward=nextIndex(points,index,s);
      // The hull may be close across an inlet while the route to its
      // gangplank still has to follow the bank a long way around.
      const final=onward===points.length-1||left<=33&&!planned.detour&&!planned.ship;
      const goal=pad??(final?to:points[onward]);
      approach=final?{x:to.x,y:to.y,z:to.z}:null;
      segment=approachPath(s,goal,final&&!pad?1:0,final&&!pad?visible:null);
      if(!segment.length){
        if(fenceTops.has(key(s.x,s.y,s.z)))return finish('On a fence · Face open ground and jump with W + Space');
        const turn=facingLock(s,to);
        if(turn!=null)return {...finish('Magically locked · Cast Unlock Magic on the door',turn),range:1,door:true};
        return finish(left<6?'Destination nearby · Continue on foot':'Path blocked · Check the local map');
      }
      // The pressure tile is a bend in the route. Keep the distance to
      // the destination visible while the party approaches the wall.
      beyond=length(segment.at(-1),goal)+(pad?length(pad,to):final?0:distances[onward]);
    }
    const next=segment[0],dx=next.x-s.x,dy=next.y-s.y;
    // Leave room to see a wide door from over the shoulder. Do not
    // stop early around a corner, where the wall hides the door.
    const door=next.door?next:segment[1]?.door&&segment[1].x===s.x+2*dx&&segment[1].y===s.y+2*dy?segment[1]:null;
    if(door&&!door.magic&&!panels.has(key(door.x,door.y,door.z))){
      const wait=openDoor(s,doorTiles.get(key(door.x,door.y,door.z))?.id,time,left);
      if(wait)return wait;
    }
    if(door)return {...finish(panels.has(key(door.x,door.y,door.z))?'Wall ahead · Push with E, then press P':
      door.magic?'Magically locked · Cast Unlock Magic on the door':
      'Door ahead · Open it with E, then press P',atan2(dx,-dy)),
      range:hypot(door.x-s.x,door.y-s.y),door:true};
    if(abs(dx)>1||abs(dy)>1)return finish('Route paused');
    const look=segment[min(5,segment.length-1)];
    let remaining=beyond+length(s,next);
    for(let i=1;i<segment.length;i++)remaining+=length(segment[i-1],segment[i]);
    return {dx:sign(dx),dy:sign(dy),bearing:atan2(look.x-s.x,s.y-look.y),
      remaining:Math.round(remaining),steps:segment};
  }
  return {plan,begin,explore,update,stop,survey,arrived,crossed,groundPath,reset(){stop();clear();gates=[];cages=[];magicDoors=[];bridges=[];scene=[];doorTiles.clear();hingeTiles.clear();gateLeaves.clear();fenceTops.clear();panels.clear();openPanel=undefined;},get running(){return active;}};
}
