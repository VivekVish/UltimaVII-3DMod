// Validate an assembled desktop voice archive offline.
const maxBytes=32*1024*1024;
export function openPack(buffer,name){
  const view=new DataView(buffer),invalid=()=>{throw Error('Invalid name pack');};
  if(view.byteLength>maxBytes||view.getUint32(0)!==0x55375631)invalid(); // U7V1
  const length=view.getUint32(4,true);
  if(length>48*1024)invalid();
  const header=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,length)));
  if(header.name!==name||!Array.isArray(header.lines)||header.lines.length!==336)invalid();
  let pos=8+length,runs=0;
  const lines=new Map();
  for(const [id,...sizes] of header.lines){
    if(typeof id!=='string'||!/^\d{1,3}-\d{1,16}$/.test(id)||lines.has(id)||!sizes.length||sizes.length>3)invalid();
    lines.set(id,sizes.map(size=>{
      if(!Number.isInteger(size)||size<1024||size>2*1024*1024||pos+size>buffer.byteLength)invalid();
      const start=pos;
      pos+=size;
      runs++;
      // Web Audio takes ownership of each buffer during decoding.
      return ()=>buffer.slice(start,start+size);
    }));
  }
  if(pos!==buffer.byteLength||runs!==348)invalid();
  return lines;
}
