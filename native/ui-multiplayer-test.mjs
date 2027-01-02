import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {createHud} from './hud.mjs';
import {multiplayerMenu,startHostedAdventure} from '../dist/first-person/multiplayer-menu.js';
import {createSaveStore} from '../dist/first-person/save-store.js';

async function setup(t,existing=false){
  const saveDir=mkdtempSync(join(tmpdir(),'dx12-multiplayer-'));
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir,width:1280,height:720});
  t.after(async()=>{await w.happyDOM.close();rmSync(saveDir,{recursive:true,force:true});});
  await w.titleArt;
  const el=id=>document.getElementById(id);
  el('start').disabled=false;
  el('loading').hidden=true;
  const commands=[],entries=[],picker={};
  const menu=multiplayerMenu({available:true,playing:()=>el('title').hidden,send:command=>commands.push(command),
    adventures:{
      canContinue:()=>existing,canLoad:()=>existing,
      continueProgress:()=>'Day 12 in Paws',
      newCharacter:select=>{picker.character=select;},pickSave:select=>{picker.save=select;}
    },
    onClose:choice=>{if(choice)entries.push(choice);},
    onRegroup:()=>commands.push({type:'regroup'})});
  const hud=createHud();
  function redraw(){w.invalidateOverlay();hud.draw();}
  function click(id){
    const target=el(id);
    assert.ok(hud.reachable(target),id);
    const {left,top,width,height}=target.nativeRect;
    for(const type of ['mousedown','mouseup'])hud.event({type,x:left+width/2,y:top+height/2,button:0});
    redraw();
  }
  function key(code,key=code){
    for(const type of ['keydown','keyup'])hud.event({type,code,key});
    redraw();
  }
  function type(id,text){
    click(id);
    for(const c of text)key('Key'+c.toUpperCase(),c);
  }
  function receive(event){const result=menu.receive(event);redraw();return result;}
  function check(){
    for(const [width,height] of [[640,360],[320,480],[920,540],[3840,2160],[1280,720]]){
      hud.event({type:'resize',width,height});
      redraw();
      const box=el('multiplayer').nativeRect;
      assert.ok(box.left>0&&box.top>0&&box.right<innerWidth&&box.bottom<innerHeight);
      for(const e of el('multiplayer').querySelectorAll('input,button')){
        if(e.closest('[hidden]'))continue;
        assert.ok(hud.reachable(e),e.id+' at '+width+'x'+height);
        const r=e.nativeRect;
        assert.ok(r.left>=box.left&&r.right<=box.right&&r.top>=box.top&&r.bottom<=box.bottom);
      }
    }
  }
  redraw();
  return {el,hud,menu,commands,click,key,type,receive,check,redraw,entries,picker};
}

const players=[{slot:0,name:'Host',voice:true},{slot:1,name:'Robin',voice:true},
  {slot:2,name:'<b>A friend</b>',voice:false},{slot:3,name:'X'.repeat(24),voice:true}];
const room={type:'room',slot:0,players,address:'192.168.1.20'};
const closed={type:'closed',message:''};

test('Continue uses the matching save preview from older campaigns, never a newer slot',()=>{
  const current={time:40,slot:0,archiveTime:30};
  const preview={time:30,day:0,location:'Trinsic'};
  const FS={
    analyzePath:()=>({exists:true}),
    stat:()=>({mtime:new Date(40)}),
    readFile:path=>JSON.stringify(path.endsWith('/current.json')?current:preview)
  };
  const store=createSaveStore({FS});
  assert.equal(store.continueProgress(),'Day 1 in Trinsic');
  Object.assign(preview,{time:50,day:11,location:'Paws'});
  assert.equal(store.continueProgress(),'');
  Object.assign(current,{day:4,location:'Britain'});
  assert.equal(store.continueProgress(),'Day 5 in Britain');
});

test('title host chooses a world locally before sharing the invitation',async t=>{
  const {el,commands,click,receive,check,redraw,entries,picker}=await setup(t,true);
  const selected=id=>el('multiplayer'+id).getAttribute('aria-pressed')==='true';
  click('titleMultiplayer');
  assert.ok(selected('Continue'));
  assert.equal(el('multiplayerContinue').querySelector('small').textContent,'Day 12 in Paws');
  const password=el('multiplayerPassword').value;
  click('multiplayerNew');
  picker.character({name:'Mira',female:true,portrait:'classic'});
  redraw();
  assert.ok(selected('New'));
  assert.equal(el('multiplayerNew').querySelector('small').textContent,'Mira');
  click('multiplayerContinue');
  click('multiplayerLoad');
  assert.ok(selected('Continue'),'opening the picker alone preserves the last selection');
  const save={slot:37,name:'Friday · '+'Britannia '.repeat(6),time:34,day:0,location:'Trinsic'};
  picker.save(save);
  redraw();
  check();
  assert.ok(selected('Load'));
  assert.equal(el('multiplayerLoad').querySelector('small').textContent,'Day 1 in Trinsic · '+save.name);
  assert.equal(el('multiplayerContinue').querySelector('small').textContent,'Day 12 in Paws');
  assert.equal(commands.length,0);
  click('multiplayerJoin');
  assert.ok(el('multiplayerAdventure').hidden);
  click('multiplayerHost');
  assert.ok(selected('Load'));
  click('multiplayerConnect');
  assert.deepEqual(commands,[{type:'host',relay:true,password,name:'Avatar',voice:true}]);
  receive({...room,relay:true});
  receive({...room,relay:true,players:players.slice(0,2)});
  assert.deepEqual(entries,[],'guests joining the lobby cannot launch the game');
  click('multiplayerBack');
  assert.deepEqual(entries,[{kind:'load',save}]);
});

test('a stopped lobby starts nothing and a failed load cancels the invitation',async t=>{
  const {el,commands,click,receive,entries,picker,redraw,menu}=await setup(t,true);
  click('titleMultiplayer');
  click('multiplayerConnect');
  receive({...room,relay:true});
  click('multiplayerLeave');
  receive(closed);
  assert.deepEqual(entries,[]);
  click('titleMultiplayer');
  click('multiplayerLoad');
  const save={slot:-1,name:'Quicksave'};
  picker.save(save);
  redraw();
  click('multiplayerConnect');
  receive({...room,relay:true});
  click('multiplayerBack');
  assert.deepEqual(entries,[{kind:'load',save}]);
  menu.failStart('This save is damaged.');
  assert.equal(commands.at(-1).type,'leave');
  receive(closed);
  assert.ok(menu.active);
  assert.equal(el('multiplayerFeedback').textContent,'This save is damaged.');
  assert.equal(el('multiplayerInvite').textContent,'');
  click('multiplayerContinue');
  click('multiplayerConnect');
  receive({...room,relay:true});
  click('multiplayerBack');
  assert.deepEqual(entries.at(-1),{kind:'continue'});
});

test('title hosting defaults to new on an empty profile and never offers choices in play',async t=>{
  const {el,commands,click,receive,entries,picker,redraw}=await setup(t);
  click('titleMultiplayer');
  assert.equal(el('multiplayerNew').getAttribute('aria-pressed'),'true');
  assert.ok(el('multiplayerContinue').disabled&&el('multiplayerLoad').disabled);
  click('multiplayerNew');
  const character={name:'Mira',female:true,portrait:'classic'};
  picker.character(character);
  redraw();
  click('multiplayerRelay');
  click('multiplayerConnect');
  receive(room);
  assert.deepEqual(entries,[{kind:'new',character}],'direct IP enters the chosen game once');
  el('title').hidden=true;
  receive(closed);
  el('help').showModal();
  redraw();
  click('openMultiplayer');
  assert.ok(el('multiplayerAdventure').hidden);
  click('multiplayerConnect');
  receive({...room,relay:true});
  assert.equal(el('multiplayerBack').textContent,'Return');
  click('multiplayerBack');
  assert.equal(entries.length,1,'in-game hosting never starts another world');
  assert.equal(commands.length,2);
});

test('startup stages only the chosen adventure and refuses an invalid slot',async()=>{
  const log=[],engine={resume:true};
  const saves={
    busy:false,
    request(...args){log.push(args);this.busy=true;},
    restart(portrait){log.push(portrait);this.busy=true;}
  };
  const start=()=>log.push('play');
  const run=choice=>startHostedAdventure(choice,engine,saves,start);
  await run({kind:'continue'});
  assert.deepEqual(log,['play']);
  const save={name:'Friday',slot:0};
  await run({kind:'load',save});
  assert.deepEqual(log.slice(1),[[0,true,'',save],'play']);
  saves.busy=false;
  await run({kind:'new',character:{name:'Mira',female:true,portrait:'black'}});
  assert.deepEqual(log.slice(3),['black','play']);
  assert.deepEqual(engine,{resume:true,fpName:'Mira',fpFemale:true});
  saves.busy=false;
  saves.request=()=>Promise.reject(Error('Save damaged'));
  await assert.rejects(run({kind:'load',save}),/Save damaged/);
  assert.equal(log.length,5,'do not fall back to Continue after a failed selection');
});

test('host defaults, four-player roster, live voice, pause menu and stop hosting',async t=>{
  const {el,hud,menu,commands,click,key,receive,check,redraw}=await setup(t);
  click('titleMultiplayer');
  check();
  assert.equal(commands.length,0);
  assert.equal(el('multiplayerProtected').checked,true);
  const password=el('multiplayerPassword').value;
  assert.match(password,/^[a-km-np-z2-9]{6}$/);
  assert.equal(el('multiplayerRelay').checked,true);
  click('multiplayerRelay');
  assert.match(el('multiplayerHint').textContent,/Direct IP/);
  click('multiplayerName');
  key('Enter');
  assert.deepEqual(commands,[{type:'host',relay:false,password,name:'Avatar',voice:true}]);
  assert.ok(el('multiplayerConnect').disabled);
  receive(room);
  assert.equal(menu.active,false);
  el('title').hidden=true;
  el('hud').hidden=false;
  el('help').showModal();
  redraw();
  assert.ok(hud.reachable(el('difficulty')),'all settings fit with both menu buttons visible at 720p');
  click('openMultiplayer');
  assert.equal(el('help').open,false);
  check();
  assert.equal(el('multiplayerRoster').children.length,4);
  assert.equal(el('multiplayerRoster').querySelector('b'),null);
  assert.ok(el('multiplayerInvite').textContent.includes(password));
  assert.match(el('multiplayerNetwork').textContent,/192\.168\.1\.20/);
  assert.match(el('multiplayerStatus').textContent,/4\/4 · F7 Voice on/);
  click('multiplayerVoice');
  assert.deepEqual(commands.at(-1),{type:'voice',enabled:false});
  receive({...room,players:[{...players[0],voice:false}]});
  assert.ok(menu.active);
  assert.match(el('multiplayerStatus').textContent,/1\/4 · F7 Voice off/);
  click('multiplayerLeave');
  assert.deepEqual(commands.at(-1),{type:'leave'});
  receive(closed);
  assert.equal(menu.active,false);
  assert.ok(el('multiplayerStatus').hidden);
  assert.equal(el('multiplayerInvite').textContent,'');
  assert.equal(el('multiplayerPassword').value,'');
  menu.open();
  redraw();
  assert.ok(el('multiplayerJoin').closest('[hidden]'));
  assert.notEqual(el('multiplayerPassword').value,password);
  assert.ok(el('multiplayerProtected').checked);
});

test('open games require opt-out and Esc cancels a pending connection',async t=>{
  const {el,commands,click,key,receive,menu}=await setup(t);
  click('titleMultiplayer');
  click('multiplayerPassword');
  key('Backspace');
  click('multiplayerConnect');
  assert.equal(commands.length,0);
  assert.match(el('multiplayerFeedback').textContent,/password/);
  click('multiplayerProtected');
  click('multiplayerVoice');
  click('multiplayerConnect');
  assert.deepEqual(commands.at(-1),{type:'host',relay:true,name:'Avatar',voice:false,password:''});
  key('Escape');
  assert.deepEqual(commands.at(-1),{type:'leave'});
  assert.equal(receive(room),false);
  receive(closed);
  assert.equal(menu.active,false);
  click('titleMultiplayer');
  assert.ok(el('multiplayerProtected').checked);
  assert.ok(el('multiplayerPassword').value);
  assert.ok(!el('multiplayerVoice').checked);
});

test('guest keyboard entry, failed join, retry, voice warning and leave',async t=>{
  const {el,menu,commands,click,key,type,receive,check,redraw}=await setup(t);
  click('titleMultiplayer');
  click('multiplayerJoin');
  check();
  assert.equal(el('multiplayerKey').type,'password');
  type('multiplayerName','Robin');
  type('multiplayerAddress','300.5');
  key('Enter');
  assert.equal(commands.length,0);
  assert.match(el('multiplayerFeedback').textContent,/IPv4/);
  type('multiplayerAddress',room.address);
  type('multiplayerKey','abc');
  key('Enter');
  assert.deepEqual(commands.at(-1),{type:'join',relay:false,address:room.address,password:'abc',name:'Robin',voice:true});
  receive({type:'closed',message:'Wrong password'});
  assert.equal(el('multiplayerFeedback').textContent,'Wrong password');
  type('multiplayerKey','xyz');
  click('multiplayerConnect');
  assert.equal(commands.at(-1).password,'xyz');
  receive({...room,slot:1});
  assert.equal(el('multiplayerKey').value,'');
  assert.equal(menu.active,false);
  receive({type:'warning',message:'Microphone unavailable'});
  menu.open();redraw();
  assert.equal(el('multiplayerFeedback').textContent,'Microphone unavailable');
  assert.match(el('multiplayerHint').textContent,/WASD/);
  assert.equal(el('multiplayerInvite').textContent,'');
  check();
  click('multiplayerRegroup');
  assert.equal(commands.at(-1).type,'regroup');
  assert.ok(!menu.active);
  menu.open();redraw();
  click('multiplayerLeave');
  assert.deepEqual(commands.at(-1),{type:'leave'});
});

test('code host sees the invitation before entering, and the same code in play',async t=>{
  const {el,menu,commands,click,receive,check,redraw}=await setup(t);
  click('titleMultiplayer');
  click('multiplayerConnect');
  const {password,relay}=commands[0];
  assert.ok(relay);
  assert.equal(password.length,6);
  const online={...room,relay:true,address:'ABCD-2345'};
  receive(online);
  check();
  assert.ok(menu.active);
  assert.equal(el('multiplayerNetwork').textContent,'Game code  ABCD-2345');
  assert.ok(el('multiplayerInvite').textContent.includes(password));
  assert.equal(el('multiplayerBack').textContent,'Enter game');
  assert.ok(el('multiplayerRegroup').hidden);
  receive({type:'relayStatus',message:'Retrying…'});
  assert.equal(el('multiplayerFeedback').textContent,'Retrying…');
  receive({type:'relayStatus',message:''});
  assert.ok(el('multiplayerFeedback').hidden);
  click('multiplayerBack');
  el('title').hidden=true;
  menu.open();redraw();
  assert.equal(el('multiplayerNetwork').textContent,'Game code  ABCD-2345');
  assert.ok(el('multiplayerInvite').textContent.includes(password));
  click('multiplayerLeave');
  receive(closed);
  assert.equal(el('multiplayerNetwork').textContent,'');
});

test('join accepts mixed case game codes without a dash and rejects ambiguous characters',async t=>{
  const {el,commands,click,type,receive,menu,redraw}=await setup(t);
  click('titleMultiplayer');
  click('multiplayerJoin');
  type('multiplayerAddress','ABCD-01IL');
  click('multiplayerConnect');
  assert.equal(commands.length,0);
  assert.match(el('multiplayerFeedback').textContent,/game code/);
  type('multiplayerAddress','aBcd2345');
  type('multiplayerKey','sandy2');
  click('multiplayerConnect');
  assert.deepEqual(commands[0],{type:'join',name:'Guest',voice:true,relay:true,address:'ABCD-2345',password:'sandy2'});
  receive({...room,slot:1,relay:true,address:'ABCD-2345'});
  assert.ok(!menu.active);
  menu.open();redraw();
  assert.ok(el('multiplayerInvite').hidden);
  assert.equal(el('multiplayerNetwork').textContent,'Game code  ABCD-2345');
});
