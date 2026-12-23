import {fixedChunks,initialSpans} from './fixtures.js';
import {roofs} from './arch-roofs.js';
import {townFixture} from './town-mesh.js';

// The six mountain-top shapes in Exult's Black Gate shape_info. The
// engine stores interior walls in the same plane under these 8x8 caps.
const mountain=new Set([180,182,183,324,969,983]);
const wrap=x=>(3072+x)%3072;
const key=(x,y,z)=>(z*4096+y)*4096+x;
const offsets=[[0,4],[4,0],[0,-4],[-4,0]];

// Read the scenery in small pieces. Returning to a road only revisits the
// cached fixtures, without loading a game chunk or scheduling its actors.
export function townSurvey(fs,read){
  const file=name=>fs.readFile('/blackgate/static/'+name);
  const tfa=file('tfa.dat'),fixed=fixedChunks(fs),chunks=new Map();
  const initial=file('initgame.dat');
  const towers=initialSpans(initial,257);
  const bridges=initialSpans(initial,870);
  let version=0;
  const packed=read.packed??read;
  function chunk(x,y){
    const id=y*3072+x;
    let result=chunks.get(id);
    if(result)return result;
    const fixtures=[],caps=[];
    function place(u,v,z,word){
      const shape=word&1023,frame=word>>10;
      if(mountain.has(shape)){caps.push({u,v,z});return;}
      if(!townFixture(shape))return;
      const dim=tfa[3*shape+2],a=1+(dim&7),b=1+((dim>>3)&7);
      fixtures.push({shape,frame,x:u,y:v,z,w:frame&32?b:a,d:frame&32?a:b,h:tfa[3*shape]>>5});
    }
    fixed(x,y,place);
    // A few mountain caps project into the previous chunk.
    for(const i of [0,16])for(const j of [0,16])if(i||j){
      fixed(wrap(x+i),wrap(y+j),(u,v,z,word)=>{
        if(mountain.has(word&1023))caps.push({u:x+i+(u&15),v:y+j+(v&15),z});
      });
    }
    for(let j=y;j<y+16;j++)for(let i=x;i<x+16;i++){
      const word=packed(i,j);
      if((word&1023)>=150)place(i,j,0,word);
    }
    for(const g of towers)if((g.x&~15)===x&&(g.y&~15)===y)
      place(g.x,g.y,g.z,g.shape|(g.frame<<10));
    result=caps.length?fixtures.filter(o=>!caps.some(({u,v,z})=>
      o.z<z&&o.x<=u&&o.x>u-8&&o.y<=v&&o.y>v-8)):fixtures;
    chunks.set(id,result);
    return result;
  }

  // Return the nearest copy across the world seam, as the live view does.
  function landscape(x,y){
    const fixtures=[];
    for(let j=(y-152)&~15;j<=y+152;j+=16)for(let i=(x-152)&~15;i<=x+152;i+=16){
      const u=wrap(i),v=wrap(j);
      for(const o of chunk(u,v))fixtures.push(i===u&&j===v?o:{...o,x:o.x+i-u,y:o.y+j-v});
    }
    for(const span of bridges){
      const d=span.raised?1:8;
      if(Math.abs(span.x-x)<152&&Math.abs(span.y-y)<152)fixtures.push({
        x:span.x,y:span.y+d-8,z:span.z,shape:span.raised?515:870,frame:0,
        w:4,d,h:span.raised?7:1});
    }
    return fixtures;
  }

  // After seeing a winch operate, retain the correct silhouette while
  // walking away. A new adventure or restore starts a fresh observation.
  function observeBridges(objects){
    for(const span of bridges){
      const deck=objects?.find(o=>o.x===span.x&&o.z===span.z&&
        (o.shape===870&&o.y===span.y||o.shape===515&&o.y===span.y-7));
      if(objects&&!deck)continue;
      const raised=deck?.shape===515;
      if(!!span.raised!==raised){span.raised=raised;version++;}
    }
  }

  // A cut through a pitched roof can turn its ridge by ninety degrees.
  // Complete only runs already in the live snapshot. Never fill a hole
  // inside the live square or modify targeting, rain cover or collision.
  function extendRoofs(objects,{x,y,radius,map,vision,dungeon}){
    if(map||vision||dungeon||!radius)return objects;
    const seen=new Set(),edge=[];
    const distance=(u,v)=>Math.max(Math.abs(u-x),Math.abs(v-y));
    for(const o of objects)if(o.z>=4&&roofs.has(o.shape)&&distance(o.x,o.y)>radius-4){
      edge.push(o);
      seen.add(key(o.x,o.y,o.z));
    }
    const start=edge.length;
    for(let i=0;i<edge.length;i++){
      const o=edge[i];
      for(const [dx,dy] of offsets){
        const tx=o.x+dx,ty=o.y+dy,k=key(tx,ty,o.z);
        if(seen.has(k)||distance(tx,ty)<=radius||distance(tx,ty)>radius+80)continue;
        seen.add(k);
        const u=wrap(tx),v=wrap(ty);
        const tile=chunk(u&~15,v&~15).find(m=>m.x===u&&m.y===v&&m.z===o.z&&roofs.has(m.shape));
        if(tile)edge.push({...tile,x:tx,y:ty});
      }
    }
    return edge.length===start?objects:objects.concat(edge.slice(start));
  }
  return {landscape,extendRoofs,observeBridges,get version(){return version;}};
}
