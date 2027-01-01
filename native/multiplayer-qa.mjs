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
  const observer=joining?worldGuest(1,window.ultimaMultiplayer):null;
  let sample,settled,aimed,asked,job,answered,replySerial,lastAction=0,menuAt;
  let runner,runnerStart,walkedDuringTalk=false;
  let sendGiftAt,giftSent=false,receivedGift=false;
  let room,quit,error,world,started,first,walk,stopped,previous,choices=0,voice=0;
  window.onMultiplayer=event=>{
    if(event.type==='room')room=event;
    if(event.type==='closed'&&event.message)error=event.message;
    if(event.type==='state'){
      world=JSON.parse(event.data);
      if(world.receipt){
        lastAction=world.receipt.serial;
        console.log('Guest action',world.receipt.verb,'result',world.receipt.result);
      }
      if(world.pack?.items.some(item=>item.shape===594))receivedGift=true;
      observer.receive(event.data);
      sample=observer.read()?.light;
    }
    receive(event);
  };
  function lateJoin(name){
    const peer={};
    const close=attachMultiplayer(peer,resolve(import.meta.dirname,'..'),true);
    let client,state,sawParty=false;
    peer.onMultiplayer=event=>{
      if(event.type==='closed')error=event.message||'Unexpected disconnect';
      if(event.type==='room')client??=worldGuest(event.slot,peer.ultimaMultiplayer);
      if(event.type==='state'){
        client.receive(event.data);
        state=client.read()?.light;
        if(state&&!state.follow&&state.objects.filter(o=>o.guest).length===2)sawParty=true;
      }
    };
    peer.ultimaMultiplayer({type:'join',relay:online,address:room.address,name,voice:false,password:$('multiplayerPassword').value});
    return {close,ready:()=>sawParty,read:()=>state,drive:(now,heading)=>client.drive(now,heading,true)};
  }
  function checkGuestTurn(now,live){
    assert.ok($('speech').hidden,'a guest conversation must not take over the host HUD');
    assert.ok(!live.locked&&!engine.u7Paused,'the host can act while the guest speaks');
    for(const peer of additional)assert.ok(!peer.read()?.prompt,'guest dialogue leaked to another guest');
    if(walkedDuringTalk||!additional.length||!additional.every(peer=>peer.ready()))return;
    if(!runner){
      runner=additional.reduce((a,b)=>a.read().x>b.read().x?a:b);
      const {x,y}=runner.read();
      runnerStart={x,y,now};
    }
    const {x,y,locked,paused}=runner.read();
    assert.ok(!locked&&!paused,'another guest can act while Iolo speaks');
    if(x!==runnerStart.x||y!==runnerStart.y){
      runner.drive(now,-1);
      walkedDuringTalk=true;
      console.log('Another guest walked while Iolo spoke privately to the first guest');
      return;
    }
    // A companion may block the first direction out of a random spawn.
    runner.drive(now,[2,0,4,6,1,3,5,7][Math.floor((now-runnerStart.now)/220)%8]);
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
    const live=JSON.parse(engine.ccall('u7_fp_state','string',['number'],[0]));
    if(engine._u7_fp_talking(1))checkGuestTurn(now,live);
    else if(!$('speech').hidden){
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
    const actor=live.objects?.find(o=>o.guest===1);
    if(actor){
      // Wait for the initial empty pack, then hand over an actual item
      // while the recipient is looking at the inventory.
      if(!sendGiftAt&&JSON.parse(engine.ccall('u7_fp_guest_state','string',['number','number'],[1,0])).ack)
        sendGiftAt=now+1200;
      if(!giftSent&&now>=sendGiftAt&&!live.locked){
        const distance=Math.max(Math.abs(actor.x-live.x),Math.abs(actor.y-live.y));
        assert.ok(distance<=4,'Guest must be within reach to trade');
        const pack=JSON.parse(engine.ccall('u7_fp_pack','string',['number'],[0]));
        const dagger=pack.items.find(item=>item.shape===594);
        assert.ok(dagger);
        assert.equal(engine._u7_fp_item(8,dagger.id,actor.id),1);
        giftSent=true;
      }else if(giftSent&&live.transfer<0)assert.fail('Host gift rejected with result '+live.transfer);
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
      assert.ok(walkedDuringTalk,'another player must be able to walk while the guest is speaking');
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
  function speakToIolo(now){
    const p=sample?.prompt;
    if(p?.kind==='speech'){
      if(replySerial===p.serial||$('speech').hidden)return;
      const buttons=[...$('answers').children];
      if(!buttons[0]?.nativeRect)return;
      if(!p.choosing){
        replySerial=p.serial;
        press('Space',' ');
        return;
      }
      // Leave Iolo's menu open for a network peer to move on the shared map.
      menuAt??=now;
      if(!job&&now-menuAt<2400)return;
      const topic=buttons.find(button=>(job?/bye$/i:/job$/i).test(button.textContent));
      assert.ok(topic,'Iolo should offer '+(job?'goodbye':'a job topic'));
      if(!hud.reachable(topic)){
        topic.scrollIntoView({block:'nearest'});
        return;
      }
      replySerial=p.serial;
      const {left,top,width,height}=topic.nativeRect;
      for(const type of ['mousedown','mouseup'])hud.event({type,x:left+width/2,y:top+height/2,button:0});
      if(!job){
        job=true;
        return 'guest-conversation';
      }
      answered=true;
      console.log('Guest asked Iolo about his job and said goodbye');
      return;
    }
    if(!sample||sample.locked||sample.follow||sample.paused||room.players.length<4){settled=undefined;return;}
    if(answered)return 'done';
    if(asked){
      assert.ok(now-asked<12000,'Iolo did not answer the guest');
      return;
    }
    settled??=now;
    if(now-settled<700||!hud.capture())return;
    const npc=sample.objects.find(o=>o.npc===1);
    assert.ok(npc,'Iolo near the Avatar');
    if(!aimed){
      const marks=[...$('scale').children],i=marks.findIndex(el=>!el.hidden);
      const heading=i*5-(parseFloat(marks[i].style.left)-50)/.93;
      const bearing=Math.atan2(npc.x-sample.x,sample.y-npc.y)*180/Math.PI;
      const speed=Number($('speed').value)*.00022;
      const dx=Math.round(((bearing-heading+540)%360-180)*Math.PI/180/speed);
      hud.event({type:'mousemove',movementX:dx,movementY:Math.round(.19/speed),
        x:window.innerWidth/2,y:window.innerHeight/2});
      aimed=now;
      return;
    }
    if(now-aimed<150)return;
    asked=now;
    // A random party spawn can place another traveller under the reticle.
    if(/Iolo/i.test($('target').textContent)){
      press('KeyE','e');
      console.log('Guest used E to talk to Iolo');
    }else{
      observer.command({type:'act',serial:lastAction+1,verb:20,id:npc.id,arg:-1,x:0,y:0,z:0});
    }
  }
  let spoke=false,packAt,packReady,packShown=false,packChecked=false,equipping=false;
  function guestStep(now){
    if(!window.ultimaStartup.finished)return;
    assert.equal(engine.resume,false);
    if(!packChecked){
      if(!sample||sample.locked||sample.follow||sample.paused){settled=undefined;return;}
      settled??=now;
      if(now-settled<1200)return;
      if(!packAt){
        const avatar=sample.objects.find(o=>o.host);
        if(!avatar||Math.max(Math.abs(avatar.x-sample.x),Math.abs(avatar.y-sample.y))>4){
          observer.drive(now,-1,false,3);
          settled=now;
          return;
        }
        for(const code of ['F5','F9']){
          press(code,code);
          assert.match($('notice').textContent,/Only the host/);
        }
        press('KeyM','m');
        assert.ok($('atlas').open,'Guest world map');
        press('KeyM','m');
        assert.ok(!$('atlas').open);
        packAt=now;
        press('KeyI','i');
        return;
      }
      const pack=window.document.querySelector('.inventory[open]');
      assert.ok(now-packAt<12000,!pack?'Guest inventory did not open':
        !receivedGift?'Guest pack did not refresh after the gift':'Guest inventory did not show the equipped dagger');
      if(!pack)return;
      assert.equal(pack.querySelector('.inv-profile h3').textContent,'Guest');
      const gear=pack.querySelector('.inv-equipment [data-id]');
      if(!gear){
        const item=pack.querySelector('.inv-pack [data-id]');
        if(item&&!equipping){
          assert.ok(receivedGift,'Gift must arrive after opening the pack');
          item.click();
          pack.querySelector('[data-action=equip]').click();
          equipping=true;
        }
        return;
      }
      assert.match(gear.textContent+' '+gear.getAttribute('aria-label'),/dagger/i);
      packReady??=now;
      if(now-packReady<400)return; // Allow the 3D character preview to draw.
      if(!packShown){
        packShown=true;
        return 'guest-inventory';
      }
      press('KeyI','i');
      assert.ok(!pack.open,'Guest inventory did not close');
      console.log('Guest received the host’s dagger in their open inventory and equipped it');
      packChecked=true;
      settled=now;
      return;
    }
    if(!spoke){
      const mark=speakToIolo(now);
      if(mark!=='done')return mark;
      press('KeyN','n');
      assert.ok($('journal').open,'Guest journal');
      assert.ok($('journal').querySelector('.journal-row'),'Guest recorded the conversation');
      press('KeyN','n');
      assert.ok(!$('journal').open);
      spoke=true;
    }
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
    if(Date.now()>deadline)throw Error('Multiplayer timeout '+JSON.stringify({joining,choices,packChecked,asked,job,answered,first,walk,quit}));
    if(room)return joining?guestStep(now):hostStep(now);
  }};
}
