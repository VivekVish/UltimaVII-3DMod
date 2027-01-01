// Two independent scripts and a third player reading a live notebook.
// All text and scenery here are fixtures. No saved game is opened.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {registerModules} from './modules.mjs';
import {createHud} from './hud.mjs';
import {worldGuest,worldHost} from '../dist/first-person/multiplayer.js';

const dist=resolve(import.meta.dirname,'../dist');
registerModules(dist);
const {createChronicle}=await import('../dist/first-person/chronicle.js');
const {createJournal}=await import('../dist/first-person/journal.js');

test('other players see complete, attributed conversations in an open journal, without private notes or choices',async t=>{
  const saveDir=mkdtempSync(join(tmpdir(),'guest-journal-'));
  const w=setupDom({saveDir,dist,width:1280,height:720});
  t.after(async()=>{await w.happyDOM.close();rmSync(saveDir,{recursive:true,force:true});});
  await w.titleArt;
  const $=q=>document.querySelector(q);
  $('#title').hidden=true;
  const hud=createHud(),draw=()=>{w.invalidateOverlay();hud.draw();};
  const journal=createJournal({},{clean:s=>s,paper(){},finish(){}});
  const pages=journal.join({markSurface(){}});
  const here={x:1076,y:2214,z:0,dungeon:0,map:0,day:2,hour:11,minute:20,sextant:1,radius:52,
    objects:[],ready:1,revision:1};
  const engine={
    _u7_fp_guest(){},
    ccall(name,type,args,[slot,detail]){
      assert.equal(name,'u7_fp_guest_state');
      if(detail){engine.fpGround=new Uint16Array(105**2);engine.fpSceneProps=[];}
      return JSON.stringify({...here,hero:{id:slot,guest:slot}});
    }
  };
  const history=createChronicle(engine,s=>s);
  history.choose(null,{name:'Private destination',x:800,y:1200});
  const names=['Briar','Aster','Juniper','Sage'];
  const players=names.map((name,slot)=>({slot,name,identity:'Private identifier'}));
  const guests=players.map(p=>worldGuest(p.slot));
  const sent=[];
  const host=worldHost(engine,packet=>{
    sent.push(packet.data);
    guests[packet.slot].receive(packet.data);
  },null,null,history);
  let now=0;
  const tick=()=>host.update(now+=200,here,{...here,cells:new Uint16Array(105**2)},false,'');
  function read(slot){
    const {talks}=guests[slot].read();
    for(const batch of talks)pages.receive(batch);
    return talks;
  }
  host.roster(players.slice(0,3));
  tick();
  engine.fpTranscriptContext(2);
  engine.fpStatement(74,'Rudyom','Take the west road.',2,11,20,1600,1214,0,0);
  engine.fpTranscriptContext(0);
  engine.fpStatement(1,'Iolo','Follow the stream.',2,11,21,1076,2214,0,0);
  tick();
  engine.fpReplyAccepted('Job');
  engine.fpConversationEnded();
  tick();
  assert.equal(read(1).length,3,'consume every received batch despite skipped renders');
  assert.deepEqual(pages.talks,history.talks);
  journal.open(here);
  draw();
  assert.equal(document.querySelectorAll('.journal-row').length,2);
  assert.match($('.journal-text').textContent,/Briar/);
  assert.match($('.journal-text').textContent,/Follow the stream/);
  $('.journal-row:last-child').click();
  assert.match($('.journal-head small').textContent,/Juniper/);
  engine.fpTranscriptContext(2);
  engine.fpReplyAccepted('Travel');
  engine.fpStatement(74,'Rudyom','Watch for the bridge.',2,11,22,1600,1214,0,0);
  engine.fpConversationEnded();
  tick();
  const [last]=read(1);
  pages.receive(last);
  draw();
  assert.deepEqual([...document.querySelectorAll('.journal-text p')].map(p=>p.textContent),
    ['Take the west road.','Travel','Watch for the bridge.']);
  assert.equal($('.journal-reply strong').textContent,'Juniper');
  const search=$('#journal input');
  search.value='juniper';
  search.dispatchEvent(new w.Event('input'));
  assert.equal(document.querySelectorAll('.journal-row').length,1);
  const menu={kind:'speech',serial:1,speaker:'Rudyom',text:'Redundant page',choosing:true,choices:[{text:'Unaccepted'}]};
  pages.observe({...here,prompt:menu},true);
  pages.reply(menu,{serial:1,choice:0});
  assert.deepEqual(pages.talks,history.talks,'only the game can add a reply');
  $('#journal [data-tab="2"]').click();
  $('#journal [data-cmd="add"]').click();
  $('#journal textarea').value='Private note';
  engine.fpTranscriptContext(1);
  engine.fpStatement(24,'Nystul','A different subject.',2,11,24,1000,1200,0,0);
  engine.fpConversationEnded();
  tick();
  read(1);
  assert.equal($('#journal textarea').value,'Private note');
  journal.interrupt();
  assert.equal(pages.notes[0].text,'Private note');
  assert.deepEqual(pages.talks,history.talks);
  assert.doesNotMatch(sent.join(''),/Private|Unaccepted|Redundant/);

  // Late join and reload both start with a fresh cursor. Interleaving
  // changes the transport order but never the order of lines in a talk.
  const saved=engine.fpWriteChronicle();
  host.roster(players);
  tick();
  pages.reset();
  read(3);
  assert.deepEqual(pages.talks,history.talks);
  engine.fpStatement(24,'Nystul','From a future that will be discarded.',2,12,0,1000,1200,0,0);
  tick();
  engine.fpReadChronicle(saved);
  here.revision++;
  tick();
  pages.reset();
  read(3);
  assert.deepEqual(pages.talks,history.talks);
  assert.equal(pages.talks.length,3);
  assert.equal(pages.talks[0].player,'Juniper');
  assert.equal(pages.talks[1].lines[1].speaker,'Briar');
});

test('large conversation histories are delivered in batches and idle frames send no journal payload',()=>{
  const engine={},history=createChronicle(engine,s=>s);
  const view={};
  for(let i=0;i<60;i++)engine.fpStatement(1,'Iolo','☼'.repeat(190)+i,0,0,0,100,200,0,0);
  engine.fpConversationEnded();
  const received=[];
  let batch,batches=0;
  while((batch=history.share(view))){
    assert.ok(new TextEncoder().encode(JSON.stringify(batch)).length<12288);
    batches++;
    assert.equal(batch.from,received.length);
    received.push(...batch.lines.map(line=>line.text));
  }
  assert.equal(history.share(view),undefined);
  assert.ok(batches>1);
  assert.deepEqual(received,history.talks[0].lines.map(line=>line.text));
});
