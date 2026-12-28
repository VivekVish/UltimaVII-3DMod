import test from 'node:test';
import assert from 'node:assert/strict';
import {GL} from '@luma.gl/constants';
import {createCanvas,loadImage,ImageData} from '@napi-rs/canvas';
import {TextureState} from './texture-state.mjs';

function fixture(target=GL.TEXTURE_2D){
  const commands=[],uploads=[];
  let serial=0;
  const gl=new TextureState({alloc:()=>++serial,send(words,data){
    assert.ok(words instanceof Uint32Array);
    commands.push([...words]);
    if(data){
      assert.ok(data instanceof Uint8Array);
      uploads.push(data.slice());
    }
  }});
  const texture=gl.createTexture();
  gl.bindTexture(target,texture);
  return {gl,texture,commands,uploads};
}

test('Mipmap and sampler parameters remain attached across unit changes',()=>{
  const {gl,texture,commands}=fixture();
  const target=GL.TEXTURE_2D;
  gl.texParameteri(target,GL.TEXTURE_MIN_FILTER,GL.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(target,GL.TEXTURE_WRAP_S,GL.MIRRORED_REPEAT);
  gl.texParameteri(target,GL.TEXTURE_WRAP_T,GL.CLAMP_TO_EDGE);
  gl.texParameterf(target,GL.TEXTURE_MAX_ANISOTROPY_EXT,8);
  gl.texImage2D(target,0,GL.RGBA8,7,4,0,GL.RGBA,GL.UNSIGNED_BYTE,null);
  gl.generateMipmap(target);
  assert.deepEqual(commands,[[1,1,7,4,1,0,3,1,0,1],[9,1]]);
  gl.activeTexture(GL.TEXTURE0+3);
  assert.equal(gl.textureParameter(GL.ACTIVE_TEXTURE),GL.TEXTURE0+3);
  assert.deepEqual(gl.binding(3,GL.SAMPLER_2D),[0,0]);
  gl.bindTexture(target,texture);
  assert.equal(gl.textureParameter(GL.TEXTURE_BINDING_2D),texture);
  assert.deepEqual(gl.binding(0,GL.SAMPLER_2D),[1,1+8+16+32+64+128+(8<<8)]);
  assert.deepEqual(gl.binding(3,GL.SAMPLER_2D),gl.binding(0,GL.SAMPLER_2D));
  gl.deleteTexture(texture);
  gl.deleteTexture(texture);
  assert.equal(commands.length,3);
  assert.deepEqual(commands[2],[3,1]);
  assert.deepEqual(gl.binding(0,GL.SAMPLER_2D),[0,0]);
  assert.deepEqual(gl.binding(3,GL.SAMPLER_2D),[0,0]);
});

test('Canvas, ImageData and decoded image uploads preserve orientation, color and alpha',async()=>{
  const {gl,commands,uploads}=fixture();
  const canvas=createCanvas(1,2), ctx=canvas.getContext('2d');
  const data=new ImageData(Uint8ClampedArray.of(255,0,0,128,0,255,0,255),1,2);
  ctx.putImageData(data,0,0);
  const target=GL.TEXTURE_2D;
  gl.texStorage2D(target,1,GL.SRGB8_ALPHA8,1,2);
  gl.texSubImage2D(target,0,0,0,GL.RGBA,GL.UNSIGNED_BYTE,{nativeImage:canvas});
  gl.pixelStorei(GL.UNPACK_FLIP_Y_WEBGL,true);
  gl.texSubImage2D(target,0,0,0,GL.RGBA,GL.UNSIGNED_BYTE,data);
  gl.pixelStorei(GL.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texSubImage2D(target,0,0,0,GL.RGBA,GL.UNSIGNED_BYTE,await loadImage(canvas.toBuffer('image/png')));
  assert.deepEqual(commands[0],[1,1,1,2,1,1,1,1,0,1]);
  assert.deepEqual([...uploads[0]],[...data.data]);
  assert.deepEqual([...uploads[1]],[0,255,0,255,255,0,0,128]);
  assert.deepEqual([...uploads[2]],[0,255,0,255,128,0,0,128]);
});

test('Array textures preserve alignment, offset, skips and per-layer flip',()=>{
  const target=GL.TEXTURE_2D_ARRAY;
  const {gl,commands,uploads}=fixture(target);
  gl.texStorage3D(target,1,GL.R8,2,2,5);
  gl.pixelStorei(GL.UNPACK_SKIP_IMAGES,1);
  gl.pixelStorei(GL.UNPACK_IMAGE_HEIGHT,3);
  gl.pixelStorei(GL.UNPACK_SKIP_ROWS,1);
  gl.pixelStorei(GL.UNPACK_ROW_LENGTH,3);
  gl.pixelStorei(GL.UNPACK_SKIP_PIXELS,1);
  gl.pixelStorei(GL.UNPACK_FLIP_Y_WEBGL,true);
  const pixels=Uint8Array.from({length:64},(_,i)=>i);
  gl.texSubImage3D(target,0,0,0,2,2,2,2,GL.RED,GL.UNSIGNED_BYTE,pixels.subarray(2),1);
  assert.deepEqual(commands[0],[1,1,2,2,5,4,1,1,1,0]);
  assert.deepEqual(commands[1],[2,1,0,0,0,2,2,2,2]);
  assert.deepEqual([...uploads[0]],[24,25,20,21,36,37,32,33]);
  assert.equal(gl.binding(0,GL.SAMPLER_2D_ARRAY)[0],1);
  assert.throws(()=>gl.texSubImage3D(target,0,0,0,2,2,2,2,GL.RED,GL.UNSIGNED_BYTE,pixels.subarray(30)),RangeError);
});

test('A cube allocates a single resource with six independently uploaded faces',()=>{
  const {gl,commands}=fixture(GL.TEXTURE_CUBE_MAP);
  for(let n=0;n<6;n++){
    gl.texImage2D(GL.TEXTURE_CUBE_MAP_POSITIVE_X+n,0,GL.RGBA,1,1,0,GL.RGBA,GL.UNSIGNED_BYTE,new Uint8Array(4));
  }
  assert.deepEqual(commands[0],[1,1,1,1,6,0,1,1,2,1]);
  assert.deepEqual(commands.slice(1).map(c=>c[5]),[0,1,2,3,4,5]);
  assert.equal(gl.binding(0,GL.SAMPLER_CUBE)[0],1);
  assert.equal(gl.binding(0,GL.SAMPLER_2D)[0],0);
});

test('Native half-float targets, float conversion and depth comparisons',()=>{
  const target=GL.TEXTURE_2D;
  const {gl,commands,uploads}=fixture();
  gl.texStorage2D(target,1,GL.RGBA16F,1,1);
  gl.texSubImage2D(target,0,0,0,1,1,GL.RGBA,GL.FLOAT,Float32Array.of(0,.25,-2,8,1),1);
  assert.deepEqual(commands[0],[1,1,1,1,1,2,1,1,0,1]);
  assert.deepEqual([...new Float16Array(uploads[0].buffer)],[.25,-2,8,1]);
  gl.texSubImage2D(target,0,0,0,1,1,GL.RGBA,GL.HALF_FLOAT,new Uint16Array(uploads[0].buffer));
  assert.deepEqual(uploads[0],uploads[1]);
  gl.bindTexture(target,gl.createTexture());
  gl.texStorage2D(target,1,GL.DEPTH_COMPONENT24,5,5);
  gl.texParameteri(target,GL.TEXTURE_COMPARE_MODE,GL.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(target,GL.TEXTURE_COMPARE_FUNC,GL.LEQUAL);
  assert.equal((gl.binding(0,GL.SAMPLER_2D_SHADOW)[1]>>13)&15,4);
  assert.deepEqual(commands.at(-1),[1,2,5,5,1,5,1,1,0,1]);
});

test('Noise volume mips average all three axes',()=>{
  const target=GL.TEXTURE_3D;
  const {gl,commands,uploads}=fixture(target);
  const voxels=Uint8Array.from({length:4*2*2*2},(_,i)=>i);
  gl.texStorage3D(target,2,GL.RGBA8,2,2,2);
  gl.texSubImage3D(target,0,0,0,0,2,2,2,GL.RGBA,GL.UNSIGNED_BYTE,voxels);
  gl.generateMipmap(target);
  assert.equal(gl.binding(0,GL.SAMPLER_3D)[0],1);
  assert.deepEqual(commands[0],[1,1,2,2,2,0,2,1,3,1]);
  assert.deepEqual(commands.at(-1),[2,1,1,0,0,0,1,1,1]);
  assert.deepEqual([...uploads[1]],[14,15,16,17]);
});

test('Dragon hide uploads exactly the allocated levels of the 48³ volume',()=>{
  const target=GL.TEXTURE_3D;
  const {gl,commands}=fixture(target);
  gl.texStorage3D(target,1+Math.log2(48),GL.RGBA8,48,48,48);
  gl.texSubImage3D(target,0,0,0,0,48,48,48,GL.RGBA,GL.UNSIGNED_BYTE,new Uint8Array(48**3*4));
  gl.generateMipmap(target);
  assert.equal(commands[0][6],6);
  assert.deepEqual(commands.slice(1).map(c=>c[6]),[48,24,12,6,3,1]);
});
