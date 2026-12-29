// The distributable library contains D3D shader bytecode, reflected layouts
// and pipeline descriptions. Never persist uniforms, texture or mesh data,
// resource IDs, save state or paths in it.
import {readFileSync,renameSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {Worker} from 'node:worker_threads';
import {brotliDecompressSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {compilerHash,readCache,registerProgram} from './program-state.mjs';

export const libraryFile=new URL('./materials.dx12.br',import.meta.url);
export const checksum=data=>createHash('sha256').update(data).digest();

export function packState(packet,color,depth){
  // See Raster::warm. The driver needs formats, fixed-function state and
  // vertex layout. Strip frame-dependent viewport, counts, handles and offsets.
  const state=[color?.type??0xffffffff,+!!depth,(color??depth).samples,packet[12]];
  for(let i=18;i<=30;i++)state.push(packet[i]);
  for(let i=0,at=33;i<packet[31];i++,at+=8){
    state.push(packet[at],packet[at+2],packet[at+3],packet[at+4],packet[at+7]);
  }
  return state;
}
export function unpackState(state,id,maxSamples){
  const n=(state.length-17)/5;
  if(!Number.isInteger(n)||n<0||n>32)throw Error('Invalid vertex layout');
  const packet=new Uint32Array(33+n*8);
  packet.set([7,id,state[0],state[1],Math.min(maxSamples,state[2])]);
  packet[12]=state[3];
  packet.set(state.slice(4,17),18);
  packet[31]=n;
  for(let i=0,at=33;i<n;i++,at+=8){
    const offset=17+5*i;
    packet[at]=state[offset];
    packet.set(state.slice(offset+1,offset+4),at+2);
    packet[at+7]=state[offset+4];
  }
  return packet;
}

class Capture {
  entries=new Map();
  program(key,id,{layout,stages}){
    this.entries.set(id,{key,layout,stages:stages.map(s=>s.toString('base64')),states:new Map()});
  }
  draw(packet,color,depth){
    const entry=this.entries.get(packet[1]);
    const state=packState(packet,color,depth);
    entry.states.set(state.join(','),state);
  }
  save(path){
    const programs=Array.from(this.entries.values(),entry=>({...entry,states:[...entry.states.values()]}));
    writeFileSync(path,JSON.stringify({compilerHash,programs}));
  }
}

export function readLibrary(file){
  const bytes=readFileSync(file),compressed=bytes.subarray(32);
  if(!checksum(compressed).equals(bytes.subarray(0,32)))throw Error('Damaged shader library');
  const data=JSON.parse(brotliDecompressSync(compressed,{maxOutputLength:128*1024*1024}));
  if(data.compilerHash!==compilerHash)throw Error('Shader library needs a rebuild');
  return data;
}

export class ShaderLibrary {
  compiled=0;
  diskHits=0;
  prepared=0;
  extras=new Map();
  pending=new Map();
  constructor({record=false,file=libraryFile}={}){
    this.file=file;
    if(record)this.capture=new Capture();
  }
  miss(key,cached){
    if(cached)this.diskHits++;
    else this.compiled++;
    this.remember(key);
  }
  queue(key,vertex,fragment,locations){
    if(this.pending.has(key))return this.pending.get(key).promise;
    if(!this.worker){
      const worker=this.worker=new Worker(new URL('./shader-worker.mjs',import.meta.url),{execArgv:[]});
      worker.on('message',({key,record,error})=>{
        const task=this.pending.get(key);
        this.pending.delete(key);
        if(error)task.reject(Error(error));
        else {
          record.stages=record.stages.map(bytes=>Buffer.from(bytes));
          this.remember(key);
          task.resolve(record);
        }
        if(!this.pending.size)worker.unref();
      });
      worker.on('error',error=>{
        this.worker=null;
        for(const task of this.pending.values())task.reject(error);
        this.pending.clear();
      });
    }
    const task=Promise.withResolvers();
    this.worker.ref();
    this.worker.postMessage({key,vertex,fragment,locations});
    this.pending.set(key,task);
    this.compiled++;
    return task.promise;
  }
  // Only local changes and unusual render states need this second cache.
  // Defer its small index write until shutdown, outside the frame loop.
  remember(key,state){
    if(!this.index)return;
    if(!this.extras.has(key))this.extras.set(key,[]);
    if(state)this.extras.get(key).push(state);
    this.dirty=true;
  }
  learn(key,packet,color,depth){
    if(this.index)this.remember(key,packState(packet,color,depth));
  }
  async close(){
    await this.worker?.terminate();
    if(!this.dirty)return;
    const temp=this.index+'.'+process.pid+'.tmp';
    try {
      writeFileSync(temp,JSON.stringify(Object.fromEntries(this.extras)));
      renameSync(temp,this.index);
    }catch{} // Optional local cache on a read-only installation.
  }
  loadExtras(cacheDir,records){
    this.index=join(cacheDir,'pipelines-'+compilerHash+'.json');
    let entries;
    try {entries=Object.entries(JSON.parse(readFileSync(this.index,'utf8')));}
    catch{return;}
    for(const [key,states] of entries){
      if(!/^[a-f0-9]{64}$/.test(key)||!Array.isArray(states)||!states.every(state=>
        Array.isArray(state)&&state.length>=17&&state.length<=177&&(state.length-17)%5===0&&
        state.every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff)))continue;
      if(!records.has(key)){
        const record=readCache(join(cacheDir,key+'.bin'));
        if(!record)continue;
        records.set(key,{...record,states:[]});
      }
      this.extras.set(key,states);
    }
  }
  async prepare(device,progress){
    if(this.capture)return;
    let data={programs:[],stages:[]};
    try {data=readLibrary(this.file);}
    catch(error){
      console.warn('Using local shader cache.',error.message);
    }
    const {player}=device,maxSamples=player.samples();
    const stages=data.stages.map(text=>Buffer.from(text,'base64'));
    const records=new Map(data.programs.map(({key,layout,code,states})=>
      [key,{layout,stages:code.map(i=>stages[i]),states}]));
    if(device.cacheDir)this.loadExtras(device.cacheDir,records);
    let next=0;
    for(const [key,record] of records){
      if(performance.now()>=next){
        if(await progress(this.prepared,records.size)===false)return;
        next=performance.now()+90;
      }
      const program=registerProgram(device,key,record);
      for(const state of record.states)player.warm(unpackState(state,program.id,maxSamples));
      const local=this.extras.get(key);
      if(local){
        try {for(const state of local)player.warm(unpackState(state,program.id,maxSamples));}
        catch{this.extras.delete(key);this.dirty=true;}
      }
      this.prepared++;
    }
  }
  stats(player){
    return {prepared:this.prepared,compiled:this.compiled,diskHits:this.diskHits,...player.pipelineStats?.()};
  }
}
