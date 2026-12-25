// Visuals follow the engine's successive positions. Even a very short
// shot can start and finish between two browser frames. Spread that
// segment across one animation interval, never beyond its actual end.
const delta=(a,b)=>((b-a+4608)%3072)-1536;
const clamp=x=>Math.max(0,Math.min(1,x));

export function projectileKind(weapon,item,sprite){
  if(weapon===474)return 'stone';
  if([598,647].includes(weapon)||[417,723].includes(item))return 'bolt';
  if([597,606].includes(weapon)||[554,556,558,560,568,722].includes(item))return 'arrow';
  if([550,605].includes(item))return 'returning';
  if([561,564,594,636,552,593].includes(item))return 'thrown';
  if(item===592)return 'spear';
  if(item===703)return 'ball';
  if([553,630,857].includes(weapon)||[9,856].includes(sprite))return 'fire';
  return 'magic';
}

export function launch(time,state,id,weapon,item,sprite,x,y,z,dx,dy,dz,player,returning){
  const ox=state.x+delta(state.x,x),oz=state.y+delta(state.y,y);
  const origin={x:ox,y:z*.5+.13,z:oz};
  const length=Math.max(.01,Math.hypot(delta(x,dx),delta(y,dy),(dz-z)*.5));
  return {id,weapon,item,sprite,player,returning,kind:projectileKind(weapon,item,sprite),
    origin,from:origin,to:origin,start:time,at:time,duration:0,length,map:state.map};
}

export function position(shot,time,out={}){
  const p=shot.duration?clamp((time-shot.at)/shot.duration):1;
  for(const k of ['x','y','z'])out[k]=shot.from[k]+(shot.to[k]-shot.from[k])*p;
  return out;
}

export function advance(shot,time,x,y,z,ms,done){
  if(shot.done)return;
  const from=position(shot,time);
  const to={x:shot.origin.x+delta(shot.origin.x,x),y:z*.5+.13,z:shot.origin.z+delta(shot.origin.z,y)};
  if(to.x!==shot.to.x||to.y!==shot.to.y||to.z!==shot.to.z){
    shot.from=from;shot.to=to;shot.at=time;
    shot.duration=Math.max(.05,Math.min(.14,ms*.001));
  }
  if(done){
    shot.done=true;
    // An obstacle may have ended the flight before the intended target.
    const p=shot.origin;
    shot.length=Math.max(.01,Math.hypot(to.x-p.x,to.y-p.y,to.z-p.z));
    shot.arrival=Math.max(time,shot.at+shot.duration);
  }
}
