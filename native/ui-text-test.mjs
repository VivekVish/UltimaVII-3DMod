// Exercise the overlay and input bridge without a window, an engine or a GPU.
import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {mkdirSync,mkdtempSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {createHud} from './hud.mjs';
import {showRecovery} from '../dist/first-person/recovery.js';
import {showWalkArrow} from '../dist/first-person/walk-arrow.js';
import {setTimeout as wait} from 'node:timers/promises';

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

test('moving the reticle redraws immediately and clearing its position restores centered aim',()=>{
  const aim=$('reticle').style;
  const alpha=paint();
  assert.ok(alpha(640,380)>100);
  try{
    aim.left='62.5%';aim.top='25%';
    assert.ok(hud.draw());
    assert.ok(alpha(800,190)>100);
    assert.equal(alpha(640,380),0);
    assert.equal(hud.draw(),null);
  }finally{
    aim.left=aim.top='';
  }
  assert.ok(hud.draw());
  assert.ok(alpha(640,380)>100);
  assert.equal(alpha(800,190),0);
});

test('the walking arrow turns around its tip and changes length on sprint without moving the pointer',()=>{
  const aim=$('reticle'),alpha=paint();
  const right={angle:Math.PI/2,pace:0};
  try{
    showWalkArrow(aim,{angle:0,pace:-1},false);
    assert.ok(hud.draw());
    assert.ok(alpha(640,398)>200,'short shaft below the upward tip');
    assert.equal(alpha(640,409),0);
    showWalkArrow(aim,right,false);
    assert.ok(hud.draw());
    assert.ok(alpha(611,380)>200,'medium shaft left of the rightward tip');
    assert.equal(alpha(640,398),0);
    assert.equal(alpha(597,380),0);
    showWalkArrow(aim,right,true);
    assert.ok(hud.draw(),'Shift redraws a stationary arrow');
    assert.ok(alpha(597,380)>200,'long shaft while running');
    assert.equal(alpha(587,380),0);
    showWalkArrow(aim,{angle:-Math.PI/2,pace:1},false);
    assert.ok(hud.draw(),'direction changes redraw at the same pace');
    assert.ok(alpha(683,380)>200,'shaft right of the leftward tip');
    assert.equal(alpha(597,380),0);
  }finally{
    showWalkArrow(aim,null,false);
  }
  assert.ok(hud.draw());
  assert.ok(alpha(640,380)>100,'centered diamond returns');
  assert.equal(alpha(611,380),0);
});

test('turning and holding a key update the compass without repainting the full HUD',async()=>{
  const mark=document.createElement('span');
  mark.textContent='N';
  mark.style.left='50%';
  $('scale').append(mark);
  window.lookSession=true;
  const uploads=[];
  const upload=(layer,canvas)=>uploads.push({layer,width:canvas.width,height:canvas.height,pixels:Buffer.from(canvas.data())});
  try{
    paint();
    assert.equal(hud.layers,3);
    assert.ok(hud.drawLayers(upload));
    assert.deepEqual(uploads.map(u=>u.layer),[1,2,3]);
    assert.equal(hud.drawLayers(upload),false);
    hud.event({type:'keydown',code:'KeyW',key:'w'});
    hud.event({type:'keydown',code:'KeyW',key:'w',repeat:true});
    hud.event({type:'keyup',code:'KeyW',key:'w'});
    mark.style.left='35%';
    await wait(40);
    assert.equal(hud.draw(),null);
    assert.ok(hud.drawLayers(upload));
    const strip=uploads.at(-1);
    assert.deepEqual([uploads.length,strip.layer,strip.width,strip.height],[4,2,512,64]);
    assert.ok(!strip.pixels.equals(uploads[1].pixels));
    for(const scale of [1,2,1]){
      hud.event({type:'resize',width:1920*scale,height:1080*scale});
      paint();
      assert.ok(hud.drawLayers(upload));
      const {layer,width,height}=uploads.at(-2);
      assert.deepEqual([layer,width,height],[2,512*scale,64*scale]);
      assert.equal(uploads.at(-1).layer,3);
    }
    $('hud').className='cinematic';
    paint();
    assert.equal(hud.layers,1);
    assert.equal(hud.drawLayers(upload),false);
  }finally{
    mark.remove();
    window.lookSession=false;
    $('hud').className='';
    hud.event({type:'resize',width:1280,height:760});
  }
});

test('clock and route changes only upload the text strip, even at ultrawide resolution',async()=>{
  const location=$('location'),guidance=$('guidance');
  const uploads=[];
  const upload=(layer,canvas)=>{
    uploads.push({layer,width:canvas.width,height:canvas.height,pixels:Buffer.from(canvas.data())});
  };
  try{
    hud.event({type:'resize',width:3440,height:1440});
    location.textContent='Trinsic · 08∶00';
    guidance.hidden=false;
    guidance.textContent='Road · 20 tiles';
    paint();
    hud.drawLayers(upload);
    const initial=uploads.at(-1);
    assert.equal(initial.layer,3);
    assert.ok(initial.pixels.some(Boolean));
    assert.ok(initial.pixels.length<1024*1024);
    $('hud').className='wizard-eye';
    paint();
    assert.ok(hud.drawLayers(upload));
    assert.ok(!uploads.at(-1).pixels.equals(initial.pixels),'wizard eye hides guidance');
    $('hud').className='';
    paint();
    assert.ok(hud.drawLayers(upload));
    assert.ok(uploads.at(-1).pixels.equals(initial.pixels),'leaving wizard eye restores the route');
    for(const change of [
      ()=>location.textContent='Trinsic · 08∶01',
      ()=>guidance.textContent='Road · 19 tiles',
      ()=>guidance.classList.add('span'),
      ()=>guidance.hidden=true
    ]){
      const previous=uploads.at(-1);
      uploads.length=0;
      change();
      await wait(40);
      assert.equal(hud.draw(),null,'no full-screen repaint after snapshot');
      assert.ok(hud.drawLayers(upload));
      assert.deepEqual(uploads.map(u=>u.layer),[3]);
      assert.ok(!uploads[0].pixels.equals(previous.pixels));
      assert.equal(hud.drawLayers(upload),false);
    }
    $('hud').className='engaged';
    paint();
    assert.equal(hud.layers,2);
    hud.drawLayers(upload);
    location.textContent='Trinsic · 08∶02';
    assert.equal(hud.drawLayers(upload),false);
    $('hud').className='';
    paint();
    assert.ok(hud.drawLayers(upload));
    assert.equal(uploads.at(-1).layer,3);
  }finally{
    $('hud').className='';
    guidance.classList.remove('span');
    guidance.hidden=true;
    location.textContent=guidance.textContent='';
    hud.event({type:'resize',width:1280,height:760});
  }
});

test('overhead portraits leave the world clear and long replies scroll independently of the speaker',()=>{
  const line=$('line'),answers=$('answers'),speech=$('speech');
  const speaker=$('speakerPortrait'),avatar=$('avatarPortrait');
  $('hud').className='cinematic';
  speech.className='overhead replying question';
  speech.hidden=speaker.hidden=avatar.hidden=false;
  $('speaker').textContent='Traveller';
  $('respondent').textContent='Avatar';
  line.textContent=Array.from({length:28},(_,i)=>'Line '+i).join('\n');
  answers.innerHTML=Array.from({length:65},(_,i)=>'<button>Tell me about '+i+'</button>').join('');
  const last=answers.lastElementChild;
  last.className='active';
  let selected=false;
  last.onclick=()=>{selected=true;};
  try{
    for(const [w,h] of [[1280,760],[640,360],[480,800],[1920,1080]]){
      hud.event({type:'resize',width:w,height:h});
      const alpha=paint();
      assert.ok(alpha(w/2,h/2)<20,'only the edge of a drop shadow may reach the center');
      assert.ok(line.nativeRect.bottom<h/2&&answers.nativeRect.top>h/2);
      assert.ok(line.nativeRect.left>Math.min(w*.16,h*.21,244));
      assert.ok(hud.reachable(last));
      const offset=answers.scrollTop;
      assert.ok(offset>0);
      line.scrollTop=0;
      pointer(line,'wheel',80);
      paint();
      assert.equal(line.scrollTop,80);
      assert.equal(answers.scrollTop,offset);
    }
    click(last);
    assert.ok(selected);
    speech.className='overhead';
    speaker.hidden=avatar.hidden=true;
    answers.innerHTML='<button>Continue</button>';
    line.textContent='You hear a voice.';
    paint();
    assert.ok(line.nativeRect.left<100,'no blank frame for an unseen speaker');
    assert.ok(hud.reachable(answers.firstElementChild));
  }finally{
    speech.className='';
    speech.hidden=speaker.hidden=avatar.hidden=true;
    line.scrollTop=answers.scrollTop=0;
    hud.event({type:'resize',width:1280,height:760});
  }
});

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

test('Unconscious retains separate health, party and F9 instructions even in a short window',()=>{
  $('speech').hidden=$('next').hidden=true;
  $('hud').className='';
  const panel=$('recovery');
  window.invalidateOverlay();
  const g=hud.draw().getContext('2d');
  const fill=g.fillText;
  const marks=[];
  g.fillText=function(text,x,y,...args){marks.push({text,x,y});fill.call(this,text,x,y,...args);};
  try{
    for(const [width,height] of [[640,360],[1280,720],[1920,1080]]){
      hud.event({type:'resize',width,height});
      marks.length=0;
      showRecovery(panel,'down',true,{hp:-2,combat:true,companions:[{id:0,poisoned:true}]});
      paint();
      const yOf=text=>marks.find(m=>m.text.includes(text))?.y;
      const ys=['UNCONSCIOUS','HP','Poison','F9'].map(yOf);
      assert.ok(ys.every((y,i)=>y>0&&y<height&&(!i||y>ys[i-1]+12)));
      for(const [stage,label] of [['fallen','FALLEN'],['returning','AWAKENING']]){
        showRecovery(panel,stage);
        marks.length=0;
        paint();
        assert.ok(yOf(label));
        assert.equal(yOf('F9'),undefined);
      }
    }
  }finally{
    g.fillText=fill;
    showRecovery(panel,null);
  }
});

test('charging, critical healing shortcuts and waiting update even when no HUD wording changes',async()=>{
  hud.event({type:'resize',width:1280,height:720});
  const warning=$('generatorWarning'),hp=$('vitals').querySelector('.hp');
  const bar=document.createElement('div'),waitPanel=document.createElement('div');
  bar.className='quick-bar';
  bar.innerHTML='<span class="quick-cell" data-quick="1"><i>A</i></span>';
  waitPanel.className='time-lapse';
  waitPanel.textContent='Waiting';
  waitPanel.hidden=true;
  hp.classList.add('critical');
  $('hud').append(bar,waitPanel);
  warning.hidden=false;
  warning.style.setProperty('--charge','10%');
  window.invalidateOverlay();
  const g=hud.draw().getContext('2d');
  const pixel=()=>g.getImageData(640,249,1,1).data[0];
  assert.ok(pixel()<110);
  warning.style.setProperty('--charge','90%');
  await wait(50);
  assert.ok(hud.draw());
  assert.ok(pixel()>130);
  const area=()=>Buffer.from(g.getImageData(646,656,16,17).data);
  const normal=area();
  bar.firstChild.classList.add('healing');
  await wait(50);
  assert.ok(hud.draw());
  assert.ok(!normal.equals(area()));
  let opened=false;
  $('packKey').onclick=()=>{opened=true;};
  waitPanel.hidden=false;
  paint();
  click($('packKey'));
  assert.equal(opened,false);
  waitPanel.remove();bar.remove();warning.hidden=true;
  hp.classList.remove('critical');
  paint();
  click($('packKey'));
  assert.equal(opened,true);
});

test('resizing reflows the highlighted reply without cancelling manual scrolling',()=>{
  $('hud').className='cinematic';
  $('speech').hidden=false;
  $('speech').className='question';
  $('line').textContent='What else wouldst thou know?';
  const answers=$('answers');
  answers.innerHTML=Array.from({length:40},(_,i)=>'<button><kbd>'+i+'</kbd> Tell me about topic '+i+'</button>').join('');
  const last=answers.lastElementChild;
  last.className='active';
  function resize(width,height){
    hud.event({type:'resize',width,height});
    paint();
    assert.ok(hud.reachable(last),'highlighted reply at '+width+'×'+height);
    assert.ok(last.nativeRect.top>=answers.nativeRect.top);
    assert.ok(last.nativeRect.bottom<=answers.nativeRect.bottom);
  }
  // The scaled ultrawide layout wraps the list. A wider 32:9 window
  // fits every row and should reset the previous scroll offset.
  resize(3440,1440);
  assert.ok(answers.nativeScrollMax>0);
  resize(3840,1080);
  assert.equal(answers.nativeScrollMax,0);
  resize(1440,900);
  resize(920,540);
  const previous=answers.scrollTop;
  assert.ok(previous>120);
  pointer(answers,'wheel',-120);
  paint();
  assert.equal(answers.scrollTop,previous-120);
  resize(640,360);
  resize(3440,1440);
  resize(3840,1080);
  assert.equal(answers.scrollTop,0);
  let selected=false;
  last.onclick=()=>{selected=true;};
  click(last);
  assert.ok(selected);
});

test('short windows keep the stamina border and all six quick slots clear of shortcut buttons',()=>{
  $('hud').className='';
  $('speech').hidden=true;
  $('stamina').hidden=false;
  const bar=document.createElement('div');
  bar.className='quick-bar';
  bar.innerHTML=Array.from({length:6},(_,i)=>'<span class="quick-cell" data-quick="'+(i+1)+'"><i>S</i></span>').join('');
  $('hud').append(bar);
  window.invalidateOverlay();
  const g=hud.draw().getContext('2d'),fill=g.fillRect;
  const cells=[];
  let bottom;
  g.fillRect=function(x,y,w,h){
    // Meter borders are painted in translated, skewed coordinates.
    if(x===-1&&y===-1&&h===9)bottom=this.getTransform().f+y+h;
    if(w===h&&w>=20)cells.push(new DOMRect(x,y,w,h));
    return fill.call(this,x,y,w,h);
  };
  try{
    for(const [width,height] of [[640,360],[512,288],[380,270],[920,540],[1280,720]]){
      hud.event({type:'resize',width,height});
      cells.length=0;bottom=undefined;
      paint();
      assert.ok(bottom<=height,'stamina at '+height+'px');
      assert.equal(cells.length,6);
      for(const key of $('keys').querySelectorAll('button')){
        assert.ok(hud.reachable(key));
        const r=key.nativeRect;
        for(const cell of cells)assert.ok(r.left>=cell.right||r.right<=cell.left||
          r.top>=cell.bottom||r.bottom<=cell.top,key.textContent+' overlaps a quick slot at '+width+'px');
      }
    }
  }finally{
    g.fillRect=fill;
    bar.remove();
    $('stamina').hidden=true;
  }
});
