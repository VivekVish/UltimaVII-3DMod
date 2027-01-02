import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {setImmediate} from 'node:timers/promises';
import {OfflineAudioContext} from 'node-web-audio-api';
import {dialogueVoice} from '../dist/first-person/dialogue-voice.js';
import {overheardBearing} from '../dist/first-person/conversation-motion.js';
import {voiceId,voiceText} from '../dist/first-person/voice-lookup.js';
import {hearingRange} from '../dist/first-person/nearby-speech.js';

const listener={x:20,y:20,z:0,map:0,hero:{guest:2}};
const npc={slot:0,serial:1,statementId:1,id:101,face:1,line:'Hello.',statement:'Hello.',text:'Hello.',
  x:22,y:20,z:0,map:0,age:0,statementAge:0};
const mixed='"First." A pause. "Second."';

function scene(t){
  const sources=[],gains=[],pans=[],clips=[];
  function param(){
    return {setTargetAtTime(x){this.target=x;},setValueAtTime(){},linearRampToValueAtTime(){}};
  }
  const ctx={
    currentTime:0,
    decodeAudioData:async()=>({sampleRate:48000,getChannelData:()=>new Float32Array(48000).fill(.2)}),
    createGain(){
      const gain=param();gains.push(gain);return {gain,connect(){}};
    },
    createStereoPanner(){
      const pan=param();pans.push(pan);return {pan,connect(){}};
    },
    createBufferSource(){
      return {connect(){},stop(at){this.stopAt=at;},
        start(at,offset,duration){Object.assign(this,{at,offset,duration});sources.push(this);}};
    }
  };
  t.mock.method(globalThis,'fetch',async (url,{signal})=>{
    if(!url.pathname.endsWith('manifest.json')){
      clips.push({url,signal});
      return new Response();
    }
    const id=voiceId(voiceText(mixed));
    const lines=url.pathname.includes('/narrator/')?
      [{id,face:1,parts:[{actor:true,end:.5},{file:'pause.mp3'},{actor:true,start:.5}]}]:
      [{id,face:1,files:['mixed.mp3']},{id:voiceId('hello.'),face:1,files:['hello.mp3']}];
    return Response.json({version:2,lines});
  });
  return {ctx,voice:dialogueVoice(ctx),sources,gains,pans,clips};
}

test('moving past an NPC pans, fades and stops only the remote speech',async t=>{
  const {ctx,voice,sources,gains,pans,clips}=scene(t);
  assert.equal(await voice.play({...npc,lineId:1}),1);
  voice.overhear(listener,[{...npc,age:250,statementAge:250}]);
  ctx.currentTime=.125; // also advance during the asynchronous lookup
  await setImmediate();
  assert.equal(sources.length,2);
  assert.equal(clips.length,1,'the foreground and passerby reuse the same decoded take');
  assert.equal(sources[1].offset,.375);
  assert.equal(sources[1].duration,.625);
  assert.ok(voice.nearbyLevel(npc.id).jaw>0);
  assert.equal(voice.nearbyLevel(999),undefined);
  const volume=gains.find(g=>g.target>0),near=volume.target;
  assert.ok(pans[0].target>0);
  voice.overhear(listener,[{...npc,x:listener.x+hearingRange-1}],Math.PI);
  assert.ok(pans[0].target<0&&volume.target<near);
  voice.overhear(listener,[{...npc,x:listener.x+hearingRange+1}]);
  assert.equal(voice.nearbyLevel(npc.id),undefined);
  assert.ok(sources[1].stopAt-ctx.currentTime<=.013);
  assert.equal(sources[0].stopAt,undefined);
  assert.equal(voice.level(),1);
  voice.overhear(listener,[{...npc,age:750,statementAge:750}]);
  await setImmediate();
  assert.equal(sources[2].offset,.75);
  voice.overhear();
  assert.ok(sources[2].stopAt);
});

test('a page turn preserves pauses and lip timing without speaking stage directions',async t=>{
  const {ctx,voice,sources}=scene(t);
  const page={...npc,line:'"First."',statement:mixed};
  voice.overhear(listener,[page]);
  await setImmediate();
  assert.deepEqual(sources.map(s=>[s.at,s.offset,s.duration]),[[0,0,.5],[1.5,.5,.5]]);
  ctx.currentTime=.8;
  assert.equal(voice.nearbyLevel(npc.id).mouth,0);
  ctx.currentTime=1.75;
  const last={...page,serial:2,line:'"Second."',statementAge:1750};
  voice.overhear(listener,[last]);
  await setImmediate();
  assert.equal(sources.length,2);
  assert.equal(voice.nearbyLevel(npc.id).mouth,1);
  voice.overhear(listener,[]);
  voice.overhear(listener,[last]);
  await setImmediate();
  assert.equal(sources[2].offset,.75,'join the second quote, including the silent narrator gap');
  sources[2].onended();
  voice.overhear(listener,[last]);
  await setImmediate();
  assert.equal(sources.length,3,'a held last page does not restart the clip');
  assert.equal(voice.nearbyLevel(npc.id),undefined);
});

test('ignore replies, local or expired lines, other maps and floors, and cancelled loads',async t=>{
  const {voice,sources,clips}=scene(t);
  for(const extra of [{reply:true},{slot:2},{map:1},{z:5},{age:5000,statementAge:5000}]){
    voice.overhear(listener,[{...npc,...extra}]);
    await setImmediate();
  }
  assert.equal(clips.length,0);
  voice.overhear(listener,[npc]);
  voice.overhear();
  await setImmediate();
  assert.equal(sources.length,0);
  voice.overhear(listener,[{...npc,age:2000,statementAge:2000}]);
  await setImmediate();
  assert.equal(sources.length,0,'already finished before arrival');
});

test('an old snapshot cannot restart a line or outlive the current page',async t=>{
  const {voice,ctx,sources}=scene(t);
  // Start a normal line and close the menu while the same packet is cached.
  voice.overhear(listener,[npc]);
  await setImmediate();
  voice.overhear();
  ctx.currentTime=.5;
  voice.overhear(listener,[npc]);
  await setImmediate();
  assert.equal(sources[1].offset,.5);
  ctx.currentTime=5;
  voice.overhear(listener,[npc]);
  assert.ok(sources[1].stopAt);
  voice.overhear(listener,[npc]);
  await setImmediate();
  assert.equal(sources.length,2);
});

test('standing participants face each other and leave the passerby and seated actors alone',()=>{
  const host={host:true,id:17,x:22,y:23,z:0},guest={guest:1,id:20,x:21,y:20,z:0};
  const players=[{slot:0,id:17},{slot:1,id:20}];
  const people=new Map([host,guest,npc].map(o=>[o.id,{o}]));
  const aim=(actor,frame=0,page=npc)=>overheardBearing(actor,frame,[page],players,people);
  assert.equal(aim(npc),0);
  assert.equal(aim(host),Math.PI);
  assert.equal(aim(guest),undefined);
  assert.equal(aim(guest,0,{...npc,slot:1}),Math.PI/2);
  assert.equal(aim(npc,0,{...npc,slot:1}),-Math.PI/2);
  assert.equal(aim(npc,0,{...npc,reply:true}),undefined);
  assert.equal(aim({...npc,hostile:true}),undefined);
  for(const frame of [5,10,12,13])assert.equal(aim(npc,frame),undefined);
  people.delete(host.id);
  assert.equal(aim(npc),undefined);
});

test('Petre’s installed reading renders on the listener’s right in the native mixer',async t=>{
  t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(url)));
  const ctx=new OfflineAudioContext(2,48000*3,48000);
  const voice=dialogueVoice(ctx),line='"Art thou really the Avatar?"',page={...npc,face:11,line,statement:line};
  // Warm the cache before rendering a deterministic offline pass.
  assert.ok(await voice.play({...page,lineId:1})>1);
  voice.stop();
  voice.overhear(listener,[page]);
  await setImmediate();
  const buffer=await ctx.startRendering();
  const energy=i=>buffer.getChannelData(i).subarray(4800).reduce((sum,x)=>sum+x*x,0);
  assert.ok(energy(1)>1&&energy(1)>8*energy(0));
});
