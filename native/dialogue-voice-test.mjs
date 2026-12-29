import test from 'node:test';
import assert from 'node:assert/strict';
import {dialogueVoice} from '../dist/first-person/dialogue-voice.js';
import {conversationMotion} from '../dist/first-person/conversation-motion.js';
import {voiceId} from '../dist/first-person/voice-lookup.js';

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
