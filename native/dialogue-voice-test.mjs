import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {OfflineAudioContext} from 'node-web-audio-api';
import {dialogueVoice} from '../dist/first-person/dialogue-voice.js';
import {childDefenseBark} from '../dist/first-person/child-defense.js';
import {lipCues} from '../dist/first-person/lip-sync.js';
import {conversationMotion} from '../dist/first-person/conversation-motion.js';
import {voiceId} from '../dist/first-person/voice-lookup.js';

const farewell={kind:'bark',lineId:1,face:4,line:'@I am leaving!@'};
const warning={kind:'bark',lineId:2,face:4,line:'Must we do this?'};

test('each companion has two distinct, audible child defense recordings', {timeout:15000},async t=>{
  t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(url)));
  const lines=new Set(),tracks=new Set(),voices=new Set();
  for(const face of [1,2,3,4,5,7,8,9,10])for(const toddler of [false,true]){
    const defense=childDefenseBark(face,toddler);
    const ctx=new OfflineAudioContext(1,48000*10,48000);
    const voice=dialogueVoice(ctx);
    const playing=voice.play({lineId:1,kind:'bark',face,line:defense.line,companion:defense});
    const done=voice.departure;
    assert.ok(done);
    await voice.play(warning);
    voice.advance();
    assert.equal(voice.departure,done);
    const duration=await playing;
    assert.ok(duration>0&&duration<10,defense.file);
    const samples=(await ctx.startRendering()).getChannelData(0);
    assert.ok(samples.subarray(Math.floor(duration*24000)).some(x=>Math.abs(x)>.05),defense.file);
    assert.equal(await done,true);
    lines.add(defense.line);
    const file=new URL('../dist/first-person/sounds/'+defense.file,import.meta.url);
    const poses=await lipCues(await readFile(file));
    assert.ok(poses?.length,defense.file);
    tracks.add(poses);
    voices.add(defense.speaker);
  }
  assert.equal(lines.size,18);
  assert.equal(tracks.size,18);
  assert.equal(voices.size,9);
  assert.equal(childDefenseBark(6,false),undefined);
});

test('a missing defense clip keeps its subtitle until a timeout or reset',async t=>{
  t.mock.method(globalThis,'fetch',async ()=>new Response(null,{status:404}));
  t.mock.timers.enable({apis:['setTimeout']});
  const defense=childDefenseBark(4,false),voice=dialogueVoice({});
  for(const lineId of [1,2]){
    await voice.play({...farewell,lineId,companion:defense,line:defense.line});
    const done=voice.departure;
    assert.ok(done);
    t.mock.timers.tick(2800);
    assert.equal(voice.departure,done);
    if(lineId===1)voice.stop();
    else t.mock.timers.tick(100);
    assert.equal(await done,lineId===2);
    assert.equal(voice.departure,undefined);
  }
});

for(const [name,face] of [['Dupre',4],['Shamino',3],['Iolo',1]]){
  test(name+' finishes leaving despite theft warnings and targeting',{timeout:5000},async t=>{
    t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(url)));
    const ctx=new OfflineAudioContext(1,48000*3,48000);
    const voice=dialogueVoice(ctx);
    const playing=voice.play({...farewell,face});
    const done=voice.departure;
    assert.ok(done,'reserve the voice before the first lookup');
    await voice.play({...warning,face}); // same speaker, during lookup
    voice.advance(); // a targeting prompt opens
    const duration=await playing;
    assert.ok(duration>0&&duration<3);
    await voice.play({...warning,lineId:3,face:2}); // a different party member
    voice.advance(); // the prompt closes
    assert.equal(voice.departure,done);
    const samples=(await ctx.startRendering()).getChannelData(0);
    assert.ok(samples.subarray(Math.floor(duration*24000)).some(x=>Math.abs(x)>.05),
      'the second half of the shipped voice is audible');
    assert.equal(await done,true);
    assert.equal(voice.departure,undefined);
  });
}

test('a departure delays only the current page and never resumes it after a reset',async t=>{
  const sources=[];
  const ctx={
    currentTime:0,
    decodeAudioData:async()=>({sampleRate:48000,getChannelData:()=>new Float32Array(48000).fill(.25)}),
    createGain:()=>({connect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){}}}),
    createBufferSource(){
      const source={connect(){},start(){sources.push(source);},stop(){source.stopped=true;}};
      return source;
    }
  };
  const page={face:1,lineId:2,line:'Hello.'};
  t.mock.method(globalThis,'fetch',async url=>{
    if(!url.pathname.endsWith('manifest.json'))return new Response();
    const lines=url.pathname.includes('/narrator/')?[]:[
      {kind:'bark',face:4,id:voiceId('i am leaving!'),files:['exit.mp3']},
      {face:1,id:voiceId('hello.'),files:['hello.mp3']}
    ];
    return Response.json({version:2,lines});
  });
  const voice=dialogueVoice(ctx);
  await voice.play(farewell);
  const skipped=voice.play(page);
  voice.advance();
  const next=voice.play({...page,lineId:3});
  assert.equal(voice.level(),0,'do not animate the next portrait with the outgoing voice');
  assert.equal(sources.length,1);
  assert.ok(!sources[0].stopped);
  sources[0].onended();
  assert.equal(await skipped,undefined);
  assert.equal(await next,1);
  assert.equal(sources.length,2);

  await voice.play({...farewell,lineId:4});
  const pending=voice.play({...page,lineId:5});
  voice.stop();
  assert.equal(await pending,undefined);
  assert.equal(sources.length,3);
  assert.ok(sources[2].stopped);
  assert.equal(voice.departure,undefined);
});

test('Caine turns away with his sigh during the narrated apology',()=>{
  const motion=conversationMotion();
  let time=0;
  const dialogue={active:true,face:247,lineId:1,
    line:'"Forgive me," he sighs, and turns his face away. "I was wrong."',
    voice:{level:()=>0,directionAge:()=>time-2}};
  function at(t){
    time=t;
    return motion(dialogue,{objects:[]},time);
  }
  assert.equal(at(1).glance,undefined);
  const turn=at(2.9);
  assert.ok(turn.sigh>.9&&turn.glance>.9);
  assert.equal(at(6).glance,undefined);
  dialogue.lineId++;
  dialogue.line='"He turns his face away."';
  assert.equal(at(2.9).glance,undefined);
});

// Equal-volume tones on either side of a breath. The actor track is cut
// during that breath to insert a narrator who must never move the lips.
for(const sampleRate of [22050,44100,48000]){
  test('recorded lip shapes follow the audio clock at '+sampleRate+' Hz',async t=>{
    const pcm=new Float32Array(sampleRate);
    for(let i=0;i<pcm.length;i++){
      const s=i/sampleRate;
      if(s>.1&&s<.35||s>.65&&s<.9)
        pcm[i]=.25*Math.sin(2*Math.PI*(s<.5?600:1300)*s);
    }
    const ctx={
      currentTime:0,
      decodeAudioData:async()=>({sampleRate,getChannelData:()=>pcm}),
      createGain:()=>({connect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){}}}),
      createBufferSource:()=>({connect(){},start(){},stop(){}})
    };
    const face=11,line='"First." A pause. "Second."',id=voiceId(line.toLowerCase());
    t.mock.method(globalThis,'fetch',async url=>{
      if(!url.pathname.endsWith('manifest.json'))return new Response();
      const row=url.pathname.includes('/narrator/')?
        {parts:[{actor:true,end:.5},{file:'direction.mp3'},{actor:true,start:.5}]}:
        {files:['actor.mp3']};
      return Response.json({version:2,lines:[{id,face,...row}]});
    });
    const voice=dialogueVoice(ctx),motion=conversationMotion();
    const dialogue={active:true,voice,face,line,lineId:1};
    const duration=await voice.play(dialogue);
    assert.ok(duration>=2);
    function at(time){
      ctx.currentTime=duration-2+time;
      return motion(dialogue,{objects:[]},time);
    }
    const dark=at(.2),bright=at(1.8);
    assert.equal(dark.speech,1);
    assert.equal(bright.speech,1);
    assert.ok(dark.jaw>.5&&dark.jaw<1);
    assert.ok(dark.spread<0&&bright.spread>0);
    assert.equal(at(.2).jaw,dark.jaw,'independent of frame history');
    for(const time of [.44,.7,1.3,1.56,2.1]){
      const cue=at(time);
      assert.equal(cue.mouth,0);
      assert.equal(cue.jaw??0,0);
      assert.equal(cue.spread??0,0);
    }
    let previous=0;
    for(let i=0;i<20;i++){
      const {jaw}=at(i/40);
      assert.ok(Math.abs(jaw-previous)<.34,'smooth onset and release');
      previous=jaw;
    }
    voice.stop();
    assert.equal(at(.2).jaw,undefined);
  });
}
