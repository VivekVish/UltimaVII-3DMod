// Link Three's expanded shaders once per device. Replays and material clones
// share native bytecode but retain independent uniforms and texture units.
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {deserialize,serialize} from 'node:v8';
import {GL} from '@luma.gl/constants';
import {compileProgram} from './compiler.mjs';
import {TextureState} from './texture-state.mjs';

const programs=new WeakMap();
const digest=data=>createHash('sha256').update(data).digest();
const version=createHash('sha256');
// Shader model, compilation options and the inputs affecting translation.
// Normalize checkout line endings so both editions use the same library.
version.update('sm5.1-O1-row-major-v1');
for(const file of ['compiler.mjs','compiler.cpp','compiler.ps1','package-lock.json']){
  version.update(digest(readFileSync(new URL(file,import.meta.url),'utf8').replaceAll('\r\n','\n')));
}
export const compilerHash=version.digest('hex');
function sourceDigest(text){
  // Three injects a material name for diagnostics. Distinct display names
  // do not change a program unless the shader actually references the macro.
  if(text.includes('SHADER_NAME')){
    const stripped=text.replace(/^#define SHADER_NAME .*$/m,'');
    if(!stripped.includes('SHADER_NAME'))text=stripped;
  }
  return digest(text.replaceAll('\r\n','\n'));
}
function shaderKey(vs,ps,locations){
  return createHash('sha256').update(compilerHash).update(JSON.stringify([...locations].sort()))
    .update(sourceDigest(vs)).update(sourceDigest(ps)).digest('hex');
}
export function readCache(path){
  try {
    const file=readFileSync(path),data=file.subarray(32);
    if(digest(data).equals(file.subarray(0,32)))return deserialize(data);
  }catch{} // A missing, truncated or incompatible cache is a normal cold start.
}
function writeCache(path,record){
  const temp=path+'.'+process.pid+'.tmp';
  try {
    const data=serialize(record);
    writeFileSync(temp,Buffer.concat([digest(data),data]));
    renameSync(temp,path);
  }catch{} // Read-only installations can still run from the in-memory cache.
}
export function registerProgram({player,alloc},key,record){
  if(!programs.has(player))programs.set(player,new Map());
  const shared=programs.get(player);
  if(shared.has(key))return shared.get(key);
  const id=alloc();
  player.program(id,...record.stages);
  const compiled={id,key,...record.layout};
  shared.set(key,compiled);
  return compiled;
}
export function buildProgram(player,vertex,fragment,locations){
  const {vs,ps,gs,...layout}=compileProgram(vertex,fragment,locations);
  const stages=[vs,ps,gs].map((source,index)=>source?player.compile(source,index):Buffer.alloc(0));
  return {layout,stages};
}
function link(context,vertex,fragment,locations,preparing){
  const {player,cacheDir}=context;
  const key=shaderKey(vertex,fragment,locations);
  const shared=programs.get(player);
  if(shared.has(key))return shared.get(key);
  const path=cacheDir&&join(cacheDir,key+'.bin');
  let record=path&&readCache(path);
  if(!record&&preparing&&context.library&&!context.library.capture){
    return context.library.queue(key,vertex,fragment,locations).then(data=>{
      if(shared.has(key))return shared.get(key);
      if(path)writeCache(path,data);
      return registerProgram(context,key,data);
    });
  }
  context.library?.miss(key,!!record);
  if(!record){
    record=buildProgram(player,vertex,fragment,locations);
    if(path)writeCache(path,record);
  }
  const compiled=registerProgram(context,key,record);
  context.library?.capture?.program(key,compiled.id,record);
  return compiled;
}

function uniforms(program){
  const bytes=new Uint8Array(program.byteLength),locations=new Map(),samplerTypes=[];
  for(const u of program.uniforms){
    locations.set(u.name,u);
    if(u.name.endsWith('[0]')){
      const base=u.name.slice(0,-3);
      locations.set(base,u);
      for(let n=1;n<u.size;n++){
        const loc={...u,size:u.size-n};
        if(u.unit===undefined)loc.offset+=n*u.stride;
        else loc.unit+=n;
        locations.set(base+'['+n+']',loc);
      }
    }
    if(u.unit!==undefined)for(let i=0;i<u.size;i++)samplerTypes[u.unit+i]=u.type;
  }
  Object.assign(program,{bytes,uniformLocations:locations,samplerTypes,
    floats:new Float32Array(bytes.buffer),ints:new Int32Array(bytes.buffer),uints:new Uint32Array(bytes.buffer),
    units:new Int32Array(samplerTypes.length),pairs:new Uint32Array(samplerTypes.length*2)});
}

export class ProgramState extends TextureState {
  constructor(options){
    super(options);
    this.program=null;
    this.player=options.player;
    this.library=options.library;
    this.cacheDir=options.cacheDir;
    if(!programs.has(this.player))programs.set(this.player,new Map());
    if(this.cacheDir){
      try {mkdirSync(this.cacheDir,{recursive:true});}
      catch {this.cacheDir=null;}
    }
  }
  createShader(type){return {type,source:'',compiled:false,deleted:false};}
  shaderSource(shader,source){shader.source=source;}
  getShaderSource(shader){return shader.source;}
  // Translation requires both stages to assign matching varying slots. Defer
  // diagnostics until linkProgram, including for shaders deleted after attach.
  compileShader(shader){shader.compiled=true;}
  deleteShader(shader){if(shader)shader.deleted=true;}
  getShaderInfoLog(){return '';}
  getShaderParameter(shader,name){
    switch(name){
      case GL.DELETE_STATUS:return shader.deleted;
      case GL.SHADER_TYPE:return shader.type;
      case GL.COMPILE_STATUS:case GL.COMPLETION_STATUS_KHR:return shader.compiled;
    }
  }
  createProgram(){
    return {shaders:new Map(),bindings:new Map(),attributes:[],uniforms:[],linked:false,deleted:false};
  }
  deleteProgram(p){if(p)p.deleted=true;}
  attachShader(p,shader){p.shaders.set(shader.type,shader);}
  detachShader(p,shader){p.shaders.delete(shader.type);}
  getAttachedShaders(p){return [...p.shaders.values()];}
  bindAttribLocation(p,index,name){p.bindings.set(name,index);}
  linkProgram(p){
    const vs=p.shaders.get(GL.VERTEX_SHADER),ps=p.shaders.get(GL.FRAGMENT_SHADER);
    const finish=compiled=>{
      Object.assign(p,compiled);
      uniforms(p);
      p.linked=true;
      p.pending=p.error=null;
    };
    const fail=error=>{
      p.linked=false;
      p.pending=null;
      p.error=error;
    };
    try {
      if(!vs?.compiled||!ps?.compiled)throw Error('Missing vertex or pixel shader');
      const result=link(this,vs.source,ps.source,p.bindings,this.preparing);
      if(result instanceof Promise){
        p.pending=result;
        result.then(compiled=>{if(p.pending===result)finish(compiled);},
          error=>{if(p.pending===result)fail(error);});
      }else finish(result);
    }catch(error){fail(error);}
  }
  // A material that becomes visible before the streamer has finished must
  // still use its own correct shader, including all attributes and lights.
  ready(p){
    if(p?.pending){
      this.preparing=false;
      this.linkProgram(p);
    }
  }
  validateProgram(p){p.valid=p.linked;}
  getProgramInfoLog(p){return p.error?.message??'';}
  getProgramParameter(p,name){
    if(name===GL.COMPLETION_STATUS_KHR)return !p.pending;
    this.ready(p);
    switch(name){
      case GL.LINK_STATUS:return p.linked;
      case GL.DELETE_STATUS:return p.deleted;
      case GL.VALIDATE_STATUS:return p.valid??p.linked;
      case GL.ATTACHED_SHADERS:return p.shaders.size;
      case GL.ACTIVE_ATTRIBUTES:return p.attributes.length;
      case GL.ACTIVE_UNIFORMS:return p.uniforms.length;
      case GL.ACTIVE_UNIFORM_BLOCKS:return 0;
    }
  }
  getActiveAttrib(p,index){return p.attributes[index]??null;}
  getActiveUniform(p,index){return p.uniforms[index]??null;}
  getAttribLocation(p,name){return p.attributes.find(a=>a.name===name)?.location??-1;}
  getUniformLocation(p,name){return p.uniformLocations?.get(name)??null;}
  useProgram(p){
    this.ready(p);
    if(p&&!p.linked)throw p.error??Error('Unlinked shader program');
    this.program=p;
  }
  samplerPairs(){
    const {samplerTypes,units,pairs}=this.program;
    for(let i=0;i<units.length;i++){
      const [id,flags]=this.binding(units[i],samplerTypes[i]);
      pairs[2*i]=id;
      pairs[2*i+1]=flags;
    }
    return pairs;
  }
}

// GLSL uniform vectors are contiguous. Each column of a GLSL matrix gets
// its own 16-byte cbuffer register, including the short columns of a mat3.
function writeArray(program,loc,field,src,rows,cols,start=0,length=0){
  if(!loc)return;
  const count=Math.min(loc.size,Math.floor((length||src.length-start)/(rows*cols)));
  if(loc.unit!==undefined){
    for(let i=0;i<count;i++)program.units[loc.unit+i]=src[start+i];
    return;
  }
  const out=program[field];
  let at=loc.offset>>2;
  for(let i=0;i<count;i++,at+=loc.stride>>2){
    for(let c=0;c<cols;c++){
      for(let r=0;r<rows;r++)out[at+4*c+r]=src[start++];
    }
  }
}
for(const [suffix,field] of [['f','floats'],['i','ints'],['ui','uints']]){
  for(let n=1;n<=4;n++){
    const method='uniform'+n+suffix;
    ProgramState.prototype[method]=function(loc,x,y,z,w){
      if(!loc)return;
      if(loc.unit!==undefined){this.program.units[loc.unit]=x;return;}
      const dst=this.program[field],offset=loc.offset>>2;
      dst[offset]=x;
      if(n>1)dst[offset+1]=y;
      if(n>2)dst[offset+2]=z;
      if(n>3)dst[offset+3]=w;
    };
    ProgramState.prototype[method+'v']=function(loc,data,start,length){
      writeArray(this.program,loc,field,data,n,1,start,length);
    };
  }
}
for(let cols=2;cols<=4;cols++)for(let rows=2;rows<=4;rows++){
  const shape=cols===rows?cols:cols+'x'+rows;
  ProgramState.prototype['uniformMatrix'+shape+'fv']=function(loc,transpose,data,start,length){
    if(transpose)throw Error('Uniform matrices must be column-major');
    writeArray(this.program,loc,'floats',data,rows,cols,start,length);
  };
}
