// Check the draw packet layout without creating a GPU device.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DirectContext} from './context.mjs';

test('replacement scenery reclaims only identical static buffers for one frame',()=>{
  const commands=[];
  let next=0;
  const gl=new DirectContext({player:{samples:()=>1},canvas:{id:'world',width:640,height:480},
    alloc:()=>++next,send(words){commands.push([...words]);}});
  const source=new Uint8Array(65536);
  function upload(usage=gl.STATIC_DRAW){
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,source,usage);
    return buffer;
  }
  const original=upload(),originalId=original.id;
  source[source.length-1]=1;
  const other=upload(),otherId=other.id;
  gl.deleteBuffer(original);
  gl.deleteBuffer(other);
  const replacement=upload();
  assert.equal(replacement.id,otherId);
  assert.notEqual(other.id,replacement.id);
  gl.deleteBuffer(other);
  assert.equal(commands.length,2,'identical replacement needed no device upload');
  assert.notEqual(upload().id,replacement.id,'the same allocation cannot be claimed twice');
  gl.resolveSurface();
  assert.deepEqual(commands.at(-1),[5,originalId],'changed bytes prevent reuse and expire at resolve');
  gl.bufferSubData(gl.ARRAY_BUFFER,0,Uint8Array.of(1));
  assert.equal(replacement.data[0],0);
  gl.deleteBuffer(replacement);
  assert.notEqual(upload(gl.DYNAMIC_DRAW).id,otherId);
  gl.resolveSurface();
  assert.deepEqual(commands.at(-1),[5,otherId]);
});

test('A reused draw packet replaces disabled state, changed attributes and unbound samplers',()=>{
  let next=0,packet;
  const gl=new DirectContext({player:{samples:()=>1},canvas:{width:640,height:480},
    alloc:()=>++next,send(words){if(words[0]===7)packet=words;}});
  gl.bindFramebuffer(gl.FRAMEBUFFER,{color:{id:20},depth:{id:21}});
  gl.useProgram({id:42,linked:true,attributes:[{location:2,type:gl.FLOAT_VEC3}],
    units:Int32Array.of(3,0),samplerTypes:[gl.SAMPLER_2D,gl.SAMPLER_2D]});
  const vertices=gl.createBuffer(),indices=gl.createBuffer(),texture=gl.createTexture();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
  gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
  gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(36),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2,3,gl.UNSIGNED_BYTE,true,6,0);
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,2,2);
  gl.scissor(1,2,300,200);
  gl.enable(gl.SCISSOR_TEST);
  gl.enable(gl.POLYGON_OFFSET_FILL);
  gl.polygonOffset(-1.5,2);
  gl.drawElementsInstanced(gl.TRIANGLES,3,gl.UNSIGNED_SHORT,2,2);
  const first=packet,expanded=packet[34];
  assert.deepEqual([...packet.slice(0,18)],[7,42,20,21,0,0,640,480,1,2,300,200,gl.TRIANGLES,2,3,2,indices.id,2]);
  assert.deepEqual([...new Float32Array(packet.buffer,29*4,2)],[-1.5,2]);
  assert.deepEqual([...packet.slice(31)],[1,2,2,expanded,gl.FLOAT,3,0,12,0,0,0,0,texture.id,texture.flags]);

  gl.disable(gl.SCISSOR_TEST);
  gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.bindTexture(gl.TEXTURE_2D,null);
  gl.vertexAttribPointer(2,3,gl.UNSIGNED_BYTE,true,6,3);
  gl.drawArrays(gl.TRIANGLES,0,3);
  assert.equal(packet,first);
  assert.deepEqual([...packet.slice(8,18)],[0,0,16384,16384,gl.TRIANGLES,0,3,1,0,0]);
  assert.deepEqual([...packet.slice(29,31)],[0,0]);
  assert.notEqual(packet[34],expanded);
  assert.deepEqual([...packet.slice(41)],[0,0,0,0]);
});
