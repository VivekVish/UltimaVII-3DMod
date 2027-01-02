// Drive the game's real party actions in a disposable native UI profile.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import Module from 'node:module';
import {createCanvas} from '@napi-rs/canvas';
import {setupDom} from './dom.mjs';
import {registerModules} from './modules.mjs';
import {inputBridge} from './ui-input.mjs';
import {paintCompany,paintCompanyHud} from './ui-company.mjs';
import {createHud} from './hud.mjs';

const find=selector=>document.querySelector(selector);
const companion=(name,id,hp=18)=>({name,id,hp,maxHp:18,food:17,near:true});
const state={hour:22,minute:10,day:0,map:0,x:1200,y:1700,
  companions:[companion('Avatar',0),companion('Iolo',1,9),companion('Spark',2,2)]};
const sample=(id,shape,frame=0)=>({id,shape,frame,name:shape===638?'Helmet':'Ration',
  width:2,height:2,pixels:'00000000',quantity:id===1?2:1});
let input,party,hits,profile,choice,items=[],stop=0;
before(async()=>{
  registerModules(resolve(import.meta.dirname,'../dist'));
  // Use the palette and sprite path for CPU tests. Bun already falls
  // back to sprites without a native device and lacks Node's import hook.
  const hook=Module.registerHooks?.({load(url,context,next){
    if(url.endsWith('/first-person/inventory-art.js'))return {format:'module',shortCircuit:true,
      source:'export const thumbnail=()=>null,modeled=()=>false,inspectModel=()=>null,renderPortrait=()=>{};'};
    return next(url,context);
  }});
  const {createParty}=await import('../dist/first-person/party.js');
  hook?.deregister();
  profile=mkdtempSync(join(tmpdir(),'dx12-company-'));
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir:profile,width:1360,height:800});
  await w.titleArt;
  party=createParty({
    open:()=>{choice='open';},finish:()=>{},snapshot:id=>id?null:{items,palette:[240,60,45]},
    feed:(food,person)=>choice=['feed',food,person],
    status:id=>({id,book:true,level:8,mana:5,ready:true,learned:true,cost:3,mask:0}),
    treat:(person,id)=>choice=['treat',person.name,id],
    fitParty:id=>choice=['equip',id],
    followers:live=>live.players,
    transfer:(member,player)=>choice=['transfer',member.id,player.slot,player.id],
    wait:n=>{if(n>0)choice=['wait',n];return stop;}
  });
  window.addEventListener('keydown',party.key);
  input=inputBridge((x,y)=>hits.findLast(({el,low,high})=>{
    const r=el.nativeRect;
    return x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom&&y>=low&&y<high;
  })?.el,()=>{},()=>{});
});
after(()=>{
  window.happyDOM.close();
  rmSync(profile,{recursive:true,force:true});
});

function paint(){
  const W=innerWidth,H=innerHeight,dialog=find('#company');
  const g=createCanvas(W,H).getContext('2d');
  g.textBaseline='middle';
  hits=[];
  const ui={W,H,g,dialog,input,scrollY:0,hit(el,x,y,w,h,low=0,high=H){
    assert.ok([x,y,w,h].every(Number.isFinite)&&w>0&&h>0,'Bad area for '+el.className);
    el.nativeRect=new DOMRect(x,y,w,h);
    hits.push({el,low,high});
  }};
  if(dialog.open)paintCompany(ui);
  else paintCompanyHud(ui);
  return g;
}
function click(el,u=.5){
  const r=el.nativeRect;
  assert.ok(hits.some(hit=>hit.el===el),'Missing hit area '+el.className);
  for(const type of ['mousedown','mouseup']){
    input.event({type,x:r.x+r.width*u,y:r.y+r.height/2,button:0,buttons:+(type==='mousedown')});
  }
  return paint();
}
function show(s=state){
  party.show(s,'Minoc');
  return paint();
}

test('party selection, sprite stacks, feeding, treatment and headgear use real handlers',()=>{
  items=[sample(1,377),sample(2,638)];
  show();
  const member=find('.company-members').children[1];
  assert.ok(member.nativeRect.right<find('#company-hours').nativeRect.left);
  const g=click(member);
  assert.equal(find('.supply-heading h3').textContent,'Feed Iolo');
  const food=find('.company-supplies button'),r=food.nativeRect;
  assert.equal(find('.company-count').textContent,'×2');
  assert.deepEqual([...g.getImageData(r.x+23,r.y+23,1,1).data],[240,60,45,255]);
  click(food);
  assert.deepEqual(choice,['feed',1,1]);
  show();
  input.event({type:'keydown',key:'2',code:'Digit2'});
  paint();click(find('.company-care button'));
  assert.deepEqual(choice,['treat','Iolo',25]);
  show();click(find('.company-helmets button'));
  assert.deepEqual(choice,['equip',2]);
});

test('a distant companion in spell range can be cured and healed without sharing supplies',()=>{
  items=[sample(1,377)];
  const iolo={...state.companions[1],poisoned:true,near:false,dx:23,dy:0};
  const showIolo=person=>{
    show({...state,companions:[state.companions[0],person]});
    click(find('.company-members').children[1]);
  };
  showIolo(iolo);
  assert.equal(find('.company-care button'),null);
  showIolo({...iolo,spellReach:1});
  assert.equal(find('.company-supplies button'),null);
  assert.ok(find('button[aria-label="Cure Iolo"]'));
  click(find('button[aria-label="Heal Iolo"]'));
  assert.deepEqual(choice,['treat','Iolo',25]);
});

test('rest slider advances across midnight, blocked waiting cannot start and party HUD remains clickable',()=>{
  items=[];
  show();
  const hours=find('#company-hours');
  click(hours,.99);
  assert.equal(find('.company-dial output').textContent,'10:10');
  assert.equal(find('.company-dial span').textContent,'Tomorrow');
  click(find('.company-time .gold'));
  assert.deepEqual(choice,['wait',12]);
  party.tick({...state,waitHours:2});
  assert.equal(find('.time-lapse').hidden,false);
  assert.ok(paint().getImageData(680,260,1,1).data[3]>0);
  party.stop();
  stop=2;
  show();
  assert.equal(hours.disabled,true);
  click(find('.company-time .gold'));
  assert.equal(find('#company').open,true);
  click(find('#company header button'));
  party.update(state,false);
  paint();click(find('.company-key'));
  assert.equal(choice,'open');
  stop=0;
});

test('co-op sleep uses the host clock, without giving guests access to party supplies',()=>{
  items=[sample(1,377),sample(2,638)];
  const live={...state,hp:12,maxHp:18,food:20,companions:[state.companions[0]]};
  party.show(live,'Trinsic',{visitor:true,shared:true,bed:12});
  paint();
  assert.equal(find('.company-members').children.length,1);
  assert.equal(find('.company-supplies button'),null);
  assert.ok(find('.company-helmets').hidden);
  assert.equal(find('#company-hours').value,'8');
  assert.equal(find('.company-time .gold').textContent,'Sleep together');
  click(find('.company-time .gold'));
  assert.deepEqual(choice,['wait',8]);
  assert.ok(!party.advancing,'guest waits for confirmation');
  party.tick({...live,waitHours:8},true);
  assert.ok(party.advancing);
  assert.match(find('.time-lapse').textContent,/Sleeping/);
  assert.match(party.tick({...live,waitHours:0,waitReason:3},true),/Enemies/);
  assert.ok(!party.advancing);
  stop=10;
  party.show(live,'Trinsic',{shared:true});
  assert.ok(find('#company-hours').disabled);
  assert.match(find('.company-time p').textContent,/conversations/);
  party.close();
  stop=0;
});

const nearby=(slot,name)=>({slot,name,id:40+slot,map:0,x:state.x-8,y:state.y,z:0});
const partyState=()=>({...state,z:0,players:[nearby(1,'Mira'),nearby(2,'Sage'),nearby(3,'Finn')],
  companions:state.companions.map(p=>({...p,transferNear:+!!p.id}))});

test('K sends only the chosen companion to the selected player, including successive handoffs',()=>{
  const live=partyState();
  items=[];
  for(const [key,name,player,id] of [['Digit3','Spark',2,2],['Digit2','Iolo',1,1]]){
    party.show(live,'Trinsic',{shared:true});
    assert.equal(find('.company-follow button'),null);
    input.event({type:'keydown',key,code:key});
    paint();
    const targets=find('.company-follow').querySelectorAll('button');
    assert.equal(targets.length,3);
    const target=targets[player-1];
    assert.equal(target.getAttribute('aria-label'),'Send '+name+' with P'+(player+1)+' · '+live.players[player-1].name);
    click(target);
    assert.equal(party.open,false);
    assert.deepEqual(choice,['transfer',id,player,40+player]);
    live.companions=live.companions.filter(p=>p.id!==id);
  }
});

test('a guest can return one follower without gaining inventory or spell access',()=>{
  items=[sample(1,377),sample(2,638)];
  const live={...partyState(),hp:13,maxHp:18,food:18,players:[nearby(0,'Rowan')]};
  const self=live.companions[0];
  party.show({...live,companions:[self]},'Trinsic',{visitor:true,shared:true,bed:51});
  party.tick(live,true);
  paint();
  assert.equal(find('#company-hours').value,'8');
  assert.equal(find('.company-members').children.length,3);
  click(find('.company-members').children[1]);
  assert.equal(find('.company-care button,.company-supplies button'),null);
  assert.ok(find('.company-helmets').hidden);
  const target=find('.company-follow button');
  assert.equal(target.textContent,'Host · Rowan');
  party.tick({...live,players:[{...live.players[0],x:live.x+3}]},true);
  assert.equal(find('.company-follow button'),target,'moving in range keeps click and keyboard focus');
  click(target);
  assert.deepEqual(choice,['transfer',1,0,40]);
});

test('a transfer requires nearby players and companion, and never follows a reused seat',()=>{
  const live=partyState(),mira=live.players[0];
  choice=null;
  party.show(live,'Trinsic',{shared:true});
  paint();
  click(find('.company-members').children[1]);
  const stale=find('.company-follow button');
  for(const change of [{x:live.x+9},{y:live.y+1},{map:1},{z:5},{aboard:1}]){
    party.tick({...live,players:[{...mira,...change}]},true);
    assert.equal(find('.company-follow button'),null);
  }
  for(const changed of [{ship:{}},{combat:1},{companions:live.companions.map(p=>({...p,transferNear:0}))}]){
    party.tick({...live,...changed},true);
    assert.equal(find('.company-follow button'),null);
  }
  party.tick({...live,y:0,x:1,players:[{...mira,id:99,x:3071,y:0}]},true);
  assert.equal(find('.company-follow button').textContent,'P2 · Mira');
  stale.click();
  assert.equal(choice,null);
  party.tick({...live,companions:[live.companions[0]]},true);
  assert.equal(find('.company-follow button'),null);
  party.close();
});

test('keyboard selection reveals the last traveller and supplies scroll independently',()=>{
  input.event({type:'resize',width:920,height:540});
  const companions=Array.from({length:8},(_,i)=>companion('Member '+i,i,4));
  items=Array.from({length:24},(_,i)=>sample(i+1,377,i));
  show({...state,companions});
  const members=find('.company-members'),food=find('.company-supplies');
  input.event({type:'keydown',key:'8',code:'Digit8'});
  paint();
  assert.ok(members.scrollTop>0);
  assert.ok(members.lastElementChild.nativeRect.bottom<=members.nativeRect.bottom+.1);
  const top=members.scrollTop;
  const hud=createHud();
  hud.draw();
  hud.event({type:'wheel',x:food.nativeRect.left+6,y:food.nativeRect.top+8,deltaY:120});
  paint();
  assert.ok(food.scrollTop>0);
  assert.equal(members.scrollTop,top);
  input.event({type:'resize',width:390,height:844});
  paint();
  assert.ok(find('#company-hours').nativeRect.top>members.nativeRect.bottom);
  click(find('#company header button'));
});

test('Wait and Equip party are reachable below the roster in a short window',()=>{
  input.event({type:'resize',width:640,height:480});
  items=[sample(1,377),sample(2,638)];
  show();
  const hud=createHud(),sheet=find('#company section');
  hud.draw();
  const equip=find('.company-helmets button'),r=sheet.nativeRect;
  assert.ok(equip.nativeRect.bottom>r.bottom);
  assert.ok(sheet.nativeThumb>0);
  hud.event({type:'wheel',x:r.right-12,y:r.top+8,deltaY:999});
  hud.draw();
  assert.equal(sheet.scrollTop,sheet.nativeScrollMax);
  assert.ok(find('#company-hours').nativeRect.top>=r.top);
  assert.ok(find('.company-time .gold').nativeRect.bottom<=r.bottom);
  const b=equip.nativeRect;
  assert.ok(b.top>=r.top&&b.bottom<=r.bottom);
  for(const type of ['mousedown','mouseup'])hud.event({type,x:b.x+b.width/2,y:b.y+b.height/2,button:0});
  assert.deepEqual(choice,['equip',2]);
  assert.equal(find('#company').open,false);
});
