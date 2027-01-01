// node --test native/ui-multiplayer-dialog-test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {multiplayerDialog} from '../dist/first-person/multiplayer-dialog.js';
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
