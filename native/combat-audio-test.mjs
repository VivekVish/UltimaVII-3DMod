import {test} from 'node:test';
import assert from 'node:assert/strict';
import {OfflineAudioContext} from 'node-web-audio-api';
import {combatAudio} from '../dist/first-person/combat-audio.js';

const rate=48000;
async function render(key,room=0) {
  const ctx=new OfflineAudioContext(2,rate*1.25,rate);
  let seed=87;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  combatAudio(ctx,random)(key,true,false,room);
  const mix=await ctx.startRendering();
  return [mix.getChannelData(0),mix.getChannelData(1)];
}
function rms(data,start,end){
  const clip=data.subarray(Math.round(start*rate),Math.round(end*rate));
  return Math.sqrt(clip.reduce((sum,n)=>sum+n*n,0)/clip.length);
}

test('fire keeps crackling after the hit and electrical snaps follow three spasms',async()=>{
  const [hit]=await render('hit'),[fire]=await render('ignite'),[shock]=await render('shock');
  assert.equal(rms(hit,.45,1),0);
  assert.ok(rms(fire,.78,.98)>.001);
  assert.ok(rms(fire,0,.09)>rms(fire,.45,.8)*4);
  for(const t of [.09,.32,.56]){
    const at=t/1.5;
    assert.ok(rms(shock,at-.006,at+.025)>1.3*rms(shock,at+.04,at+.07));
  }
  assert.equal(rms(shock,.94,1.25),0);
});

test('room reflections remain quiet and die out within the replay',async()=>{
  for(const key of ['ignite','shock']){
    const [left,right]=await render(key,2);
    assert.ok(left.some((n,i)=>Math.abs(n-right[i])>.002));
    for(const channel of [left,right]){
      assert.ok(channel.every(n=>Number.isFinite(n)&&Math.abs(n)<.32));
      assert.equal(rms(channel,1.21,1.25),0);
    }
  }
});
