// Exercise the physical device and Win32 swap chain without showing a
// window, registering for input, playing sound, or loading any game data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {DirectContext} from './context.mjs';
import {pollInput} from './input.mjs';

const player=createRequire(import.meta.url)('../build/dx12/player.node');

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

test('Win32 input keeps modifiers through clicks, resolves physical keys and releases focus',()=>{
  const events=[];
  const poll=()=>[4,17,2,0,0,0, 7,102,83,0,1,0, 4,87,2,0,17,0, 1,0,0,0,0,0, 8,102,83,0,0,0];
  pollInput({poll},{event:e=>events.push(e)});
  assert.equal(events[1].ctrlKey,true);
  assert.equal(events[2].code,'KeyW');
  assert.equal(events[3].type,'blur');
  assert.ok(!events[4].ctrlKey);
});
