// Exercise the physical device and Win32 swap chain without showing a
// window, registering for input, playing sound, or loading any game data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadBinary} from './binaries.mjs';
import {readFileSync} from 'node:fs';
import {DirectContext} from './context.mjs';
import {pollInput} from './input.mjs';
import {createFramePacer} from './frame-pacing.mjs';

const player=loadBinary('player.node');

test('the frame limit holds with VSync off in a hidden window',async t=>{
  player.init(400,240,1,readFileSync(new URL('world.hlsl',import.meta.url),'utf8'));
  t.after(()=>player.close());
  const start=performance.now(),next=createFramePacer(player);
  for(let i=0;i<15;i++){
    player.present(0);
    await next();
  }
  assert.equal(player.pipelineStats().presented,15);
  assert.ok(performance.now()-start>=249,'15 frames should take at least a quarter second');
});

test('hardware rendering, depth, texture replacement, HUD and odd-sized resize',()=>{
  try {
    const adapter=player.init(400,240,1,readFileSync(new URL('world.hlsl',import.meta.url),'utf8'));
    assert.ok(adapter);
    console.log('Direct3D 12',adapter);
    const canvas={width:400,height:240};
    let serial=0;
    const gl=new DirectContext({player,canvas,send:player.stream,alloc:()=>++serial,notify(){}});
    const program=gl.createProgram();
    function stage(type,code){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+code);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    stage(gl.VERTEX_SHADER,'in vec2 position; uniform float z; void main(){gl_Position=vec4(position,z,1.);}');
    stage(gl.FRAGMENT_SHADER,'uniform sampler2D tex; out vec4 c; void main(){c=texture(tex,vec2(.5));}');
    gl.linkProgram(program);
    assert.ok(gl.getProgramParameter(program,gl.LINK_STATUS),gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const z=gl.getUniformLocation(program,'z');
    const i=gl.getAttribLocation(program,'position');
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,Float32Array.of(-.9,-.8,.9,-.8,0,.9),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,2,gl.FLOAT,false,0,0);
    gl.enable(gl.DEPTH_TEST);
    const near=gl.createTexture(),far=gl.createTexture();
    function put(texture,pixels,w=1,h=1){
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    }
    const pixel=rgba=>{
      const {width,height}=canvas;
      assert.equal(rgba.length,width*height*4);
      const at=4*((height>>1)*width+(width>>1));
      return [...rgba.subarray(at,at+4)];
    };
    function draw(){
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      for(const [texture,depth] of [[near,-.6],[far,.6]]){
        gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.uniform1f(z,depth);
        gl.drawArrays(gl.TRIANGLES,0,3);
      }
      player.stream(Uint32Array.of(10,gl.resolveSurface(),0));
      return pixel(player.present(1));
    }
    put(near,Uint8Array.of(255,0,0,255));
    put(far,Uint8Array.of(0,255,0,255));
    assert.deepEqual(draw(),[255,0,0,255],'near red triangle occludes far green triangle');
    gl.disable(gl.DEPTH_TEST);
    assert.deepEqual(draw(),[0,255,0,255],'drawing order wins when depth testing is disabled');
    // Consecutive draws reuse the same target and descriptors. Change just
    // the uniform, then the texture and scissor, without clearing in between.
    gl.uniform1f(z,2);
    gl.bindTexture(gl.TEXTURE_2D,near);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.uniform1f(z,0);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(200,0,200,240);
    gl.bindTexture(gl.TEXTURE_2D,far);
    gl.drawArrays(gl.TRIANGLES,0,3);
    player.stream(Uint32Array.of(10,gl.resolveSurface(),0));
    const split=player.present(1);
    const at=4*(120*400+200);
    assert.deepEqual([...split.subarray(at-40,at-36)],[255,0,0,255]);
    assert.deepEqual([...split.subarray(at+40,at+44)],[0,255,0,255]);
    gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.DEPTH_TEST);
    player.resize(canvas.width=641,canvas.height=333);
    put(near,new Uint8Array(Array(15).fill([0,0,255,255]).flat()),5,3);
    assert.deepEqual(draw(),[0,0,255,255],'odd pitch, new texture and resize');
    player.hud(1,1,Uint8Array.of(255,255,255,255));
    assert.deepEqual(pixel(player.present(1)),[255,255,255,255]);
    assert.deepEqual(pixel(player.present(2)),[0,0,255,255],'save thumbnail excludes the overlay');
    assert.throws(()=>put(near,new Uint8Array(5),4,4),/pixels/);
    gl.deleteBuffer(buffer);
    gl.deleteTexture(near);
    gl.deleteTexture(far);
    gl.deleteProgram(program);
  } finally {player.close();}
});

test('large HUD uploads survive frame reuse, repeated updates and resizing',t=>{
  player.init(641,431,1,readFileSync(new URL('world.hlsl',import.meta.url),'utf8'));
  t.after(()=>player.close());
  // Each odd width needs row padding and every image exceeds the 1 MiB staging threshold.
  for(const [w,h] of [[641,431],[963,577],[703,397]]){
    player.resize(w,h);
    const pixels=new Uint8Array(w*h*4);
    for(let i=0;i<6;i++){
      const first=[0,0,0,255],last=[0,0,0,255];
      first[i%3]=255;last[(i+1)%3]=255;
      if(i===5)player.hud(w,h,pixels); // Two uploads before the same present.
      pixels.set(first);
      pixels.set(last,pixels.length-4);
      player.hud(w,h,pixels);
      pixels.fill(0); // The canvas may change as soon as hud() returns.
      if(i<3){
        player.present(0); // Reuse both frame slots without a synchronous readback.
        continue;
      }
      const frame=player.present(1);
      assert.deepEqual([...frame.subarray(0,4)],first);
      assert.deepEqual([...frame.subarray(-4)],last);
    }
  }
});

test('Win32 input keeps modifiers through clicks, resolves physical keys and releases focus',()=>{
  const events=[];
  const poll=()=>[4,17,2,0,0,0, 7,102,83,0,1,0, 4,87,2,0,17,0, 1,0,0,0,0,0, 8,102,83,0,0,0];
  pollInput({poll},{event:e=>events.push(e)});
  assert.equal(events[1].ctrlKey,true);
  assert.equal(events[2].code,'KeyW');
  assert.equal(events[3].type,'blur');
  assert.ok(!events[4].ctrlKey);
});
