import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {registerModules} from './modules.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {readObjectUses} from '../dist/first-person/object-use.js';

registerModules(resolve(import.meta.dirname,'../dist'));
const {openInventory}=await import('../dist/first-person/inventory.js');
const {interactionVerb}=await import('../dist/first-person/interaction.js');

// Exercise the installed script index across quest stages without advancing
// those quests or firing a one-time event just by looking at an object.
function checkStages(bytes){
  const flags=new Set();
  const canUse=readObjectUses(bytes,id=>flags.has(id));
  const carried=(shape,frame)=>canUse({shape,frame},{},{carried:true});
  const prompt=(shape,frame,objects=[])=>{
    const item={shape,frame,x:2664,y:831};
    return interactionVerb(item,false,false,objects,canUse(item,{objects}));
  };
  for(const [shape,frame] of [[410,0],[729,0],[848,3],[854,14],[854,15],[854,16],[990,0]])
    assert.equal(prompt(shape,frame),'Use','world object '+shape+'/'+frame);
  const guard={shape:230,actor:true,x:2664,y:825};
  assert.equal(prompt(968,2,[guard]),null);
  guard.asleep=true;
  assert.equal(prompt(968,2,[guard]),'Use');
  for(const [frame,completed] of [[0,4],[1,5],[2,3]]){
    assert.equal(prompt(968,frame),'Use','enclosed prism');
    flags.add(completed);
    assert.equal(prompt(968,frame),null,'spent generator');
    assert.ok(carried(981,frame),'loose prism');
  }
  flags.clear();
  for(const [shape,frame] of [[624,0],[693,1],[707,0],[730,0],[747,1],[747,0],[760,14],[771,0],[785,0]])
    assert.ok(carried(shape,frame),'quest item '+shape+'/'+frame);
  assert.equal(carried(747,2),false,'unfinished cage');
  assert.equal(carried(754,5),false);
  flags.add(0x1af);
  assert.ok(carried(754,5),'Caine’s formula after capture');
  assert.equal(carried(839,1),false);
  flags.add(4);
  assert.ok(carried(839,1),'enchanted hourglass after the rescue');
  assert.equal(carried(839,0),false);
  assert.equal(carried(760,12),false);
  flags.add(0x333);
  assert.ok(carried(760,12),'Ether Gem at the mirror');
  flags.clear();
  flags.add(0x32f);
  assert.ok(carried(760,13),'Arcadion before bonding');
  flags.add(0x330);
  assert.equal(carried(760,13),false);
  assert.ok(carried(707,0),'Black Sword after bonding');
}

// Give the Avatar the quest items through Iolo in this temporary session.
// All item scripts and the inventory button handlers stay intact.
function prepare(fs){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const give=(shape,frame=0,quality=-359)=>[0x14,...push(frame),...push(quality),...push(shape),0x13,0x39,0x2c,0,5];
  // Place a Well of Souls within reach so the same cage can be used in both states.
  const setup=[...give(798,0,1),...give(752),...give(624),...give(747,1),
    ...push(748),0x39,0x24,0,1,0x14,...push(2214),...push(1073),0x1e,3,0,0x39,0x26,0,1];
  const body=[0x48,0x13,0x22,0x05,setup.length,0,...setup,0x25];
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
}

export async function checkQuestUses(game){
  const bytes=game.FS.readFile('/blackgate/static/usecode');
  checkStages(bytes);
  const use=readObjectUses(bytes,game._u7_fp_flag);
  prepare(game.FS);
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const snapshot=()=>JSON.parse(game.ccall('u7_fp_pack','string',['number'],[0]));
  const contents=items=>items.flatMap(o=>[o,...contents(o.contents??[])]);
  const find=shape=>contents(snapshot().items).find(o=>o.shape===shape);
  async function waitFor(predicate,message){
    const stop=Date.now()+15000;
    while(!predicate()){
      assert.ok(Date.now()<stop,message);
      await delay(20);
    }
  }
  function activate(shape,label='Use'){
    const initialItem=find(shape).id;
    let sent;
    const inventory=openInventory({snapshot,initialItem,canUse:o=>use(o,world(),{carried:true}),
      action:(...args)=>{sent=args;},close(){}});
    try{
      const button=document.querySelector('.inventory .inv-actions [data-action=use]');
      assert.equal(button?.textContent??null,label,'command for shape '+shape);
      if(!button)return;
      button.click();
      assert.deepEqual(sent.slice(0,3),['use',initialItem,-1]);
    }finally{inventory.dismiss();}
    assert.equal(game._u7_fp_item(7,initialItem,-1),1);
  }
  let aiming=false,lines=0;
  game.fpLine=()=>lines++;
  game.fpWaiting=(active,conversation,x,y,w,h,selecting)=>{
    aiming=active&&selecting;
    if(active&&!selecting)setTimeout(()=>conversation?game._u7_fp_key(32,0):game._u7_fp_continue(),20);
  };
  game.play();
  await waitFor(()=>world().ready&&!world().locked,'Trinsic');
  assert.equal(game._u7_fp_use(sceneSnapshot(game).objects.find(o=>o.npc===1).id),1);
  await waitFor(()=>find(747)&&!world().locked,'quest items');
  const dispatch=find(798).id;
  activate(798,'Break seal');
  await waitFor(()=>find(799)?.id===dispatch&&!world().locked,'seal broken on the same box');
  activate(799,null);
  for(const frame of [1,0]){
    activate(752);
    await waitFor(()=>find(752).frame===frame&&!world().locked,'music box toggled');
  }
  const cage=find(747),well=sceneSnapshot(game).objects.find(o=>o.shape===748);
  assert.equal(cage.frame,1);
  activate(747);
  await waitFor(()=>aiming,'choose the Well of Souls');
  assert.equal(game._u7_fp_target(well.id,0,0),1);
  await waitFor(()=>find(747).frame===0&&!aiming&&!world().locked,'cage empowered');
  assert.equal(find(747).id,cage.id);
  activate(747);
  await waitFor(()=>aiming,'empowered cage asks for a second target');
  game._u7_fp_cancel_target();
  await waitFor(()=>!aiming&&!world().locked,'targeting cancelled');
  const before=lines;
  activate(624);
  await waitFor(()=>lines>before&&world().transfer===1&&!world().locked,'pick equipment hint');
  assert.equal(game._u7_fp_item(4,find(624).id,-2),1);
  await waitFor(()=>world().outfit[3]===624&&!world().locked,'pick in hand');
  activate(624);
  await waitFor(()=>aiming,'pick asks for a target');
  game._u7_fp_cancel_target();
  await waitFor(()=>!aiming&&!world().locked,'targeting cancelled');
}
