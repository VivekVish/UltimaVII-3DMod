// Exercise the overlay and input bridge without a window, an engine or a GPU.
import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {mkdirSync,mkdtempSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {createHud} from './hud.mjs';

const $=id=>document.getElementById(id);
let hud,profile;
before(async()=>{
  const root=resolve(import.meta.dirname,'..');
  mkdirSync(join(root,'build'),{recursive:true});
  profile=mkdtempSync(join(root,'build','text-test-'));
  const w=setupDom({dist:join(root,'dist'),saveDir:profile,width:1280,height:760});
  hud=createHud();
  await w.titleArt;
  $('title').hidden=true;
  $('hud').hidden=false;
});
after(()=>{
  window.happyDOM.close();
  rmSync(profile,{recursive:true,force:true});
});

function paint(){
  window.invalidateOverlay();
  const ctx=hud.draw().getContext('2d');
  return (x,y)=>ctx.getImageData(x,y,1,1).data[3];
}
function pointer(el,type,deltaY=0){
  const r=el.nativeRect;
  hud.event({type,button:0,buttons:Number(type==='mousedown'),x:r.left+r.width/2,y:r.top+r.height/2,deltaY});
}
function click(el){
  pointer(el,'mousedown');pointer(el,'mouseup');
}

test('dialogue uses a full-width fade, centered text and compact inline choices',()=>{
  $('hud').className='cinematic';
  $('speech').hidden=false;
  $('speaker').textContent='Traveller';
  $('line').textContent='Where are we going?';
  const answers=$('answers');
  answers.innerHTML='<button class="active"><kbd>Y</kbd> Yes</button><button><kbd>N</kbd> No</button>';
  const alpha=paint(),left=answers.firstElementChild,right=answers.lastElementChild;
  assert.equal(alpha(640,380),0,'Unobstructed center of the scene');
  assert.ok(alpha(20,640)>170&&alpha(1260,640)>170,'Shade behind the whole line');
  assert.ok(alpha(128,750)>alpha(128,640)&&alpha(128,640)>alpha(128,500));
  assert.equal($('speech').nativeRect.width,1280);
  assert.equal($('line').nativeRect.left+$('line').nativeRect.width/2,640);
  assert.equal(left.nativeRect.top,right.nativeRect.top);
  assert.ok(left.nativeRect.width<130);
  assert.ok(Math.abs(left.nativeRect.left+right.nativeRect.right-1280)<1);
  assert.ok(Math.abs(right.nativeRect.left-left.nativeRect.right-24)<1);
  let choice;
  right.onclick=()=>{choice='no';};
  click(right);
  assert.equal(choice,'no');
});

test('long questions and answer lists scroll independently without losing the active answer',()=>{
  hud.event({type:'resize',width:920,height:540});
  const line=$('line'),answers=$('answers');
  $('speech').className='question';
  line.textContent=Array.from({length:30},(_,i)=>'Line '+i).join('\n');
  answers.innerHTML=Array.from({length:100},(_,i)=>'<button><kbd>'+i+'</kbd> Topic '+i+'</button>').join('');
  answers.firstElementChild.className='active';
  paint();
  assert.ok(line.nativeRect.height<=540*.44);
  assert.ok(answers.nativeRect.height<=540*.32);
  pointer(line,'wheel',120);
  assert.equal(line.scrollTop,120);
  assert.equal(answers.scrollTop,0);
  pointer(answers,'wheel',120);
  paint();
  assert.equal(line.scrollTop,120);
  assert.equal(answers.scrollTop,120);
  const last=answers.lastElementChild;
  answers.firstElementChild.className='';
  last.className='active';
  paint();
  assert.ok(last.nativeRect.bottom<=answers.nativeRect.bottom);
  assert.ok(last.nativeRect.top>=answers.nativeRect.top);
  let selected;
  last.onclick=()=>{selected=true;};
  click(last);
  assert.equal(selected,true);
});

test('skipping removes the speech shade immediately and retains the stop control',()=>{
  $('hud').className='skipping';
  $('skip').hidden=false;
  let stopped=false;
  $('skip').onclick=()=>{stopped=true;};
  const alpha=paint();
  assert.ok(alpha(450,532)<120);
  click($('skip'));
  assert.ok(stopped);
  $('speech').hidden=$('skip').hidden=true;
  $('hud').className='cinematic';
  $('next').hidden=false;
  let advanced=false;
  $('next').onclick=()=>{advanced=true;};
  paint();
  click($('next'));
  assert.ok(advanced);
});

test('movie caption has no opaque backing panel and the player can still seek',()=>{
  const movie=$('introMovie'),seek=$('introSeek');
  movie.showModal();
  movie.querySelector('.intro-caption').textContent='The journey begins.';
  seek.max='100';
  const alpha=paint();
  assert.equal(alpha(180,448),0);
  click(seek);
  assert.equal(Number(seek.value),50);
  movie.className='idle';
  const idle=paint();
  assert.equal(idle(50,535),0);
  movie.close();
});
