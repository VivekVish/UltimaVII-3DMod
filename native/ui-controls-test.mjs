import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {createHud} from './hud.mjs';

const find=selector=>document.querySelector(selector);
let hud,profile,help;
before(async()=>{
  profile=mkdtempSync(join(tmpdir(),'dx12-controls-'));
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir:profile,width:1280,height:720});
  await w.titleArt;
  find('#title').hidden=true;
  help=find('#help');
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
  for(const [width,height] of [[920,540],[1280,760],[1440,900],[2560,1440],[390,844]]){
    resize(width,height);
    const r=help.nativeRect;
    const narrow=width<=760;
    assert.equal(r.width,Math.min(width*(narrow?.96:.94),1100));
    assert.ok(Math.abs(r.x*2+r.width-width)<1);
    const close=find('#help header button').nativeRect;
    const back=find('#help form button').nativeRect;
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
    }else{
      const guide=find('#exploreGuide').nativeRect,settings=find('.options').nativeRect;
      assert.ok(guide.right<settings.left&&guide.top>settings.top);
      assert.ok(guide.bottom<=back.top&&settings.bottom<=back.top);
    }
  }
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
