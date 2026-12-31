import {travelHeading} from './travel.js';
import {hullCenter} from './voyage.js';

// W and cruise point the rug along the camera-relative course. Backing
// up, strafing and hovering keep the last facing while the pilot looks around.
export function carpetHelm(){
  const steer=travelHeading(4);
  const helm={
    reset(){
      steer(null);
      helm.offset=helm.bearing=undefined;
    },
    move({ship,map},yaw,forward,right){
      if(!forward&&!right){
        helm.reset();
        return {dx:0,dy:0,maneuver:true};
      }
      const course=yaw+Math.atan2(right,forward);
      helm.bearing=forward>0?course:undefined;
      // The pilot changes tiles on a turn. Measure travel at the pivot.
      const {x,z}=hullCenter(ship);
      const [dx,dy]=steer({x,y:z,map},course);
      helm.offset=steer.fraction();
      // Exult faces east or west on any diagonal. Only allow a native
      // turn when this step would align the footprint with the course.
      // A small overlap near 45° keeps the seats from flipping back and forth.
      const facing=dx?(dx>0?1:3):(dy>0?2:0);
      const aligned=dir=>Math.cos(course-dir*Math.PI/2)>=Math.cos(50*Math.PI/180);
      const maneuver=forward<=0||aligned(ship.dir)||!aligned(facing);
      return {dx,dy,maneuver};
    }
  };
  return helm;
}

// Native descent allows swamp. Don't recommend it as a safe clearing,
// but leave manual landing up to the pilot and the original script.
export const clearGround=ship=>!!ship.landable&&!ship.ground?.includes('3');
export function landingStatus(ship){
  if(ship.landable)return clearGround(ship)?'Clear ground':'Poisonous ground';
  if(ship.ground?.includes('1'))return ship.ground.includes('2')?'Water and obstacles':'Over water';
  return 'Ground obstructed';
}

// A downed enemy can wake after takeoff. Exult only marks an actor aboard
// when its anchor is on the rug, but a larger creature straddling the edge
// can block a turn. Check its whole footprint at the carpet's current lift.
export function carpetWarning({ship,objects},hover) {
  if(!ship&&hover?.shape===840){
    const near=objects.filter(o=>o.hostile&&Math.abs(o.z-hover.z)<=3&&
      Math.max(Math.abs(o.x-hover.x),Math.abs(o.y-hover.y))<=11);
    if(near.some(o=>o.hp>0))return 'Enemies nearby · Clear the carpet before takeoff';
    if(near.length)return 'Unconscious enemies can wake · C to fight before boarding';
  }
  if(!ship?.carpet)return '';
  let warning='';
  for(const o of objects){
    if(!o.hostile)continue;
    if(o.aboard){
      if(o.hp>0)return 'Enemy aboard · Land to fight';
      warning='Unconscious enemy aboard · Land before it wakes';
    }else if(o.hp>0&&ship.blocked&&o.z<ship.z+4&&o.z+o.h>ship.z&&
      o.x>=ship.x-ship.w&&o.x-o.w<=ship.x&&o.y>=ship.y-ship.d&&o.y-o.d<=ship.y){
      return 'Enemy at the edge · Maneuver away or land to fight';
    }
  }
  return warning;
}

// Match the native helm over Castle Britannia. Its upper storeys,
// gate beam and sconces are below the 3D carpet at cruising height.
function blocksFlight(ship,o){
  if(!o.solid||o.aboard||o.z>=ship.z+4||o.z+o.h<=ship.z)return false;
  return !(ship.z===10&&!o.actor&&!o.movable&&o.x>=880&&o.x<=991&&o.y>=1120&&o.y<=1231&&
    (o.building||o.shape===277||o.shape===435||o.shape===481));
}

// The flying carpet is a 12 by 6 barge. Even when the rider's flight
// line is clear, a wing of the rug can catch a tree top. Inflate each
// obstacle by the footprint so we can steer the southeast anchor as a
// single point. Exult still checks every actual move, including actors.
function airspace(ship,objects){
  if(!objects||!ship.w||!ship.d)return [];
  const walls=[];
  for(const o of objects){
    if(o.actor||o.shape===840||!blocksFlight(ship,o))continue;
    walls.push({l:o.x-o.w+1,r:o.x+ship.w-1,t:o.y-o.d+1,b:o.y+ship.d-1});
  }
  return walls;
}

function clearLane(){
  let seen,dir,walls=[],path=[];
  const blocked=(x,y)=>walls.some(o=>x>=o.l&&x<=o.r&&y>=o.t&&y<=o.b);
  const clear=(x,y,i,j)=>!blocked(x+i,y+j)&&(!i||!j||!blocked(x+i,y)&&!blocked(x,y+j));
  return (s,to,objects,dx,dy)=>{
    const {ship}=s,{x,y}=ship;
    if(dir!==ship.dir){dir=ship.dir;path=[];seen=null;}
    if(objects!==seen){seen=objects;walls=airspace(ship,objects);}
    if(!walls.length){path=[];return;}
    while(path.length&&path[0].x===x&&path[0].y===y)path.shift();
    if(path.length){
      const i=path[0].x-x,j=path[0].y-y;
      if(Math.abs(i)<=1&&Math.abs(j)<=1&&clear(x,y,i,j))return [i,j];
      path=[];
    }
    // Give the helm time to react even if two engine steps fall in a frame.
    if(clear(x,y,dx,dy)&&clear(x+dx,y+dy,dx,dy))return;
    const tx=to.x+x-s.x,ty=to.y+y-s.y;
    const distance=(u,v)=>Math.hypot(u-tx,v-ty);
    const start={x,y,depth:0},queue=[start],visited=new Set([y*4096+x]);
    let best=start,score=distance(x,y);
    const nearby=walls.filter(o=>o.l<=x+24&&o.r>=x-24&&o.t<=y+24&&o.b>=y-24);
    const all=walls;walls=nearby;
    for(let n=0;n<queue.length;n++){
      const p=queue[n];
      if(p.depth>=24)break;
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
        const u=p.x+i,v=p.y+j,key=v*4096+u;
        if(visited.has(key)||!clear(p.x,p.y,i,j))continue;
        visited.add(key);
        const q={x:u,y:v,depth:p.depth+1,prev:p};
        queue.push(q);
        const cost=distance(u,v)+q.depth*.2;
        if(cost<score){score=cost;best=q;}
      }
    }
    walls=all;
    if(best===start)return null;
    while(best.prev){path.unshift(best);best=best.prev;}
    return [path[0].x-x,path[0].y-y];
  };
}

// The engine checks the ground below the carpet. A clear courtyard may
// still lie under a roof or beyond an impassable wall at flight height.
// Try nearby clearings only after the straight approach has run out.
function alternateLanding(state,objects,findLanding){
  const {x,y,ship}=state,walls=airspace(ship,objects);
  const sites=new Map(),span=42,size=span*2+1;
  const right=ship.x-x,bottom=ship.y-y;
  // The seat and southeast anchor move by the same delta when strafing.
  // Cells are 0 for unvisited sky, 1 for a collision and 2 for queued.
  const index=(i,j)=>(j+span)*size+i+span;
  const cells=new Uint8Array(size*size);
  for(const rect of walls){
    const l=Math.max(-span,rect.l-ship.x),r=Math.min(span,rect.r-ship.x);
    if(r<l)continue;
    for(let j=Math.max(-span,rect.t-ship.y);j<=Math.min(span,rect.b-ship.y);j++)
      cells.fill(1,index(l,j),index(r,j)+1);
  }
  // Eight bearings just inside the native search radius of 36. Keep
  // only the exact seat positions returned by the landing check.
  for(const [i,j] of [[0,34],[0,-34],[34,0],[-34,0],[24,24],[24,-24],[-24,24],[-24,-24]]){
    const pos=findLanding(x+i,y+j);
    if(pos<0)continue;
    const u=pos%4096,v=Math.floor(pos/4096);
    if(Math.max(Math.abs(u-x),Math.abs(v-y))>span)continue;
    const k=index(u-x,v-y);
    if(cells[k]||sites.has(k))continue;
    const exposed=objects.some(o=>o.hostile&&o.hp>0&&!o.aboard&&o.z<4&&
      o.x>=u+right-ship.w-6&&o.x<=u+right+7&&o.y>=v+bottom-ship.d-6&&o.y<=v+bottom+7);
    sites.set(k,{x:u,y:v,exposed});
  }
  if(!sites.size)return;
  const start=index(0,0),queue=[start];
  cells[start]=2;
  let fallback;
  for(let n=0;n<queue.length;n++){
    const k=queue[n],spot=sites.get(k);
    if(spot){
      if(!spot.exposed)return spot;
      fallback??=spot;
    }
    if(k<size||k>=cells.length-size||k%size===0||k%size===size-1)continue;
    for(let j=-size;j<=size;j+=size)for(let i=-1;i<=1;i++){
      const next=k+i+j;
      if(cells[next]||cells[k+i]===1||cells[k+j]===1)continue;
      cells[next]=2;
      queue.push(next);
    }
  }
  return fallback;
}

// Fly in single helm steps, like manual flight. The engine rotates the
// passengers with the carpet. Turn once at cruising distance, then strafe
// to keep both the seat offset and the landing footprint fixed.
export function carpetRoute(start, destination, findLanding, time) {
  const steer=travelHeading(),bypass=clearLane(),local=!destination;
  // A safe landing radius around the shrine pin includes the wrong
  // side of its locked wall. Approach the broad strip south of the
  // guardian statues. The native landing probe still checks the rug.
  const shrine=destination?.name==='Shrine of the Codex'&&destination.x===2720&&destination.y===2842;
  const goal=shrine?{x:2720,y:2854}:destination||start;
  const nearApproach=state=>range(state,goal)<=22&&(!shrine||state.y>=2849);
  const id=start.ship.id;
  let site,scans=0,last=start,lastMove=time,course,diverted=false;
  const bearing=(from,to)=>Math.atan2(to.x-from.x,from.y-to.y);
  const range=(from,to)=>Math.max(Math.abs(to.x-from.x),Math.abs(to.y-from.y));
  const stop=message=>({message});
  function update(state,now,objects) {
    if(!state.ship?.carpet||state.ship.id!==id||state.locked||state.boarding||state.map)
      return stop('Flight interrupted');
    const moved=last.x!==state.x||last.y!==state.y;
    if(moved)lastMove=now;
    last=state;
    if(state.ship.blocked||now-lastMove>2.5)return stop(!local&&nearApproach(state)&&clearGround(state.ship)?
      'Clear ground · E to land':'Flight blocked · Change course');
    if(!local&&!site&&range(state,goal)>12){
      // Keep the nose on the long axis while correcting the fractional
      // component of a diagonal. Never alternate turns between two ticks.
      if(course==null)course=Math.round(bearing(state,goal)*2/Math.PI);
      const hull=state.ship;
      // A quarter turn swings the long side three tiles out. Ease away
      // sideways first when taking off under the eaves of a tall building.
      const turn=hull.dir!==(course+4)%4&&!objects?.some(o=>blocksFlight(hull,o)&&
        o.x>hull.x-hull.w-4&&o.x-o.w<hull.x+4&&
        o.y>hull.y-hull.d-4&&o.y-o.d<hull.y+4);
      const heading=bearing(state,goal);
      const [dx,dy]=turn?[Math.round(Math.sin(course*Math.PI/2)),-Math.round(Math.cos(course*Math.PI/2))]:
        steer(state,heading);
      const step=!turn&&bypass(state,goal,objects,dx,dy);
      // A target indoors (e.g. the Sultan's throne) can sit under a
      // roof wider than the approach radius. Stop at the near edge if
      // the engine has already confirmed the entire rug can land.
      if(!turn&&step!==undefined&&nearApproach(state)&&clearGround(state.ship))
        return stop('Clear ground · E to land');
      if(step)return {dx:step[0],dy:step[1],maneuver:true,bearing:heading};
      if(step!==null){
        if(turn)return {dx,dy,maneuver:false,bearing:heading};
        // Draw a straight flight between the occasional diagonal steps.
        // Keep turns, obstacle avoidance and final approach on actual tiles.
        const offset=steer.fraction();
        const sight={x:state.x+offset.x,y:state.y+offset.z};
        return {dx,dy,maneuver:true,bearing:bearing(sight,goal),offset};
      }
      if(range(state,goal)>42)return stop('Flight blocked · Change course');
      site=alternateLanding(state,objects,findLanding);
      if(!site)return stop('No clear ground nearby · Try a different approach');
      diverted=true;
      steer(null);
    }
    if(!site||!range(state,site)){
      if((local||site)&&clearGround(state.ship))return stop('Clear ground · E to land');
      if(scans++>=3)return stop('Landing area occupied · L to search again');
      const search=diverted?site:goal;
      const pos=findLanding(search.x,search.y);
      if(pos<0)return stop('No clear ground nearby · Try a different approach');
      site={x:pos%4096,y:Math.floor(pos/4096)};
      steer(null);
      if(!range(state,site))return stop(clearGround(state.ship)?
        'Clear ground · E to land':'Landing area occupied · L to search again');
    }
    let direct=steer(state,bearing(state,site));
    let step=bypass(state,site,objects,...direct);
    if(step===null&&clearGround(state.ship))return stop('Clear ground · E to land');
    if(step===null){
      if(diverted)return stop('Flight blocked · Change course');
      const next=alternateLanding(state,objects,findLanding);
      if(!next||!range(next,site))return stop('No clear ground nearby · Try a different approach');
      site=next;
      diverted=true;
      steer(null);
      direct=steer(state,bearing(state,site));
      step=bypass(state,site,objects,...direct);
      if(step===null)return stop('Flight blocked · Change course');
    }
    const [dx,dy]=step??direct;
    const distance=range(state,site);
    return {dx,dy,maneuver:true,approach:distance,slow:distance<=2};
  }
  return {update,local};
}
