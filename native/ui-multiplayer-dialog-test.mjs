// node --test native/ui-multiplayer-dialog-test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {multiplayerDialog} from '../dist/first-person/multiplayer-dialog.js';
import {createChronicle} from '../dist/first-person/chronicle.js';
import {numberPrompt} from '../dist/first-person/panels.js';
import {inscriptionReader} from '../dist/first-person/signs.js';

async function setup(t){
  const saveDir=mkdtempSync(join(tmpdir(),'guest-talk-'));
  const w=setupDom({saveDir,dist:resolve(import.meta.dirname,'../dist'),width:1280,height:720});
  t.after(async()=>{await w.happyDOM.close();rmSync(saveDir,{recursive:true,force:true});});
  await w.titleArt;
  const $=id=>document.getElementById(id);
  let focus,owner=2;
  const messages=[],events=[];
  const engine={_u7_fp_guest_owner:()=>owner,
    _u7_fp_target:(id,dx,dy)=>{events.push(['target',id,dx,dy]);return id!==17;},
    _u7_fp_continue:()=>events.push('read'),_u7_fp_cancel_target:()=>events.push('cancel')};
  const host=multiplayerDialog({engine,dialogue:{lineId:12,face:5,line:'Who goes there?',choosing:true},
    key:code=>events.push(code),answer:(n,remote)=>events.push([n,remote])});
  host.roster([{slot:0,name:'Avatar'},{slot:2,name:'Alice'},{slot:3,name:'Colin'}]);
  const numbers=numberPrompt(code=>guest.number(code));
  const tablet=inscriptionReader(()=>guest.readDone());
  const reader={show(text,scroll,level,art){this.text=text;this.art=art;this.open=true;},dismiss(){this.open=false;}};
  const atlas={plate:()=>document.createElement('canvas')};
  const cloth={show(map,x,y,sextant){this.params=[map,x,y,sextant];this.open=true;},dismiss(){this.open=false;}};
  let selectionPack;
  const guest=multiplayerDialog({dialogue:{},numbers,reader,tablet,cloth,atlas:()=>atlas,send:p=>messages.push(p),
    openInventory(config){
      selectionPack=config;
      return {dismiss(){selectionPack=null;}};
    },
    options:'123456789abcdefghijklmnopqrstuvwxyz',release(){},highlight:i=>focus=i,
    aim:self=>[self?0:17,0,0],notice(){events.push('notice');}});
  const sync=()=>guest.receive(JSON.parse(JSON.stringify(host.snapshot())));
  const press=(code,key='')=>guest.key(new KeyboardEvent('keydown',{code,key,cancelable:true}));
  function ask(choices){
    $('speaker').textContent='Guard';
    $('line').textContent='Who goes there?';
    $('answers').replaceChildren(...choices.map((word,i)=>{
      const button=document.createElement('button');
      button.dataset.reply=i+1;
      button.append(document.createElement('kbd'),' ',word);
      return button;
    }));
    host.speech(1);
  }
  return {$,host,guest,numbers,tablet,reader,cloth,atlas,events,messages,engine,sync,ask,press,
    setOwner:slot=>owner=slot,selection:()=>focus,selectionPack:()=>selectionPack};
}

test('a guest can close their cloth map while someone else reads a book',async t=>{
  const {host,guest,cloth,atlas,setOwner,events,messages}=await setup(t);
  assert.ok(host.request({kind:'map',x:50,y:40,sextant:true,local:true}));
  assert.equal(host.owned,false);
  assert.equal(host.privateModal,false);
  assert.equal(host.snapshot(),null);
  guest.receive(host.snapshot(2));
  assert.deepEqual(cloth.params,[atlas,50,40,true]);
  setOwner(3);
  assert.ok(host.request({kind:'book',text:'A book.'}));
  const book=host.snapshot(3);
  guest.readDone();
  host.reply(2,messages.at(-1));
  guest.receive(host.snapshot(2));
  assert.equal(cloth.open,false);
  assert.equal(host.snapshot(),book);
  assert.deepEqual(events,[],'no global click when a personal chart closes');
  host.reply(3,{type:'reply',serial:book.serial});
  assert.deepEqual(events,['read']);
  host.finish();
  setOwner(2);
  host.request({kind:'map',x:50,y:40,sextant:true,local:true});
  host.roster([{slot:0},{slot:3}]);
  assert.equal(host.snapshot(2),null);
  assert.deepEqual(events,['read']);
});

test('overlapping conversations keep their own answers, portraits, transcripts and host controls',async t=>{
  const {host,engine,$,events}=await setup(t);
  const history=createChronicle(engine,text=>text);
  const calls=[];
  engine._u7_fp_talk_reply=(...args)=>{calls.push(args);return 1;};
  const enter=engine.fpTalkContext;
  engine.fpAnswers=['Host topic'];
  engine.fpQuestion='Host question';
  engine.fpPortraitFrame=7;
  $('speaker').textContent='Host speaker';
  const ask=(slot,npc,topic,reply)=>{
    enter(slot);
    assert.deepEqual(engine.fpAnswers,[]);
    engine.fpQuestion='Question '+npc;
    engine.fpPortraitFrame=npc;
    engine.fpAnswers=['hidden',topic];
    engine.fpStatement(npc,'Seller '+npc,engine.fpQuestion,1,12,0,1100,2200,0,0);
    host.guestTalk.face=npc;
    host.guestTalk.lineId++;
    host.request({kind:'speech',choices:[{text:topic,reply}],choosing:true});
    enter(-1);
    return {type:'reply',serial:host.snapshot(slot).serial,choice:0};
  };
  const first=ask(2,74,'Reagents',1);
  enter(0);
  engine.fpStatement(1,'Iolo','A question for the host.',1,12,0,1101,2200,0,0);
  enter(-1);
  const second=ask(3,24,'Job',0);
  assert.equal(host.owned,false);
  assert.deepEqual(engine.fpAnswers,['Host topic']);
  assert.equal(engine.fpQuestion,'Host question');
  assert.equal(engine.fpPortraitFrame,7);
  assert.equal($('speaker').textContent,'Host speaker');
  assert.equal(history.speaking.face,1);
  assert.equal(host.snapshot(1),null);
  host.reply(3,first);
  host.reply(2,second);
  host.reply(2,{...first,choice:1});
  assert.deepEqual(calls,[]);
  host.reply(3,second);
  host.reply(2,first);
  host.reply(2,first);
  assert.deepEqual(calls,[[3,32],[2,32]]);
  assert.deepEqual(events,[],'no SDL input or host button clicks');
  assert.equal(engine.fpReply,undefined);
  enter(2);
  assert.equal(engine.fpReply,1);
  assert.equal(engine.fpQuestion,'Question 74');
  assert.equal(engine.fpPortraitFrame,74);
  assert.equal(host.guestTalk.face,74);
  engine.fpReplyAccepted('Reagents');
  host.finish();
  engine.fpConversationEnded();
  engine.fpTalkDone(2);
  enter(-1);
  assert.equal(host.snapshot(2),null);
  assert.equal(host.snapshot(3).serial,second.serial);
  enter(3);
  assert.equal(engine.fpReply,0);
  assert.equal(engine.fpQuestion,'Question 24');
  assert.equal(history.speaking.face,24);
  engine.fpReplyAccepted('Job');
  enter(-1);
  engine.fpReplyAccepted('Host topic');
  assert.deepEqual(history.talks.map(t=>t.lines.map(l=>l.text)),[
    ['Question 74','Reagents'],['A question for the host.','Host topic'],['Question 24','Job']
  ]);
  enter(2);
  assert.equal(host.guestTalk.lineId,1,'the next spoken line will have a new voice id');
  assert.equal(engine.fpReply,undefined);
  assert.equal(engine.fpQuestion,undefined);
});

test('a shop, a quantity prompt and a disconnect are confined to their own conversation',async t=>{
  const {host,engine,events}=await setup(t);
  engine._u7_fp_talk_reply=(...args)=>{events.push(args);return 1;};
  const enter=engine.fpTalkContext;
  const offer=()=>({gold:6,avatarGold:6,offers:[{frame:4,owned:0,price:2,max:3}]});
  const local=engine.fpReagentShop=offer();
  enter(2);
  const shop=engine.fpReagentShop=offer();
  host.request({kind:'reagent',shop});
  enter(-1);
  enter(3);
  host.request({kind:'number',min:1,max:7,step:2,value:1});
  enter(-1);
  const order={type:'reply',serial:host.snapshot(2).serial,order:[{frame:4,quantity:3}]};
  const quantity={type:'reply',serial:host.snapshot(3).serial,value:5};
  host.reply(2,{...order,order:[{frame:4,quantity:4}]});
  host.reply(3,{...quantity,value:4});
  assert.deepEqual(events,[]);
  host.reply(2,order);
  host.reply(3,quantity);
  assert.deepEqual(events,[[2,32],[3,13]]);
  assert.equal(engine.fpReagentShop,local);
  assert.equal(local.order,undefined);
  assert.deepEqual(shop.order,order.order);
  host.roster([{slot:0},{slot:3}]);
  assert.equal(host.snapshot(2),null);
  enter(2);
  engine.fpTalkDone(2);
  enter(-1);
  host.roster([{slot:0},{slot:2},{slot:3}]);
  host.reply(2,order);
  enter(3);
  assert.equal(host.finishNumber(),5);
  enter(-1);
  assert.deepEqual(events,[[2,32],[3,13]]);
});

test('a guest reading and a cancelled host trade leave other conversations intact',()=>{
  const engine={_u7_fp_guest_owner:()=>2};
  const numbers={open:true,finish(){this.open=false;}};
  const host=multiplayerDialog({engine,numbers});
  host.roster([{slot:0},{slot:2},{slot:3}]);
  engine.fpTalkContext(3);
  host.request({kind:'speech',choices:[{reply:0,text:'Bye'}]});
  engine.fpTalkContext(-1);
  const other=host.snapshot(3);
  engine.fpAnswers=['Buy'];
  engine.fpReagentShop={};
  host.request({kind:'book',text:'Read me.'});
  assert.equal(host.privateModal,true);
  host.finish();
  assert.equal(host.privateModal,false);
  assert.equal(numbers.open,true);
  assert.deepEqual(engine.fpAnswers,['Buy']);
  engine.fpTalkContext(0);
  engine.fpTalkDone(0);
  engine.fpTalkContext(-1);
  assert.equal(numbers.open,false);
  assert.equal(engine.fpReagentShop,null);
  assert.deepEqual(engine.fpAnswers,[]);
  assert.equal(host.snapshot(3),other);
});

test('only the player speaking may answer the current page, once',async t=>{
  const {$,host,guest,events,messages,sync,ask,press,setOwner,selection}=await setup(t);
  const choices=['A friend','Goodbye','<b>Test</b>'];
  ask(choices);
  const {serial,slot}=host.snapshot();
  assert.equal(slot,2);
  assert.match($('speaker').textContent,/Alice/);
  sync();
  assert.equal($('line').textContent,'Who goes there?');
  assert.equal($('answers').children.length,3);
  assert.equal($('answers').querySelector('b'),null);
  assert.equal(selection(),1);
  press('ArrowDown');
  sync();
  assert.equal(selection(),2,'repeated snapshots keep the selection');
  press('Enter');
  $('answers').firstChild.click();
  assert.deepEqual(messages,[{type:'reply',serial,choice:2}]);
  const msg=messages[0];
  host.reply(3,msg);
  host.reply(2,{...msg,choice:-1});
  host.reply(2,{...msg,choice:3});
  host.reply(2,{...msg,choice:0.5});
  assert.deepEqual(events,[]);
  host.reply(2,msg);
  host.reply(2,msg);
  assert.deepEqual(events,[[2,true]]);
  host.finish();
  sync();
  assert.equal(guest.active,false);
  assert.ok($('speech').hidden);
  ask(choices);
  host.reply(2,msg);
  assert.equal(events.length,1,'an old reply must not carry into a new page');
  host.roster([{slot:0},{slot:3}]);
  assert.ok(!host.owned,'the host can finish a conversation after a disconnect');
  setOwner(0);
  ask(choices);
  assert.equal(host.snapshot(),null);
});

test('orders and quantities are restricted to the approved catalog and price',async t=>{
  const {$,host,engine,sync,numbers,events,messages}=await setup(t);
  const shop=engine.fpReagentShop={gold:12,avatarGold:12,
    offers:[{frame:1,owned:0,price:5,max:4},{frame:4,owned:1,price:6,max:3}]};
  host.request({kind:'reagent',seller:'Seller',shop});
  sync();
  const serial=host.snapshot().serial;
  const row={frame:1,quantity:1};
  for(const order of ['haggle',[row,row],[{...row,quantity:3}],[{...row,frame:7}],[{...row,quantity:-1}]]){
    host.reply(2,{type:'reply',serial,order});
  }
  assert.equal(shop.order,undefined);
  const field=$('reagentShop').querySelector('input');
  field.value='2';
  field.dispatchEvent(new Event('input'));
  $('reagentShop').querySelector('footer button:last-child').click();
  host.reply(2,messages[0]);
  assert.deepEqual(shop.order,[{frame:1,quantity:2}]);
  assert.deepEqual(events,[32]);
  host.finish();
  sync();
  host.request({kind:'number',min:1,max:8,step:2,value:1,question:'How many?'});
  sync();
  assert.ok(numbers.open);
  for(const value of [2,10,-1,'3'])host.reply(2,{type:'reply',serial:host.snapshot().serial,value});
  assert.deepEqual(events,[32]);
  $('amount').value='3';
  $('amount').form.querySelector('[type=submit]').click();
  host.reply(2,messages.at(-1));
  assert.deepEqual(events,[32,13]);
  assert.equal(host.finishNumber(),3);
  assert.ok(!numbers.open);
});

test('book, sign and target waits finish through the owning guest',async t=>{
  const {$,host,guest,tablet,reader,cloth,atlas,events,messages,sync}=await setup(t);
  const book={kind:'book',text:'A book.',level:0,scroll:false};
  const pages=[];
  host.request(book,last=>pages.push(last));
  sync();
  assert.equal(reader.text,'A book.');
  guest.readDone();
  host.reply(2,messages.at(-1));
  host.finish();
  host.request(book,last=>pages.push(last));
  sync();
  reader.art.onLastPage();
  guest.readDone();
  host.reply(2,messages.at(-1));
  host.finish();
  assert.deepEqual(pages,[false,true],'only reading the last page should grant the final clue');
  host.request({kind:'sign',content:{material:'oak',lines:['Britain']}});
  sync();
  assert.ok(tablet.open&&!reader.open);
  $('inscription').click();
  host.reply(2,messages.at(-1));
  host.finish();
  assert.deepEqual(events,['read','read','read']);
  host.request({kind:'map',x:50,y:40,sextant:true});
  sync();
  assert.deepEqual(cloth.params,[atlas,50,40,true]);
  guest.readDone();
  host.reply(2,messages.at(-1));
  assert.equal(events.at(-1),'read');
  host.finish();
  host.request({kind:'target'});
  sync();
  assert.ok(guest.targeting&&!tablet.open&&!cloth.open);
  guest.advance();
  host.reply(2,messages.at(-1));
  sync();
  assert.equal(events.at(-1),'notice','invalid target lets the guest retry');
  guest.advance(true);
  host.reply(2,messages.at(-1));
  assert.deepEqual(events.at(-1),['target',0,0,0]);
  host.finish();
  host.request({kind:'target'});
  host.roster([]);
  assert.equal(events.at(-1),'cancel');
});

test('a guest can aim at a carried item without leaving the targeting prompt',async t=>{
  const {host,guest,engine,events,press,sync,messages,selectionPack}=await setup(t);
  engine.ccall=(name,type,args,values)=>{
    assert.equal(name,'u7_fp_guest_pack');
    assert.deepEqual(values,[2]);
    return '{"items":[{"id":21}]}';
  };
  host.request({kind:'target'});
  sync();
  press('KeyI');
  assert.ok(selectionPack().targeting);
  assert.ok(!guest.targeting);
  selectionPack().close();
  assert.ok(guest.targeting);
  assert.equal(messages.length,0);
  press('KeyI');
  selectionPack().action('target',selectionPack().snapshot().items[0].id);
  assert.ok(!selectionPack());
  host.reply(2,messages[0]);
  assert.deepEqual(events,[['target',21,0,0]]);
});

test('Mark and Recall offer only eligible stones carried by the caster',async t=>{
  const {host,guest,engine,events,messages,sync,press}=await setup(t);
  const stone={shape:330,id:41,frame:1};
  const marked={...stone,id:42,frame:3,destination:{x:1100,y:2200,z:0,map:0}};
  const items=[{shape:644,id:40},{contents:[marked,stone]},{locked:true,contents:[{...stone,id:43}]}];
  engine.ccall=(method,ret,args,values)=>{
    assert.equal(method,'u7_fp_guest_pack');
    assert.deepEqual(values,[2]);
    return JSON.stringify({items});
  };
  host.request({kind:'target',spell:34});
  sync();
  assert.equal(guest.targeting,false,'the world reticle stays inactive during the picker');
  assert.deepEqual(host.snapshot().stones.map(o=>o.id),[41,42]);
  assert.equal(document.querySelectorAll('.stone-row').length,2);
  host.reply(2,{type:'reply',serial:host.snapshot().serial,target:[43,0,0]});
  assert.equal(events.length,0);
  press('KeyE','e');
  host.reply(2,messages.at(-1));
  assert.deepEqual(events,[['target',41,0,0]]);
  host.finish();
  host.request({kind:'target',spell:36});
  sync();
  assert.deepEqual(host.snapshot().stones.map(o=>o.id),[42]);
  assert.equal(document.querySelectorAll('.stone-row').length,1);
  press('Escape','Escape');
  host.reply(2,messages.at(-1));
  assert.equal(events.at(-1),'cancel');
  host.finish();
  items.length=0;
  host.request({kind:'target',spell:34});
  sync();
  host.reply(2,messages.at(-1));
  assert.deepEqual(events.slice(-2),['notice','cancel'],'missing stones release the suspended spell');
});
