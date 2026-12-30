// Exercise the hardware swap chain without showing a window or loading a save.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {Window} from 'happy-dom';
import {loadBinary} from './binaries.mjs';
import {DirectContext} from './context.mjs';
import {registerModules} from './modules.mjs';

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

test('the compass scales and stays centered above the vignette and behind the foreground HUD',t=>{
  setup(t);
  const clear=new Uint8Array(4),green=Uint8Array.of(0,255,0,255);
  player.hud(1,1,clear);
  player.hud(1,1,red,1);
  const show=layers=>player.stream(Uint32Array.of(10,1,0,0,layers));
  for(const [w,h,scale] of [[640,360,1],[1279,535,1],[1279,535,2]]){
    player.resize(w,h);
    const width=512*scale,height=64*scale,strip=new Uint8Array(width*height*4);
    for(let y=16*scale;y<24*scale;y++)for(let x=252*scale;x<260*scale;x++)strip.set(green,(y*width+x)*4);
    player.hud(width,height,strip,2);
    const cx=w>>1,top=Math.round(.04*h);
    const pixel=(image,x=cx,y=top+3)=>{
      const i=(y*w+x)*4;
      return [...image.subarray(i,i+4)];
    };
    show(2);
    const frame=player.present(1);
    assert.deepEqual(pixel(frame),[...green]);
    assert.deepEqual(pixel(frame,cx+6,top+12),[...(scale===2?green:red)]);
    assert.deepEqual(pixel(frame,cx+4*scale+1),[...red]);
    assert.deepEqual(pixel(frame,cx,top+8*scale+1),[...red]);
    assert.deepEqual(pixel(frame,4,4),[...red]);
    assert.deepEqual(pixel(player.present(2)),[...blue]);
    player.hud(1,1,blue);
    assert.deepEqual(pixel(player.present(1)),[...blue]);
    player.hud(1,1,clear);
    show(1);
    assert.deepEqual(pixel(player.present(1)),[...red]);
    show(0);
    assert.deepEqual(pixel(player.present(1)),[...blue]);
  }
});

test('the location strip follows compass scaling and stays out of combat and save previews',t=>{
  setup(t);
  const clear=new Uint8Array(4);
  player.hud(1,1,clear);
  player.hud(1,1,clear,1);
  const green=Uint8Array.of(0,255,0,255);
  const show=layers=>player.stream(Uint32Array.of(10,1,0,0,layers));
  for(const [w,h,scale] of [[640,360,1],[1279,535,2]]){
    player.resize(w,h);
    player.hud(512*scale,64*scale,new Uint8Array(512*64*scale*scale*4),2);
    // Keep a fixed raster size as the physical display scale changes.
    const labels=new Uint8Array(320*64*4);
    for(const y of [20,44])for(let row=y-3;row<y+3;row++)
      for(let x=140;x<180;x++)labels.set(green,4*(320*row+x));
    player.hud(320,64,labels,3);
    const pixel=(image,offset,x=w>>1)=>{
      const i=(Math.round(.04*h+offset*scale)*w+x)*4;
      return [...image.subarray(i,i+4)];
    };
    show(3);
    const frame=player.present(1);
    for(const row of [52,76]){
      assert.deepEqual(pixel(frame,row),[...green]);
      assert.deepEqual(pixel(frame,row,12),[...blue]);
    }
    for(const row of [0,30,64,106])assert.deepEqual(pixel(frame,row),[...blue]);
    assert.deepEqual(pixel(player.present(2),52),[...blue]);
    show(2);
    assert.deepEqual(pixel(player.present(1),52),[...blue]);
    show(3);
    player.hud(1,1,red);
    assert.deepEqual(pixel(player.present(1),52),[...red]);
    player.hud(1,1,clear);
  }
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

test('4× MSAA conversation focus follows silhouette coverage from all sides',async t=>{
  const size=64;
  const deviceName=player.init(size,size,1,hud);
  t.after(()=>player.close());
  if(player.samples()<4)return t.skip('Requires 4× MSAA');
  registerModules(resolve(import.meta.dirname,'../dist'));
  const ui=new Window({width:size,height:size});
  t.after(()=>ui.happyDOM.close());
  Object.assign(globalThis,{window:ui,self:ui,document:ui.document});
  const T=await import('./three.mjs');
  const {installRenderer}=await import('./renderer.mjs');
  const device=installRenderer(player,{deviceName,onFrame(){}});
  const canvas=document.createElement('canvas');
  canvas.id='world';
  canvas.width=canvas.height=size;
  const renderer=new T.WebGLRenderer({canvas,antialias:false});
  const camera=new T.PerspectiveCamera(90,1,.045,135);
  const portrait=new T.Scene(),pass=new T.Scene();
  const actor=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial());
  actor.position.z=-1;
  portrait.add(actor);
  // Match optics.js. Red measures actual color coverage. Green marks
  // whether the depth at that pixel keeps the focused subject sharp.
  const rt=new T.WebGLRenderTarget(size,size,{type:T.HalfFloatType,samples:4,
    depthTexture:new T.DepthTexture(size,size,T.UnsignedIntType)});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{beauty:{value:rt.texture},depthMap:{value:rt.depthTexture}},
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D beauty,depthMap;
      void main(){
        float z=textureLod(depthMap,coord,0.).x;
        float d=(.045*135.)/(135.-z*(135.-.045));
        float circle=min(1.,max(0.,abs(d-1.)-.16)/max(.2,d)*1.55)*720.*.009;
        gl_FragColor=vec4(texture2D(beauty,coord).r,circle>.35?0.:1.,0.,1.);
      }`
  }));
  quad.frustumCulled=false;
  pass.add(quad);
  for(const axis of ['x','y'])for(const sign of [-1,1])for(const coverage of [.25,.5,.75]){
    // At unit distance the vertical and horizontal fields span two units.
    actor.position.set(0,0,-1);
    actor.position[axis]=sign*(2*coverage/size-.5);
    renderer.setRenderTarget(rt);
    renderer.render(portrait,camera);
    renderer.setRenderTarget(null);
    renderer.render(pass,camera);
    device.display();
    const pixels=player.present(1);
    const x=size/2-(axis==='x'&&sign<0),y=size/2-(axis==='y'&&sign>0);
    const at=(y*size+x)*4;
    const label=`${axis} direction ${sign}, ${coverage*100}% coverage`;
    assert.ok(Math.abs(pixels[at]-255*coverage)<=1,label);
    assert.equal(pixels[at+1],coverage>=.5?255:0,label);
  }
  rt.dispose();
  renderer.dispose();
});
