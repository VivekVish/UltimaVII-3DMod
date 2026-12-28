// Only a hidden hardware device and a temporary shader cache are used.
import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {createRequire} from 'node:module';
import {mkdtempSync,readFileSync,readdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {GL} from '@luma.gl/constants';
import {ProgramState} from './program-state.mjs';

const device=createRequire(import.meta.url)('../build/dx12/player.node');
let serial=0;
before(()=>device.init(320,180,1,readFileSync(new URL('world.hlsl',import.meta.url),'utf8')));
after(()=>device.close());

function context(cacheDir){
  const stages=[],ids=[];
  const gl=new ProgramState({cacheDir,alloc:()=>++serial,send:device.stream,player:{
    compile(code,stage){
      stages.push(stage);
      return device.compile(code,stage);
    },
    program(id,...code){
      for(const buffer of code)assert.ok(Buffer.isBuffer(buffer));
      ids.push(id);
      device.program(id,...code);
    }
  }});
  return {gl,ids,stages};
}
function program(gl,vs,ps,position=0){
  const p=gl.createProgram();
  for(const [stage,text] of [[GL.VERTEX_SHADER,vs],[GL.FRAGMENT_SHADER,ps]]){
    const shader=gl.createShader(stage);
    gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+text);
    gl.compileShader(shader);
    gl.attachShader(p,shader);
    gl.deleteShader(shader);
  }
  gl.bindAttribLocation(p,position,'position');
  gl.linkProgram(p);
  assert.ok(gl.getProgramParameter(p,GL.LINK_STATUS),gl.getProgramInfoLog(p));
  gl.useProgram(p);
  return p;
}

test('Program cache reuses bytecode, retains private uniforms and recovers a partial cache',()=>{
  const cache=mkdtempSync(join(tmpdir(),'dx12-shaders-'));
  try {
    const vs='in vec3 position; uniform float r; void main(){ gl_Position=vec4(position*r,1.); gl_PointSize=r; }';
    const ps='out vec4 c; void main(){c=vec4(gl_PointCoord,0.,1.);}';
    const first=context(cache),gl=first.gl;
    const a=program(gl,vs,ps);
    assert.equal(gl.getAttribLocation(a,'position'),0);
    assert.equal(a.viewportOffset,16);
    gl.uniform1f(gl.getUniformLocation(a,'r'),42);
    const b=program(gl,vs,ps);
    assert.equal(b.id,a.id);
    assert.deepEqual(first.ids,[a.id]);
    assert.deepEqual(first.stages,[0,1,2]);
    assert.equal(a.floats[0],42);
    assert.equal(b.floats[0],0);
    const second=context(cache);
    program(second.gl,vs,ps);
    assert.deepEqual(second.stages,[]);
    assert.equal(second.ids.length,1);
    const files=readdirSync(cache);
    assert.equal(files.length,1);
    writeFileSync(join(cache,files[0]),'truncated');
    const third=context(cache);
    program(third.gl,vs,ps);
    assert.deepEqual(third.stages,[0,1,2]);
    const moved=program(third.gl,vs,ps,3);
    assert.equal(third.gl.getAttribLocation(moved,'position'),3);
    assert.equal(third.ids.length,2);
  } finally {rmSync(cache,{recursive:true,force:true});}
});

test('Cbuffer packing for scalar, vector, matrix and structure arrays and sampler units',()=>{
  const {gl}=context();
  const p=program(gl,
    'in vec3 position; uniform mat3 mats[2]; void main(){gl_Position=vec4(mats[1]*mats[0]*position,1.);}',
    'struct Lamp{vec3 rgb; int count;}; uniform Lamp lamps[2]; uniform vec2 curves[2]; uniform sampler2D maps[2];'+
    'out vec4 c; void main(){c=texture(maps[1],curves[1])+vec4(lamps[0].rgb,float(lamps[1].count));}');
  const loc=name=>gl.getUniformLocation(p,name);
  gl.uniformMatrix3fv(loc('mats'),false,Float32Array.from({length:18},(_,i)=>i+1));
  gl.uniform2fv(loc('curves[0]'),[-1,1,2,3,4,-1],1,4);
  gl.uniform3f(loc('lamps[0].rgb'),3,5,7);
  gl.uniform1i(loc('lamps[1].count'),-17);
  gl.uniform1f(loc('unused'),12);
  const values=(name,n)=>[...p.floats.slice(loc(name).offset/4,loc(name).offset/4+n)];
  assert.deepEqual(values('mats[1]',12),[10,11,12,0,13,14,15,0,16,17,18,0]);
  assert.deepEqual(values('curves',6),[1,2,0,0,3,4]);
  assert.deepEqual(values('lamps[0].rgb',3),[3,5,7]);
  assert.equal(p.ints[loc('lamps[1].count').offset/4],-17);
  gl.uniform1iv(loc('maps'),[3,7]);
  for(const i of [3,7]){
    gl.activeTexture(GL.TEXTURE0+i);
    gl.bindTexture(GL.TEXTURE_2D,gl.createTexture());
    gl.texStorage2D(GL.TEXTURE_2D,1,GL.RGBA8,2,2);
  }
  assert.deepEqual([...gl.samplerPairs()],[...gl.binding(3,GL.SAMPLER_2D),...gl.binding(7,GL.SAMPLER_2D)]);
});

test('A native shader samples a 3D texture and its filtered mip on hardware',()=>{
  const {gl}=context();
  const p=program(gl,
    'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}',
    'uniform highp sampler3D noiseMap; uniform float lod; out vec4 c;'+
    'void main(){c=textureLod(noiseMap,vec3(.25,.25,.75),lod);}');
  const volume=gl.createTexture(),target=GL.TEXTURE_3D;
  gl.bindTexture(target,volume);
  gl.texStorage3D(target,2,GL.RGBA8,2,2,2);
  const colors=Array(4).fill([255,0,0,255]).concat(Array(4).fill([0,255,0,255]));
  gl.texSubImage3D(target,0,0,0,0,2,2,2,GL.RGBA,GL.UNSIGNED_BYTE,Uint8Array.from(colors.flat()));
  gl.generateMipmap(target);
  const rt=gl.createTexture();
  gl.bindTexture(GL.TEXTURE_2D,rt);
  gl.texStorage2D(GL.TEXTURE_2D,1,GL.RGBA8,4,4);
  const draw=new Uint32Array(35);
  draw.set([7,p.id,rt.id,0,0,0,4,4,0,0,4,4,GL.TRIANGLES,0,3,1]);
  draw[20]=15;
  draw[32]=1;
  draw.set(gl.samplerPairs(),33);
  function pixel(level){
    gl.uniform1f(gl.getUniformLocation(p,'lod'),level);
    device.stream(draw,p.bytes);
    return [...device.stream(Uint32Array.of(11,rt.id,0)).subarray(0,4)];
  }
  assert.deepEqual(pixel(0),[0,255,0,255]);
  assert.deepEqual(pixel(1),[128,128,0,255]);
});
