// Exercise the game's real dialogs and pointer handlers with synthetic
// items. The separate DirectX integration test covers model rendering.
import {before,after,test} from 'node:test';
import {registerModules} from './modules.mjs';
import {setupDom} from './dom.mjs';
import {paintPack,packBounds} from './ui-pack.mjs';
import {inputBridge,modal} from './ui-input.mjs';
import {createCanvas} from '@napi-rs/canvas';
import assert from 'node:assert/strict';
import {join,resolve} from 'node:path';
import {mkdtempSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';

const dist=resolve(import.meta.dirname,'../dist');
registerModules(dist);
const {openInventory}=await import('../dist/first-person/inventory.js');
const {createShortcuts}=await import('../dist/first-person/shortcuts.js');
const {openLoot}=await import('../dist/first-person/loot.js');
const {openPlaque}=await import('../dist/first-person/plaque.js');
const find=selector=>modal().querySelector(selector);
const item=(id,name,slot=-1)=>({id,shape:1,frame:0,name,slot,quantity:id===2?2:1,weight:1,movable:true});
function pack(count=24){
  const items=Array.from({length:count},(_,i)=>item(i+1,['Cloth map','Lockpicks','Torch','Cup','Bottle'][i]||'Coin'));
  items.push(item(200,'Dagger',3));
  const party=['Avatar','Iolo','Spark','Shamino','Jaana'].map((name,id)=>({id,name,weight:120,capacity:36}));
  return {name:'Avatar',id:0,shape:721,armour:3,health:12,maxHealth:18,mana:11,maxMana:10,level:5,weight:120,capacity:36,
    strength:18,combat:14,dexterity:18,experience:1299,intelligence:18,training:9,items,party};
}
function harness(){
  const controls=[];
  const input=inputBridge((x,y)=>{
    for(const {el,top,bottom} of controls){
      const r=el.nativeRect;
      if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom&&y>=top&&y<=bottom)return el;
    }
  },()=>{},()=>{});
  function hit(el,x,y,w,h,top=0,bottom=innerHeight){
    for(const n of [x,y,w,h])assert.ok(Number.isFinite(n),'non-finite '+el.outerHTML.slice(0,99));
    el.nativeRect=new DOMRect(x,y,w,h);
    controls.unshift({el,top,bottom});
  }
  function paint(W=1280,H=760){
    const canvas=createCanvas(W,H);
    controls.length=0;
    window.happyDOM.setViewport({width:W,height:H});
    paintPack({dialog:modal(),W,H,g:canvas.getContext('2d'),input,hit});
    return canvas;
  }
  function click(el,options={}){
    const r=el.nativeRect;
    assert.ok(r&&r.width&&r.height,'missing hit area');
    for(const type of ['mousedown','mouseup'])input.event({type,x:r.left+r.width/2,y:r.top+r.height/2,button:0,...options});
  }
  return {paint,click,input};
}

let profile;
before(async()=>{
  profile=mkdtempSync(join(tmpdir(),'native-inventory-'));
  const w=setupDom({dist,saveDir:profile,width:1280,height:760});
  // The CPU fixture does not render 3D item previews.
  globalThis.requestAnimationFrame=()=>1;
  globalThis.cancelAnimationFrame=()=>{};
  await w.titleArt;
});
after(()=>{
  window.happyDOM.close();
  rmdirSync(profile);
});

function inventoryFixture(t,count){
  const snapshot=()=>pack(count),host=document.getElementById('hud');
  const shortcuts=createShortcuts({},host,snapshot);
  const inventory=openInventory({snapshot,shortcuts,action(){},close(){}});
  t.after(()=>inventory.dismiss());
  return {...harness(),shortcuts};
}
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<2,actual+' should be near '+expected);

test('Desktop inventory matches fitting.css, including range selection, quick slots and expanded framing',t=>{
  const {paint,click,shortcuts}=inventoryFixture(t);
  paint();
  const cells=[...modal().querySelectorAll('.inv-grid .inv-slot')];
  // Original 1280 × 760 browser layout. The ninth tile starts a new row.
  near(modal().nativeRect.left,41);near(modal().nativeRect.top,23);
  near(cells[0].nativeRect.left,532);near(cells[0].nativeRect.top,206);
  near(cells[8].nativeRect.left,532);near(cells[8].nativeRect.top,257);
  const portrait=find('.fit-stage canvas'),bounds=packBounds(portrait,1280,760);
  near(bounds.width,331);
  assert.equal(portrait.nativeRect.width,bounds.width);
  const quick=find('.quick-editor [data-quick="1"]');
  near(quick.nativeRect.top,608);
  click(quick);paint();
  assert.equal(shortcuts.get(0).name,'Cloth map');
  click(quick,{button:2});paint();
  assert.equal(shortcuts.get(0),null);
  click(cells[0]);click(cells[4],{shiftKey:true});paint();
  assert.equal(find('.inv-details h3').textContent,'5 selected');
  near(find('.inv-actions .inv-give').nativeRect.left,1019);
  click(find('.fit-open'));paint();
  assert.ok(modal().matches('.fit-full'));
  near(modal().nativeRect.top,19);
  near(portrait.nativeRect.width,590);
  near(portrait.nativeRect.top,81);
  click(find('.fit-portrait'));paint();
  assert.equal(find('.fit-portrait').getAttribute('aria-pressed'),'true');
  click(find('.inv-close'));paint();
  assert.ok(modal().matches('.inventory'));
  assert.equal(find('.inv-details h3').textContent,'5 selected');
});

test('Compact layout wraps party tabs, has no hidden 3D hit target and scrolls to focused cells',t=>{
  const {paint,click}=inventoryFixture(t,100);
  paint(800,520);
  const cells=[...modal().querySelectorAll('.inv-grid .inv-slot')];
  near(modal().nativeRect.left,12);
  near(cells[0].nativeRect.left,250);near(cells[0].nativeRect.top,193);
  assert.equal(find('.fit-stage canvas').nativeRect.width,0);
  cells.at(-1).focus();paint(800,520);
  const grid=find('.inv-grid');
  assert.ok(grid.scrollTop>0);
  assert.ok(cells.at(-1).nativeRect.bottom<=grid.nativeRect.bottom+1);
  click(cells.at(-1));
  assert.equal(cells.at(-1).getAttribute('aria-pressed'),'true');
  click(find('.fit-open'));paint(800,520);
  assert.ok(find('.fit-stage canvas').nativeRect.height>200);
  click(find('.inv-close'));paint(800,520);
  assert.equal(find('.fit-stage canvas').nativeRect.width,0);
});

test('Loot has separate source and pack controls with working transfer buttons',t=>{
  const {paint,click}=harness();
  const state={...pack(12),loot:{...item(555,'Chest'),items:[item(560,'Torch'),item(561,'Cup'),item(562,'Key')]}};
  const calls=[];
  const loot=openLoot({snapshot:()=>state,action:(...args)=>calls.push(args),close(){}});
  t.after(()=>loot.dismiss());
  paint();
  assert.equal(find('.loot-player').hidden,true);
  near(find('.loot-source').nativeRect.width,432);
  click(find('.loot-toggle'));paint();
  assert.equal(find('.loot-player').hidden,false);
  const left=find('.loot-source'),right=find('.loot-player');
  near(right.nativeRect.left-left.nativeRect.right,14);
  click(find('.loot-source [data-action="take"]'));
  assert.deepEqual(calls[0].slice(0,2),['take',560]);
});

test('Plaque inventory preserves the verse and uses the real placement action',t=>{
  const {paint,click}=harness();
  const calls=[];
  const state=pack(10);
  state.party=state.party.slice(0,1);
  const dialog=openPlaque({plaque:{sign:{text:'A clue to the next step'}},snapshot:()=>state,
    close(){},place:(item,commit)=>{if(commit)calls.push(item.id);return true;}});
  t.after(()=>dialog.dismiss());
  paint();
  const tile=find('.inv-grid button');
  assert.ok(tile.nativeRect.top>find('.plaque-verse').nativeRect.bottom);
  assert.ok(find('.plaque-place').disabled);
  click(tile);paint();click(find('.plaque-place'));
  assert.equal(calls.length,1);
});
