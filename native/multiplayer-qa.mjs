// Two hidden players and two headless guests, one loopback-only room.
// Run with the bundled Bun runtime: native/main.mjs --test-multiplayer
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {attachMultiplayer} from './multiplayer.mjs';
import {worldGuest} from '../dist/first-person/multiplayer.js';

export async function createTest({window,engine,hud}){
  const joining=process.argv.includes('--test-guest');
  const online=/^127\.0\.0\.1:\d+$/.test(process.env.U7_TRANSIT_RELAY??'');
  const $=id=>window.document.getElementById(id);
  const key=(type,code,key)=>hud.event({type,code,key});
  const press=(code,k)=>{key('keydown',code,k);key('keyup',code,k);};
  const deadline=Date.now()+100000;
  const receive=window.onMultiplayer;
  const additional=[];
  let room,quit,error,world,started,first,walk,stopped,previous,choices=0,voice=0;
  window.onMultiplayer=event=>{
    if(event.type==='room')room=event;
    if(event.type==='closed'&&event.message)error=event.message;
    if(event.type==='state')world=JSON.parse(event.data);
    receive(event);
  };
  function lateJoin(name){
    const peer={};
    const close=attachMultiplayer(peer,resolve(import.meta.dirname,'..'),true);
    let client,sawParty=false;
    peer.onMultiplayer=event=>{
      if(event.type==='closed')error=event.message||'Unexpected disconnect';
      if(event.type==='room')client??=worldGuest(event.slot,peer.ultimaMultiplayer);
      if(event.type==='state'){
        client.receive(event.data);
        const state=client.read()?.light;
        if(state&&!state.follow&&state.objects.filter(o=>o.guest).length===2)sawParty=true;
      }
    };
    peer.ultimaMultiplayer({type:'join',relay:online,address:room.address,name,voice:false,password:$('multiplayerPassword').value});
    return {close,ready:()=>sawParty};
  }
  function connect(){
    $('titleMultiplayer').click();
    assert.ok($('multiplayer').open);
    assert.ok($('multiplayerVoice').checked);
    $('multiplayerVoice').click();
    assert.equal($('multiplayerVoice').checked,false);
    if(joining){
      $('multiplayerJoin').click();
      $('multiplayerAddress').value=process.env.U7_TEST_ADDRESS;
      $('multiplayerKey').value=process.env.U7_TEST_ROOM;
    }else if(!online)$('multiplayerRelay').click();
    $('multiplayerConnect').click();
  }
  function hostStep(now){
    if(!started){
      started=true;
      if(online){
        assert.ok($('multiplayer').open&&$('multiplayerNetwork').textContent.includes(room.address));
        assert.equal($('multiplayerBack').textContent,'Enter game');
        $('multiplayerBack').click();
      }
      const args=[process.argv[1],'--test-guest'];
      const dir=process.argv.indexOf('--game-dir');
      if(dir>0)args.push('--game-dir',process.argv[dir+1]);
      const child=spawn(process.execPath,args,{windowsHide:true,stdio:'inherit',
        env:{...process.env,U7_TEST_ROOM:$('multiplayerPassword').value,U7_TEST_ADDRESS:room.address}});
      child.on('exit',code=>quit=code??1);
      return;
    }
    if(quit!==undefined)assert.equal(quit,0,'guest failed');
    if(room.players.length===2&&!additional.length&&!walk){
      additional.push(lateJoin('North'),lateJoin('South'));
    }
    if(!window.ultimaStartup.finished)return;
    if(!$('skip').hidden&&!$('hud').classList.contains('skipping'))$('skip').click();
    if(!$('speech').hidden){
      const replies=$('answers');
      if(replies.firstElementChild&&previous!==replies.firstElementChild){
        previous=replies.firstElementChild;
        if(engine.fpAnswers.length){
          const wanted=choices?'No':'Yes';
          [...replies.children].find(el=>el.textContent.endsWith(wanted)).click();
          choices++;
        }else if(!$('hud').classList.contains('skipping'))press('Space',' ');
      }
    }
    const live=JSON.parse(engine.ccall('u7_fp_state','string',['number'],[0]));
    const actor=live.objects?.find(o=>o.guest===1);
    if(actor){
      first??=[actor.x,actor.y];
      if(!walk&&(actor.x!==first[0]||actor.y!==first[1])){
        walk=now;
        console.log('Host confirmed movement from the second player');
        return 'cooperative-play';
      }
    }
    if(quit===0&&!actor&&additional.length&&additional.every(p=>p.ready())){
      console.log('Four players received the shared world');
      for(const peer of additional.splice(0))peer.close();
    }
    if(quit===0&&!actor&&room.players.length===1){
      assert.ok(walk,'host never saw movement');
      if(!stopped){
        press('KeyH','h');
        $('openMultiplayer').click();
        assert.ok($('multiplayer').open);
        $('multiplayerLeave').click();
        stopped=true;
      }else if(!$('multiplayer').open){
        assert.equal(engine.u7Paused,false);
        return 'done';
      }
    }
  }
  function guestStep(now){
    if(!window.ultimaStartup.finished)return;
    assert.equal(engine.resume,false);
    const actor=world?.world.hero?.guest===1&&world.world.hero;
    if(!actor||world.world.locked)return;
    if(!first){
      first=[actor.x,actor.y];
      started=now;
      key('keydown','KeyW','w');
      return 'guest-view';
    }
    if(!walk){
      if(actor.x!==first[0]||actor.y!==first[1]){
        walk=now;
        key('keyup','KeyW','w');
        key('keyup','KeyD','d');
        press('KeyV','v');
      }else if(now-started>600){
        key('keyup','KeyW','w');
        key('keydown','KeyD','d');
      }
    }else if(now-walk>700&&voice===0&&room.players.length===4){
      assert.equal($('world').dataset.view,'third');
      // Host voice stays off. No local audio device is used.
      press('F7','F7');
      voice++;
      return 'guest-third-person';
    }else if(voice===1&&room.players[1].voice){
      assert.match($('multiplayerStatus').textContent,/Voice on/);
      press('F7','F7');
      voice++;
    }else if(voice===2&&!room.players[1].voice){
      press('Escape','Escape');
      assert.ok($('multiplayer').open);
      assert.equal($('multiplayerRoster').children.length,4);
      assert.equal($('multiplayerVoice').checked,false);
      $('multiplayerLeave').click();
      return 'done';
    }
  }
  connect();
  return {step({now}){
    if(error)throw Error(error);
    if(Date.now()>deadline)throw Error('Multiplayer timeout '+JSON.stringify({joining,choices,first,walk,quit}));
    if(room)return joining?guestStep(now):hostStep(now);
  }};
}
