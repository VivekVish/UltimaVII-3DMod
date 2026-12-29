import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {setupDom} from './dom.mjs';
import {createHud} from './hud.mjs';
import {pollInput} from './input.mjs';
import {installDisplayOptions} from '../dist/first-person/display-options.js';

test('display options restore the saved mode and keep real pointer targets through zoom and reset',async t=>{
  const saveDir=mkdtempSync(join(tmpdir(),'dx12-display-'));
  let fullscreen=true,toggles=0;
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir,width:3840,height:2160,fullscreen,
    onFullscreen(){fullscreen=!fullscreen;toggles++;}});
  t.after(async()=>{await w.happyDOM.close();rmSync(saveDir,{recursive:true,force:true});});
  await w.titleArt;
  const $=id=>document.getElementById(id);
  const hud=createHud();
  $('loading').hidden=true;
  $('displayMode').value='windowed';
  $('uiScale').value='1.25';
  $('resolution').value='1080p';
  const display=installDisplayOptions({player:w.chrome.webview,view:()=>null,save(){}});
  hud.draw();
  function click(el){
    assert.ok(hud.reachable(el),el.id||el.textContent);
    const r=el.nativeRect;
    const x=Math.round((r.left+r.width/2)*devicePixelRatio),y=Math.round((r.top+r.height/2)*devicePixelRatio);
    pollInput({poll:()=>[7,x,y,0,1,0,8,x,y,0,0,0]},hud);
    hud.draw();
  }
  assert.equal(fullscreen,false);
  assert.equal(toggles,1);
  assert.equal(devicePixelRatio,2.5);
  click($('titleDisplay'));
  assert.match($('displayOutput').textContent,/3840 × 2160/);
  assert.match($('displayReadout').textContent,/1920 × 1080/);
  click($('displayMode'));
  click($('displayMode').options[0]);
  assert.equal(fullscreen,true);
  display.toggle();
  assert.equal($('displayMode').value,'windowed');
  assert.equal(fullscreen,false);
  click($('uiScale'));
  click($('uiScale').options[0]);
  assert.equal(devicePixelRatio,1.6);
  click($('displayDefaults'));
  assert.equal(fullscreen,true);
  assert.equal(devicePixelRatio,2);
  assert.equal($('resolution').value,'auto');
  assert.equal($('uiScale').value,'1');
  for(const [width,height] of [[3440,1440],[800,450],[640,360],[320,480]]){
    hud.event({type:'resize',width,height});
    await Promise.resolve();
    hud.draw();
    assert.ok($('displayOutput').textContent.endsWith(width+' × '+height));
    for(const el of $('displayOptions').querySelectorAll('select,button'))assert.ok(hud.reachable(el),el.id);
    click($('resolution'));
    for(const option of $('resolution').options)assert.ok(hud.reachable(option),option.textContent);
    click($('resolution').options[0]);
  }
  click($('displayBack'));
  assert.equal($('displayOptions').open,false);
  assert.equal(toggles,4);
});
