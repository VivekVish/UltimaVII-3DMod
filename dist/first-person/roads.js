import {fixedChunks,initialSpans} from './fixtures.js';
import {atHold,holdRoads} from './hold-roads.js';

// Surface routing uses only the installed, immutable map. Doors, party
// members, eggs and anything else that can move remain the engine's job.
const size=3072,side=size/32;
const block=(x,y)=>(y>>5)*side+(x>>5),cell=(x,y)=>(y&31)*32+(x&31);
const inside=(x,y)=>x>=0&&x<size&&y>=0&&y<size;
const mountains=new Set([180,182,183,195,196,197,324,395,396,931,959,969,983]);
const decks=new Set([193,367,368,369,370,441,829,1014,1016]);
const rails=new Set([212,213,214,215]);
const fords=new Set([14,15,84,112]);
// Only use the edge of a swamp when the road is too narrow to leave
// room for followers. The tiles themselves are still walkable.
export const marshEdgeCost=64;

// Costs are relative to a step along the centre of a road (10). Planking
// and tiled floors often belong to buildings; prefer their streets.
function surfaces(tfa) {
  const costs=new Uint8Array(1024).fill(34);
  for(const i of [0,17,18,21,27,47])costs[i]=48;
  for(const i of [1,24])costs[i]=10;
  for(const i of [16,25])costs[i]=11;
  costs[23]=19;
  costs[149]=30;
  costs.fill(42,85,110);
  // These are level rock tiles, including most of Skara Brae. Solid
  // crags have their own footprints and still block the route below.
  costs.fill(48,49,64);
  costs.fill(0,113,118);
  for(const i of [2,5,7,8,12,13,19,20,22,26,30,48,64,65,67,...mountains])costs[i]=0;
  for(let i=0;i<costs.length;i++) {
    const flags=tfa?.[3*i];
    if(flags&16||flags&8&&flags>>5||!tfa&&i>=150)costs[i]=0;
  }
  return costs;
}

function terrain(read,fs) {
  const blocks=new Array(side*side),fixtures=fixedChunks(fs);
  const file=name=>fs.readFile('/blackgate/static/'+name);
  const tfa=fs&&file('tfa.dat'),prices=surfaces(tfa);
  let spans;
  function build(x0,y0){
    // Object anchors are at the southeast tile and can occupy up to
    // eight tiles. Include neighbouring chunks even across a region edge.
    const tiles=new Uint8Array(1024),walls=[],floors=[],swamp=[];
    const x1=Math.min(size,x0+39),y1=Math.min(size,y0+39);
    function stamp(x,y,id,deck=false) {
      const dims=tfa[3*id+2],w=dims&7,h=dims>>3&7;
      for(let j=Math.max(y0,y-h);j<=Math.min(y0+31,y);j++)
        for(let i=Math.max(x0,x-w);i<=Math.min(x0+31,x);i++)
          (deck?floors:walls).push(cell(i,j));
    }
    for(let y=Math.max(0,y0-2);y<y1;y++)for(let x=Math.max(0,x0-2);x<x1;x++) {
      const id=read(x,y);
      if(id<150&&(tfa?tfa[3*id+1]&16:id===22||id===67))swamp.push({x,y});
      if(x<x0||y<y0)continue;
      if(tfa&&id>=150&&tfa[3*id]&8&&tfa[3*id]>>5)stamp(x,y,id);
      // Cart tracks are two lines of ruts with grass or dirt in between.
      // Prefer that continuous centre so the route doesn't weave along
      // each individual wheel mark. Never fill an obstacle or a water tile.
      if(id===25)for(const [u,v] of [[1,0],[0,1]]){
        for(let gap=1;gap<=4;gap++) {
          const a=x-gap*u,b=y-gap*v;
          if(a<0||b<0)break;
          if(read(a,b)!==25)continue;
          for(let n=1;n<gap;n++) {
            const k=x-n*u,l=y-n*v;
            if(k<x0||l<y0||k>=x0+32||l>=y0+32)continue;
            const i=cell(k,l);
            if(tiles[i]>11&&tiles[i]<=34)tiles[i]=10;
          }
          break;
        }
      }
      if(x>=x0+32||y>=y0+32)continue;
      let price=prices[id];
      if(fords.has(id)){
        // The same shapes decorate shores. Only a ford module has the
        // four central tiles used by the renderer's shallow crossing.
        const a=(x&~15)+7,b=(y&~15)+7;
        price=read(a,b)===14&&read(a+1,b)===15&&read(a,b+1)===112&&read(a+1,b+1)===84?10:0;
      }
      tiles[cell(x,y)]=price;
    }
    if(tfa)for(let y=y0;y<y1;y+=16)for(let x=x0;x<x1;x+=16){
      fixtures(x,y,(tx,ty,lift,packed)=>{
        const id=packed&1023;
        const deck=decks.has(id)&&lift<5;
        if(deck||mountains.has(id)||rails.has(id)||lift<4&&tfa[3*id]&8&&tfa[3*id]>>5)
          stamp(tx,ty,id,deck);
      });
    }
    if(fs){
      spans??=initialSpans(file('initgame.dat'),870);
      for(const {x,y} of spans)if(x>=x0&&y>=y0&&x<x1&&y<y1)stamp(x,y,870,true);
    }
    for(const {x,y} of swamp){
      for(let j=Math.max(y0,y-2);j<=Math.min(y0+31,y+2);j++)
        for(let i=Math.max(x0,x-2);i<=Math.min(x0+31,x+2);i++){
          const k=cell(i,j);
          if(tiles[k])tiles[k]=marshEdgeCost;
        }
    }
    for(const i of floors)tiles[i]=10;
    for(const i of walls)tiles[i]=0;
    return tiles;
  }
  return (x,y)=>{
    if(!inside(x,y))return 0;
    const tiles=blocks[block(x,y)]??=build(x&~31,y&~31);
    return tiles[cell(x,y)];
  };
}

// Min-heap with duplicate entries allowed. Once the lower-cost entry is
// closed, a stale entry is skipped without searching the heap to remove it.
function frontier(goal,weight) {
  const keys=[],ranks=[];
  function push(x,y,cost){
    const dx=Math.abs(goal.x-x),dy=Math.abs(goal.y-y);
    const rank=cost+weight*(10*Math.max(dx,dy)+4*Math.min(dx,dy));
    let i=keys.length;
    while(i>0){
      const j=(i-1)>>1;
      if(ranks[j]<=rank)break;
      keys[i]=keys[j];ranks[i]=ranks[j];i=j;
    }
    keys[i]=y*size+x;ranks[i]=rank;
  }
  function pop(){
    const result=keys[0],last=keys.pop(),rank=ranks.pop();
    if(keys.length){
      let i=0;
      while(2*i+1<keys.length){
        let j=2*i+1;
        if(ranks[j+1]<ranks[j])j++;
        if(ranks[j]>=rank)break;
        keys[i]=keys[j];ranks[i]=ranks[j];i=j;
      }
      keys[i]=last;ranks[i]=rank;
    }
    return result;
  }
  return {push,pop,get length(){return keys.length;}};
}

const dx=[0,1,1,1,0,-1,-1,-1],dy=[-1,-1,0,1,1,1,0,-1];
const pause=()=>globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0));
const valid=p=>p&&!p.map&&!p.dungeon&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&inside(p.x,p.y);

export function createRoads(read,fs) {
  const cost=terrain(read,fs);
  let hold;
  function endpoint({x,y},toward){
    if(cost(x,y))return {x,y};
    // Signposts and walls can themselves be waypoint anchors. Resolve
    // ties on the approach side of a wall instead of behind it.
    let best,nearest=17,approach=Infinity;
    for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
      const d=i*i+j*j,a=x+i,b=y+j;
      if(d>16||d>nearest||!cost(a,b))continue;
      const remaining=(toward.x-a)**2+(toward.y-b)**2;
      if(d<nearest||remaining<approach){
        best={x:a,y:b};nearest=d;approach=remaining;
      }
    }
    return best;
  }
  async function plan(from,to,{signal,openPanel,landings}={}){
    if(signal?.aborted||!valid(from)||!valid(to))return null;
    if(!landings&&fs&&atHold(from)&&atHold(to)){
      hold??=holdRoads(read,fs,cost,endpoint);
      const route=hold(from,to,openPanel);
      if(route?.some(p=>p.z>0))return route;
    }
    // The immutable map ends at the shore. Seed every walkable lane
    // touching a lowered plank, even when only one corner connects.
    // Never snap a landing across a gap or mark water as walkable.
    const start=endpoint(from,to);
    const ends=landings?landings.filter(p=>cost(p.x,p.y)):[endpoint(to,from)];
    const end=ends[0];
    if(!start||!end)return null;
    if(ends.some(p=>start.x===p.x&&start.y===p.y))return [start];
    // Search from both shores. For an island destination we can stop
    // when its frontier empties without exploring the entire mainland.
    // Weighted octile heuristic. Longer trips across whole regions give
    // distance a little more weight to avoid exploring every local lane.
    const span=Math.max(Math.abs(start.x-end.x),Math.abs(start.y-end.y));
    const weight=Math.min(26,13+Math.max(0,span-700)*.04);
    const fronts=[frontier(end,weight),frontier(start,weight)],visited=[];
    function page(x,y){
      return visited[block(x,y)]??={scores:new Int32Array(1024),links:new Int8Array(1024)};
    }
    function seed({x,y},direction) {
      const {scores,links}=page(x,y),i=cell(x,y);
      scores[i]=1;links[i]=direction*9;
      fronts[direction>0?0:1].push(x,y,1);
    }
    seed(start,1);
    for(const p of ends)seed(p,-1);
    function path(x,y) {
      const result=[];
      for(;;){
        result.push({x,y});
        const i=Math.abs(page(x,y).links[cell(x,y)])-1;
        if(i===8)return result;
        x-=dx[i];y-=dy[i];
      }
    }
    let deadline=performance.now()+5;
    for(let n=0;n<1200000&&fronts[0].length&&fronts[1].length;n++){
      if(!(n&127)&&performance.now()>=deadline){
        await pause();
        if(signal?.aborted)return null;
        deadline=performance.now()+5;
      }
      const queue=fronts[n&1],key=queue.pop(),x=key%size,y=Math.floor(key/size);
      const current=page(x,y),index=cell(x,y),score=current.scores[index];
      if(score<0)continue;
      current.scores[index]=-score;
      const direction=n&1?-1:1,here=cost(x,y);
      for(let d=0;d<8;d++){
        const a=x+dx[d],b=y+dy[d],next=cost(a,b);
        if(!next||(d&1)&&(!cost(x,b)||!cost(a,y)))continue;
        const {scores,links}=page(a,b),i=cell(a,b);
        if(links[i]*direction<0){
          const left=path(x,y),right=path(a,b);
          return direction>0?left.reverse().concat(right):right.reverse().concat(left);
        }
        const rank=score+(here+next)*(d&1?7:5);
        if(scores[i]&&scores[i]<=rank)continue;
        scores[i]=rank;links[i]=direction*(d+1);
        queue.push(a,b,rank);
      }
    }
    return null;
  }
  return {plan,cost};
}
