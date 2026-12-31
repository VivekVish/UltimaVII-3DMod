import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {setImmediate as flush} from 'node:timers/promises';
import {OfflineAudioContext} from 'node-web-audio-api';
import {earthquakeSound} from '../dist/first-person/earthquake-sound.js';
import {createMusic} from '../dist/first-person/music.js';

test('the collapse stays in front of a replacing victory cue through the debris tail',async()=>{
  const rate=48000,ctx=new OfflineAudioContext(2,rate*5,rate);
  const wav=await readFile(new URL('../dist/first-person/sounds/collapse.wav',import.meta.url));
  const clip=await ctx.decodeAudioData(Uint8Array.from(wav).buffer);
  // A constant test signal makes the music level measurable independently
  // of the two-channel effect, even during the impact.
  const tone=ctx.createBuffer(1,rate*5,rate);
  tone.getChannelData(0).fill(.5);
  const music=createMusic(()=>ctx,{buffer:async()=>tone});
  music.ready();
  music.play([],false,100,'11bg.ogg');
  await flush();
  const duration=earthquakeSound(ctx)(3,clip);
  assert.ok(duration>4 && duration<5);
  music.duck(true);
  music.play([],false,100,'15bg.ogg');
  await flush();
  const mix=await ctx.startRendering();
  for(let c=0;c<2;c++){
    const out=mix.getChannelData(c),fx=clip.getChannelData(c);
    const peak=(a,b)=>fx.subarray(a*rate,b*rate).reduce((v,x)=>Math.max(v,Math.abs(x)),0);
    assert.ok(peak(0,1)>.1 && peak(2.6,3.1)>.5 && peak(3.5,4.2)>.05);
    assert.ok(out.every(x=>Math.abs(x)<1),'headroom for both sources');
    for(let i=rate/2;i<fx.length;i+=128)
      assert.ok(Math.abs(out[i]-fx[i]-.05)<.002,'only the music is attenuated');
  }
});
