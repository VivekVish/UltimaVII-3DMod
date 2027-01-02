import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {createHud} from './hud.mjs';
import {checkoutRevision,installTitleTools} from './title-tools.mjs';
import {createSaveGallery} from '../dist/first-person/saves.js';

const $=s=>document.querySelector(s);
const root=mkdtempSync(join(tmpdir(),'dx12-title-'));
const revision='a'.repeat(40);
let hud,quit,finishTitleTools,opened=0,lookups=0,latest;
const departures=[],launches=[];
before(async()=>{
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir:root,width:1280,height:720,
    onQuit:()=>departures.push('quit'),onTitle:()=>departures.push('title')});
  await w.titleArt;
  $('#checkUpdates').dataset.revision=revision;
  finishTitleTools=await installTitleTools(root,async (url,opts)=>{
    assert.equal(url,'https://api.github.com/repos/VivekVish/UltimaVII-3DMod/git/ref/heads/main');
    assert.equal(opts.redirect,'error');
    assert.equal(opts.credentials,'omit');
    lookups++;
    if(!latest)throw Error('Offline');
    return Response.json({object:{sha:latest}});
  },async()=>{opened++;},async (folder,sha)=>{launches.push({folder,sha});});
  quit=document.createElement('button');
  quit.textContent='Exit game';
  $('#title footer').append(quit);
  for(const el of document.querySelectorAll('#title .commands button'))el.hidden=el.disabled=false;
  $('#loading').hidden=true;
  $('#start').textContent='Continue adventure';
  hud=createHud();
});
after(async()=>{
  await window.happyDOM.close();
  rmSync(root,{recursive:true,force:true});
});
function redraw(){window.invalidateOverlay();hud.draw();}
function resize(width,height){hud.event({type:'resize',width,height});redraw();}
function key(code,shiftKey=false){
  for(const type of ['keydown','keyup'])hud.event({type,code,key:code,shiftKey});
  redraw();
}
function click(el){
  const {left,top,width,height}=el.nativeRect;
  for(const type of ['mousedown','mouseup'])hud.event({type,x:left+width/2,y:top+height/2,button:0});
  redraw();
}
function checkBounds(elements){
  const prev=[];
  for(const el of elements){
    const r=el.nativeRect;
    assert.ok(r&&r.left>=0&&r.top>=0&&r.bottom<=innerHeight&&r.right<=innerWidth&&r.width>12&&r.height>12,
      'Missing or clipped '+el.outerHTML+' at '+innerWidth+'x'+innerHeight);
    for(const other of prev)assert.ok(r.top>=other.bottom||r.bottom<=other.top||
      r.left>=other.right||r.right<=other.left,'Overlapping controls at '+innerWidth+'x'+innerHeight);
    prev.push(r);
  }
}

test('all title commands, including replay, updates and exit, keep their own area and keyboard action',()=>{
  const buttons=[...document.querySelectorAll('#title button')];
  assert.equal(buttons.length,10);
  for(const [w,h] of [[3840,2160],[1440,900],[1280,720],[920,540],[800,600],[640,360],[390,844],[320,480]]){
    resize(w,h);
    checkBounds(buttons);
  }
  assert.equal(lookups,0);
  let clicked;
  for(const el of buttons){
    key('Tab');
    assert.equal(document.activeElement===el,true,el.textContent);
    if(el.id!=='checkUpdates'){
      el.onclick=()=>{clicked=el;};
      key('Enter');
      assert.equal(clicked===el,true,el.textContent);
      clicked=null;
      click(el);
      assert.equal(clicked===el,true,el.textContent);
    }
  }
  key('Tab',true);
  assert.equal(document.activeElement.id,'checkUpdates');
  assert.equal(lookups,0);
});

test('update checks run only on request and download requires a separate click',async()=>{
  assert.throws(()=>window.ultimaUpdateRequest('https://example.invalid/'));
  const status=$('#updateStatus'),link=$('#downloadUpdate'),close=$('#closeUpdates');
  for(const [sha,msg] of [[null,/reach GitHub/],[revision,/up to date/],['b'.repeat(40),/available/]]){
    latest=sha;
    click($('#checkUpdates'));
    assert.ok($('#updates').open);
    await new Promise(resolve=>setImmediate(resolve));
    redraw();
    assert.match(status.textContent,msg);
    assert.equal(link.hidden,!latest||latest===revision);
    assert.equal(opened,0);
    if(!link.hidden){
      checkBounds([link,close]);
      click(link);
      assert.equal(opened,1);
    }
    click(close);
    assert.ok(!$('#updates').open);
  }
  assert.equal(lookups,3);
});

test('the update action fits small screens, supports keyboard use and allows retry after a failed handoff',async()=>{
  const install=$('#installUpdate'),link=$('#downloadUpdate'),close=$('#closeUpdates'),dialog=$('#updates');
  const attempts=[],original=window.ultimaInstallUpdate;
  window.ultimaInstallUpdate=sha=>{
    const job=Promise.withResolvers();
    attempts.push({sha,...job});
    return job.promise;
  };
  try{
    latest='b'.repeat(40);
    click($('#checkUpdates'));
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(install.hidden,false);
    for(const [w,h] of [[3840,2160],[1280,720],[1920,390],[640,360],[390,844],[320,480]]){
      resize(w,h);
      checkBounds([dialog]);
      checkBounds([install,link,close]);
    }
    assert.equal(attempts.length,0);
    close.focus();
    key('Tab');
    assert.equal(document.activeElement===install,true);
    key('Enter');
    assert.equal(attempts.length,1);
    assert.equal(attempts[0].sha,latest);
    key('Escape');
    assert.ok(dialog.open);
    attempts[0].reject(Error('Cannot start'));
    await new Promise(resolve=>setImmediate(resolve));
    redraw();
    checkBounds([install,link,close]);
    click(install);
    assert.equal(attempts.length,2);
    attempts[1].reject(Error('Cannot start'));
    await new Promise(resolve=>setImmediate(resolve));
    key('Escape');
    assert.equal(dialog.open,false);
  }finally{
    window.ultimaInstallUpdate=original;
  }
});

test('only an open title dialog can start the desktop updater and request a normal exit',async()=>{
  const dialog=$('#updates');
  await assert.rejects(window.ultimaInstallUpdate(latest));
  dialog.showModal();
  await assert.rejects(window.ultimaInstallUpdate('bad argument'));
  $('#title').hidden=true;
  await assert.rejects(window.ultimaInstallUpdate(latest));
  $('#title').hidden=false;
  assert.deepEqual(launches,[]);
  assert.deepEqual(departures,[]);
  await window.ultimaInstallUpdate(latest);
  assert.deepEqual(departures.splice(0),['quit']);
  assert.deepEqual(launches,[]);
  await finishTitleTools();
  assert.deepEqual(launches,[{folder:root,sha:latest}]);
  dialog.close();
});

test('checkout versions support packed main, loose main and detached HEAD',()=>{
  const git=join(root,'.git');
  assert.equal(checkoutRevision(root),undefined);
  mkdirSync(join(git,'refs/heads'),{recursive:true});
  writeFileSync(join(git,'HEAD'),'ref: refs/heads/main\n');
  writeFileSync(join(git,'packed-refs'),'# packaged refs\r\n'+revision+' refs/heads/main\r\n');
  assert.equal(checkoutRevision(root),revision);
  writeFileSync(join(git,'refs/heads/main'),'b'.repeat(40));
  assert.equal(checkoutRevision(root),'b'.repeat(40));
  writeFileSync(join(git,'HEAD'),'c'.repeat(40));
  assert.equal(checkoutRevision(root),'c'.repeat(40));
});

test('Tab reaches the camera guide, all settings and footer actions with the focused control visible',()=>{
  const help=$('#help'),guide=$('#exploreGuide');
  assert.match(guide.textContent,/first person, third person and isometric/i);
  $('#title').hidden=true;
  $('#exitGame').hidden=$('#manageSaves').hidden=$('#openMultiplayer').hidden=false;
  help.showModal();
  for(const [w,h] of [[920,540],[390,480],[1280,720]]){
    resize(w,h);
    $('#help header button').focus();
    const tabs=[...help.querySelectorAll('.guide-tabs button')];
    const settings=[...help.querySelectorAll('.options button,.options input,.options select')];
    assert.equal(tabs.length,4);
    assert.deepEqual(settings.map(el=>el.id),['openDisplay','openMultiplayer','volume','speed','ambience','fov','invert',
      'autoEat','thirdCamera','cinematicKills','autosave','difficulty']);
    const footer=[...help.querySelectorAll('.help-actions button')];
    assert.equal(footer.length,3);
    for(const el of [...tabs,...(w>760?[guide]:[]),...settings,...footer]){
      key('Tab');
      assert.equal(document.activeElement===el,true,el.id||el.textContent);
      if(el===guide){
        key('PageDown');
        assert.ok(guide.scrollTop>0);
      }
      if(settings.includes(el)){
        const area=$(w>760?'.options':'.control-page').nativeRect;
        const r=el.nativeRect;
        assert.ok(r.top>=area.top-.01&&r.bottom<=area.bottom+.01,'Clipped '+el.id);
      }
    }
  }
  help.close();
});

test('hover instructions survive the move from HTML title attributes to the native overlay',()=>{
  const help=$('#help');
  help.showModal();
  resize(1280,900);
  const box=$('#autoEat').nativeRect;
  const clock=performance.now.bind(performance);
  let now=clock();
  performance.now=()=>now;
  try{
    const x=box.left+12,y=box.top+5;
    hud.event({type:'mousemove',x,y,buttons:0});
    const g=hud.draw().getContext('2d');
    const range=()=>Buffer.from(g.getImageData(x,y+24,192,38).data);
    const initial=range();
    now+=750;
    hud.draw();
    assert.ok(!initial.equals(range()));
    hud.event({type:'mousemove',x:0,y:0,buttons:0});
    redraw();
    assert.deepEqual(initial,range());
  }finally{
    performance.now=clock;
    help.close();
  }
});

test('the save gallery keeps actions reachable and confines keyboard focus to the active confirmation',()=>{
  const slots=[0,-1,-3,1,2,3,4,5,6].map(slot=>({slot,name:'Test save '+slot,time:1,day:0,level:3}));
  const gallery=createSaveGallery({entries:()=>slots},{close(){}});
  const action=name=>$('[data-action="'+name+'"]');
  $('#title').hidden=true;
  gallery.open({name:'Example'});
  for(const [width,height] of [[1280,720],[920,540],[800,600],[640,480],[390,844],[320,480]]){
    resize(width,height);
    if(!$('[data-slot="0"]').matches('[aria-pressed=true]'))key('ArrowDown');
    checkBounds(['close','new','remove','save','load','back','exit','quit'].map(action));
  }
  for(const name of ['load','remove','save','exit','quit']){
    click(action(name));
    assert.equal($('.save-check').hidden,false,name);
    checkBounds(['cancel','confirm'].map(action));
    for(const expected of ['confirm','cancel','confirm','cancel']){
      key('Tab');
      assert.equal(document.activeElement.dataset.action,expected);
    }
    key('Escape');
    assert.equal($('.save-check').hidden,true);
    assert.equal(gallery.visible,true);
  }
  key('ArrowDown');
  assert.equal(action('load').hidden,false);
  assert.equal(action('remove').hidden,true);
  assert.equal(action('save').hidden,true);
  key('F9');
  assert.equal(gallery.visible,false);
  gallery.open(null);
  redraw();
  for(const name of ['new','exit','quit','remove','save'])assert.equal(action(name).hidden,true);
  checkBounds(['load','close','back'].map(action));
  click(action('back'));
  assert.equal(gallery.visible,false);
  $('#saves').remove();
});

test('a host can choose a save above multiplayer without loading or changing any slot',()=>{
  const menu=$('#multiplayer'),slots=[-1,34,2].map(slot=>({slot,name:'Friday',time:slot+100}));
  Object.assign(slots[1],{day:4,location:'Trinsic',hour:9,minute:30});
  const selected=[],effects=[];
  const gallery=createSaveGallery({
    entries:()=>slots,
    request:()=>effects.push('request'),
    remove:()=>effects.push('remove')
  },{start:()=>effects.push('start'),close:()=>effects.push('close')});
  const action=name=>$('#saves [data-action="'+name+'"]');
  function pick(){
    gallery.pick(entry=>selected.push(entry));
    redraw();
    assert.ok(menu.open&&gallery.visible);
    assert.equal(action('load').textContent,'Select');
    checkBounds(['close','load','back'].map(action));
    for(const name of ['new','save','remove','exit','quit'])assert.ok(action(name).hidden);
  }
  menu.showModal();
  resize(1280,720);
  pick();
  key('ArrowDown');
  key('F5');
  key('Escape');
  assert.ok(menu.open&&!gallery.visible);
  pick();
  click(action('back'));
  assert.deepEqual(selected,[]);
  pick();
  click($('#saves [data-slot="34"]'));
  assert.equal($('#saves [data-slot="34"] small').textContent,'Day 5 in Trinsic');
  assert.equal($('#saves .save-scene b').textContent,'Day 5 in Trinsic');
  assert.equal($('#saves .save-scene span').textContent,'09:30');
  click(action('load'));
  assert.ok(menu.open&&!gallery.visible);
  pick();
  key('ArrowDown');
  key('ArrowDown');
  key('Enter');
  assert.ok(menu.open&&!gallery.visible);
  pick();
  const quick=$('#saves [data-slot="-1"]');
  click(quick);
  click(quick);
  assert.ok(menu.open&&!gallery.visible);
  assert.deepEqual(selected,[slots[1],slots[2],slots[0]]);
  assert.deepEqual(effects,[]);
  menu.close();
  gallery.open();
  redraw();
  assert.equal(action('load').textContent,'Load');
  click(action('back'));
  assert.deepEqual(effects,['close']);
  $('#saves').remove();
});

test('Save and return and Save and exit wait for the write and leave a failed save open',async()=>{
  let job;
  const store={entries:()=>[],request(slot,load){
    assert.equal(slot,-1);assert.equal(load,false);
    job=Promise.withResolvers();
    return job.promise;
  }};
  const gallery=createSaveGallery(store,{close(){}});
  gallery.open({name:'Test'});
  resize(1280,720);
  const action=name=>$('#saves [data-action="'+name+'"]');
  const done=[];
  for(const [name,result] of [['exit',null],['exit','title'],['quit','quit']]){
    click(action(name));
    assert.match($('#save-question').textContent,name==='quit'?/exit the game/:/title screen/);
    click(action('confirm'));
    assert.equal($('#saves').getAttribute('aria-busy'),'true');
    click(action('back'));
    assert.ok(gallery.visible);
    assert.deepEqual(departures,done);
    if(result){done.push(result);job.resolve();}
    else job.reject(Error('Cannot save'));
    await new Promise(resolve=>setImmediate(resolve));
    hud.draw();
    assert.deepEqual(departures,done);
    if(!result)assert.match($('#saves [role=status]').textContent,/Cannot save/);
  }
  click(action('back'));
  $('#saves').remove();
});
