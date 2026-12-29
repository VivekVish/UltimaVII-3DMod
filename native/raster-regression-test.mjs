// Exercise the hardware swap chain without showing a window or loading a save.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadBinary} from './binaries.mjs';
import {DirectContext} from './context.mjs';

const player=loadBinary('player.node');
const hud=readFileSync(new URL('world.hlsl',import.meta.url),'utf8');
const presented=()=>player.pipelineStats().presented;
const blue=Uint8Array.of(0,0,255,255),red=Uint8Array.of(255,0,0,255);

function setup(t){
  player.init(64,64,1,hud);
  t.after(()=>player.close());
  player.stream(Uint32Array.of(1,1,1,1,1,0,1,1,0,0));
  player.stream(Uint32Array.of(2,1,0,0,0,0,1,1,1),blue);
  player.stream(Uint32Array.of(10,1,0));
  player.hud(1,1,red);
  player.present(0);
  assert.equal(presented(),1);
}

test('save previews read the world without displaying a HUD-free frame',t=>{
  setup(t);
  assert.deepEqual([...player.present(2).subarray(0,4)],[...blue]);
  assert.equal(presented(),1);
  assert.deepEqual([...player.present(1).subarray(0,4)],[...red]);
  assert.equal(presented(),2);
});

test('resize submits pending uploads without displaying an unfinished frame',t=>{
  setup(t);
  const green=Uint8Array.of(0,255,0,255);
  player.hud(1,1,green);
  player.resize(79,37);
  assert.equal(presented(),1);
  const pixels=player.present(1);
  assert.equal(pixels.length,79*37*4);
  assert.deepEqual([...pixels.subarray(-4)],[...green]);
  assert.equal(presented(),2);
});

test('moving highlights retain their energy through odd and even mip levels',t=>{
  player.init(16,16,1,hud);
  t.after(()=>player.close());
  let id=0;
  const gl=new DirectContext({player,send:player.stream,alloc:()=>++id,notify(){},
    attrs:{antialias:false},canvas:{width:16,height:16}});
  const program=gl.createProgram();
  function stage(type,source){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
  }
  stage(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}');
  stage(gl.FRAGMENT_SHADER,`uniform sampler2D tex;
    out vec4 c;
    void main(){c=textureLod(tex,vec2(.5),15.);}`);
  gl.linkProgram(program);
  assert.ok(gl.getProgramParameter(program,gl.LINK_STATUS),gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const target=gl.TEXTURE_2D;
  gl.bindTexture(target,gl.createTexture());
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  // Read the last mip, where one bright texel contributes 1 / (width * height).
  for(const [w,h] of [[3,3],[5,1],[1,7],[4,2],[5,4],[6,5]]){
    const expected=255/(w*h);
    for(let i=0;i<w*h;i++){
      const data=new Uint8Array(4*w*h);
      data[4*i]=255;
      gl.texImage2D(target,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
      gl.generateMipmap(target);
      gl.drawArrays(gl.TRIANGLES,0,3);
      const red=player.stream(Uint32Array.of(11,gl.resolveSurface(),0))[0];
      assert.ok(Math.abs(red-expected)<=1.5,`${w}×${h} texel ${i}: got ${red}, expected ${expected}`);
    }
  }
});
