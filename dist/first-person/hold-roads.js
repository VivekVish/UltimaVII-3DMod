import {fixedChunks,initialSpans} from './fixtures.js';

// Serpent's Hold has two routes at the same map coordinate. The southern
// gate runs north at ground level and the parapet crosses it five lifts up.
// Keep this small second layer out of the ordinary surface cost map.
const west=1392,north=2688,width=144,height=112,area=width*height;
export const atHold=p=>p.x>=west&&p.x<west+width&&p.y>=north&&p.y<north+height;
const tile=(x,y)=>(y-north)*width+x-west;
const fort=new Set([191,192,260,263,352]);
const merlons=new Set([852,878,896,901,903]);

export function holdRoads(read,fs,cost,endpoint){
  const support=new Uint8Array(area),blocked=new Set(),under=new Set();
  const panels=new Set(),sides=new Set(),doors=new Set();
  const file=name=>fs.readFile('/blackgate/static/'+name);
  const stats=file('tfa.dat'),initial=file('initgame.dat'),fixtures=fixedChunks(fs);
  function stamp(x,y,id,write){
    const dims=stats[id*3+2];
    for(let i=0;i<=(dims&7);i++)for(let j=0;j<=(dims>>3&7);j++){
      if(x-i<west||y-j<north||x-i>=west+width||y-j>=north+height)continue;
      write(tile(x-i,y-j));
    }
  }
  for(let y=north;y<north+height;y++)for(let x=west;x<west+width;x++){
    const id=read(x,y);
    if(fort.has(id))stamp(x,y,id,i=>support[i]=stats[id*3]>>5);
    if(x%16===0&&y%16===0)fixtures(x,y,(a,b,z,packed)=>{
      const id=packed&1023;
      if(z>=5&&merlons.has(id))stamp(a,b,id,i=>blocked.add(i));
    });
  }
  // Stair treads, the raised gateway and two movable wall panels are
  // in the installed IREG, unlike the fortress blocks in the terrain.
  for(const id of [385,386,387,973,974,426,427,428,429,430,257,828,270,376]){
    for(const o of initialSpans(initial,id))if(atHold(o)){
      stamp(o.x,o.y,id,i=>{
        if(id===270||id===376){doors.add(i);return;}
        if(id===828){panels.add(i);sides.add(o.x);return;}
        if(id===257)under.add(i);
        support[i]=o.z+(stats[id*3]>>5);
      });
    }
  }
  for(const i of blocked)support[i]=0;

  // Only connect adjacent lifts. In particular never step sideways off
  // the rampart into a courtyard, or down through the gate's ceiling.
  const lift=k=>k<area?0:support[k-area];
  function step(x,y,z,via){
    if(x<west||x>=west+width||y<north||y>=north+height)return -1;
    const i=tile(x,y),h=support[i];
    if(h&&(!under.has(i)||z>=4))return Math.abs(z-h)<=1?i+area:-1;
    if(z>1||panels.has(i)&&x!==via||!cost(x,y))return -1;
    return i;
  }
  const offsets=[[0,-1],[1,0],[0,1],[-1,0],[-1,-1],[1,-1],[1,1],[-1,1]];
  function trace(from,to,via){
    const first=tile(from.x,from.y),last=tile(to.x,to.y);
    const high=support[first]&&(!under.has(first)||from.z>=4);
    const start=high?first+area:first;
    if(!high&&!cost(from.x,from.y))return;
    const links=new Int32Array(area*2).fill(-1),queue=[start];
    links[start]=start;
    for(let n=0;n<queue.length;n++){
      const k=queue[n],i=k%area,x=west+i%width,y=north+Math.floor(i/width),z=lift(k);
      if(i===last&&(to.z==null||Math.abs(to.z-z)<=2)){
        const path=[];
        for(let p=k;;p=links[p]){
          const cell=p%area;
          path.push({x:west+cell%width,y:north+Math.floor(cell/width),z:lift(p)});
          if(p===start)break;
        }
        return path.reverse();
      }
      for(const [a,b] of offsets){
        const next=step(x+a,y+b,z,via);
        if(next<0||links[next]>=0)continue;
        if(a&&b&&(step(x+a,y,z,via)<0||step(x,y+b,z,via)<0))continue;
        links[next]=k;
        queue.push(next);
      }
    }
  }
  // Prefer an uninterrupted circuit of the walls. A way through a panel
  // is only a candidate. The live guide must stop if it hasn't opened.
  return (from,to,openPanel)=>{
    // A pin on a wall still snaps to the nearest walkable tile. Do not
    // snap the party off a landing merely because its ground is solid.
    const start=support[tile(from.x,from.y)]?from:endpoint(from,to);
    const end=support[tile(to.x,to.y)]?to:endpoint(to,from);
    if(!start||!end||!atHold(start)||!atHold(end))return;
    const target={...end,z:to.z};
    const direct=trace(start,target);
    if(direct)return direct;
    let best,least=Infinity;
    for(const x of sides){
      const path=trace(start,target,x);
      if(!path)continue;
      if(x===openPanel)return path;
      // Use the same cost for an interior doorway as the local guide.
      // The west passage often saves two doors through the commons.
      const score=path.length+11*path.filter(p=>doors.has(tile(p.x,p.y))).length;
      if(score<least){least=score;best=path;}
    }
    return best;
  };
}
