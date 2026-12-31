import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {OfflineAudioContext} from 'node-web-audio-api';
import {watchArrowGallery} from '../dist/first-person/deceit-trail.js';
import {dialogueVoice} from '../dist/first-person/dialogue-voice.js';
import {lipCues} from '../dist/first-person/lip-sync.js';

const line='I think if we walk along those pressure plates, we should be safe.';
const avatar={id:0,name:'Avatar',near:true,hp:20};
const iolo={id:98,name:'Iolo',near:true,hp:20};
const spark={id:42,name:'Spark',near:true,hp:18};
const bard={actor:1,party:1,id:98,npc:1,shape:465};
const boy={actor:1,party:1,id:42,npc:2,shape:489};
const bend={x:2727,y:1035,z:0,map:0,revision:1,dungeon:true,companions:[avatar,iolo,spark],objects:[boy,bard]};

test('a single companion speaks before the first shot, once per Deceit visit',()=>{
  const hint=watchArrowGallery(()=>true);
  for(const change of [{y:1036},{y:1027},{x:2636},{x:2732},{map:1},{z:1},{dungeon:false},{wizardEye:1},{vision:1}])
    assert.equal(hint({...bend,...change}),undefined);
  const call=hint(bend);
  assert.equal(call.line,line);
  assert.equal(call.speaker,'Iolo');
  assert.equal(call.npc,1);
  assert.equal(call.shape,bard.shape);
  for(const x of [2727,2716,2690,2652,2637,2631,2637,2716])
    assert.equal(hint({...bend,x,y:1028}),undefined);
  hint({...bend,dungeon:false,vision:1});
  assert.equal(hint(bend),undefined);
  hint({...bend,dungeon:false});
  assert.equal(hint({...bend,x:2637}).line,line);
  assert.equal(hint({...bend,x:2690,revision:2}).line,line);
});

test('an occupied voice or absent party leaves the hint available for a nearby, alert speaker',()=>{
  let ready=false;
  const hint=watchArrowGallery(()=>ready);
  assert.equal(hint(bend),undefined);
  ready=true;
  assert.equal(hint({...bend,companions:[avatar]}),undefined);
  assert.equal(hint({...bend,objects:[{...bard,party:0}]}),undefined);
  for(const condition of [{asleep:1},{paralyzed:1},{charmed:1},{hp:0},{near:false}])
    assert.equal(hint({...bend,companions:[avatar,{...iolo,...condition}]}),undefined);
  const call=hint({...bend,companions:[avatar,{...iolo,asleep:1},spark]});
  assert.equal(call.speaker,'Spark');
  assert.equal(call.file,'deceit/2.mp3');
  assert.equal(hint(bend),undefined);
});

test('each companion has an audible gallery hint with lip cues that survives passing chatter',async t=>{
  t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(url)));
  for(const npc of [1,2,3,4,5,7,8,9,10]){
    const companion=watchArrowGallery(()=>true)({...bend,objects:[{...bard,npc}]});
    assert.equal(companion.file,'deceit/'+npc+'.mp3');
    const ctx=new OfflineAudioContext(1,48000*10,48000);
    const voice=dialogueVoice(ctx);
    const duration=await voice.play({kind:'bark',lineId:1,face:npc,line,companion});
    assert.ok(duration>1&&duration<10,companion.file);
    const done=voice.departure;
    await voice.play({kind:'bark',lineId:2,face:1,line:'Avatar?!'});
    const samples=(await ctx.startRendering()).getChannelData(0);
    assert.equal(await done,true);
    assert.ok(samples.some(x=>Math.abs(x)>.05),companion.file);
    const file=new URL('../dist/first-person/sounds/'+companion.file,import.meta.url);
    assert.ok((await lipCues(await readFile(file)))?.length,companion.file);
  }
});
