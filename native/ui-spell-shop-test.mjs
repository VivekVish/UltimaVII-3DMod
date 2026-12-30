import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {createHud} from './hud.mjs';
import {openSpellShop,openReagentShop} from '../dist/first-person/spell-shop.js';

const profile=mkdtempSync(join(tmpdir(),'dx12-spell-shop-'));
const find=selector=>document.querySelector('.magic-shop '+selector);
const spell=id=>find('[data-spell="'+id+'"]');
const offers=Array.from({length:32},(_,i)=>({id:8+8*Math.floor(i/4)+i%4,price:30,owned:i%4===0}));
let hud;
before(async()=>{
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir:profile,width:1280,height:720});
  await w.titleArt;
  document.getElementById('title').hidden=true;
  hud=createHud();
});
after(async()=>{
  await window.happyDOM.close();
  rmdirSync(profile);
});
function open(t,options={},create=openSpellShop){
  hud.event({type:'resize',width:1280,height:720});
  const orders=[];
  const shop=create({seller:'Test',offers,gold:70,avatarGold:40,submit:order=>orders.push(order),...options});
  window.addEventListener('keydown',shop.key,true);
  t.after(()=>{
    window.removeEventListener('keydown',shop.key,true);
    shop.dismiss();
  });
  hud.draw();
  return orders;
}
function click(el){
  assert.ok(hud.reachable(el),el.textContent);
  const r=el.nativeRect;
  for(const type of ['mousedown','mouseup'])
    hud.event({type,x:r.left+r.width/2,y:r.top+r.height/2,button:0});
  hud.draw();
}
function press(code,key=code){
  for(const type of ['keydown','keyup'])hud.event({type,code,key});
  hud.draw();
}
function captureText(t){
  window.invalidateOverlay();
  const g=hud.draw().getContext('2d'),draw=g.fillText,ink=new Map();
  g.fillText=function(text,...args){ink.set(text,this.fillStyle);draw.call(this,text,...args);};
  t.after(()=>{g.fillText=draw;});
  return ink;
}

test('native shop shows the full catalog at 720p and paints live totals on each click',t=>{
  const orders=open(t);
  const buy=find('footer button:last-child');
  assert.ok(offers.every(o=>hud.reachable(spell(o.id))));
  assert.ok(spell(8).nativeRect.bottom<=spell(9).nativeRect.top+.01);
  assert.ok(spell(9).nativeRect.right<spell(17).nativeRect.left);
  const ink=captureText(t);
  click(spell(8));
  assert.ok(buy.disabled);
  assert.equal(ink.get('Create Food'),ink.get('Owned'));
  assert.notEqual(ink.get('Create Food'),ink.get('Cure'));
  click(spell(9));
  click(spell(67));
  assert.ok(ink.has('2 selected · 60 gold')&&ink.has('Avatar · 40 gold · 0 left')&&ink.has('Party · 70 gold · 10 left'));
  assert.ok(ink.has('✓'));
  click(spell(17));
  assert.ok(ink.has('Party · 70 gold · 20 short'));
  assert.ok(buy.disabled);
  click(buy);
  assert.deepEqual(orders,[]);
  click(spell(17));
  click(buy);
  assert.deepEqual(orders,[[9,67]]);
});

test('only the stock scrolls in small windows and keyboard focus follows the visible circle',t=>{
  const orders=open(t);
  const stock=find('.spell-stock'),cancel=find('footer button'),buy=find('footer button:last-child');
  for(const [width,height] of [[3840,2160],[800,450],[320,480],[640,360]]){
    hud.event({type:'resize',width,height});
    hud.draw();
    assert.ok(hud.reachable(cancel)&&hud.reachable(buy));
    assert.ok(stock.nativeRect.bottom<buy.nativeRect.top&&buy.nativeRect.bottom<=innerHeight);
  }
  const {left,top}=stock.nativeRect,footer=buy.nativeRect.top;
  assert.ok(!hud.reachable(spell(67)));
  press('PageDown');
  assert.ok(stock.scrollTop>0);
  hud.event({type:'wheel',x:left+10,y:top+10,deltaY:2000});
  hud.draw();
  assert.ok(!hud.reachable(spell(9))&&hud.reachable(spell(67)));
  assert.equal(buy.nativeRect.top,footer);
  click(spell(67));
  press('Home');
  assert.ok(document.activeElement===spell(9)&&hud.reachable(spell(9)));
  press('ArrowLeft');
  assert.ok(document.activeElement===spell(65)&&hud.reachable(spell(65)));
  press('Space');
  assert.equal(spell(65).getAttribute('aria-pressed'),'true');
  press('Escape');
  assert.deepEqual(orders,[[]]);
  assert.equal(hud.menu(),false);
});

test('a six-circle vendor fills two equal rows and leaves Cancel reachable with all spells owned',t=>{
  const orders=open(t,{offers:offers.slice(0,24).map(o=>({...o,owned:true}))});
  assert.equal(spell(8).nativeRect.top,spell(24).nativeRect.top);
  assert.equal(spell(8).nativeRect.left,spell(32).nativeRect.left);
  assert.ok(spell(32).nativeRect.top>spell(11).nativeRect.bottom);
  assert.ok(hud.reachable(spell(51)));
  press('Enter');
  assert.deepEqual(orders,[[]]);
});

const reagents=[0,1,3,6,7].map((frame,i)=>({frame,price:3+i,owned:25+i,max:20}));
const ingredient=(frame,selector)=>find('[data-frame="'+frame+'"] '+selector);
const quantity=frame=>ingredient(frame,'input');

test('native reagent rows show inventory, unit and line prices, and update the shared bill',t=>{
  const orders=open(t,{offers:reagents},openReagentShop),ink=captureText(t);
  const buy=find('footer button:last-child');
  assert.ok(reagents.every(r=>hud.reachable(quantity(r.frame))));
  assert.ok(buy.disabled);
  click(ingredient(7,'button:last-child'));
  click(ingredient(7,'button:last-child'));
  click(ingredient(7,'button:first-child'));
  assert.equal(quantity(7).value,'1');
  click(quantity(0));
  press('Digit1','1');
  press('Digit2','2');
  for(const text of ['Black pearl','In party','25','3 gold','12','36 gold','Sulfurous ash','29','7 gold',
    '13 selected · 43 gold','Avatar · 40 gold · 0 left','Party · 70 gold · 27 left'])assert.ok(ink.has(text),text);
  press('Tab');
  assert.ok(document.activeElement===quantity(1));
  press('Digit8','8');
  assert.ok(ink.has('Party · 70 gold · 5 short')&&buy.disabled);
  click(buy);
  assert.deepEqual(orders,[]);
  press('ArrowDown');
  press('ArrowDown');
  press('ArrowUp');
  assert.equal(quantity(1).value,'7');
  press('Digit2','2');
  press('Digit1','1');
  assert.ok(ink.has('0–20')&&buy.disabled);
  press('Backspace');
  assert.equal(quantity(1).value,'2');
  press('Enter');
  assert.ok(document.activeElement===buy&&!buy.disabled);
  assert.deepEqual(orders,[]);
  press('Enter');
  assert.deepEqual(orders,[[{frame:0,quantity:12},{frame:1,quantity:2},{frame:7,quantity:1}]]);
});

test('native reagent quantity fields follow focus while the bill and haggling stay visible',t=>{
  const orders=open(t,{offers:reagents,canHaggle:true},openReagentShop);
  const haggle=find('.reagent-haggle'),buy=find('footer button:last-child'),stock=find('.reagent-stock');
  window.ultimaSetUIScale(1.25);
  t.after(()=>window.ultimaSetUIScale(1));
  for(const [width,height] of [[3840,2160],[800,450],[640,360],[320,480]]){
    hud.event({type:'resize',width,height});
    hud.draw();
    assert.ok(hud.reachable(haggle)&&hud.reachable(buy));
    assert.ok(stock.nativeRect.bottom<haggle.nativeRect.top&&buy.nativeRect.bottom<=innerHeight);
    if(width>=800)assert.ok(reagents.every(r=>hud.reachable(quantity(r.frame))));
  }
  assert.ok(!hud.reachable(quantity(7)));
  const footer=buy.nativeRect.top,ink=captureText(t);
  for(const {frame} of reagents.slice(1)){
    press('Tab');
    assert.ok(document.activeElement===quantity(frame)&&hud.reachable(quantity(frame)));
  }
  assert.ok(stock.scrollTop>0&&!hud.reachable(quantity(0)));
  assert.ok(ink.has('In party · 29')&&ink.has('7 gold each'));
  assert.equal(buy.nativeRect.top,footer);
  click(ingredient(7,'button:last-child'));
  assert.ok(haggle.disabled&&!buy.disabled);
  click(ingredient(7,'button:first-child'));
  click(haggle);
  assert.deepEqual(orders,['haggle']);
  assert.equal(hud.menu(),false);
});
