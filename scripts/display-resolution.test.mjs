import test from 'node:test';
import assert from 'node:assert/strict';
import {displayViewport,renderSize} from '../dist/first-person/display-resolution.js';

const desktop={width:1920,height:1080,ratio:2,directX:true};

test('fractional WebView zoom uses the exact output size despite CSS rounding',()=>{
  const output={width:1280,height:720};
  const host={innerWidth:832,innerHeight:468,devicePixelRatio:1.54,ultimaOutputSize:output};
  const viewport=displayViewport(host);
  assert.deepEqual(viewport.output,output);
  for(const setting of ['1','720p']){
    assert.deepEqual(renderSize(setting,viewport),{...output,automatic:false});
  }
});

test('fixed 3D resolutions are independent of the window size, interface scale and automatic slowdown',()=>{
  for(const [width,height] of [[1280,720],[1600,900],[1920,1080],[2560,1440],[3840,2160]]){
    for(const input of [desktop,{width:960,height:540,ratio:1.25,quality:.6}]){
      assert.deepEqual(renderSize(height+'p',input),{width,height,automatic:false});
    }
  }
});

test('automatic resolution keeps the existing DirectX and WebGL density limits across UI zoom',()=>{
  assert.deepEqual(renderSize('auto',desktop),{width:3840,height:2160,automatic:true});
  assert.deepEqual(renderSize('auto',{...desktop,quality:.8}),{width:3072,height:1728,automatic:true});
  const web={...desktop,directX:false};
  assert.deepEqual(renderSize('auto',web),{width:2880,height:1620,automatic:true});
  const zoom={width:1536,height:864,ratio:2.5,displayRatio:2};
  assert.deepEqual(renderSize('auto',zoom),renderSize('auto',web));
  assert.deepEqual(renderSize('1',zoom),{width:3840,height:2160,automatic:false});
});

test('percentage choices follow the physical frame and invalid preferences fall back to automatic',()=>{
  const frame={width:1280,height:720,ratio:1.5,quality:.6};
  for(const scale of [.5,.75,1,1.25,1.5]){
    assert.deepEqual(renderSize(String(scale),frame),{width:1920*scale,height:1080*scale,automatic:false});
  }
  for(const value of [undefined,'','0','-1','Infinity','4320p','other']){
    assert.deepEqual(renderSize(value,frame),{width:1152,height:648,automatic:true});
  }
});

test('wide and tall displays preserve aspect within hardware and software limits',()=>{
  const wide={width:3440,height:1440};
  assert.deepEqual(renderSize('1080p',wide),{width:2580,height:1080,automatic:false});
  assert.deepEqual(renderSize('2160p',wide),{width:3840,height:1607,automatic:false});
  assert.deepEqual(renderSize('1.5',{width:1800,height:3200}),{width:2160,height:3840,automatic:false});
  assert.deepEqual(renderSize('2160p',{...desktop,compact:true}),{width:800,height:450,automatic:false});
  assert.deepEqual(renderSize('720p',{width:0,height:0}),{width:1,height:1,automatic:false});
});
