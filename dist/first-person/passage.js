import {caveTerrain,caveHazard,caveWall,deceitExposure} from './atlas-caves.js';

// Compare openings from the lane we came down. At a shallow angle,
// the party can already be several tiles beyond the inside corner.
export function passageBend(map,path,yaw,prior,earlier){
  if(path.length>5)return;
  let {x,y}=path[0];
  const end=path.at(-1);
  const horizontal=Math.abs(Math.sin(yaw))>Math.abs(Math.cos(yaw));
  const dx=horizontal?Math.sign(Math.sin(yaw)):0,dy=horizontal?0:-Math.sign(Math.cos(yaw));
  if(!caveWall(map,end.x+dx,end.y+dy)||path.some(p=>caveTerrain(map,p.x,p.y)==='door'))return;
  function floor(a,b){
    const kind=caveTerrain(map,a,b);
    return kind==='floor'||kind==='trail';
  }
  // Never count the far wall of the previous leg as another exit.
  const back=prior?dx*(x-prior.x)+dy*(y-prior.y):Infinity;
  const lane=back<=12?prior:earlier;
  if(lane){
    const sx=dy?Math.sign(lane.x-x):0,sy=dx?Math.sign(lane.y-y):0;
    const offset=dx?Math.abs(lane.y-y):Math.abs(lane.x-x);
    for(let i=0;i<offset;i++){
      if(!floor(x+sx,y+sy))break;
      x+=sx;y+=sy;
    }
  }
  function opening(side){
    // Find the inside corner, then check for floor beyond its end.
    // Even a single wall tile can divide the legs of a hairpin.
    let corner=0,depth=0,continues=false;
    for(let i=1;i<=12;i++){
      const a=x+side*i*dy,b=y-side*i*dx;
      if(!floor(a,b)){
        if(corner&&i>=corner+2)
          return i-corner<=4&&caveWall(map,a,b)&&!continues?'short':'bend';
        // At the edge of sight, count an opening already seen behind us.
        if(i>=6&&!map.tile(a,b)&&floor(a-dx,b-dy))return 'open';
        return;
      }
      if(!corner)for(let j=1;j<=Math.min(12,back);j++){
        if(caveWall(map,a-j*dx,b-j*dy)){corner=i;depth=j;break;}
      }
      if(corner&&floor(a-depth*dx,b-depth*dy))continues=true;
    }
    if(corner&&13-corner<=4&&!continues&&caveWall(map,x+side*13*dy,y-side*13*dx))return 'short';
    return corner?'bend':'open';
  }
  const left=opening(1),right=opening(-1);
  // Prefer a through lane to a short recess with a visible rock cap.
  if(left&&right&&!(left==='short'&&right==='bend'||right==='short'&&left==='bend'))return {fork:true};
  if((left||right)&&left!=='open'&&right!=='open'){
    const side=right==='bend'||!left?-1:1;
    return {x,y,yaw:Math.atan2(side*dy,side*dx),axis:horizontal?'y':'x'};
  }
}

// Look up to ten tiles along the bearing the player chose. This is
// a short march along one lane. The walker can turn at its end.
// Only consider the explored floor. The movement controller still
// tests height, occupants and hazards immediately before each step.
export function passage(map,from,yaw,avoid,sideBudget=2,canOpen,pairedGate){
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
    const here=cell(i,j);
    let penalty=deceitExposure(here.x,here.y)?3:0;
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
  // At a paired gate the open half can be a full leaf to one side.
  // P can open a door from two steps away. Widen the lane only on
  // the approach to a charted pair, before it tries the wrong leaf.
  const atGate=i=>{
    const p=cell(i,0);
    return pairedGate?.(p)===(horizontal?'x':'y')&&caveTerrain(map,p.x,p.y)==='door';
  };
  const width=atGate(1)||atGate(2)?4:0;
  if(width||!floor(1,0,true))for(const side of [-1,1]){
    let prev=line.get(0);
    for(let j=side;Math.abs(j)<=Math.max(width,sideBudget);j+=side){
      if(!floor(0,j))break;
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
      const besideGate=width&&Math.abs(j)<=width;
      if(!besideGate&&drift>Math.min(3.25,1.75+.44*i)||!floor(i,j,!step))continue;
      // No diagonal squeezing between two hazards or across a corner.
      if(step&&(!floor(i-1,j)||!floor(i,k)))continue;
      const door=width&&i<=2&&!floor(i,j);
      const cost=node.cost+clearance(i,j)+.28*drift+(step?.26:0)+(node.step!==step?.41:0)+(door?11:0);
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
