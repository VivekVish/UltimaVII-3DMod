import {fixedChunks} from './fixtures.js';

// The same thirteen shapes that Exult reports as "mountain". The 8×8
// caps and entrance lintels live in IFIX, not in the terrain beneath
// them. The lower outcrops are objects embedded in the terrain itself.
export const mountainCaps=new Set([180,182,183,324,969,983]);
const mountains=new Set([...mountainCaps,931,959,195,196,197,395,396]);
const wrap=x=>(3072+x)%3072;

export function mountainSurvey(fs,read,tfa=fs.readFile('/blackgate/static/tfa.dat'),fixed=fixedChunks(fs)){
  const packed=read.packed??read,chunks=new Array(192*192);
  function chunk(x,y){
    const index=(y>>4)*192+(x>>4);
    if(chunks[index])return chunks[index];
    const rocks=[];
    function place(u,v,z,word){
      const shape=word&1023,frame=word>>10;
      if(!mountains.has(shape))return;
      const dim=tfa[3*shape+2],a=1+(dim&7),b=1+(dim>>3&7);
      rocks.push({name:'mountain',shape,frame,x:u,y:v,z,
        w:frame&32?b:a,d:frame&32?a:b,h:tfa[3*shape]>>5});
    }
    fixed(x,y,place);
    for(let j=y;j<y+16;j++)for(let i=x;i<x+16;i++){
      const word=packed(i,j);
      if((word&1023)>=180)place(i,j,0,word);
    }
    chunks[index]=rocks;
    return rocks;
  }

  // A cap can overlap the survey even when its southeast anchor lies
  // seven tiles outside it. Return the same world copy as the live scene
  // while keeping the cached records in their original coordinates.
  return (x,y,radius)=>{
    const rocks=[],left=x-radius,top=y-radius,right=x+radius,bottom=y+radius;
    for(let j=Math.floor(top)&~15;j<=bottom+7;j+=16)for(let i=Math.floor(left)&~15;i<=right+7;i+=16){
      const u=wrap(i),v=wrap(j);
      for(const o of chunk(u,v)){
        const tx=o.x+i-u,ty=o.y+j-v;
        if(tx<left||ty<top||tx-o.w+1>right||ty-o.d+1>bottom)continue;
        rocks.push(i===u&&j===v?o:{...o,x:tx,y:ty});
      }
    }
    return rocks;
  };
}
