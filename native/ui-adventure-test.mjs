// Exercise the original character preview bindings and the native pointer
// route. Leave the 3D callback queued so these checks never open a device.
import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {registerModules} from './modules.mjs';
import {setupDom} from './dom.mjs';
import {createHud} from './hud.mjs';
import {adventureBounds} from './ui-adventure.mjs';
import {spokenNameUI} from '../dist/first-person/spoken-name-ui.js';
import {spokenNameClient} from '../dist/first-person/spoken-name-client.js';

const dist=resolve(import.meta.dirname,'../dist');
const find=s=>document.querySelector('#adventure '+s);
let profile,hud,dialog,canvas,name;
before(async()=>{
  registerModules(dist);
  const {characterPreview}=await import('../dist/first-person/fitting.js');
  profile=mkdtempSync(join(tmpdir(),'dx12-character-'));
  const w=setupDom({dist,saveDir:profile,width:1280,height:720});
  globalThis.requestAnimationFrame=()=>1;
  globalThis.cancelAnimationFrame=()=>{};
  await w.titleArt;
  hud=createHud();
  dialog=document.getElementById('adventure');
  canvas=find('canvas');name=find('#avatarName');
  find('form p').textContent='Begin in Trinsic. Your existing save slots will stay available.';
  const show=characterPreview(dialog);
  dialog.showModal();
  show();
  name.select();
});
after(()=>{
  dialog?.close();
  window.happyDOM.close();
  rmSync(profile,{recursive:true,force:true});
});

function draw(){
  window.invalidateOverlay();
  return hud.draw();
}
function click(el,u=.5){
  const r=el.nativeRect;
  assert.ok(r.width>0&&r.height>0&&r.left>=0&&r.top>=0&&r.bottom<=innerHeight&&r.right<=innerWidth);
  for(const type of ['mousedown','mouseup']){
    hud.event({type,x:r.left+r.width*u,y:r.top+r.height/2,button:0,buttons:Number(type==='mousedown')});
  }
  draw();
}
function press(code,key=code){
  for(const type of ['keydown','keyup'])hud.event({type,code,key});
  draw();
}
function checkPreview(){
  const r=adventureBounds(canvas,innerWidth,innerHeight);
  assert.deepEqual([canvas.clientWidth,canvas.clientHeight],[r.width,r.height]);
  for(const k of ['x','y','width','height'])assert.equal(canvas.nativeRect[k],r[k]);
  return r;
}
test('character form and preview agree on the portrait size and support full figure',()=>{
  const expected=adventureBounds(canvas,innerWidth,innerHeight);
  assert.equal(canvas.clientWidth,expected.width,'Pre-render camera width');
  draw();
  const r=checkPreview();
  assert.equal(dialog.nativeRect.width,810);
  assert.ok(r.x+r.width<name.nativeRect.left);
  click(canvas);
  press('Space',' ');
  assert.ok(canvas.matches('.full-figure'));
  assert.equal(checkPreview().height,r.height-34);
  press('Home');
  assert.equal(checkPreview().height,r.height);
});
test('whole appearance labels respond and the name control shows invalid input',()=>{
  click(find('[value=female]'),.84);
  assert.equal(find('form').elements.appearance.value,'female');
  click(find('[value=male]'),.83);
  assert.equal(find('form').elements.appearance.value,'male');
  click(name);
  press('KeyR','R');
  assert.equal(name.value,'R');
  press('Backspace');
  assert.equal(name.value,'');
  assert.equal(name.validity.valid,false);
  const g=draw().getContext('2d');
  const r=find('fieldset').querySelector('input').nativeRect;
  const bytes=g.getImageData(name.nativeRect.left,r.bottom,name.nativeRect.width,140).data;
  assert.ok(bytes.some((v,i)=>i%4===0&&v>236&&bytes[i+1]<206&&bytes[i+2]<174));
  press('KeyA','A');
  let confirmed=false;
  find('form').onsubmit=e=>{e.preventDefault();confirmed=true;};
  click(find('[type=submit]'));
  assert.equal(confirmed,true);
});
test('compact layouts stack the portrait and keep all controls available',()=>{
  for(const [width,height] of [[920,540],[520,620],[360,480]]){
    hud.event({type:'resize',width,height});
    draw();
    const r=checkPreview();
    if(width<=680)assert.ok(r.y+r.height<name.nativeRect.top);
    for(const el of dialog.querySelectorAll('input,button,select')){
      if(el.closest('[hidden]'))continue;
      const b=el.nativeRect;
      assert.ok(b.right<=width&&b.bottom<=height&&b.left>=0&&b.top>=0,el.outerHTML);
    }
    click(find('[value=female]'));
    assert.equal(find('form').elements.appearance.value,'female');
  }
});
test('spoken names use optional downloads or local generation, even on small screens',async t=>{
  const panel=find('.spoken-name'),action=find('#voiceAction'),back=find('#voiceBack'),status=find('#voiceStatus');
  const calls=[];
  let state='missing',finish,download='download';
  const refresh=spokenNameUI(dialog);
  await refresh();
  assert.ok(panel.hidden);
  window.ultimaSpokenName=async(command,value)=>{
    calls.push([command,value]);
    if(value==='Wait')return new Promise(resolve=>{finish=resolve;});
    if(value==='Unavailable')throw Error('No generator');
    if(value==='Featured'){
      const size=16850000;
      if(command==='download')download='running';
      if(command==='cancel'||command==='remove')download='download';
      if(download==='running')return {state:download,size,done:size/2,total:size,message:'Downloading voice'};
      if(download==='busy')return {state:'busy',message:'Another voice is in progress.'};
      if(download==='failed')return {state:'download',size,message:'Download failed.'};
      return {state:download,size};
    }
    if(command==='generate')state='running';
    if(command==='cancel'||command==='remove')state='missing';
    return {state,done:26,total:348};
  };
  t.after(()=>{delete window.ultimaSpokenName;});
  const settle=async()=>{await new Promise(resolve=>setImmediate(resolve));draw();};
  const type=async text=>{
    name.value=text;
    name.dispatchEvent(new window.Event('input',{bubbles:true}));
    await settle();
  };
  // Pending and completed voice lookups must not move the field, the
  // portrait camera, or the Begin target underneath the pointer.
  const bounds=()=>[dialog,name,canvas,find('[type=submit]')].map(el=>{
    const {left,top,width,height}=el.nativeRect;
    return [left,top,width,height];
  });
  for(const [width,height] of [[1920,1080],[1280,720],[768,640],[360,480]]){
    hud.event({type:'resize',width,height});
    await type('Avatar');
    const initial=bounds();
    for(const value of ['', 'D', 'Featured', 'David', 'WWWWWWWWWWWWWWWW']){
      state=value.length>4?'ready':'missing';
      name.value=value;
      const lookup=refresh();
      draw();
      assert.deepEqual(bounds(),initial,'pending '+value+' at '+width);
      await lookup;draw();
      assert.deepEqual(bounds(),initial,'resolved '+value+' at '+width);
    }
  }
  calls.length=0;
  state='missing';
  for(const value of ['Avatar','  AVATAR ']){
    await type(value);
    assert.equal(panel.hidden,false);
    assert.match(status.textContent,/750/);
    assert.ok(action.hidden&&back.hidden);
  }
  for(const value of ['', 'Bad?', '...','-'])await type(value);
  assert.ok(panel.hidden);
  assert.deepEqual(calls,[]);
  await type('Wait');
  await type("  My   Name  ");
  finish({state:'ready'});
  await settle();
  assert.deepEqual(calls,[['status','Wait'],['status','My Name']]);
  assert.equal(action.textContent,'Generate voice');
  for(const [width,height] of [[1280,720],[920,540],[520,620],[360,480]]){
    hud.event({type:'resize',width,height});
    draw();
    click(action);
    assert.ok(!back.hidden);
    assert.match(status.textContent,/GB/);
    assert.match(status.textContent,/NVIDIA/);
    assert.equal(document.activeElement,back);
    checkPreview();
    for(const el of dialog.querySelectorAll('input,button,select')){
      if(!el.closest('[hidden]'))assert.ok(hud.reachable(el),el.outerHTML);
    }
    click(back);
    await settle();
  }
  assert.ok(calls.every(([command])=>command==='status'));
  click(action);
  click(action);
  await settle();
  assert.deepEqual(calls.at(-1),['generate','My Name']);
  assert.match(status.textContent,/26 of 348/);
  assert.ok(hud.reachable(find('[type=submit]')));
  click(action);
  await settle();
  assert.deepEqual(calls.at(-1),['cancel','My Name']);
  state='ready';
  await refresh();draw();
  assert.match(status.textContent,/My Name/);
  click(action);
  assert.notEqual(calls.at(-1)[0],'remove');
  click(action);
  await settle();
  assert.deepEqual(calls.at(-1),['remove','My Name']);
  await type('Unavailable');
  assert.match(status.textContent,/Could not/);
  assert.ok(hud.reachable(find('#cancelAdventure')));
  await type('Featured');
  assert.equal(action.textContent,'Download voice pack · 16.9 MB');
  assert.ok(calls.every(([command])=>command!=='download'));
  for(const [width,height] of [[1280,720],[360,480]]){
    hud.event({type:'resize',width,height});
    draw();
    assert.ok(hud.reachable(action)&&hud.reachable(find('[type=submit]')));
    checkPreview();
  }
  click(action);
  await settle();
  assert.deepEqual(calls.at(-1),['download','Featured']);
  assert.match(status.textContent,/50%/);
  assert.equal(action.textContent,'Stop download');
  click(action);
  await settle();
  assert.deepEqual(calls.at(-1),['cancel','Featured']);
  download='busy';
  await refresh();draw();
  assert.match(status.textContent,/Another voice/);
  assert.ok(action.hidden);
  download='failed';
  await refresh();draw();
  assert.match(status.textContent,/Download failed/);
  assert.match(action.textContent,/Retry download/);
  click(action);
  await settle();
  assert.deepEqual(calls.at(-1),['download','Featured']);
  download='ready';
  await refresh();draw();
  assert.match(status.textContent,/Featured/);
  click(action);
  assert.ok(!back.hidden);
  click(action);
  await settle();
  assert.deepEqual(calls.at(-1),['remove','Featured']);
  assert.match(action.textContent,/Download voice pack/);
  await type('Avatar');
  assert.ok(action.hidden);
});
test('the desktop client accepts the download command and keeps the requested name',async()=>{
  let receive;
  const send=spokenNameClient(message=>{
    assert.equal(message,'spoken|1|download|Featured|');
    receive({spokenName:1,value:{state:'running',size:16850000}});
  },handler=>{receive=handler;});
  assert.equal((await send('download','Featured')).state,'running');
  await assert.rejects(send('download','Featured|other'));
});
test('a missing preview or a form without portrait choices retains a usable character form',()=>{
  hud.event({type:'resize',width:1280,height:720});
  const optional=[...dialog.querySelectorAll('.portrait-choice,.portrait-status')];
  for(const el of optional)el.remove();
  draw();
  checkPreview();
  find('figure').hidden=true;
  draw();
  assert.equal(dialog.nativeRect.width,460);
  assert.equal(canvas.clientWidth,0);
  find('form p').before(...optional);
  draw();
  click(find('[value=male]'));
  assert.equal(find('form').elements.appearance.value,'male');
  find('#cancelAdventure').onclick=()=>dialog.close();
  click(find('#cancelAdventure'));
  assert.equal(dialog.open,false);
});
