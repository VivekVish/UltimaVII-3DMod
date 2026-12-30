import {caveTerrain,caveHazard,caveWall} from './atlas-caves.js';

// Look across the lane as we approach a rock wall. Use the chart alone
// to recognize a bend. A companion, closed door or hazard in the way
// must never steer us down a different passage.
export function passageBend(map,path,yaw){
  if(path.length>5)return;
  const {x,y}=path[0],end=path.at(-1);
  const horizontal=Math.abs(Math.sin(yaw))>Math.abs(Math.cos(yaw));
  const dx=horizontal?Math.sign(Math.sin(yaw)):0,dy=horizontal?0:-Math.sign(Math.cos(yaw));
  if(!caveWall(map,end.x+dx,end.y+dy)||path.some(p=>caveTerrain(map,p.x,p.y)==='door'))return;
  function opening(side){
    // A wide passage can have several tiles of floor on either side
    // at a dead end. Look for floor extending past the inside corner.
    let wall=0,crossed=false;
    for(let i=1;i<=12;i++){
      const a=x+side*i*dy,b=y-side*i*dx;
      const kind=caveTerrain(map,a,b);
      if(kind!=='floor'&&kind!=='trail')return wall>=3?'bend':undefined;
      for(let j=1;j<=12;j++){
        const u=a-j*dx,v=b-j*dy;
        if(caveWall(map,u,v)){wall++;break;}
        // On an angled approach we may already have passed the corner.
        // Don't count a short wall followed by our own incoming lane.
        if(wall&&j>=8&&caveTerrain(map,u,v)){
          wall=0;crossed=true;break;
        }
      }
    }
    // A large room can be open on both sides. Count the choice, but
    // don't start walking around its perimeter looking for an exit.
    return wall?'bend':crossed?undefined:'open';
  }
  const left=opening(1),right=opening(-1);
  if(left&&right)return {fork:true};
  if(left==='bend'||right==='bend'){
    const side=left?1:-1;
    return {yaw:Math.atan2(side*dy,side*dx),axis:horizontal?'y':'x'};
  }
}

// Look up to ten tiles along the bearing the player chose. This is
// a short march along one lane. The walker can turn at its end.
// Only consider the explored floor. The movement controller still
// tests height, occupants and hazards immediately before each step.
export function passage(map,from,yaw,avoid,sideBudget=2,canOpen){
  const {x,y,z}=from;
  const start={x,y,z};
  if(!Number.isFinite(yaw))return [start];
  const dx=Math.sin(yaw),dy=-Math.cos(yaw);
  const horizontal=Math.abs(dx)>Math.abs(dy);
  const forward=Math.sign(horizontal?dx:dy);
  const slope=(horizontal?dy:dx)/Math.abs(horizontal?dx:dy);
  const cell=(i,j)=>({x:x+(horizontal?i*forward:j),y:y+(horizontal?j:i*forward),z});
  const cache=new Map();
  function floor(i,j,allowDoor=false){
    const key=i*32+j;
    if(!cache.has(key)){
      const p=cell(i,j);
      const kind=avoid?.has(p.x+4096*p.y)?null:caveTerrain(map,p.x,p.y);
      cache.set(key,kind==='door'&&!canOpen?.(p)?null:kind);
    }
    const tile=cache.get(key);
    return tile==='floor'||tile==='trail'||allowDoor&&tile==='door';
  }
  function clearance(i,j){
    let penalty=0;
    for(const side of [-1,1]){
      const p=cell(i,j+side);
      if(caveHazard(map,p.x,p.y))penalty+=3;
      else if(!floor(i,j+side))penalty+=.7;
    }
    return penalty;
  }
  let line=new Map([[0,{p:start,cost:0,step:0}]]),best;
  // A follower directly ahead rules out both forward diagonals too.
  // Let the first step be sideways, but only commit to it if there is
  // clear floor farther along the original bearing.
  if(!floor(1,0,true))for(const side of [-1,1]){
    let prev=line.get(0);
    for(const j of [side,side*2]){
      if(Math.abs(j)>sideBudget||!floor(0,j))break;
      const node={p:cell(0,j),cost:prev.cost+1.8+clearance(0,j),step:0,prev};
      line.set(j,node);
      prev=node;
    }
  }
  const depth=Math.floor(10.5/Math.hypot(1,slope));
  for(let i=1;i<=depth;i++){
    const next=new Map();
    for(const [k,node] of line)for(const step of [0,-1,1]){
      const j=k+step,drift=Math.abs(j-i*slope);
      if(drift>Math.min(3.25,1.75+.44*i)||!floor(i,j,!step))continue;
      // No diagonal squeezing between two hazards or across a corner.
      if(step&&(!floor(i-1,j)||!floor(i,k)))continue;
      const cost=node.cost+clearance(i,j)+.28*drift+(step?.26:0)+(node.step!==step?.41:0);
      if(next.has(j)&&next.get(j).cost<=cost)continue;
      next.set(j,{p:cell(i,j),cost,step,prev:node});
    }
    if(!next.size)break;
    line=next;
    best=null;
    for(const node of line.values())if(!best||node.cost<best.cost)best=node;
  }
  if(!best)return [start];
  const path=[];
  for(let n=best;n;n=n.prev)path.push(n.p);
  return path.reverse();
}
