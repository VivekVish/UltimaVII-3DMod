import {caveTerrain,unsafePassage} from './atlas-caves.js';
import {fixedChunks} from './fixtures.js';

// An older save may have no trail back to the quest route. Measure the
// bends in the installed terrain once per set of junctions. These are
// directions only. Never add a tile, a pin or a shortcut to the notebook.
function distances(read,fixed,tfa,{bounds:[l,t,r,b],goals,blocked}){
  const width=r-l+3,size=width*(b-t+3);
  const index=(x,y)=>(y-t+1)*width+x-l+1;
  const steps=new Uint16Array(size),queue=new Int32Array(size);
  // A tiled floor can extend underneath masonry. Stamp the permanent
  // walls only, accounting for their southeast anchor and rotation.
  const wall=new Uint8Array(size);
  const solid=shape=>(tfa[3*shape]&8)&&(tfa[3*shape]>>5)>2&&!(tfa[3*shape+1]&32);
  for(let v=t&~15;v<=b+7;v+=16)for(let u=l&~15;u<=r+7;u+=16){
    fixed(u,v,(x,y,z,word)=>{
      const shape=word&1023;
      if(z||!solid(shape))return;
      const dim=tfa[3*shape+2],a=dim&7,c=dim>>3&7;
      const w=word&32768?c:a,h=word&32768?a:c;
      for(let j=Math.max(t,y-h);j<=Math.min(b,y);j++)
        for(let i=Math.max(l,x-w);i<=Math.min(r,x);i++)wall[index(i,j)]=1;
    });
  }
  let end=0;
  for(const [x,y] of goals){
    const i=index(x,y);
    steps[i]=1;
    queue[end++]=i;
  }
  const offsets=[1,-1,width,-width];
  for(let n=0;n<end;n++){
    const i=queue[n];
    for(const d of offsets){
      const j=i+d;
      if(steps[j]||wall[j])continue;
      const x=l-1+j%width,y=t-1+Math.floor(j/width);
      if(x<l||x>r||y<t||y>b||unsafePassage(x,y)||blocked?.(x,y,read))continue;
      const tile=read(x,y);
      if(tile===48||tile>=113&&tile<=117||tile>=150&&solid(tile))continue;
      steps[j]=steps[i]+1;
      queue[end++]=j;
    }
  }
  return (x,y)=>x>=l&&x<=r&&y>=t&&y<=b?steps[index(x,y)]:0;
}

export function createCaveGuide(read,fs){
  const cache=new WeakMap(),fixed=fixedChunks(fs),tfa=fs.readFile('/blackgate/static/tfa.dat');
  return (at,route)=>{
    const {caveMap:chart,x,y}=at;
    if(!chart||at.map||!at.dungeon||at.z!==0||at.caveMarker||at.ship||at.vision||at.wizardEye)return;
    if(!cache.has(route))cache.set(route,distances(read,fixed,tfa,route));
    const distance=cache.get(route);
    let best=distance(x,y)||Infinity,turn;
    // Restrict each instruction to connected floor in the current
    // sight radius. The ordinary walker still checks objects and doors.
    chart.connected(at,(u,v)=>{
      const d=distance(u,v);
      if(!d||d>=best)return;
      const kind=caveTerrain(chart,u,v);
      if(kind!=='trail'&&kind!=='floor'&&kind!=='door')return;
      best=d;
      turn={x:u,y:v,range:0,rejoin:true};
    },8);
    return turn;
  };
}
