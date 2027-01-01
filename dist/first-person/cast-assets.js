// The Blender exports describe a fitted, posed costume in metres. Its
// inverse joint matrices are measured through the same pose in the game.
// Geometry and textures are shared by encounters, skeletons are per actor.
import * as T from 'three';
import {fitSpeech} from './cast-speech.js';
import {fitMenion} from './cast-menion.js';

function unpack(bytes,offset,count,channels,Type,delta=false){
  const values=new Type(count*channels),out=new Uint8Array(values.buffer);
  const stride=channels*Type.BYTES_PER_ELEMENT;
  if(offset<0||offset+out.length>bytes.length)throw Error('Incomplete cast attribute');
  // Plane by byte, followed by plane by channel, for compact deflate streams.
  for(let k=0;k<stride;k++){
    for(let i=k;i<out.length;i+=stride)out[i]=bytes[offset++];
  }
  if(delta)for(let j=channels;j<values.length;j++)values[j]+=values[j-channels];
  return values;
}

function geometry(bytes,part){
  const g=new T.BufferGeometry(),n=part.vertices;
  const raw=(off,width,Type)=>unpack(bytes,off,n,width,Type);
  const attribute=(name,array,size,normalized=false)=>g.setAttribute(name,new T.BufferAttribute(array,size,normalized));
  function expand(name,[offset,low,span]){
    const k=low.length,codes=unpack(bytes,offset,n,k,Uint16Array,true);
    const data=new Float32Array(n*k);
    for(let i=0;i<data.length;i++)data[i]=low[i%k]+span[i%k]*codes[i]/65535;
    attribute(name,data,k);
  }
  expand('position',part.pos);
  if(part.uv)expand('uv',part.uv);
  const normal=raw(part.normal,3,Int8Array);
  const decoded=new Float32Array(normal.length);
  for(let i=0;i<normal.length;i++)decoded[i]=normal[i]/127;
  attribute('normal',decoded,3);
  attribute('color',part.color==null?new Uint8Array(3*n).fill(255):raw(part.color,3,Uint8Array),3,true);
  const indices=unpack(bytes,part.index,part.indices,1,n<=65536?Uint16Array:Uint32Array,true);
  g.setIndex(new T.BufferAttribute(indices,1));
  const joints=new Uint16Array(n*4),weights=new Float32Array(n*4);
  const skin=part.skin==null?null:raw(part.skin,8,Uint8Array);
  for(let i=0;i<n;i++){
    if(skin){
      for(let j=0;j<4;j++){
        joints[4*i+j]=skin[8*i+j];
        weights[4*i+j]=skin[8*i+4+j]/255;
      }
    }else{
      joints[4*i]=part.bone;
      weights[4*i]=1;
    }
  }
  attribute('skinIndex',joints,4);
  attribute('skinWeight',weights,4);
  if(part.morph){
    const Type=part.morph.length===5?Int8Array:Int16Array;
    g.morphTargetsRelative=true;
    g.morphAttributes.position=part.morph.map(key=>{
      const a=new Float32Array(n*3);
      if(key){
        const codes=raw(key[0],3,Type);
        for(let i=0;i<a.length;i++)a[i]=codes[i]*key[1];
      }
      return new T.BufferAttribute(a,3);
    });
  }
  return g;
}

function release({maps,parts}){
  for(const texture of maps){
    texture.dispose();
    texture.image.close?.();
  }
  for(const item of parts){
    item.geometry.dispose();
    item.material.dispose();
  }
}

async function load(id){
  const path=id.startsWith('monster-')?'./monsters/'+id.slice(8):'./cast/'+id;
  const response=await fetch(new URL(path+'.bin',import.meta.url));
  if(!response.ok)throw Error('Missing cast file '+id);
  const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
  const data=await new Response(stream).arrayBuffer();
  const size=new DataView(data).getUint32(0,true);
  const file=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,size)));
  if(file.version!==1||file.id!==id||!file.parts.length)throw Error('Invalid cast file '+id);
  const bytes=new Uint8Array(data,4+size);
  const {origin,inverse}=file;
  const maps=[],parts=[];
  try{
    // Finish every decoder before releasing resources on a partial failure.
    const results=await Promise.allSettled(file.maps.map(async([offset,length],i)=>{
      const blob=new Blob([bytes.subarray(offset,offset+length)],{type:'image/jpeg'});
      const texture=new T.Texture(await createImageBitmap(blob,{colorSpaceConversion:'none'}));
      maps[i]=texture;
      texture.flipY=false;
      texture.colorSpace=T.SRGBColorSpace;
      texture.wrapS=texture.wrapT=T.RepeatWrapping;
      texture.anisotropy=4;
      texture.needsUpdate=true;
    }));
    const failed=results.find(r=>r.status==='rejected');
    if(failed)throw failed.reason;
    for(const part of file.parts){
      const map=maps[part.map]??null;
      const material=new T.MeshStandardMaterial({map,vertexColors:true,roughness:part.rough,
        metalness:part.metal,side:T.DoubleSide});
      parts.push({slot:part.slot,geometry:geometry(bytes,part),material});
    }
    const eye=id==='npc-192'?fitMenion(parts,file.eye):file.eye;
    fitSpeech(parts,id==='npc-226');
    return {maps,parts,eye,origin,inverse:inverse.map(m=>new T.Matrix4().fromArray(m))};
  }catch(err){
    release({maps:maps.filter(Boolean),parts});
    throw err;
  }
}

// Share in-flight requests as well as decoded models. A quick teleport can
// invalidate actors before decoding starts. Skip those queued reads.
const cache=new Map(),queue=[];
let reading=0;
function trim(){
  let idle=0;
  for(const [key,entry] of Array.from(cache).reverse()){
    if(!entry.users&&entry.model&&++idle>6){
      release(entry.model);
      cache.delete(key);
    }
  }
}
function pump(){
  while(queue.length&&reading<3){
    const entry=queue.shift();
    if(!entry.users){
      cache.delete(entry.id);
      entry.resolve(null);
      continue;
    }
    reading++;
    load(entry.id).then(result=>{
      entry.model=result;
      entry.resolve(result);
      trim();
    },err=>{
      cache.delete(entry.id);
      console.warn('Using original model for '+entry.id,err);
      entry.resolve(null);
    }).finally(()=>{reading--;pump();});
  }
}
export function acquireCast(id,cachedOnly=false){
  let entry=cache.get(id);
  if(cachedOnly&&!entry?.model)return;
  if(!entry){
    entry={id,users:0};
    entry.promise=new Promise(resolve=>{entry.resolve=resolve;});
    queue.push(entry);
  }
  entry.users++;
  cache.delete(id);
  cache.set(id,entry);
  pump();
  return {ready:entry.promise,model:entry.model,release(){entry.users--;trim();}};
}
