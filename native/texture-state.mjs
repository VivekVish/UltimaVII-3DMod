// Texture uploads for the native renderer. Keep the command layout and the
// sampler bit fields in sync with Raster::create/upload/sampler in raster.h.
import {GL} from '@luma.gl/constants';
import {createCanvas} from '@napi-rs/canvas';

const formats=[
  [4,Uint8Array], [4,Uint8Array], [4,Float16Array], [4,Float32Array],
  [1,Uint8Array], [1,Float32Array], [1,Float32Array], [1,Float16Array],
  [2,Uint8Array], [2,Float16Array]
];
function surfaceFormat(format,type) {
  switch(format){
    case GL.RGBA8: case GL.RGB8: return 0;
    case GL.SRGB: case GL.SRGB8: case GL.SRGB8_ALPHA8: return 1;
    case GL.RGB16F: case GL.RGBA16F: return 2;
    case GL.RGB32F: case GL.RGBA32F: case GL.RG32F: return 3;
    case GL.R8: return 4;
    case GL.DEPTH_COMPONENT: case GL.DEPTH_COMPONENT16: case GL.DEPTH_COMPONENT24:
    case GL.DEPTH_COMPONENT32F: case GL.DEPTH24_STENCIL8: case GL.DEPTH_STENCIL: return 5;
    case GL.R32F: return 6;
    case GL.R16F: return 7;
    case GL.RG8: return 8;
    case GL.RG16F: return 9;
    case GL.RED: return type===GL.HALF_FLOAT?7:type===GL.FLOAT?6:4;
    case GL.RG: return type===GL.HALF_FLOAT?9:type===GL.FLOAT?3:8;
    case GL.RGB: case GL.RGBA: return type===GL.HALF_FLOAT?2:type===GL.FLOAT?3:0;
    default: throw Error('Unknown internal texture format '+format);
  }
}
function componentType(type) {
  switch(type){
    case GL.UNSIGNED_BYTE: return Uint8Array;
    case GL.FLOAT: return Float32Array;
    case GL.HALF_FLOAT: return Float16Array;
    case GL.UNSIGNED_SHORT: return Uint16Array;
    case GL.UNSIGNED_INT: return Uint32Array;
    default: throw Error('Unknown texture component type '+type);
  }
}
function channels(format) {
  switch(format) {
    case GL.RGBA: return 4;
    case GL.RGB: return 3;
    case GL.RG: return 2;
    case GL.RED: case GL.DEPTH_COMPONENT: return 1;
    default: throw Error('Unknown texture upload format '+format);
  }
}

function imagePixels(image) {
  if(ArrayBuffer.isView(image.data))return image.data;
  const {width,height}=image;
  const context=(image.getContext?image:createCanvas(width,height)).getContext('2d');
  if(!image.getContext)context.drawImage(image,0,0);
  // Canvas.data() returns premultiplied pixels. Three expects straight alpha
  // unless it explicitly requests premultiplication on unpack.
  return context.getImageData(0,0,width,height).data;
}

function unpack(state,texture,w,h,layers,format,type,pixels,offset) {
  const image=!ArrayBuffer.isView(pixels);
  const source=pixels.nativeImage??pixels;
  const data=image?imagePixels(source):pixels;
  const In=image?Uint8Array:componentType(type), size=In.BYTES_PER_ELEMENT;
  const count=image?4:channels(format);
  const [dstCount,Out]=formats[texture.type];
  const alignment=image?1:state[GL.UNPACK_ALIGNMENT];
  const rowLength=image?source.width:state[GL.UNPACK_ROW_LENGTH]||w;
  const pitch=Math.ceil(rowLength*count*size/alignment)*alignment;
  const stride=pitch*(state[GL.UNPACK_IMAGE_HEIGHT]||h);
  const start=offset*data.BYTES_PER_ELEMENT+state[GL.UNPACK_SKIP_PIXELS]*count*size+
    state[GL.UNPACK_SKIP_ROWS]*pitch+(texture.kind===1||texture.kind===3?state[GL.UNPACK_SKIP_IMAGES]*stride:0);
  const rowBytes=w*count*size;
  const length=(layers-1)*stride+(h-1)*pitch+rowBytes;
  if(start<0||start+length>data.byteLength)throw RangeError('Texture update exceeds source pixels');
  const bytes=new Uint8Array(data.buffer,data.byteOffset+start,length);
  const flip=state[GL.UNPACK_FLIP_Y_WEBGL];
  const multiply=state[GL.UNPACK_PREMULTIPLY_ALPHA_WEBGL]&&count===4;
  const copy=count===dstCount&&In===Out&&!multiply;
  if(copy&&!flip&&pitch===rowBytes&&stride===pitch*h)return bytes;
  const result=new Out(w*h*layers*dstCount);
  const packed=new Uint8Array(result.buffer);
  const srcScale=In===Uint8Array?255:In===Uint16Array?65535:In===Uint32Array?4294967295:1;
  const scale=Out===Uint8Array?255:1;
  let index=0;
  for(let layer=0;layer<layers;layer++){
    for(let y=0;y<h;y++){
      const at=layer*stride+(flip?h-1-y:y)*pitch;
      if(copy){
        packed.set(bytes.subarray(at,at+rowBytes),index);
        index+=rowBytes;
        continue;
      }
      const row=new In(bytes.buffer,bytes.byteOffset+at,w*count);
      for(let i=0;i<row.length;i+=count){
        const alpha=count===4?row[i+3]/srcScale:1;
        for(let c=0;c<dstCount;c++){
          const value=c===3?alpha:c>=count?0:row[i+c]/srcScale*(multiply?alpha:1);
          result[index++]=scale===1?value:Math.round(Math.max(0,Math.min(1,value))*scale);
        }
      }
    }
  }
  return packed;
}

const isFace=target=>target>=GL.TEXTURE_CUBE_MAP_POSITIVE_X&&target<=GL.TEXTURE_CUBE_MAP_NEGATIVE_Z;
const face=target=>isFace(target)?target-GL.TEXTURE_CUBE_MAP_POSITIVE_X:0;
const isMip=filter=>filter>=GL.NEAREST_MIPMAP_NEAREST&&filter<=GL.LINEAR_MIPMAP_LINEAR;
const address=value=>value===GL.REPEAT?0:value===GL.MIRRORED_REPEAT?1:2;
function samplerFlags(p){
  const min=p[GL.TEXTURE_MIN_FILTER];
  const compare=p[GL.TEXTURE_COMPARE_MODE]===GL.COMPARE_REF_TO_TEXTURE?p[GL.TEXTURE_COMPARE_FUNC]-GL.NEVER+1:0;
  return address(p[GL.TEXTURE_WRAP_S]) | address(p[GL.TEXTURE_WRAP_T])<<2 |
    (min===GL.LINEAR||min===GL.LINEAR_MIPMAP_NEAREST||min===GL.LINEAR_MIPMAP_LINEAR?16:0) |
    (p[GL.TEXTURE_MAG_FILTER]===GL.LINEAR?32:0) |
    (min===GL.NEAREST_MIPMAP_LINEAR||min===GL.LINEAR_MIPMAP_LINEAR?64:0) |
    (isMip(min)?128:0) | Math.min(16,Math.max(1,p[GL.TEXTURE_MAX_ANISOTROPY_EXT]))<<8 |
    compare<<13 | address(p[GL.TEXTURE_WRAP_R])<<17;
}
const defaults={
  [GL.TEXTURE_MIN_FILTER]:GL.NEAREST_MIPMAP_LINEAR, [GL.TEXTURE_MAG_FILTER]:GL.LINEAR,
  [GL.TEXTURE_WRAP_S]:GL.REPEAT, [GL.TEXTURE_WRAP_T]:GL.REPEAT, [GL.TEXTURE_WRAP_R]:GL.REPEAT,
  [GL.TEXTURE_COMPARE_MODE]:GL.NONE, [GL.TEXTURE_COMPARE_FUNC]:GL.LEQUAL,
  [GL.TEXTURE_MAX_ANISOTROPY_EXT]:1, [GL.TEXTURE_BASE_LEVEL]:0, [GL.TEXTURE_MAX_LEVEL]:1000
};
const targets={
  [GL.SAMPLER_CUBE]:GL.TEXTURE_CUBE_MAP, [GL.SAMPLER_CUBE_SHADOW]:GL.TEXTURE_CUBE_MAP,
  [GL.SAMPLER_3D]:GL.TEXTURE_3D,
  [GL.SAMPLER_2D_ARRAY]:GL.TEXTURE_2D_ARRAY, [GL.SAMPLER_2D_ARRAY_SHADOW]:GL.TEXTURE_2D_ARRAY
};
const bindings={
  [GL.TEXTURE_BINDING_2D]:GL.TEXTURE_2D, [GL.TEXTURE_BINDING_3D]:GL.TEXTURE_3D,
  [GL.TEXTURE_BINDING_CUBE_MAP]:GL.TEXTURE_CUBE_MAP, [GL.TEXTURE_BINDING_2D_ARRAY]:GL.TEXTURE_2D_ARRAY
};

export class TextureState {
  constructor({send,alloc,canvas}){
    this.send=send;
    this.alloc=alloc;
    this.canvas=canvas;
    this.textureUnit=0;
    this.textureUnits=[];
    this.pixelStore={
      [GL.UNPACK_FLIP_Y_WEBGL]:false,[GL.UNPACK_PREMULTIPLY_ALPHA_WEBGL]:false,
      [GL.UNPACK_COLORSPACE_CONVERSION_WEBGL]:GL.BROWSER_DEFAULT_WEBGL,
      [GL.UNPACK_ROW_LENGTH]:0,[GL.UNPACK_IMAGE_HEIGHT]:0,[GL.UNPACK_ALIGNMENT]:4,
      [GL.UNPACK_SKIP_IMAGES]:0,[GL.UNPACK_SKIP_ROWS]:0,[GL.UNPACK_SKIP_PIXELS]:0,
      [GL.PACK_ALIGNMENT]:4,[GL.PACK_ROW_LENGTH]:0,[GL.PACK_SKIP_ROWS]:0,[GL.PACK_SKIP_PIXELS]:0
    };
  }
  pixelStorei(name,value){this.pixelStore[name]=value;}
  textureParameter(name){
    if(name===GL.ACTIVE_TEXTURE)return GL.TEXTURE0+this.textureUnit;
    if(bindings[name])return this.boundTexture(bindings[name]);
    return this.pixelStore[name];
  }
  activeTexture(slot){this.textureUnit=slot-GL.TEXTURE0;}
  createTexture(){
    return {id:this.alloc(),width:0,height:0,layers:0,levels:0,samples:1,params:{...defaults},flags:samplerFlags(defaults)};
  }
  deleteTexture(texture){
    if(!texture||texture.deleted)return;
    for(const unit of this.textureUnits){
      if(unit?.[texture.target]===texture)unit[texture.target]=null;
    }
    texture.deleted=true;
    texture.volume=null;
    if(texture.width)this.send(Uint32Array.of(3,texture.id));
  }
  bindTexture(target,texture){
    if(texture)texture.target=target;
    (this.textureUnits[this.textureUnit]??={})[target]=texture;
  }
  boundTexture(target){
    return this.textureUnits[this.textureUnit]?.[isFace(target)?GL.TEXTURE_CUBE_MAP:target]??null;
  }
  binding(unit,sampler,pairs=[],at=0){
    const t=this.textureUnits[unit]?.[targets[sampler]??GL.TEXTURE_2D];
    pairs[at]=t?.width?t.id:0;
    pairs[at+1]=t?.width?t.flags:0;
    return pairs;
  }
  texParameteri(target,name,value){
    const t=this.boundTexture(target);
    t.params[name]=value;
    t.flags=samplerFlags(t.params);
  }
  texParameterf(...args){this.texParameteri(...args);}
  getTexParameter(target,name){return this.boundTexture(target).params[name];}
  allocateTexture(target,levels,internal,w,h,layers,type,renderable) {
    const t=this.boundTexture(target);
    const kind=t.target===GL.TEXTURE_CUBE_MAP?2:target===GL.TEXTURE_2D_ARRAY?1:target===GL.TEXTURE_3D?3:0;
    if(kind===2)layers=6;
    const format=surfaceFormat(internal,type);
    // Three can pass 1 + log2(size) for non-power-of-two volumes. Use
    // the same integer mip count for allocation and CPU downsampling.
    levels=Math.floor(levels);
    if(!levels){
      levels=isMip(t.params[GL.TEXTURE_MIN_FILTER])?1+Math.floor(Math.log2(Math.max(w,h,kind===3?layers:1))):1;
    }
    // All six faces and all mips share a single D3D12 resource.
    if(t.width===w&&t.height===h&&t.layers===layers&&t.levels===levels&&t.type===format)return;
    Object.assign(t,{width:w,height:h,layers,levels,type:format,kind,volume:null});
    this.send(Uint32Array.of(1,t.id,w,h,layers,format,levels,1,kind,+(renderable||format<=3)));
  }
  texStorage2D(target,levels,internal,w,h){this.allocateTexture(target,levels,internal,w,h,1,0,true);}
  texStorage3D(target,levels,internal,w,h,layers){this.allocateTexture(target,levels,internal,w,h,layers,0,false);}
  texImage2D(target,level,internal,w,h,border,format,type,pixels,offset){
    if(arguments.length===6){
      format=w; type=h; pixels=border;
      ({width:w,height:h}=pixels.nativeImage??pixels);
    }
    if(!level)this.allocateTexture(target,0,internal,w,h,1,type,pixels==null);
    this.uploadTexture(target,level,0,0,face(target),w,h,1,format,type,pixels,offset);
  }
  texImage3D(target,level,internal,w,h,layers,border,format,type,pixels,offset){
    if(!level)this.allocateTexture(target,0,internal,w,h,layers,type,pixels==null);
    this.uploadTexture(target,level,0,0,0,w,h,layers,format,type,pixels,offset);
  }
  texSubImage2D(target,level,x,y,w,h,format,type,pixels,offset){
    if(arguments.length===7){
      pixels=format; format=w; type=h;
      ({width:w,height:h}=pixels.nativeImage??pixels);
    }
    this.uploadTexture(target,level,x,y,face(target),w,h,1,format,type,pixels,offset);
  }
  texSubImage3D(...args){this.uploadTexture(...args);}
  uploadTexture(target,level,x,y,z,w,h,layers,format,type,pixels,offset=0){
    if(pixels==null||!w||!h||!layers)return;
    const t=this.boundTexture(target);
    const bytes=unpack(this.pixelStore,t,w,h,layers,format,type,pixels,offset);
    this.send(Uint32Array.of(2,t.id,level,x,y,z,w,h,layers),bytes);
    if(t.kind===3&&t.levels>1&&level===0)t.volume=bytes;
  }
  generateMipmap(target){
    const t=this.boundTexture(target);
    if(t.levels<=1)return;
    if(t.kind===3)this.volumeMips(t);
    else this.send(Uint32Array.of(9,t.id));
  }
  // Three's tileable noise volumes are static RGBA8. Filter each 2x2x2
  // block once during upload, since the render pass filters only 2D images.
  volumeMips(t){
    let {width:w,height:h,layers:d,volume:src}=t;
    if(t.type!==0||src?.length!==4*w*h*d)throw Error('Volume mipmaps require a complete RGBA8 upload');
    for(let level=1;level<t.levels;level++){
      const a=Math.max(1,w>>1), b=Math.max(1,h>>1), c=Math.max(1,d>>1);
      const next=new Uint8Array(4*a*b*c);
      let at=0;
      const dx=w>1?4:0,dy=h>1?4*w:0,dz=d>1?4*w*h:0;
      for(let z=0;z<c;z++)for(let y=0;y<b;y++)for(let x=0;x<a;x++)for(let i=0;i<4;i++){
        const p=8*((z*h+y)*w+x)+i, q=p+dz;
        next[at++]=(src[p]+src[p+dx]+src[p+dy]+src[p+dx+dy]+src[q]+src[q+dx]+src[q+dy]+src[q+dx+dy]+4)>>3;
      }
      this.send(Uint32Array.of(2,t.id,level,0,0,0,a,b,c),next);
      src=next; w=a; h=b; d=c;
    }
    t.volume=null;
  }
}
