// Exercise the actual character form and native hit areas without the engine or GPU.
import assert from 'node:assert/strict';
import {before,after,beforeEach,test} from 'node:test';
import {mkdtempSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {createHud} from './hud.mjs';
import {portraits} from '../dist/first-person/avatar-portraits.js';
import {setupPortraitPicker,setPortraitStatus} from '../dist/first-person/portrait-picker.js';

let hud,profile,dialog,form,picker;
before(async()=>{
  profile=mkdtempSync(join(tmpdir(),'avatar-form-'));
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir:profile,width:1280,height:720});
  hud=createHud();
  await w.titleArt;
  dialog=document.querySelector('#adventure');
  form=dialog.querySelector('form');
  picker=setupPortraitPicker(dialog);
  assert.equal(picker.value,'classic');
  dialog.showModal();
});
after(()=>{
  window.happyDOM.close();
  rmdirSync(profile);
});
beforeEach(()=>{
  picker.value='classic';
  form.querySelector('[value=male]').checked=true;
  setPortraitStatus(dialog);
  paint();
});

function paint(){
  window.invalidateOverlay();
  hud.draw();
}
function click(element){
  const r=element.nativeRect;
  assert.ok(r?.width&&r.height&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth);
  for(const type of ['mousedown','mouseup'])hud.event({type,x:r.left+r.width/2,y:r.top+r.height/2,button:0});
  paint();
}
function key(code){
  for(const type of ['keydown','keyup'])hud.event({type,code,key:code});
  paint();
}

test('the native menu exposes every portrait for both body types',()=>{
  assert.equal(form.elements.portrait,picker);
  assert.deepEqual([...picker.options].map(o=>o.textContent),['01','02','03','04','05','06','07']);
  assert.deepEqual([...picker.options].map(o=>[o.value,o.textContent]),portraits.map(p=>[p.id,p.label]));
  assert.equal(picker.options[0].value,'classic');
  for(const [i,{id}] of portraits.entries()){
    click(picker);
    click(picker.options[i]);
    for(const sex of ['female','male']){
      click(form.querySelector('[value='+sex+']'));
      assert.equal(form.elements.appearance.value,sex);
      assert.equal(form.elements.portrait.value,id);
    }
  }
});

test('left and right cycle portraits, and the popup resumes at the current selection',t=>{
  const changes=[];
  const changed=e=>changes.push(e.target.value);
  form.addEventListener('change',changed);
  t.after(()=>form.removeEventListener('change',changed));
  picker.focus();
  key('ArrowRight');
  key('ArrowLeft');
  key('ArrowLeft');
  assert.equal(picker.value,portraits.at(-1).id);
  key('Space');
  key('ArrowDown');
  key('Enter');
  assert.equal(picker.value,'classic');
  assert.deepEqual(changes,[portraits[1].id,'classic',portraits.at(-1).id,'classic']);
});

test('loading and failure notices preserve the previous adventure reminder',()=>{
  const note=form.querySelector('p'),line=form.querySelector('.portrait-status');
  note.textContent='Existing saves are available.';
  setPortraitStatus(dialog,'Loading portrait…');
  assert.ok(!line.hidden&&!line.classList.contains('failed'));
  setPortraitStatus(dialog,'Choose another portrait.',true);
  paint();
  assert.equal(line.textContent,'Choose another portrait.');
  assert.ok(line.classList.contains('failed'));
  setPortraitStatus(dialog);
  assert.ok(line.hidden);
  assert.equal(note.textContent,'Existing saves are available.');
});
