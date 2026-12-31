// Use real reading, spell and shortcut handlers with a temporary profile.
// Small item models are drawn on the CPU here to keep this test device free.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createReader} from '../dist/first-person/reader.js';
import {setupDom} from './dom.mjs';
import {createHud} from './hud.mjs';
const find=selector=>document.querySelector(selector);
let profile,hud,reader,book,shortcuts,lastPage=0,cast;
before(async()=>{
  profile=mkdtempSync(join(tmpdir(),'dx12-books-'));
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir:profile,width:1280,height:760});
  await w.titleArt;
  find('#title').hidden=true;
  hud=createHud();
  reader=createReader(()=>reader.dismiss(),()=>{});
  const hooks=registerHooks({load(url,ctx,next){
    if(url.endsWith('/inventory-art.js'))return {format:'module',shortCircuit:true,source:
      'export const thumbnail=()=>{const c=document.createElement("canvas");c.width=c.height=24;'+
      'c.getContext("2d").fillRect(6,6,12,12);return c;}'};
    if(url.endsWith('/inventory.js'))return {format:'module',shortCircuit:true,source:
      'export const el=(tag,className,text="")=>Object.assign(document.createElement(tag),{className,textContent:text}),'+
      'label=()=>"",sprite=()=>null;'};
    return next(url,ctx);
  }});
  try{
    const {createGrimoire}=await import('../dist/first-person/grimoire.js');
    const {createShortcuts}=await import('../dist/first-person/shortcuts.js');
    shortcuts=createShortcuts({},find('#hud'),()=>({items:[]}));
    book=createGrimoire({finish:(id,mark,spell)=>{cast={id,mark,spell};return true;},paper(){},shortcuts});
  }finally{hooks.deregister();}
});
after(()=>{
  window.happyDOM.close();
  rmSync(profile,{recursive:true,force:true});
});
function paint(){
  window.invalidateOverlay();
  return hud.draw();
}
function click(el,button=0,u=.5){
  const r=el.nativeRect;
  assert.ok(r?.width&&r.height,el.outerHTML.slice(0,80));
  for(const type of ['mousedown','mouseup'])
    hud.event({type,x:r.left+r.width*u,y:r.top+r.height/2,button,buttons:Number(type==='mousedown')});
  paint();
}
function press(code){
  for(const type of ['keydown','keyup'])hud.event({type,code,key:code});
  paint();
}
test('book pages use real bindings, fit the leaves and turn with mouse or keyboard',()=>{
  const body='The road through the forest winds over the hills and down to the river. ';
  reader.show('TRAVELS IN BRITANNIA~by a traveller*'+body.repeat(24)+'*The End',false,1,
    {onLastPage:()=>lastPage++});
  const page=paint(),volume=find('.reader .volume'),first=find('.reader article div');
  const rect=volume.nativeRect;
  assert.equal(find('.reader').dataset.kind,'book');
  assert.ok(rect.width>1000&&rect.height>650);
  assert.ok(first.clientHeight>400&&first.scrollHeight<=first.clientHeight);
  assert.ok(first.matches('.frontispiece'));
  const [r,g,b]=page.getContext('2d').getImageData(rect.left+rect.width*.3,rect.top+rect.height*.12,1,1).data;
  assert.ok(r>b&&g>b&&r>120,'Parchment should be visible beneath the text');
  const indicator=find('.reader output');
  assert.match(indicator.textContent,/^1–2 \/ [4-9]/);
  click(volume,0,.9);
  assert.match(indicator.textContent,/^3/);
  press('ArrowLeft');
  assert.match(indicator.textContent,/^1/);
  click(find('.reader [aria-label="Larger text"]'));
  assert.equal(volume.style.getPropertyValue('--scale'),'1.13');
  for(let i=0;i<10&&!find('.reader [aria-label="Next page"]').disabled;i++){
    press('ArrowRight');
    assert.ok(first.scrollHeight<=first.clientHeight);
  }
  assert.equal(lastPage,1);
  click(find('.reader .shut'));
  assert.equal(reader.open,false);
});
test('folded notes and scrolls preserve their separate paper proportions and notices',()=>{
  reader.show('A short note.~~--A friend',true,1,{folded:true});
  paint();
  const volume=find('.reader .volume');
  assert.ok(Math.abs(volume.nativeRect.width/volume.nativeRect.height-660/518)<.001);
  assert.ok(find('.reader .signature'));
  press('F5');
  assert.equal(find('.reader-notice').hidden,false);
  press('Escape');
  reader.show('Plans of the ship.~Owen of Minoc',true,1,{narwhal:true});
  paint();
  assert.ok(find('.reader.foldout .shipwright'));
  assert.equal(find('.reader .pages').hidden,true);
  press('Escape');
});
test('spellbook renders learned spells, reagents, spell art and working hotkeys',()=>{
  const spells=Array.from({length:8},(_,i)=>({id:i+8,cost:1,mask:i===0?3:1,ready:i!==0}));
  spells.push({id:16,cost:2,mask:1,ready:true});
  book.show({id:81,level:5,mana:12,maxMana:18,spells,mark:8,reagents:[4,0,3,2,5,0,1,0]},[]);
  const g=paint().getContext('2d');
  const el=find('.spell-row'),r=el.nativeRect,detail=find('.spell-detail').nativeRect;
  assert.ok(r.right<detail.left&&detail.left>400&&r.height>40);
  const icon=g.getImageData(r.left+10,r.top+5,34,34).data;
  assert.ok(icon.some((v,i)=>i%4===0&&v>190),'Spell glyph missing');
  assert.ok(find('.ingredient.missing'));
  assert.ok(find('[data-action=cast]').disabled);
  click(find('[data-spell="9"]'));
  assert.ok(!find('[data-action=cast]').disabled);
  click(find('[data-action=mark]'));
  assert.ok(find('[data-spell="9"].bookmarked'));
  click(find('.grimoire [data-quick="1"]'));
  assert.equal(shortcuts.get(0).spell,9);
  click(find('.grimoire [data-quick="1"]'),2);
  assert.equal(shortcuts.get(0),null);
  click(find('[data-circle="2"]'));
  assert.equal(find('.spell-row').dataset.spell,'16');
  press('ArrowRight');
  assert.ok(find('.blank-page'));
  assert.ok(find('[data-action=cast]').disabled);
  press('ArrowLeft');
  click(find('[data-action=cast]'));
  assert.deepEqual(cast,{id:81,mark:9,spell:16});
  assert.equal(book.open,false);
});


test('compact windows keep individual leaves and the final spell reachable',()=>{
  hud.event({type:'resize',width:510,height:540});
  reader.show('Halves of a story*Each page is a separate leaf.*The last page.',false,1);
  paint();
  assert.equal(find('.reader').dataset.kind,'leaf');
  assert.equal(find('.reader output').textContent,'1 / 3');
  click(find('.reader [aria-label="Next page"]'));
  assert.match(find('.reader article p').textContent,/separate leaf/);
  press('Escape');
  const spells=Array.from({length:8},(_,id)=>({id,cost:0,mask:0,ready:true}));
  book.show({id:83,level:4,mana:5,maxMana:9,spells,mark:0,reagents:[]},[]);
  paint();
  const detail=find('.spell-detail'),list=find('.spell-list');
  assert.ok(list.nativeRect.bottom<detail.nativeRect.top+1);
  assert.ok(list.nativeScrollMax>0);
  press('ArrowUp');
  assert.ok(list.scrollTop>0);
  assert.ok(find('[data-spell="7"]').nativeRect.bottom<=list.nativeRect.bottom+1);
  click(find('[data-action=cast]'));
  assert.equal(cast.spell,7);
});

test('Spellbook scrollbars expose the last spell and full quick-slot row in short windows',()=>{
  hud.event({type:'resize',width:640,height:480});
  const spells=Array.from({length:8},(_,i)=>({id:i+8,cost:1,mask:255,ready:true}));
  book.show({id:91,level:8,mana:11,maxMana:18,spells,mark:8,reagents:Array(8).fill(2)},[]);
  paint();
  for(const selector of ['.spell-list','.spell-detail']){
    const panel=find(selector),r=panel.nativeRect;
    assert.ok(panel.nativeThumb>0);
    const x=r.right-2;
    hud.event({type:'mousedown',button:0,x,y:r.top+3});
    hud.event({type:'mousemove',buttons:1,x,y:r.bottom-1});
    hud.event({type:'mouseup',button:0,x,y:r.bottom-1});
    paint();
    assert.equal(panel.scrollTop,panel.nativeScrollMax);
  }
  const last=find('[data-spell="15"]'),quick=find('.grimoire [data-quick="6"]');
  assert.ok(last.nativeRect.bottom<=find('.spell-list').nativeRect.bottom+.01);
  assert.ok(quick.nativeRect.bottom<=find('.spell-detail').nativeRect.bottom+.01);
  click(quick);
  assert.equal(shortcuts.get(5).spell,8);
  click(quick,2);
  assert.equal(shortcuts.get(5),null);
  click(last);click(find('[data-action=cast]'));
  assert.equal(cast.spell,15);
});

test('Mark and Recall explain the missing stone before scrolling the spell page',t=>{
  hud.event({type:'resize',width:800,height:450});
  const spells=[34,36].map(id=>({id,cost:4,mask:11,ready:false,needsStone:true}));
  book.show({id:83,level:7,mana:9,maxMana:12,spells,mark:34,reagents:Array(8).fill(4)},[]);
  const g=paint().getContext('2d'),draw=g.fillText,lines=[];
  g.fillText=function(text,x,y,...args){
    if(this.fillStyle==='#ffbea2')lines.push({text,y});
    draw.call(this,text,x,y,...args);
  };
  t.after(()=>{g.fillText=draw;book.dismiss();});
  for(const id of [34,36]){
    lines.length=0;
    click(find('[data-spell="'+id+'"]'));
    const detail=find('.spell-detail');
    assert.ok(find('.grimoire [data-action=cast]').disabled);
    assert.ok(detail.nativeScrollMax>0&&detail.scrollTop===0);
    assert.match(lines.map(s=>s.text).join(' '),id===34?/Royal Museum/:/marked Virtue Stone/);
    assert.ok(lines.every(s=>s.y>find('.circle-pages button').nativeRect.bottom&&s.y<detail.nativeRect.top));
  }
});
