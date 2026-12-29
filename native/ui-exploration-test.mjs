// Use the actual game journal, keyboard and mouse dispatch, and native HUD.
// Only quests, conversations, inventory icons and engine calls are fixtures.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {after,before,test} from 'node:test';
import {setupDom} from './dom.mjs';
import {createHud} from './hud.mjs';
import {paintTracker} from './ui-journal.mjs';
import {createCanvas} from '@napi-rs/canvas';

const find=s=>document.querySelector('#journal '+s);
const clock={day:2,hour:11,minute:30,x:1200,y:600,map:0,dungeon:0,sextant:1};
const book={book:true,cost:4,mana:18,level:5,ready:false,mask:3,reagents:[1,0]};
const notes=[];
let home,hud,journal,destination,selectedItem;
const engine={
  _u7_fp_flag:()=>false,
  ccall(name,type,types,args){
    if(name==='u7_fp_spell_status')return JSON.stringify(book);
    if(name==='u7_fp_notes')return JSON.stringify(notes);
    if(name==='u7_fp_note'){
      const [id,text]=args;
      if(id===-1)notes.push({...clock,text,id:1,gflag:-1,surface:true});
      else if(text)notes.find(note=>note.id===id).text=text;
      else notes.splice(notes.findIndex(note=>note.id===id),1);
      return 1;
    }
    throw Error(name);
  }
};
before(async()=>{
  home=mkdtempSync(join(tmpdir(),'dx12-journal-'));
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir:home,width:1280,height:720});
  await w.titleArt;
  document.querySelector('#title').hidden=true;
  hud=createHud();
  const hooks=registerHooks({load(url,ctx,next){
    if(url.endsWith('/inventory-art.js'))return {shortCircuit:true,format:'module',source:
      'export const thumbnail=()=>document.createElement("canvas");'};
    if(url.endsWith('/journal-tracker.js'))return {shortCircuit:true,format:'module',source:`
      import {createTracker as tracker} from './journal-tracker.js?original';
      export function createTracker(history,atlas,read,notify,guide){
        window.testTalks=history.talks;
        return tracker(history,atlas,()=>window.testQuests,notify,guide);
      }`};
    return next(url,ctx);
  }});
  let createJournal;
  try {({createJournal}=await import('../dist/first-person/journal.js'));}
  finally {hooks.deregister();}
  journal=createJournal(engine,{clean:s=>s,paper(){},finish(save,item){selectedItem=item;},
    snapshot:()=>({items:[{shape:797,quality:3,name:'Contract',id:123}]})});
  journal.connect({pin(p){destination=p;},get destination(){return destination;}});
  w.testQuests=[{id:'spirit',region:'Britannia',title:'An unfinished matter',steps:[
    ...Array.from({length:20},(_,i)=>({done:true,text:'Previous lead '+i})),
    {text:'Find the ingredients before speaking to the spirits.',seance:true}]},
    {id:'contract',region:'Yew',title:'A contract',steps:[{text:'Return the contract.',carry:797}]}];
  journal.open(clock);
  w.testTalks.push({...clock,lines:Array.from({length:42},(_,i)=>({
    speaker:'Merchant',text:(i===18||i===35?'The Cube vibrates. ':'')+'A new clue '+i+'.'
  }))});
  draw();
});
after(()=>{
  window.happyDOM.close();
  rmSync(home,{recursive:true,force:true});
});
function draw(){window.invalidateOverlay();return hud.draw();}
function press(code,key=code,options={}){
  for(const type of ['keydown','keyup'])hud.event({type,code,key,...options});
  draw();
}
function click(el){
  const r=el.nativeRect;
  assert.ok(r?.width>0&&r.height>0,'Missing native action '+el.outerHTML.slice(0,100));
  const x=r.left+r.width*.5,y=r.top+r.height*.5;
  assert.ok(x>0&&x<innerWidth&&y>0&&y<innerHeight,'Action outside window');
  for(const type of ['mousedown','mouseup'])hud.event({type,x,y,button:0,buttons:Number(type==='mousedown')});
  draw();
}
function resize(width,height){hud.event({type:'resize',width,height});draw();}
function bottom(){
  const r=find('.journal-text').nativeRect;
  hud.event({type:'wheel',x:r.left+r.width/2,y:r.top+10,deltaY:10000});
  draw();
}
test('spell supply markers stay clickable after scrolling and changing layout',()=>{
  for(const [width,height] of [[1280,720],[640,480],[1920,1080]]){
    resize(width,height);
    bottom();
    const button=()=>find('.supply-marks button:last-child');
    assert.equal(button().textContent,'Mark Mariah');
    click(button());
    assert.equal(destination?.name,'Mariah');
    assert.equal(button().textContent,'Clear Mariah');
    click(button());
    assert.equal(destination,null);
  }
});
test('keyboard selection reaches spell links below the visible area',()=>{
  resize(640,480);
  find('.journal-row').focus();
  const btn=find('.supply-marks button');
  for(let i=0;i<4&&document.activeElement!==btn;i++)press('Tab');
  assert.equal(document.activeElement,btn);
  const page=find('.journal-text').nativeRect;
  assert.ok(btn.nativeRect.top>=page.top-1&&btn.nativeRect.bottom<=page.bottom+1);
  press('Enter');
  assert.equal(destination?.name,'Rudyom');
  press('Enter');
  assert.equal(destination,null);
  resize(1280,720);
});
test('reaction jump and search reveal the corresponding conversation passage',()=>{
  click(find('[data-tab="1"]'));
  const body=find('.journal-text');
  const reveal=el=>{
    const b=body.getBoundingClientRect(),r=el.getBoundingClientRect();
    assert.ok(r.height>0&&r.top>=b.top&&r.bottom<=b.bottom,'Clipped or unmeasured passage');
  };
  for(const el of body.querySelectorAll('.cube-reaction')){
    click(find('[data-cmd="cube-reaction"]'));
    reveal(el);
  }
  press('KeyF','f',{ctrlKey:true});
  for(const key of 'clue 28')press('Key'+key.toUpperCase(),key);
  assert.equal(find('mark').textContent,'clue 28');
  reveal(find('mark').closest('.journal-voice'));
  press('Escape');
  assert.equal(find('input').value,'');
});
test('notes can be written, edited, reopened and deleted',()=>{
  click(find('[data-tab="2"]'));
  click(find('[data-cmd="add"]'));
  press('KeyA','A');
  press('Enter','Enter');
  press('KeyB','B');
  press('Enter','Enter',{ctrlKey:true});
  assert.equal(notes[0].text,'A\nB');
  click(find('[data-cmd="edit"]'));
  press('KeyC','C');
  const editor=find('textarea');
  const {left,top}=editor.nativeRect;
  for(const type of ['mousedown','mouseup'])
    hud.event({type,x:left+3,y:top+14,button:0,buttons:Number(type==='mousedown')});
  draw();
  assert.equal(editor.selectionStart,0);
  assert.equal(editor.selectionEnd,0,'Clicking in a note must not select the entire text');
  press('ArrowDown');
  press('ArrowRight','ArrowRight',{shiftKey:true});
  assert.equal(editor.value.slice(editor.selectionStart,editor.selectionEnd),'B');
  press('KeyD','D');
  click(find('[data-cmd="keep"]'));
  assert.equal(notes[0].text,'A\nDC');
  click(find('[data-cmd="delete"]'));
  click(find('[data-cmd="confirm"]'));
  assert.equal(notes.length,0);
});
test('long notes keep blank lines and support scrolling, drag selection and cancellation',()=>{
  click(find('[data-tab="2"]'));
  click(find('[data-cmd="add"]'));
  const editor=find('textarea');
  editor.value='first line\n\n'+'A long sentence including a wide word. '.repeat(55);
  editor.setSelectionRange(editor.value.length,editor.value.length);
  draw();
  assert.ok(editor.scrollTop>0);
  const {left,top,right}=editor.nativeRect;
  hud.event({type:'wheel',x:left+30,y:top+20,deltaY:-10000});
  draw();
  assert.equal(editor.scrollTop,0);
  for(const type of ['mousedown','mousemove','mouseup']){
    hud.event({type,x:type==='mousedown'?left+3:right-25,y:top+14,button:0,buttons:Number(type!=='mouseup')});
    draw();
  }
  assert.equal(editor.value.slice(editor.selectionStart,editor.selectionEnd),'first line');
  press('End','End',{ctrlKey:true});
  assert.equal(editor.selectionStart,editor.value.length);
  assert.ok(editor.scrollTop>0);
  press('PageUp');
  assert.ok(editor.selectionStart<editor.value.length);
  click(find('[data-cmd="cancel"]'));
  assert.equal(notes.length,0);
});
test('search scrolls to a phrase spanning several lines of a long field note',()=>{
  resize(740,540);
  const needle='A long enough clue to extend across more than one line of a field note';
  notes.push({...clock,id:1,text:'Previous sentence.\n\n'.repeat(25)+needle});
  click(find('[data-tab="2"]'));
  const search=find('input');
  search.value=needle;
  search.dispatchEvent(new Event('input',{bubbles:true}));
  draw();
  assert.equal(find('mark').textContent,needle);
  const page=find('.journal-text');
  assert.ok(page.nativeScrollMax>0&&page.scrollTop>=page.nativeScrollMax*.9);
  notes.length=0;
  resize(1280,720);
});
test('short windows show the objective without duplicating the heading over the HUD',()=>{
  const cue=document.querySelector('.journal-cue');
  cue.hidden=false;
  cue.classList.add('tracked');
  cue.querySelector('strong').textContent='Tracked heading';
  cue.querySelector('.journal-objective').textContent='Read the map.';
  const g=createCanvas(1280,720).getContext('2d'),text=[];
  g.fillText=s=>text.push(s);
  paintTracker({W:640,H:480,g});
  assert.deepEqual(text,['Read the map.']);
  paintTracker({W:1280,H:720,g});
  assert.ok(text.includes('Tracked heading'));
  cue.hidden=true;
});
test('quest item opens the right party member’s inventory',()=>{
  click(find('[data-tab="0"]'));
  click(find('[data-entry="contract"]'));
  click(find('[data-cmd="show-item"]'));
  assert.deepEqual(selectedItem,{owner:0,id:123});
});
