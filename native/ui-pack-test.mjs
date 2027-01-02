// Exercise the game's real dialogs and pointer handlers with synthetic
// items. The separate DirectX integration test covers model rendering.
import {before,after,test} from 'node:test';
import {registerModules} from './modules.mjs';
import {setupDom} from './dom.mjs';
import {paintPack,packBounds} from './ui-pack.mjs';
import {inputBridge,modal} from './ui-input.mjs';
import {createHud} from './hud.mjs';
import {createCanvas} from '@napi-rs/canvas';
import assert from 'node:assert/strict';
import {join,resolve} from 'node:path';
import {mkdtempSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';

const dist=resolve(import.meta.dirname,'../dist');
registerModules(dist);
const {openInventory,watchPack}=await import('../dist/first-person/inventory.js');
const {createShortcuts}=await import('../dist/first-person/shortcuts.js');
const {openLoot}=await import('../dist/first-person/loot.js');
const {openPlaque}=await import('../dist/first-person/plaque.js');
const {openStoneDialog}=await import('../dist/first-person/virtue-stones.js');
const {playerGate,gateError}=await import('../dist/first-person/player-gate.js');
const find=selector=>modal().querySelector(selector);
const item=(id,name,slot=-1)=>({id,shape:1,frame:0,name,slot,quantity:id===2?2:1,weight:1,movable:true});
function pack(count=24){
  const items=Array.from({length:count},(_,i)=>item(i+1,['Cloth map','Lockpicks','Torch','Cup','Bottle'][i]||'Coin'));
  if(count)items[0].usable=true;
  items.push(item(200,'Dagger',3));
  const party=['Avatar','Iolo','Spark','Shamino','Jaana'].map((name,id)=>({id,name,weight:120,capacity:36}));
  return {name:'Avatar',id:0,shape:721,armour:3,health:12,maxHealth:18,mana:11,maxMana:10,level:5,weight:120,capacity:36,
    strength:18,combat:14,dexterity:18,experience:1299,intelligence:18,training:9,items,party};
}
test('open packs track shared gifts, stat rewards and nearby recipients without losing the selected member',()=>{
  const party=[{id:0,items:[]},{id:4,items:[],strength:30,palette:[1]}];
  let nearby=[{id:10,name:'Alice'}];
  const watch=watchPack(id=>party.find(p=>p.id===id),()=>nearby.slice());
  const recipients=watch.recipients;
  watch.snapshot(4);
  assert.equal(watch.changed(0),false);
  party[0].items.push({id:7});
  party[1].palette=[2];
  assert.equal(watch.changed(600),false,'other members and changes to daylight do not disturb selection');
  party[1].items.push({id:12});
  assert.equal(watch.changed(601),false,'limit full pack scans');
  assert.equal(watch.changed(1200),true);
  assert.deepEqual(watch.snapshot(4).items,[{id:12}]);
  assert.equal(watch.changed(1800),false);
  watch.snapshot();
  party[0].strength=60;
  assert.equal(watch.changed(2400),true);
  assert.equal(watch.snapshot().strength,60);
  nearby=[{id:11,name:'Colin'}];
  assert.equal(watch.changed(3000),true);
  assert.deepEqual(recipients,nearby);
  assert.equal(watch.changed(3600),false);
});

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

test('Inert items have no Use button or Use shortcut, while gear can still be worn',t=>{
  const state=pack(3),snapshot=()=>state;
  Object.assign(state.items[1],{name:'Ring',gearSlot:4,equippable:true});
  state.items[2].name='Letter opener';
  const shortcuts=createShortcuts({},document.getElementById('hud'),snapshot);
  const inventory=openInventory({snapshot,shortcuts,canUse:o=>o.id===1,action(){},close(){}});
  t.after(()=>inventory.dismiss());
  const {paint,click}=harness();
  paint();
  const use=()=>find('.inv-actions [data-action=use]');
  const quick=find('.quick-editor [data-quick="1"]');
  assert.equal(use().textContent,'Use');
  assert.equal(quick.disabled,false);
  click(find('.inv-grid [data-id="3"]'));paint();
  assert.equal(use(),null);
  assert.equal(quick.disabled,true);
  assert.ok(find('.inv-actions [data-action=place]'));
  click(find('.inv-grid [data-id="2"]'));paint();
  assert.equal(use(),null);
  assert.ok(find('.inv-actions [data-action=equip]'));
  click(quick);
  assert.equal(shortcuts.get(0).kind,'gear');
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

test('Equipping a weapon returns to its previous visible neighbor after a swap',t=>{
  const {paint,click,input}=harness();
  const blade={...item(50,'Steel sword'),equippable:true,swapSlots:[3]};
  const bag={...item(51,'Bag'),contents:[blade,item(52,'Iron sword'),item(53,'Ring'),item(54,'Bronze sword')]};
  const worn=item(55,'Copper sword',3);
  const state={...pack(0),items:[bag,worn]},calls=[];
  const inventory=openInventory({snapshot:()=>state,action:(verb,id)=>calls.push([verb,id]),close(){}});
  t.after(()=>inventory.dismiss());
  const search=find('.inv-search input'),sort=find('.inv-pack select');
  search.value='sword';search.dispatchEvent(new window.Event('input'));
  sort.value='name';sort.dispatchEvent(new window.Event('change'));
  paint();
  click(find('[data-id="50"]'));paint();
  click(find('[data-action=equip]'));
  assert.deepEqual(calls.pop(),['equip',50]);
  inventory.refresh('Cannot equip',-1);
  assert.equal(document.activeElement.dataset.id,'50');
  for(let i=0;i<2;i++)input.event({type:'keydown',code:'Enter',key:'Enter'});
  assert.deepEqual(calls.pop(),['equip',50]);
  bag.contents.shift();
  worn.slot=-1;
  blade.slot=3;
  state.items.push(blade);
  inventory.refresh('Equipped',1);
  assert.equal(find('.inv-equipment [data-slot="3"]').dataset.id,'50');
  assert.equal(find('.inv-grid [aria-pressed=true]')?.dataset.id,'52');
  assert.equal(document.activeElement.dataset.id,'52');
  assert.equal(find('.inv-details h3').textContent,'Iron sword');
});

test('Equipping the first carried item keeps focus in the pack until it is empty',t=>{
  const {paint,click}=harness();
  const items=[{...item(11,'Helm'),equippable:true},{...item(12,'Boots'),equippable:true}];
  const inventory=openInventory({snapshot:()=>({...pack(0),items}),action:(verb,id)=>{
    assert.equal(verb,'equip');
    items.find(i=>i.id===id).slot=id===11?0:6;
  },close(){}});
  t.after(()=>inventory.dismiss());
  paint();
  click(find('[data-action=equip]'));
  inventory.refresh('Equipped',1);paint();
  assert.equal(find('.inv-grid [aria-pressed=true]')?.dataset.id,'12');
  click(find('[data-action=equip]'));
  inventory.refresh('Equipped',1);
  assert.equal(find('.inv-equipment [aria-pressed=true]').dataset.id,'12');
  assert.equal(document.activeElement.dataset.id,'12');
});

test('The host can give items to companions or nearby players without browsing another player’s pack',t=>{
  const {paint}=harness();
  const state=pack(2),calls=[];
  const inventory=openInventory({snapshot:()=>state,recipients:[{id:91,name:'Robin'}],
    action:(verb,id,slot)=>calls.push([verb,id,slot]),close(){}});
  t.after(()=>inventory.dismiss());
  paint();
  assert.equal(find('.inv-party [data-member="91"]'),null);
  for(const [id,verb] of [[1,'give'],[91,'givePlayer']]){
    const give=find('.inv-actions .inv-give');
    give.value=String(id);
    give.dispatchEvent(new window.Event('change'));
    assert.deepEqual(calls.pop(),[verb,1,id]);
    inventory.refresh('Out of reach',-1);
  }
});

test('Offline storage shows named packs and nested items, preserving the caller’s equipment and weight',t=>{
  const {paint,click}=harness();
  const sword={...item(55,'Sword',3),equippable:true,usable:true};
  const bag={...item(50,'Bag',1),contents:[sword,item(53,'Ring')]};
  const state=pack(3),calls=[],snapshot=()=>state;
  state.offline=[{id:1,name:'Mira',items:[bag,item(52,'Torch',8)]},{id:2,name:'Tess',items:[]}];
  const shortcuts=createShortcuts({},document.getElementById('hud'),snapshot);
  const inventory=openInventory({snapshot,shortcuts,recipients:[{id:91,name:'Robin'}],
    action:(verb,id,slot)=>calls.push([verb,id,slot]),close(){}});
  t.after(()=>inventory.dismiss());
  paint();
  assert.ok(!find('[data-offline="1"]').dataset.member);
  assert.equal(find('[data-offline="1"]').textContent,'Mira · Offline');
  assert.ok(!find('.inv-give').textContent.includes('Mira'));
  const weight=find('.inv-mass strong').textContent;
  click(find('[data-offline="1"]'));paint();
  assert.equal(find('.inv-mass strong').textContent,weight);
  assert.equal(find('.inv-party [aria-pressed=true]').dataset.offline,'1');
  assert.equal(find('.inv-grid [data-id="52"]').draggable,false,'stored hand items are in the storage grid');
  assert.equal(find('.inv-equipment [data-slot="3"]').dataset.id,'200');
  assert.ok(find('.quick-editor').hidden);
  click(find('.inv-contents button'));paint();
  assert.match(find('.inv-details .inv-location').textContent,/Mira · Offline › Bag/);
  assert.deepEqual([...modal().querySelectorAll('[data-action]')].map(e=>e.dataset.action),['takeOffline']);
  click(find('[data-action=takeOffline]'));
  assert.deepEqual(calls, [['takeOffline',55,1]]);
  state.items.push({...bag.contents.shift(),slot:-1});
  inventory.refresh('Taken',1);paint();
  assert.equal(find('.inv-grid [data-id="55"]'),null);
  click(find('[data-offline="2"]'));paint();
  assert.match(find('.inv-grid').textContent,/empty/);
  assert.equal(find('[data-action]'),null);
  click(find('.inv-equipment [data-id="200"]'));paint();
  assert.equal(find('.inv-party [aria-pressed=true]').dataset.member,'0');
  assert.equal(find('.inv-equipment [aria-pressed=true]').dataset.id,'200');
  assert.ok(find('.inv-grid [data-id="55"]'));
  assert.ok(!find('.quick-editor').hidden);
});

test('A guest can take a bag once and a returning player closes access to the rest of the pack',t=>{
  const {paint,click}=harness();
  const bag={...item(101,'Bag'),contents:[item(102,'Flask')]};
  const state=pack(2),calls=[],recipients=[];
  state.party.length=1;
  state.offline=[{id:40,name:'Juniper',items:[bag,item(103,'Dagger')]}];
  const inventory=openInventory({snapshot:()=>state,recipients,
    action:(verb,id,slot)=>calls.push([verb,id,slot]),close(){}});
  t.after(()=>inventory.dismiss());
  paint(800,520);
  click(find('[data-offline]'));paint(800,520);
  click(find('[data-id="101"]'));
  click(find('[data-id="103"]'),{shiftKey:true});paint(800,520);
  assert.equal(find('.inv-selection').children.length,2);
  click(find('[data-action=takeOffline]'));
  assert.deepEqual(calls,[['takeOffline',101,40]]);
  state.items.push(bag);
  state.offline=[];
  recipients.push({id:71,name:'Juniper'});
  inventory.refresh('Taken',1);paint(800,520);
  assert.equal(find('.inv-party').hidden,true);
  assert.equal(find('[data-offline]'),null);
  assert.equal(find('[data-id="103"]'),null);
  assert.equal(find('[data-action=takeOffline]'),null);
  assert.match(find('[data-action=give]').textContent,/Juniper/);
  assert.deepEqual(calls,[['takeOffline',101,40]],'no further takes after rejoining');
});

test('The shared quest tab lets players use a single item without moving other players’ gear',t=>{
  const {paint,click}=harness();
  const state=pack(1),calls=[],orb={...item(88,'Orb of the Moons'),shared:true};
  state.party.length=1;
  state.shared=[orb,{...item(89,'Key'),keyId:89,shared:true}];
  const inventory=openInventory({snapshot:()=>state,action:(...args)=>calls.push(args),close(){}});
  t.after(()=>inventory.dismiss());
  paint();
  click(find('[data-shared]'));paint();
  assert.equal(find('.inv-grid [data-id="88"]').draggable,false);
  assert.deepEqual([...modal().querySelectorAll('[data-action]')].map(e=>e.dataset.action),['useShared']);
  click(find('[data-action=useShared]'));
  assert.deepEqual(calls,[['useShared',88,-1,orb]]);
  inventory.refresh('Used',1);paint();
  click(find('[data-id="89"]'),{ctrlKey:true});paint();
  assert.match(find('.inv-note').textContent,/Everyone can open matching locks/);
  assert.equal(find('[data-action]'),null);
  state.shared=[];
  inventory.refresh();paint();
  assert.equal(find('.inv-party').hidden,true);
  assert.equal(find('[data-id="89"]'),null);
  assert.ok(find('[data-id="1"]'));
});

test('A solo guest can give a selection to a nearby player without opening their inventory',t=>{
  const {paint,click}=harness();
  const state=pack(4),calls=[];
  state.party.length=1;
  const inventory=openInventory({snapshot:()=>state,recipients:[{id:91,name:'Robin'}],
    action:(verb,id,slot)=>calls.push([verb,id,slot]),close(){}});
  t.after(()=>inventory.dismiss());
  paint();
  assert.equal(find('.inv-party').hidden,true);
  const give=()=>find('.inv-actions [data-action=give]');
  assert.equal(give().textContent,'Give to Robin');
  click(find('.inv-grid [data-id="1"]'));
  click(find('.inv-grid [data-id="2"]'),{shiftKey:true});
  paint();
  click(give());
  for(const id of [1,2]){
    assert.deepEqual(calls.pop(),['givePlayer',id,91]);
    state.items=state.items.filter(o=>o.id!==id);
    inventory.refresh('Transferred',1);
  }
  assert.equal(find('.inv-message').textContent,'Given to Robin · 2 of 2');
});

test('Loot offers players alongside party members, with distinct transfer routes',t=>{
  const {paint}=harness();
  const state={...pack(4),loot:{...item(555,'Chest'),items:[item(560,'Torch')]}};
  const calls=[];
  const loot=openLoot({snapshot:()=>state,recipients:[{id:91,name:'Robin'}],
    action:(...args)=>calls.push(args),close(){}});
  t.after(()=>loot.dismiss());
  for(const [id,verb] of [[1,'give'],[91,'givePlayer']]){
    paint();
    const give=find('.loot-source .inv-give');
    assert.ok(give.nativeRect.width>0);
    assert.match(give.textContent,/Iolo/);
    assert.match(give.textContent,/Robin · Player/);
    assert.doesNotMatch(give.textContent,/NaN|undefined/);
    give.value=String(id);
    give.dispatchEvent(new window.Event('change'));
    assert.deepEqual(calls.pop(),[verb,560,id]);
    loot.refresh('Transferred');
  }
  assert.equal(find('.inv-message').textContent,'Given to Robin');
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

test('Taking loot steps back through the displayed items and keeps keyboard focus',t=>{
  const {paint,click,input}=harness();
  const items=[item(560,'Torch'),{...item(561,'Bag'),contents:[item(562,'Cup')]},item(563,'Key'),item(564,'Coin')];
  const state={...pack(4),loot:{...item(555,'Chest'),items}};
  const calls=[];
  const loot=openLoot({snapshot:()=>state,action:(verb,id)=>calls.push([verb,id]),close(){}});
  t.after(()=>loot.dismiss());
  const selected=()=>find('.loot-source .inv-slot[aria-pressed=true]')?.dataset.id;
  paint();
  click(find('.loot-source [data-id="563"]'));paint();
  click(find('.loot-source [data-action=take]'));
  assert.deepEqual(calls.pop(),['take',563]);
  document.activeElement.blur(); // Browsers can blur the disabled Take button.
  items.splice(2,1);
  loot.refresh();paint();
  assert.equal(selected(),'562');
  assert.equal(document.activeElement.dataset.id,'562');
  input.event({type:'keydown',code:'Enter',key:'Enter'});
  assert.deepEqual(calls.pop(),['take',562]);
  loot.refresh('Too heavy');
  assert.equal(selected(),'562');
  input.event({type:'keydown',code:'Enter',key:'Enter'});
  assert.deepEqual(calls.pop(),['take',562]);
  items[1].contents.pop();
  loot.refresh();
  assert.equal(selected(),'561');
});

test('Looting a body steps back from the last item and handles the first and empty slots',t=>{
  const {paint,click}=harness();
  const items=[item(560,'Cup'),item(561,'Key'),item(562,'Coin')];
  const state={...pack(4),loot:{...item(555,'Body'),body:true,items}};
  const loot=openLoot({snapshot:()=>state,action:(verb,id)=>{
    assert.equal(verb,'take');
    const index=items.findIndex(item=>item.id===id);
    assert.ok(index>=0);
    items.splice(index,1);
  },close(){}});
  t.after(()=>loot.dismiss());
  paint();
  const last=find('.loot-source .inv-grid').lastElementChild;
  click(last);click(last);
  loot.refresh();paint();
  assert.equal(find('.loot-source .inv-slot[aria-pressed=true]').dataset.id,'561');
  click(find('.loot-source .inv-grid').firstElementChild);
  for(const id of ['560','561']){
    paint();
    assert.equal(find('.loot-source .inv-slot[aria-pressed=true]').dataset.id,id);
    click(find('.loot-source [data-action=take]'));
    loot.refresh();
  }
  assert.equal(find('.loot-empty').hidden,false);
  assert.equal(find('.loot-source [data-action=take]'),null);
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

function rendered(){
  const hud=createHud();
  document.getElementById('title').hidden=true;
  function paint(width=innerWidth,height=innerHeight){
    if(width!==innerWidth||height!==innerHeight)hud.event({type:'resize',width,height});
    window.invalidateOverlay();
    hud.draw();
  }
  function click(el,button=0){
    const r=el.nativeRect;
    assert.ok(r?.width>0&&r?.height>0);
    for(const type of ['mousedown','mouseup'])hud.event({type,x:r.x+r.width/2,y:r.y+r.height/2,button});
  }
  return {paint,click,input:hud};
}

test('Nested bag contents cannot absorb Equip, Give, Place or Drop clicks in short windows',t=>{
  const state=pack(4),calls=[];
  Object.assign(state.items[0],{name:'A large backpack with gear',equippable:true,quantity:2,
    contents:Array.from({length:12},(_,i)=>item(600+i,'Knife'))});
  const snapshot=()=>state;
  const shortcuts=createShortcuts({},document.getElementById('hud'),snapshot);
  const inventory=openInventory({snapshot,shortcuts,action:(...args)=>calls.push(args),close(){}});
  t.after(()=>inventory.dismiss());
  const {paint,click,input}=harness();
  for(const [w,h,action,expected] of [[1280,540,'equip','equip'],[854,480,'give','give'],
      [760,550,'placeOne','place'],[640,480,'drop','drop']]){
    paint(w,h);
    assert.ok(find('.inv-details').nativeScrollMax>0);
    click(find('[data-action='+action+']'));
    if(action==='give'){
      assert.ok(input.menu);
      input.event({type:'keydown',key:'ArrowDown',code:'ArrowDown'});
      input.event({type:'keydown',key:'Enter',code:'Enter'});
    }
    assert.deepEqual(calls.at(-1)?.slice(0,2),[expected,1]);
    inventory.refresh();
  }
  assert.equal(calls.length,4);
});

test('Small inventories keep the item grid, quick slots and all gear reachable',t=>{
  inventoryFixture(t,60);
  const {paint,click,input}=rendered();
  for(const [width,height] of [[640,360],[510,540],[800,480],[1024,768],[1280,720],[1920,1080],[3840,2160]]){
    paint(width,height);
    const body=find('.inv-body'),grid=find('.inv-grid'),r=body.nativeRect;
    assert.ok(grid.nativeRect.height>=find('.inv-grid button').nativeRect.height);
    assert.ok(find('.inv-pack select').nativeRect.bottom<find('.quick-cell').nativeRect.top);
    if(body.nativeScrollMax){
      assert.ok(body.nativeThumb>0);
      input.event({type:'wheel',x:r.right-3,y:r.top+10,deltaY:999});
      paint(width,height);
      assert.equal(body.scrollTop,body.nativeScrollMax);
    }
    const slots=[...modal().querySelectorAll('.inv-equipment .inv-slot')];
    assert.equal(slots.length,17);
    for(const cell of slots){
      const b=cell.nativeRect;
      assert.ok(b.width>0&&b.height>0&&b.bottom<=r.bottom+.5);
    }
    click(find('.fit-open'));paint(width,height);
    assert.ok(modal().matches('.fit-full'));
    click(find('.inv-close'));paint(width,height);
    assert.ok(modal().matches('.inventory'));
  }
});

test('Dragging onto quick slots, gear and a companion uses the real inventory targets',t=>{
  const state=pack(12),calls=[],snapshot=()=>state;
  state.items[2].equippable=true;
  const shortcuts=createShortcuts({},document.getElementById('hud'),snapshot);
  const inventory=openInventory({snapshot,shortcuts,action:(...args)=>calls.push(args),close(){}});
  t.after(()=>inventory.dismiss());
  const {paint,input}=harness();
  function drag(target,from='.inv-grid button'){
    paint();
    const point=el=>({x:el.nativeRect.left+8,y:el.nativeRect.top+8,button:0});
    input.event({type:'mousedown',...point(find(from)),buttons:1});
    const to=point(find(target));
    input.event({type:'mousemove',...to,buttons:1});
    input.event({type:'mouseup',...to,buttons:0});
  }
  drag('[data-quick="6"]');
  assert.equal(shortcuts.get(5).name,'Cloth map');
  drag('[data-slot="8"]','.inv-grid [data-id="3"]');
  assert.deepEqual(calls[0].slice(0,3),['equip',3,8]);
  state.items[2].slot=8;
  inventory.refresh('Equipped',1);
  assert.equal(find('.inv-grid [aria-pressed=true]')?.dataset.id,'2');
  drag('[data-member="2"]');
  assert.deepEqual(calls[1].slice(0,3),['give',1,2]);
});

test('A stacked loot sheet scrolls to the pack while preserving source and player actions',t=>{
  const {paint,input,click}=rendered(),calls=[];
  const state={...pack(55),loot:{...item(555,'Chest'),items:[
    item(560,'Cup'), {...item(561,'Gold'),theft:true}
  ]}};
  const loot=openLoot({snapshot:()=>state,action:(...args)=>calls.push(args),close(){}});
  t.after(()=>loot.dismiss());
  paint(640,480);
  click(find('.loot-toggle'));paint();
  const sheet=modal(),r=sheet.nativeRect;
  assert.ok(sheet.nativeScrollMax>0);
  click(find('.loot-source .inv-grid').lastElementChild);paint();
  const steal=find('[data-action=take]');
  assert.equal(steal.textContent,'Steal');
  assert.ok(steal.nativeRect.bottom<=r.bottom);
  click(steal);
  assert.deepEqual(calls[0].slice(0,2),['take',561]);
  loot.refresh();
  paint();
  input.event({type:'wheel',x:r.x+10,y:r.y+20,deltaY:1200});
  paint();
  assert.equal(sheet.scrollTop,sheet.nativeScrollMax);
  const store=find('[data-action=store]');
  assert.ok(store.nativeRect.bottom<=r.bottom);
  click(store);
  assert.deepEqual(calls[1].slice(0,2),['store',1]);
});

test('Nested container rails are separate and Tab reveals hidden actions',t=>{
  const state=pack(25),calls=[],snapshot=()=>state;
  Object.assign(state.items[0],{name:'Backpack',equippable:true,
    contents:Array.from({length:24},(_,i)=>item(701+i,'Flask '+i))});
  const shortcuts=createShortcuts({},document.getElementById('hud'),snapshot);
  const inventory=openInventory({snapshot,shortcuts,action:(...args)=>calls.push(args),close(){}});
  t.after(()=>inventory.dismiss());
  const {paint,click,input}=rendered();
  paint(640,360);
  function thumb(region){
    const r=region.nativeRect;
    assert.ok(region.nativeThumb>0);
    const x=r.right-2;
    input.event({type:'mousedown',button:0,x,y:r.top+2});
    input.event({type:'mousemove',buttons:1,x,y:r.bottom-1});
    input.event({type:'mouseup',button:0,x,y:r.bottom-1});
    paint();
    assert.equal(region.scrollTop,region.nativeScrollMax);
  }
  const parent=find('.inv-details'),list=find('.inv-contents'),outer=find('.inv-body');
  assert.ok(list.nativeRect.right<=parent.nativeRect.right-8);
  thumb(parent);
  thumb(list);
  assert.equal(parent.scrollTop,parent.nativeScrollMax);
  assert.equal(outer.scrollTop,0);
  const slot=find('.inv-contents button:last-child');
  assert.ok(slot.nativeRect.bottom<=parent.nativeRect.bottom+.01);
  slot.focus();
  for(let i=0;i<5&&document.activeElement!==find('[data-action=drop]');i++){
    input.event({type:'keydown',key:'Tab',code:'Tab'});
    paint();
  }
  const drop=find('[data-action=drop]');
  assert.equal(document.activeElement===drop,true);
  assert.ok(drop.nativeRect.bottom<=outer.nativeRect.bottom+.01);
  click(drop);
  assert.deepEqual(calls[0].slice(0,2),['drop',1]);
});

function stoneFixture(){
  const plate=document.createElement('canvas');
  const stones=Array.from({length:8},(_,frame)=>({
    ...item(30+frame,'Virtue Stone'),shape:330,frame,
    destination:{x:1100+frame*100,y:2200,z:0,map:0}
  }));
  return {stones,atlas:{plate:()=>plate}};
}

test('Player gates follow a moving target and require a new choice after a seat changes hands',t=>{
  const {paint,click,input}=rendered(),{atlas}=stoneFixture(),actions=[];
  const host={slot:0,id:12,name:'Host',x:1100,y:2200,z:0,map:0};
  const other={...host,slot:2,id:18,name:'North',x:1400};
  function open(){
    const picker=playerGate({players:[host,other],atlas,finish:()=>actions.push('close'),
      travel:(...args)=>actions.push(args),aim:()=>actions.push('aim')});
    t.after(()=>picker.close());
    paint(1280,720);
    return picker;
  }
  const picker=open(),cast=find('[data-action=cast]'),map=find('.stone-map');
  click(find('.stone-row:last-child'));paint();
  const before=map.getAttribute('aria-label');
  assert.match(before,/North/);
  picker.update([host,{...other,x:2000}]);
  assert.notEqual(map.getAttribute('aria-label'),before);
  picker.update([host,{...other,id:19}]);paint();
  assert.ok(cast.disabled&&map.hidden);
  assert.deepEqual(actions,[]);
  click(find('.stone-row:last-child'));paint();
  assert.ok(!cast.disabled&&!map.hidden);
  for(const [w,h] of [[800,450],[320,480],[640,360]]){
    paint(w,h);
    assert.ok([cast,find('[data-action=cancel]'),find('[data-action=aim]')].every(el=>input.reachable(el)));
  }
  click(cast);paint();
  assert.deepEqual(actions,['close',[2,19]]);
  open();
  click(find('[data-action=aim]'));paint();
  assert.deepEqual(actions,['close',[2,19],'close','aim']);
});

test('the Orb can open for empty vehicles alone and preselect a parked carpet from a long list',t=>{
  const {paint,click,input}=rendered(),{atlas}=stoneFixture(),actions=[];
  const vehicles=[14,15,17,18,19,44,28,29,0].map((quality,i)=>({
    id:100+i,kind:i<6?'ship':i<8?'cart':'carpet',quality,x:1076+i*100,y:2214,z:0,map:0,
    parked:true,pilot:-1,crew:[]
  }));
  const carpet=vehicles.at(-1);
  const picker=playerGate({vehicles,selectedVehicle:carpet.id,atlas,finish:()=>actions.push('close'),
    travelVehicle:v=>actions.push(v)});
  t.after(()=>picker.close());
  modal().addEventListener('keydown',picker.keydown);
  const selected=find('.stone-row[aria-pressed=true]'),cast=find('[data-action=cast]'),map=find('.stone-map');
  assert.equal(selected.dataset.vehicle,'carpet');
  assert.match(selected.textContent,/Flying carpet.*Empty/);
  assert.match(find('[data-vehicle=cart]').textContent,/Fletcher’s cart/);
  assert.equal(modal().querySelectorAll('.stone-row svg').length,9);
  assert.match(map.getAttribute('aria-label'),/Flying carpet/);
  assert.match(find('.stone-hint').textContent,/take control/);
  for(const [w,h] of [[1280,720],[640,360],[320,480],[1280,720]]){
    paint(w,h);
    assert.ok([selected,cast,map].every(el=>input.reachable(el)));
  }
  const moved={...carpet,x:1500,y:880};
  const before=map.getAttribute('aria-label');
  picker.update([],vehicles.with(-1,moved));paint();
  assert.notEqual(map.getAttribute('aria-label'),before);
  click(cast);paint();
  assert.deepEqual(actions,['close',moved]);
});

test('players and parked vehicles keep separate identities even when their numeric handles match',t=>{
  const {paint,click,input}=rendered(),{atlas}=stoneFixture(),actions=[];
  const host={slot:0,id:12,name:'Aster',x:1100,y:2200,z:0,map:0};
  const ship={id:12,kind:'ship',quality:44,x:2188,y:1306,z:0,map:0,parked:true,pilot:-1,crew:[]};
  function open(selectedVehicle){
    const picker=playerGate({players:[host],vehicles:[ship],selectedVehicle,atlas,finish:()=>actions.push('close'),
      travel:(...args)=>actions.push(args),travelVehicle:v=>actions.push(v)});
    modal().addEventListener('keydown',picker.keydown);
    t.after(()=>picker.close());
    paint(1280,720);
    return picker;
  }
  function key(code){input.event({type:'keydown',code,key:code});paint();}
  open();
  assert.match(find('.stone-name').textContent,/Aster/);
  key('ArrowDown');
  assert.match(find('.stone-name').textContent,/Golden Ankh/);
  key('Enter');
  assert.deepEqual(actions,['close',ship]);
  const picker=open(ship.id);
  const cast=find('[data-action=cast]');
  picker.update([host],[{...ship,pilot:0,crew:[host]}]);paint();
  assert.equal(modal().querySelectorAll('.stone-row').length,1);
  assert.ok(cast.disabled&&find('.stone-map').hidden);
  picker.update([host],[ship]);paint();
  assert.ok(cast.disabled,'returning vehicles need a fresh choice');
  click(find('[data-vehicle=ship]'));paint();
  picker.update([host],[{...ship,quality:15}]);paint();
  assert.ok(cast.disabled,'a different deed cannot inherit the destination');
  assert.match(gateError(-1,true),/vehicle/);
  assert.match(gateError(-1),/player/);
  key('KeyE');
  assert.equal(actions.length,2);
  click(find('.stone-row:first-child'));paint();
  click(cast);paint();
  assert.deepEqual(actions.slice(2),['close',[0,12]]);
});

test('Native stone picker keeps the selected map and both actions visible while browsing',t=>{
  const {paint,click,input}=rendered(),{stones,atlas}=stoneFixture(),casts=[];
  function open(spell){
    const picker=openStoneDialog({stones,atlas,spell,select:id=>casts.push(id)});
    modal().addEventListener('keydown',picker.keydown);
    t.after(()=>picker.close());
    paint(1280,720);
    return picker;
  }
  const recall=open(36);
  const cancel=find('[data-action=cancel]'),cast=find('[data-action=cast]'),map=find('.stone-map');
  const rows=[...modal().querySelectorAll('.stone-row')];
  assert.ok(rows.every(el=>input.reachable(el)));
  const before=map.getAttribute('aria-label');
  click(rows[3]);paint();
  assert.notEqual(map.getAttribute('aria-label'),before);
  click(map);paint();
  assert.ok(recall.open);
  for(const [width,height] of [[3840,2160],[800,450],[320,480],[640,360]]){
    paint(width,height);
    assert.ok([cancel,cast,map,rows[3]].every(el=>input.reachable(el)));
    assert.equal(map.nativeRect.width,map.nativeRect.height);
    assert.ok(map.nativeRect.bottom<cast.nativeRect.top&&cast.nativeRect.bottom<innerHeight);
  }
  for(let i=4;i<8;i++){
    input.event({type:'keydown',code:'ArrowDown',key:'ArrowDown'});paint();
    assert.ok(input.reachable(rows[i])&&rows[i].getAttribute('aria-pressed')==='true');
  }
  assert.ok(find('.stone-list').scrollTop>0);
  assert.deepEqual(casts,[]);
  click(cast);paint();
  assert.deepEqual(casts,[stones[7].id]);
  assert.ok(!recall.open);
  delete stones[0].destination;
  const mark=open(34);
  assert.ok(find('.stone-map').hidden);
  click(find('.stone-row:last-child'));paint();
  assert.ok(input.reachable(find('.stone-map')));
  click(find('[data-action=cancel]'));paint();
  assert.ok(!mark.open);
  assert.deepEqual(casts,[stones[7].id]);
});

test('View map, right-click and F show a marked stone without leaving the pack',t=>{
  const {paint,click,input}=rendered(),{stones,atlas}=stoneFixture();
  // Keep the ordinary 3D inspection control present without needing a device.
  const renderer=Symbol.for('u7.dx12');
  globalThis[renderer]=canvas=>({domElement:canvas,shadowMap:{},setSize(){},render(){}});
  t.after(()=>{delete globalThis[renderer];});
  const state={...pack(),items:[stones[2]]};
  const inventory=openInventory({snapshot:()=>state,atlas,action(){assert.fail('should not use a stone');},close(){}});
  t.after(()=>inventory.dismiss());
  paint(1280,720);
  const tile=find('.inv-grid button');
  click(tile);paint();
  assert.equal(find('[data-action=map]').textContent,'View map');
  assert.ok(input.reachable(find('[data-action=map]')));
  for(const inspect of [()=>click(find('[data-action=map]')),()=>click(tile,2),
    ()=>input.event({type:'keydown',code:'KeyF',key:'f'})]){
    inspect();paint();
    assert.equal(modal().dataset.mode,'inspect');
    assert.ok(input.reachable(find('.stone-map')));
    assert.ok(find('[data-action=cast]').hidden);
    click(find('[data-action=cancel]'));paint();
    assert.ok(modal().matches('.inventory')&&input.reachable(tile));
  }
});
