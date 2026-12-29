import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {createHud} from './hud.mjs';
import {pollInput} from './input.mjs';

const find=selector=>document.querySelector(selector);
let hud,profile,help;
let prompts=0,quits=0,accept=false;
before(async()=>{
  profile=mkdtempSync(join(tmpdir(),'dx12-controls-'));
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir:profile,width:1280,height:720,
    confirmQuit(){prompts++;return accept;},onQuit(){quits++;}});
  await w.titleArt;
  find('#title').hidden=true;
  help=find('#help');
  find('#manageSaves').hidden=false;
  find('#exitGame').hidden=false;
  find('#exitGame').onclick=()=>w.chrome.webview.postMessage('quit');
  help.showModal();
  hud=createHud();
  hud.draw();
});
after(()=>{
  window.happyDOM.close();
  rmSync(profile,{recursive:true,force:true});
});
function resize(width,height){
  hud.event({type:'resize',width,height});
  hud.draw();
}
function mouse(type,x,y){
  hud.event({type,x,y,button:0,buttons:Number(type!=='mouseup')});
  hud.draw();
}
function click(el){
  const {x,y,width,height}=el.nativeRect;
  for(const type of ['mousedown','mouseup'])mouse(type,x+width/2,y+height/2);
}
function press(code){
  for(const type of ['keydown','keyup'])hud.event({type,code,key:code});
  hud.draw();
}

test('Esc guide layout tracks viewport dimensions while the footer stays visible',()=>{
  for(const [width,height,scale=1] of [[920,540],[1280,760],[1440,900],[2560,1440,4/3],
      [3840,2160,2],[3840,1080],[390,844],[320,480]]){
    resize(width,height);
    const r=help.nativeRect;
    assert.equal(devicePixelRatio,scale);
    const narrow=innerWidth<=760;
    assert.equal(r.width,Math.min(innerWidth*(narrow?.96:.94),1100));
    assert.ok(Math.abs((r.x*2+r.width)*scale-width)<1);
    const close=find('#help header button').nativeRect;
    const back=find('#help form button').nativeRect;
    const exit=find('#exitGame').nativeRect,saves=find('#manageSaves').nativeRect;
    assert.ok(exit.left>=r.left&&exit.width>=78&&exit.height>=30);
    assert.ok(exit.right<saves.left&&saves.right<back.left);
    assert.equal(exit.y,back.y);
    assert.ok(close.right<=r.right&&close.top>=r.top);
    assert.ok(back.bottom<=r.bottom&&back.right<=r.right);
    const tabs=[...help.querySelectorAll('.guide-tabs button')].map(el=>el.nativeRect);
    assert.ok(tabs.every((t,i)=>t.y===tabs[0].y&&(!i||t.left>=tabs[i-1].right)));
    if(narrow){
      const page=find('.control-page');
      assert.ok(page.nativeScrollMax>0);
      const p=page.nativeRect;
      hud.event({type:'wheel',x:p.left+4,y:p.top+8,deltaY:2000});
      hud.draw();
      assert.ok(find('#resolution').nativeRect.bottom<=back.top);
      assert.equal(find('#exitGame').nativeRect.y,exit.y);
    }else{
      const guide=find('#exploreGuide').nativeRect,settings=find('.options').nativeRect;
      assert.ok(guide.right<settings.left&&guide.top>settings.top);
      assert.ok(guide.bottom<=back.top&&settings.bottom<=back.top);
    }
  }
});
test('Win32 keeps the full frame and hits the same slider after switching to 4K and back',()=>{
  const volume=find('#volume');
  const before=volume.value,{width,height}=window.nativeFrame;
  let frame;
  const send=(...packet)=>pollInput({poll:()=>packet,resize:(w,h)=>{frame=[w,h];}},hud);
  for(const scale of [1,2,1]){
    const w=1920*scale,h=1080*scale;
    send(3,w,h,0,0,0);
    hud.draw();
    assert.deepEqual(frame,[w,h]);
    assert.deepEqual([innerWidth,innerHeight],[1920,1080]);
    assert.equal(help.nativeRect.width*devicePixelRatio,1100*scale);
    const r=volume.nativeRect;
    const x=Math.round((r.left+r.width*.75)*scale),y=Math.round((r.top+r.height/2)*scale);
    volume.value='0';
    send(7,x,y,0,1,0, 8,x,y,0,0,0);
    assert.ok(Math.abs(Number(volume.value)-75)<=1);
  }
  volume.value=before;
  resize(width,height);
});
test('Exit stays clickable without Saved games, supports keyboard and defaults to cancel',()=>{
  const leave=find('#exitGame');
  click(leave);
  assert.equal(prompts,1);
  assert.equal(quits,0);
  assert.equal(help.open,true);
  find('#manageSaves').hidden=true;
  resize(1280,720);
  leave.focus();
  press('Enter');
  assert.equal(prompts,2);
  assert.equal(quits,0);
  accept=true;
  click(leave);
  assert.equal(prompts,3);
  assert.equal(quits,1);
  // Both paths bypass the in-game warning: the title has no unsaved
  // play, and the save gallery calls reload only after its own prompt.
  accept=false;
  location.reload();
  find('#title').hidden=false;
  window.requestQuit();
  assert.equal(prompts,3);
  assert.equal(quits,3);
  find('#title').hidden=true;
  find('#manageSaves').hidden=false;
});
test('dragging the settings scrollbar leaves the guide fixed and sliders take keyboard input',()=>{
  resize(1280,720);
  const settings=find('.options'),r=settings.nativeRect;
  mouse('mousedown',r.right-3,r.top+5);
  mouse('mousemove',r.right-3,r.bottom-1);
  mouse('mouseup',r.right-3,r.bottom-1);
  assert.ok(settings.scrollTop>0);
  assert.equal(settings.scrollTop,settings.nativeScrollMax);
  assert.equal(find('#exploreGuide').scrollTop,0);
  hud.event({type:'wheel',x:r.left+5,y:r.top+8,deltaY:-500});
  hud.draw();
  assert.equal(settings.scrollTop,0);
  const volume=find('#volume');
  click(volume);
  assert.equal(volume.value,'50');
  press('ArrowRight');
  assert.equal(volume.value,'51');
  press('Home');
  assert.equal(volume.value,'0');
  press('End');
  assert.equal(volume.value,'100');
});
test('select and return buttons go through the live input handlers',()=>{
  const el=find('#thirdCamera');
  click(el);
  click(el.options[1]);
  assert.equal(el.value,'adaptive');
  click(find('#help form button'));
  assert.equal(help.open,false);
});
