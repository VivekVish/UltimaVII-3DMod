import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {OfflineAudioContext} from 'node-web-audio-api';
import {lipCues,lipTrack,sampleLips} from '../dist/first-person/lip-sync.js';
import {dialogueVoice} from '../dist/first-person/dialogue-voice.js';
import {voiceId} from '../dist/first-person/voice-lookup.js';

test('distinct gestures at constant volume, including brief closures and vowel glides',()=>{
  const levels=new Float32Array(40).fill(1);
  const track=lipTrack([15,14,1,2,15,14,2,10,11,14,19,14,23,20,0,12],levels);
  function at(t){
    const out={};
    sampleLips(track,t,out);
    return out;
  }
  assert.equal(at(0).jaw,0,'no snap at the start of a clip');
  assert.ok(at(.03).jaw<.45,'a loud opening takes time even without leading silence');
  assert.ok(at(.06).jaw>.8);
  assert.equal(at(.13).jaw,0,'20 ms stop closes even between open vowels');
  assert.ok(at(.13).contact<-.7);
  assert.ok(at(.33).contact>.9,'lower lip touches upper incisors');
  assert.ok(at(.45).spread<-.65&&at(.59).spread>.5);
  assert.ok(at(.70).jaw>at(.82).jaw&&at(.70).spread<at(.82).spread);
  assert.deepEqual(at(.96),{jaw:0,spread:0,contact:0});
  assert.equal(lipTrack([99,100],levels),undefined);
  assert.equal(lipTrack([0,100],levels),undefined,'a cry without recognized speech uses the audio fallback');
  assert.equal(lipTrack([15,10],levels),undefined,'wrong duration');
});

test('vocal effort adds bounded opening to vowels above the gesture volume ceiling',()=>{
  function pose(id,effort,level=1){
    const levels=new Float32Array(40).fill(level);
    const track=lipTrack([15,10,id,90],levels,new Float32Array(40).fill(effort));
    const out={};
    sampleLips(track,.5,out);
    return out;
  }
  const normal=pose(12,.65),loud=pose(12,.92); // UH in "look"
  assert.ok(loud.jaw>normal.jaw+.05&&loud.jaw<.66);
  assert.equal(loud.spread,normal.spread);
  assert.equal(pose(12,.21,.3).jaw,pose(12,0,.3).jaw,'quiet vowel');
  assert.ok(pose(19,.92).jaw<.45,'EE stays close');
  assert.ok(pose(15,1).jaw<.96,'AA already has a wide opening');
  for(const id of [0,1,2,7,10]){
    assert.deepEqual(pose(id,.95),pose(id,.65),'silence or consonant '+id);
  }
});

test('shipped Petre cues follow the recording across a narrator cut and reset on skip',async t=>{
  const audio=new OfflineAudioContext(1,48000,48000);
  const ctx={currentTime:0,destination:audio.destination,createGain:()=>audio.createGain(),
    decodeAudioData:data=>audio.decodeAudioData(data),createBufferSource:()=>audio.createBufferSource()};
  const line='"One." A pause. "Two."',face=11,id=voiceId(line.toLowerCase());
  const file=new URL('../dist/first-person/sounds/petre/stables.mp3',import.meta.url);
  t.mock.method(globalThis,'fetch',async url=>{
    if(url.pathname.endsWith('manifest.json')){
      const row=url.pathname.includes('/narrator/')?
        {parts:[{actor:true,end:1.8},{file:'pause.mp3'},{actor:true,start:1.8}]}:
        {files:['actor.mp3']};
      return Response.json({version:2,lines:[{face,id,...row}]});
    }
    return new Response(await readFile(url.pathname.endsWith('.bin')?url:file));
  });
  const voice=dialogueVoice(ctx);
  const duration=await voice.play({lineId:1,face,line});
  assert.ok(duration>14);
  const seconds=(duration-.015)/2;
  function at(time){
    ctx.currentTime=.015+time;
    const out={};
    voice.level(out);
    return out;
  }
  // The first B in "stables", then a pause, then B and F in "but first".
  assert.ok(at(1.21).contact<-.65);
  assert.equal(at(1.7).jaw,0);
  assert.deepEqual(at(3),{});
  assert.ok(at(seconds+4.76).contact<-.65);
  assert.ok(at(seconds+4.99).contact>.8);
  // The second "look" is louder. Both reach the same gesture ceiling.
  const first=at(.65);
  assert.equal(voice.level(),1);
  const second=at(seconds+5.83);
  assert.equal(voice.level(),1);
  assert.ok(second.jaw>first.jaw+.06&&second.jaw<.66);
  assert.ok(second.spread<-.4);
  voice.stop();
  assert.deepEqual(at(1.21),{});
  assert.equal(await lipCues(new Uint8Array([1,2,3])),undefined,'unknown take uses fallback');
});
