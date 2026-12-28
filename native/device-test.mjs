// Exercise the physical device and Win32 swap chain without showing a
// window, registering for input, playing sound, or loading any game data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {pollInput} from './input.mjs';

const player=createRequire(import.meta.url)('../build/dx12/player.node');

test('hardware rendering, depth, texture replacement, HUD and odd-sized resize',()=>{
  try {
    const adapter=player.init(400,240,1,readFileSync(new URL('world.hlsl',import.meta.url),'utf8'));
    assert.ok(adapter);
    console.log('Direct3D 12',adapter);
    const vp=new Float32Array(80);
    const rows=new Float32Array(40);
    for(const i of [0,5,10,15])rows[i]=rows[i+20]=vp[i]=1;
    vp[29]=1;vp[27]=10;
    rows.fill(1,16,20);rows.fill(1,36,40);
    rows[14]=.2;rows[34]=.8;
    const vertices=new Float32Array([-.9,-.8,0,0,0,1,0,0,1,1,1,1, .9,-.8,0,0,0,1,1,0,1,1,1,1, 0,.9,0,0,0,1,.5,1,1,1,1,1]);
    const draw=[1,1,0,1,0,3,161,0,1,1,1,1,0,0,0,1,1,1,0,0,0,0,0,0];
    const draws=new Float32Array([...draw,...draw]);
    draws[25]=2;draws[26]=1;
    const pixel=(rgba,w,h)=>[...rgba.subarray(4*((h>>1)*w+(w>>1)),4*((h>>1)*w+(w>>1))+4)];
    player.mesh(1,vertices,new Uint32Array([0,1,2]));
    player.texture(1,1,1,new Uint8Array([255,0,0,255]));
    player.texture(2,1,1,new Uint8Array([0,255,0,255]));
    player.scene(vp,draws,rows);
    const first=pixel(player.present(1),400,240);
    assert.ok(first[0]>200&&first[1]<5&&first[2]<5,'near red triangle occludes far green triangle');
    player.resize(641,333);
    player.texture(1,5,3,new Uint8Array(Array(15).fill([0,0,255,255]).flat()));
    const resized=player.present(1);
    assert.equal(resized.length,641*333*4);
    assert.ok(pixel(resized,641,333)[2]>200,'odd pitch, new texture and resize');
    player.hud(1,1,new Uint8Array([255,255,255,255]));
    assert.deepEqual(pixel(player.present(1),641,333),[255,255,255,255]);
    assert.equal(pixel(player.present(2),641,333)[0],0,'save thumbnail excludes the overlay');
    player.freeMesh(1);player.freeTexture(1);player.freeTexture(2);
    assert.throws(()=>player.texture(1,4,4,new Uint8Array(5)),/pixels/);
  } finally {player.close();}
});

test('SIMD actor animation blends two joints, preserves UVs, rejects invalid joints',()=>{
  const v=new Float32Array([1,2,3,0,1,0,.25,.75,1,1,1,1]);
  player.morph(v,v.slice(),new Float32Array([0,2,0]),2,.5);
  const joints=new Uint16Array([0,1,0,0]),weights=new Float32Array([.25,.75,0,0]);
  const matrices=new Float32Array(32);
  for(const i of [0,5,10,15])matrices[i]=matrices[16+i]=1;
  matrices[28]=4;
  player.skin(v,joints,weights,matrices);
  assert.deepEqual([...v],[4,3,3,0,1,0,.25,.75,1,1,1,1]);
  joints[0]=2;
  assert.throws(()=>player.skin(v,joints,weights,matrices),/bone index/);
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
