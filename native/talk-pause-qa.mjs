import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {stand} from './child-defense-qa.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';

export async function checkTalkPause(game){
  // In this profile only, use Iolo to put Beverlea, a hostile walker
  // and a distant walker on parallel paths north of the Avatar.
  const fs=game.FS,cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,n>>8&255];
  const pace=(npc,y,alignment=0)=>[...stand(npc,859,y,alignment),...push(48),...push(-npc),0x39,0x6c,0,2,
    ...push(1),...push(-npc),0x39,0x1d,0,2];
  const setup=[0x14,...push(1126),...push(862),0x1e,3,0,...push(-357),0x39,0x3e,0,2,
    ...pace(173,1125),...pace(178,1124,2),...pace(54,1118)];
  const body=[0x48,0x13,0x22,0x05,setup.length,0,...setup,0x25];
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));

  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const actor=id=>sceneSnapshot(game).objects.find(o=>o.npc===id);
  const x=id=>game._u7_fp_guide(id)%4096;
  game.play();
  while(!world().ready||world().locked)await delay(20);

  // Advance SDL time one poll at a time, independent of host load.
  const clock=Date.now;
  let now=clock(),polls=0;
  Date.now=()=>now;
  Object.defineProperty(game,'fpHurry',{configurable:true,get(){polls++;return false;}});
  async function tick(){
    const before=polls;
    now+=100;
    while(polls===before)await delay(5);
  }
  try{
    assert.equal(game._u7_fp_use(actor(1).id),1);
    const start=now;
    while(x(173)!==860&&now<start+3000)await tick();
    assert.equal(x(173),860,'Beverlea should take her first step');
    for(let i=0;i<20;i++){
      await tick();
      assert.equal(x(173),860,'Beverlea should pause for at least two seconds');
    }
    const paused=actor(173);
    assert.equal(paused.frame&15,0,'stand between steps');
    assert.equal(paused.talkPause,1,'turn toward the Avatar');
    assert.equal(paused.facing,2,'preserve the eastbound pacing direction');
    assert.ok(x(178)>=866,'the nearby hostile walker should keep pacing');
    assert.ok(x(54)>=866,'the distant walker should keep pacing');

    const resume=now;
    while(x(173)<863&&now<resume+2500)await tick();
    assert.equal(x(173),863,'Beverlea should resume her walk');
    assert.ok(!actor(173).talkPause,'face along the path again');
    for(let i=0;i<4;i++)await tick();
    const second=x(173);
    assert.ok(second===863||second===864,'pause again after a few steps');
    for(let i=0;i<10;i++){
      await tick();
      assert.equal(x(173),second,'hold the second pause');
    }
    assert.equal(actor(173).schedule,1,'keep the original pacing schedule');
    assert.equal(actor(173).talkPause,1,'turn again at the next pause');

    let speaker;
    game.fpLine=npc=>{speaker=npc;};
    assert.equal(game._u7_fp_use(actor(173).id),1);
    const deadline=clock()+5000;
    while(!speaker&&clock()<deadline)await delay(20);
    assert.equal(speaker,173,'Beverlea should answer during the second pause');
  }finally{
    Date.now=clock;
    delete game.fpHurry;
  }
}
