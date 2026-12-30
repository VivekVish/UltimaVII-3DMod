import test from 'node:test';
import assert from 'node:assert/strict';
import {OfflineAudioContext} from 'node-web-audio-api';
import {dialogueVoice} from '../dist/first-person/dialogue-voice.js';
import {addressedPlayer} from '../dist/first-person/spoken-name.js';
import {voiceId} from '../dist/first-person/voice-lookup.js';

// Entirely synthetic dialogue, timings and PCM. Tests touch no game profile.
function template(text){
  const pattern=text.split(/(\{\w+\})/).map((s,i)=>i%2?'name':[s.length,voiceId(s)]);
  return {id:voiceId(text),face:42,pattern,files:['default.mp3']};
}
const single=template('testing, {avatar}.');
const split=template('"hello, {avatar}." a pause. "ready, {avatar}?"');
const page={lineId:1,face:42,line:"Testing, Dr. O'Neil."};
const first='"Hello, Jo." A pause.',second='"Ready, Jo?"',both=first+' '+second;
const direction=[{actor:true,end:.5},{file:'pause.mp3'},{actor:true,start:.5}];

function tone(seconds,volume=7000){
  const rate=24000,n=seconds*rate,b=Buffer.alloc(44+n*2);
  b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);
  b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);
  b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
  for(let i=0;i<n;i++)b.writeInt16LE(Math.round(volume*Math.sin(i*.25)),44+i*2);
  return b.buffer;
}

function player(t,read){
  const calls=[],sources=[],previous=globalThis.window;
  globalThis.window={ultimaSpokenName(...args){calls.push(args);return read(...args);}};
  t.after(()=>{if(previous)globalThis.window=previous;else delete globalThis.window;});
  const decoder=new OfflineAudioContext(1,24000,24000);
  const ctx={
    currentTime:0,decodeAudioData:bytes=>decoder.decodeAudioData(bytes),
    createGain:()=>({connect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){}}}),
    createBufferSource:()=>({
      connect(){},start(time,offset,duration){sources.push({time,offset,duration,source:this});},
      stop(){this.stopped=true;}
    })
  };
  t.mock.method(globalThis,'fetch',async url=>{
    if(url.pathname.endsWith('/manifest.json')){
      const lines=url.pathname.includes('/narrator/')?[{...split,parts:direction}]:
        [single,split,template('meet {name}.'),{...single,kind:'bark'}];
      return Response.json({version:2,lines});
    }
    if(url.pathname.endsWith('/pause.mp3'))return new Response(tone(.25));
    if(url.pathname.endsWith('/default.mp3'))return new Response(tone(1));
    return new Response(null,{status:404});
  });
  return {ctx,calls,sources,voice:dialogueVoice(ctx)};
}

test('only live player slots request a local take, including two identical names',async t=>{
  const {voice,calls}=player(t,()=>null);
  for(const [i,line] of ['Meet Jo.','Testing, Avatar.','"Hello, Jo." A pause. "Ready, Bo?"'].entries())
    await voice.play({...page,lineId:i,line});
  await voice.play({...page,kind:'bark',lineId:3});
  assert.deepEqual(calls,[]);
  assert.equal(addressedPlayer(template('test {insult}.'),'test jo.'),undefined);
  assert.equal(addressedPlayer(single,'testing, --.'),undefined);
  assert.equal(addressedPlayer(single,'testing, too-long-for-a-player.'),undefined);
  assert.equal(addressedPlayer(single,'testing, dr. o-connor.'),'dr. o-connor');
  await voice.play({...page,lineId:4});
  assert.deepEqual(calls,[['read',"dr. o'neil",'42-'+single.id]]);
});

test('local WAVs use their own durations and mouth movement around a narrator',async t=>{
  const {voice,ctx,sources,calls}=player(t,()=>[tone(.75),tone(1.25)]);
  const duration=await voice.play({...page,line:first},both);
  assert.deepEqual(calls,[['read','jo','42-'+split.id]]);
  assert.deepEqual(sources.map(s=>[s.offset,s.duration]),[[0,.75],[0,.25],[0,1.25]]);
  const start=sources[0].time,pose={};
  ctx.currentTime=start+.6;
  assert.ok(voice.level(pose)>.5&&pose.jaw>.2);
  ctx.currentTime=start+.85;
  assert.equal(voice.level(),0);
  assert.ok(Math.abs(voice.directionAge(0)-.1)<1e-6);
  ctx.currentTime=start+1.1;
  assert.ok(voice.pageRead(1));
  await voice.play({...page,lineId:2,line:second},both);
  assert.equal(calls.length,1);
  assert.ok(voice.level()>.5);
  ctx.currentTime=duration+.1;
  assert.equal(voice.pageRead(2),false);
  for(const {source} of sources)source.onended();
  assert.equal(voice.pageRead(2),true);
});

test('removed, incomplete, corrupt, silent and failed local takes use the stock performance',async t=>{
  let read=()=>[tone(.25)];
  const {voice,sources}=player(t,()=>read());
  assert.equal(await voice.play(page),.25);
  read=()=>null;
  assert.equal(await voice.play({...page,lineId:2}),1);
  for(const [i,load] of [
    ()=>[tone(.75)],()=>[tone(.75),new ArrayBuffer(16)],
    ()=>[tone(.75),tone(.25,0)],()=>{throw Error('Unavailable');}
  ].entries()){
    read=load;
    await voice.play({...page,lineId:i+3,line:both});
    assert.deepEqual(sources.slice(-3).map(s=>[s.offset,s.duration]),[[0,.5],[0,.25],[.5,.5]]);
  }
});

test('skip and host timeout cannot leave a late recording playing',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let started=Promise.withResolvers();
  const {voice,sources}=player(t,()=>{started.resolve();return new Promise(()=>{});});
  const pending=voice.play(page);
  await started.promise;
  voice.stop();
  await pending;
  assert.equal(sources.length,0);
  started=Promise.withResolvers();
  const timeout=voice.play({...page,lineId:2});
  await started.promise;
  t.mock.timers.tick(1000);
  assert.equal(await timeout,1);
  assert.equal(sources.length,1);
});
