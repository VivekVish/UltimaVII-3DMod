// Exercise the hardware swap chain without showing a window or loading a save.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadBinary} from './binaries.mjs';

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
