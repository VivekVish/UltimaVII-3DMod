// Three's material/state compiler and the introductory film both issue
// GLES-style commands. Record only operations used by the game. No platform
// GL context, native GL library or browser is involved.
import {GL} from '@luma.gl/constants';
import {ProgramState} from './program-state.mjs';

const parameters={
  [GL.MAX_TEXTURE_SIZE]:16384,[GL.MAX_CUBE_MAP_TEXTURE_SIZE]:16384,
  [GL.MAX_TEXTURE_IMAGE_UNITS]:32,[GL.MAX_VERTEX_TEXTURE_IMAGE_UNITS]:32,
  [GL.MAX_COMBINED_TEXTURE_IMAGE_UNITS]:32,[GL.MAX_VERTEX_ATTRIBS]:16,
  [GL.MAX_FRAGMENT_UNIFORM_VECTORS]:4096,[GL.MAX_VERTEX_UNIFORM_VECTORS]:4096,
  [GL.MAX_VARYING_VECTORS]:30,[GL.MAX_TEXTURE_MAX_ANISOTROPY_EXT]:16,
  [GL.MAX_UNIFORM_BUFFER_BINDINGS]:12,[GL.MAX_ARRAY_TEXTURE_LAYERS]:2048,
  [GL.IMPLEMENTATION_COLOR_READ_FORMAT]:GL.RGBA,[GL.IMPLEMENTATION_COLOR_READ_TYPE]:GL.UNSIGNED_BYTE,
  [GL.VERSION]:'WebGL 2.0 (Direct3D 12 command adapter)',[GL.RENDERER]:'Direct3D 12'
};
const extensions={
  EXT_color_buffer_float:{},EXT_color_buffer_half_float:{},OES_texture_float_linear:{},
  EXT_texture_filter_anisotropic:GL, WEBGL_debug_renderer_info:GL
};
const dataTypes={
  [GL.FLOAT]:Float32Array,[GL.HALF_FLOAT]:Uint16Array,
  [GL.UNSIGNED_BYTE]:Uint8Array,[GL.BYTE]:Int8Array,[GL.SHORT]:Int16Array,
  [GL.UNSIGNED_SHORT]:Uint16Array,[GL.INT]:Int32Array,[GL.UNSIGNED_INT]:Uint32Array
};
const bytes=data=>new Uint8Array(data.buffer,data.byteOffset,data.byteLength);
const attributes=()=>({inputs:[],indices:null});
const fullClip=[0,0,16384,16384];

export class DirectContext extends ProgramState {
  constructor(options){
    super(options);
    this.deviceName=options.deviceName;
    this.samples=options.player.samples();
    this.attrs={alpha:false,depth:true,antialias:true,premultipliedAlpha:true,stencil:false,...options.attrs};
    this.notify=options.notify;
    this.targets=null;
    this.output=null;
    this.capabilities=new Set();
    this.defaultVAO=this.vao=attributes();
    this.constants=[];
    this.boundBuffers={};
    this.retired=options.canvas.id==='world'?new Map():null;
    this.scissor(0,0,this.drawingBufferWidth,this.drawingBufferHeight);
    this.viewport(...this.clip);
    this.clearDepth(1);
    this.clearColor(0,0,0,0);
    this.colorMask(true,true,true,true);
    this.depthMask(true);
    this.depthFunc(GL.LESS);
    this.cullFace(GL.BACK);
    this.frontFace(GL.CCW);
    this.blendFunc(GL.ONE,GL.ZERO);
    this.blendEquation(GL.FUNC_ADD);
    this.polygonOffset(0,0);
  }
  get drawingBufferWidth(){return Math.max(1,this.canvas.width);}
  get drawingBufferHeight(){return Math.max(1,this.canvas.height);}
  getContextAttributes(){return this.attrs;}
  getParameter(name){
    switch(name){
      case GL.VIEWPORT:return Int32Array.from(this.vp);
      case GL.MAX_SAMPLES:return this.samples;
      case GL.SCISSOR_BOX:return Int32Array.from(this.clip);
      case GL.UNMASKED_RENDERER_WEBGL:return this.deviceName;
      case GL.FRAMEBUFFER_BINDING:return this.drawTarget;
      default:return parameters[name]??this.textureParameter(name)??null;
    }
  }
  getShaderPrecisionFormat(){return {rangeMin:127,rangeMax:127,precision:23};}
  getExtension(name){
    if(name==='KHR_parallel_shader_compile'&&this.library)return GL;
    return extensions[name]??null;
  }
  getSupportedExtensions(){return Object.keys(extensions).concat(this.library?['KHR_parallel_shader_compile']:[]);}
  getError(){return GL.NO_ERROR;}
  isContextLost(){return false;}
  enable(cap){this.capabilities.add(cap);}
  disable(cap){this.capabilities.delete(cap);}
  isEnabled(cap){return this.capabilities.has(cap);}
  viewport(x,y,w,h){this.vp=[x,y,w,h];}
  scissor(x,y,w,h){this.clip=[x,y,w,h];}
  depthFunc(func){this.depthMode=func;}
  depthMask(on){this.writeZ=on;}
  frontFace(winding){this.clockwise=winding===GL.CW;}
  cullFace(mode){this.cull=mode;}
  colorMask(r,g,b,a){this.writeColor=+r+2*g+4*b+8*a;}
  blendFunc(s,d){this.blendFuncSeparate(s,d,s,d);}
  blendFuncSeparate(s,d,sa,da){this.mix=[s,d,sa,da];}
  blendEquation(op){this.blendEquationSeparate(op,op);}
  blendEquationSeparate(op,a){this.operation=op;this.alphaOperation=a;}
  polygonOffset(factor,units){this.factor=factor;this.units=units;}
  clearColor(r,g,b,a){this.background=[r,g,b,a];}
  clearDepth(value){this.farDepth=value;}
  // No stencil attachments, variable-width lines or constant-color blend
  // modes in this game's materials. Three sets these defaults unconditionally.
  clearStencil(){}
  stencilFunc(){}
  stencilMask(){}
  stencilOp(){}
  lineWidth(){}
  blendColor(){}
  drawBuffers(){}
  readBuffer(){}
  invalidateFramebuffer(){}
  flush(){}
  finish(){}

  createFramebuffer(){return {};}
  bindFramebuffer(target,fbo){
    if(target!==GL.READ_FRAMEBUFFER)this.drawTarget=fbo;
    if(target!==GL.DRAW_FRAMEBUFFER)this.readTarget=fbo;
  }
  deleteFramebuffer(fbo){
    if(this.drawTarget===fbo)this.drawTarget=null;
    if(this.readTarget===fbo)this.readTarget=null;
  }
  createRenderbuffer(){return {id:this.alloc()};}
  bindRenderbuffer(_,buffer){this.renderbuffer=buffer;}
  deleteRenderbuffer(buffer){if(buffer)this.send(Uint32Array.of(3,buffer.id));}
  storage(buffer,width,height,type,samples){
    Object.assign(buffer,{width,height,type,samples});
    this.send(Uint32Array.of(1,buffer.id,width,height,1,type,1,samples,0,1));
    return buffer;
  }
  renderbufferStorage(target,format,w,h){this.renderbufferStorageMultisample(target,1,format,w,h);}
  renderbufferStorageMultisample(_,samples,format,w,h){
    const type=format===GL.RGBA16F?2:format===GL.RGBA32F?3:format===GL.SRGB8_ALPHA8?1:
      format===GL.RGBA8||format===GL.RGBA4||format===GL.RGB8?0:5;
    this.storage(this.renderbuffer,w,h,type,Math.max(1,samples));
  }
  framebufferTexture2D(target,attachment,_,texture){
    const dest=target===GL.READ_FRAMEBUFFER?this.readTarget:this.drawTarget;
    dest[attachment===GL.COLOR_ATTACHMENT0?'color':'depth']=texture;
  }
  framebufferRenderbuffer(...args){this.framebufferTexture2D(...args);}
  checkFramebufferStatus(){return GL.FRAMEBUFFER_COMPLETE;}
  blitFramebuffer(x0,y0,x1,y1,dx0,dy0,dx1,dy1,mask){
    const src=this.readTarget??this.surface(),dst=this.drawTarget??this.surface();
    for(const key of ['color','depth']){
      if((mask&(key==='color'?GL.COLOR_BUFFER_BIT:GL.DEPTH_BUFFER_BIT))&&src[key]&&dst[key])
        this.send(Uint32Array.of(8,src[key].id,dst[key].id));
    }
  }
  surface(){
    const w=this.drawingBufferWidth,h=this.drawingBufferHeight;
    if(this.output?.width!==w||this.output.height!==h){
      const store=(type,samples)=>this.storage(this.createRenderbuffer(),w,h,type,samples);
      const samples=this.attrs.antialias?this.samples:1;
      if(!this.targets){
        this.output=store(0,1);
        this.targets={color:samples>1?store(0,samples):this.output,depth:this.attrs.depth?store(5,samples):null};
      }else{
        for(const buffer of new Set([this.output,this.targets.color,this.targets.depth])){
          if(buffer)this.storage(buffer,w,h,buffer.type,buffer.samples);
        }
      }
    }
    return this.targets;
  }
  resolveSurface(){
    // A replacement layer has had one frame to claim matching geometry.
    // The device fence keeps unclaimed buffers alive for any pending draws.
    if(this.retired?.size){
      for(const entries of this.retired.values()){
        for(const {id} of entries)this.send(Uint32Array.of(5,id));
      }
      this.retired.clear();
    }
    if(!this.output)return 0;
    if(this.dirty&&this.targets.color!==this.output)this.send(Uint32Array.of(8,this.targets.color.id,this.output.id));
    this.dirty=false;
    return this.output.id;
  }
  readSurface(){
    const id=this.resolveSurface();
    if(!id)return;
    const pixels=this.send(Uint32Array.of(11,id,+!!(this.attrs.alpha&&this.attrs.premultipliedAlpha)));
    const rgba=new Uint8ClampedArray(pixels.buffer,pixels.byteOffset,pixels.length);
    const frame=new ImageData(rgba,this.output.width,this.output.height);
    this.canvas.nativeImage.getContext('2d').putImageData(frame,0,0);
  }
  clear(mask){
    const {color,depth}=this.drawTarget??this.surface();
    const packet=Uint32Array.of(6,color?.id,depth?.id,mask,0,0,0,0,0);
    const f=new Float32Array(packet.buffer);
    f.set(this.background,4);
    f[8]=this.farDepth;
    this.send(packet);
    if(!this.drawTarget)this.dirty=true;
  }

  createVertexArray(){return attributes();}
  bindVertexArray(vao){this.vao=vao??this.defaultVAO;}
  deleteVertexArray(vao){if(this.vao===vao)this.bindVertexArray(null);}
  createBuffer(){return {id:this.alloc(),variants:new Map()};}
  deleteBuffer(buffer){
    if(!buffer?.id)return;
    // The scenery worker replaces a whole street even when only one
    // fixture changes. Keep large static streams until the next resolve.
    const {id,data}=buffer;
    buffer.id=0; // A stale binding must not follow ownership of a recycled ID.
    if(this.retired&&!buffer.dynamic&&data?.byteLength>=65536){
      const size=data.byteLength;
      if(!this.retired.has(size))this.retired.set(size,[]);
      this.retired.get(size).push({id,data});
    }else this.send(Uint32Array.of(5,id));
    for(const id of buffer.variants.values())this.send(Uint32Array.of(5,id));
    buffer.variants.clear();
    buffer.data=null;
  }
  bindBuffer(target,buffer){
    if(target===GL.ELEMENT_ARRAY_BUFFER)this.vao.indices=buffer;
    else this.boundBuffers[target]=buffer;
  }
  bound(target){return target===GL.ELEMENT_ARRAY_BUFFER?this.vao.indices:this.boundBuffers[target];}
  update(buffer){
    this.send(Uint32Array.of(4,buffer.id,buffer.dynamic),buffer.data);
    for(const id of buffer.variants.values())this.send(Uint32Array.of(5,id));
    buffer.variants.clear();
  }
  bufferData(target,data,usage){
    const buffer=this.bound(target);
    buffer.dynamic=usage!==GL.STATIC_DRAW;
    const source=typeof data==='number'?null:bytes(data);
    if(!buffer.data&&!buffer.dynamic&&source&&this.retired?.has(source.byteLength)){
      const entries=this.retired.get(source.byteLength);
      const index=entries.findIndex(entry=>Buffer.compare(source,entry.data)===0);
      if(index>=0){
        // Transfer ownership, never share a mutable buffer between VAOs.
        const [match]=entries.splice(index,1);
        buffer.id=match.id;
        buffer.data=match.data;
        return;
      }
    }
    buffer.data=source?source.slice():new Uint8Array(data);
    this.update(buffer);
  }
  bufferSubData(target,offset,source,start=0,count=0){
    const buffer=this.bound(target);
    buffer.data.set(bytes(source.subarray(start,count?start+count:undefined)),offset);
    buffer.dynamic=true;
    this.update(buffer);
  }
  input(i){return this.vao.inputs[i]??={divisor:0};}
  enableVertexAttribArray(i){this.input(i).enabled=true;}
  disableVertexAttribArray(i){this.input(i).enabled=false;}
  vertexAttribDivisor(i,divisor){this.input(i).divisor=divisor;}
  vertexAttribIPointer(i,size,type,stride,offset){this.vertexAttribPointer(i,size,type,false,stride,offset,true);}
  vertexAttribPointer(i,size,type,normalized,stride,offset,integer=false){
    const buffer=this.bound(GL.ARRAY_BUFFER),step=dataTypes[type].BYTES_PER_ELEMENT;
    Object.assign(this.input(i),{buffer,size,type,normalized,stride:stride||size*step,offset,integer,variant:null});
  }
  vertexAttrib1fv(i,v){this.constant(i,v);}
  vertexAttrib2fv(i,v){this.constant(i,v);}
  vertexAttrib3fv(i,v){this.constant(i,v);}
  vertexAttrib4fv(i,v){this.constant(i,v);}
  constant(i,v){
    const input=this.constants[i]??={buffer:this.createBuffer(),size:4,type:GL.FLOAT,stride:0,offset:0,divisor:0};
    const data=Float32Array.of(0,0,0,1);
    data.set(v);
    input.buffer.data=bytes(data);
    this.update(input.buffer);
    return input;
  }
  attribute(packet,at,i){
    const input=this.vao.inputs[i];
    let {buffer,size,type,normalized,stride,offset,integer,divisor}=input?.enabled?input:
      this.constants[i]??this.constant(i,[]);
    let id=buffer.id;
    // D3D's input assembler has no three-component byte/short format,
    // and non-normalized integer data for floating inputs needs widening.
    if(type!==GL.FLOAT&&type!==GL.HALF_FLOAT&&!integer&&(!normalized||size===3)){
      const variant=input.variant??=[type,size,normalized,stride,offset].join('/');
      id=buffer.variants.get(variant);
      if(!id){
        const ArrayType=dataTypes[type],step=ArrayType.BYTES_PER_ELEMENT;
        const values=new ArrayType(buffer.data.buffer);
        const n=Math.ceil((buffer.data.length-offset)/stride);
        const out=new Float32Array(n*size);
        const max=!normalized?1:2**(8*step-(type%2?0:1))-1;
        for(let j=0;j<n;j++)for(let k=0;k<size;k++){
          const value=values[(offset+j*stride)/step+k];
          out[j*size+k]=normalized?Math.max(value/max,-1):value;
        }
        buffer.variants.set(variant,id=this.alloc());
        this.send(Uint32Array.of(4,id,buffer.dynamic),bytes(out));
      }
      type=GL.FLOAT;normalized=false;stride=size*4;offset=0;
    }
    packet[at]=i;packet[at+1]=id;packet[at+2]=type;packet[at+3]=size;
    packet[at+4]=normalized;packet[at+5]=stride;packet[at+6]=offset;packet[at+7]=divisor;
  }
  draw(mode,start,count,instances,indexType){
    if(!count||!instances)return;
    const {color,depth}=this.drawTarget??this.surface();
    const program=this.program;
    const indices=indexType?this.vao.indices:null;
    const attrs=program.inputLocations??=program.attributes.flatMap(({location,type})=>
      type===GL.FLOAT_MAT4?[location,location+1,location+2,location+3]:
      type===GL.FLOAT_MAT3?[location,location+1,location+2]:
      type===GL.FLOAT_MAT2?[location,location+1]:[location]);
    // Raster::draw consumes the packet synchronously. Fill the same storage
    // directly, including the sampler pairs after the vertex attributes.
    const samplerStart=33+attrs.length*8,size=samplerStart+program.units.length*2;
    if(program.packet?.length!==size){
      program.packet=new Uint32Array(size);
      program.packetFloats=new Float32Array(program.packet.buffer);
    }
    const packet=program.packet;
    packet[0]=7;packet[1]=program.id;packet[2]=color?.id;packet[3]=depth?.id;
    packet.set(this.vp,4);
    packet.set(this.isEnabled(GL.SCISSOR_TEST)?this.clip:fullClip,8);
    packet[12]=mode;packet[13]=start;packet[14]=count;packet[15]=instances;
    packet[16]=indices?.id;packet[17]=indexType?dataTypes[indexType].BYTES_PER_ELEMENT:0;
    packet[18]=this.isEnabled(GL.DEPTH_TEST)?this.depthMode:0;
    packet[19]=this.writeZ;packet[20]=this.writeColor;
    packet[21]=mode!==GL.POINTS&&this.isEnabled(GL.CULL_FACE)?this.cull:0;
    packet[22]=this.clockwise;
    packet.set(this.mix,23);
    packet[27]=this.isEnabled(GL.BLEND)?this.operation:0;packet[28]=this.alphaOperation;
    if(this.isEnabled(GL.POLYGON_OFFSET_FILL)){
      const fp=program.packetFloats;
      fp[29]=this.factor;fp[30]=this.units;
    }else packet[29]=packet[30]=0;
    packet[31]=attrs.length;packet[32]=program.units.length;
    if(program.viewportOffset!=null){
      const index=program.viewportOffset/4;
      program.floats[index]=this.vp[2];program.floats[index+1]=this.vp[3];
    }
    for(let j=0;j<attrs.length;j++)this.attribute(packet,33+j*8,attrs[j]);
    this.samplerPairs(packet,samplerStart);
    this.library?.capture?.draw(packet,color,depth);
    if(this.send(packet,program.bytes)===true)this.library?.learn(program.key,packet,color,depth);
    if(!this.drawTarget){this.dirty=true;this.notify();}
  }
  drawArrays(mode,start,count){this.draw(mode,start,count,1);}
  drawElements(mode,count,type,offset){this.draw(mode,offset,count,1,type);}
  drawArraysInstanced(mode,start,count,instances){this.draw(mode,start,count,instances);}
  drawElementsInstanced(mode,count,type,offset,instances){this.draw(mode,offset,count,instances,type);}
}
Object.assign(DirectContext.prototype,GL);
