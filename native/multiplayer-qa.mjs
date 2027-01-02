// Two hidden players and two headless guests, one loopback-only room.
// Run with the bundled Bun runtime: native/main.mjs --test-multiplayer
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {attachMultiplayer} from './multiplayer.mjs';
import {worldGuest,transferVerb} from '../dist/first-person/multiplayer.js';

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
  let runner,runnerStart,walkedDuringTalk=false,hostMenus;
  let sleep,otherPlayersAsleep=false;
  let sentIolo,returnedIolo=false;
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
        if(world.receipt.verb===28)assert.equal(world.receipt.result,1,'Guest could not start group sleep');
        if(world.receipt.verb===transferVerb){
          assert.equal(world.receipt.result,1,'Guest could not return Iolo to the host');
          returnedIolo=true;
        }
      }
      if(world.pack?.items.some(item=>item.shape===594))receivedGift=true;
      observer.receive(event.data);
      sample=observer.read()?.light;
      assert.ok(!sample?.nearby.some(row=>row.slot===observer.slot),'the guest heard their own conversation twice');
    }
    receive(event);
  };
  function lateJoin(name){
    const peer={};
    const lines=[],heard=new Map();
    const close=attachMultiplayer(peer,resolve(import.meta.dirname,'..'),true);
    let client,state,sawParty=false;
    peer.onMultiplayer=event=>{
      if(event.type==='closed')error=event.message||'Unexpected disconnect';
      if(event.type==='room')client??=worldGuest(event.slot,peer.ultimaMultiplayer);
      if(event.type==='state'){
        client.receive(event.data);
        const update=client.read();
        state=update?.light;
        for(const row of state?.nearby??[]){
          assert.ok(!row.choices&&!row.answers&&row.slot!==client.slot,'only the other player’s spoken words are public');
          const actor=state.objects.find(o=>o.id===row.id);
          assert.ok(actor?.actor&&Math.hypot(actor.x-state.x,actor.y-state.y)<=8,'a nearby speaker must be in range');
          if(row.slot===1)heard.set(row.serial,row);
        }
        for(const batch of update?.talks??[])lines.push(...batch.lines);
        if(state&&!state.follow&&state.objects.filter(o=>o.guest).length===2)sawParty=true;
      }
    };
    peer.ultimaMultiplayer({type:'join',relay:online,address:room.address,name,voice:false,password:$('multiplayerPassword').value});
    return {name,lines,heard,close,ready:()=>sawParty,read:()=>state,drive:(now,heading)=>client.drive(now,heading,true),
      give:(id,recipient)=>client.request(8,id,recipient)};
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
      console.log('Another guest walked while the first guest chose a response to Iolo');
      return;
    }
    // A companion may block the first direction out of a random spawn.
    runner.drive(now,[2,0,4,6,1,3,5,7][Math.floor((now-runnerStart.now)/220)%8]);
  }
  function* exchangeBoots(){
    const start=yield;
    const pack=window.document.querySelector('.inventory[open]');
    assert.ok(pack&&!engine.u7Paused,'Host inventory should open without pausing');
    const {items}=JSON.parse(engine.ccall('u7_fp_pack','string',['number'],[0]));
    const boots=items.find(item=>item.shape===587);
    const tile=()=>pack.querySelector('[data-id="'+boots.id+'"]');
    tile().click();
    const give=pack.querySelector('.inv-give');
    const friend=additional.find(peer=>[...give.options].some(o=>+o.value===peer.read().hero.id));
    assert.ok(friend,'Guest in reach of host');
    give.value=String(friend.read().hero.id);
    give.dispatchEvent(new window.Event('change'));
    while(tile())assert.ok((yield)-start<5000,'Host could not hand boots to a guest');
    const host=friend.read().objects.find(o=>o.host);
    assert.ok(friend.give(boots.id,host.id));
    while(!tile())assert.ok((yield)-start<9000,'Guest gift did not refresh host inventory');
    assert.ok(pack.open&&!engine.u7Paused,'Trading interrupted host inventory or paused the game');
    console.log('Guest returned the boots to the host’s open inventory');
  }
  function checkTranscript(){
    const overheard=additional.flatMap(peer=>[...peer.heard.values()]);
    assert.ok(overheard.some(line=>!line.reply&&line.face===1&&line.text),'nearby guests heard Iolo');
    assert.ok(overheard.some(line=>line.reply&&/^job$/i.test(line.text)&&line.speaker==='Guest'),
      'nearby guests heard the accepted job question');
    console.log('Nearby players overheard Iolo and the guest without receiving the choice menu');
    for(const {name,lines} of additional){
      const first=lines.find(line=>line.meeting?.player==='Guest'&&line.face===1);
      assert.ok(first,name+' saw the guest meeting with Iolo');
      const replies=lines.filter(line=>line.id===first.id&&line.reply);
      assert.ok(replies.some(line=>/^job$/i.test(line.text)&&line.speaker==='Guest'),name+' saw the job question');
    }
    const journal=$('journal');
    journal.querySelector('[data-tab="1"]').click();
    const row=[...journal.querySelectorAll('.journal-row')].find(el=>
      /Iolo/i.test(el.querySelector('strong').textContent)&&el.querySelector('small').textContent.includes('Guest'));
    assert.ok(row,'Host journal includes the guest conversation with Iolo');
    row.click();
    const jobs=[...journal.querySelectorAll('.journal-reply p')].filter(el=>/^job$/i.test(el.textContent));
    assert.equal(jobs.length,1,'Host sees the question exactly once');
    console.log('Host and both other guests received the Iolo conversation and the guest’s reply');
  }
  function* checkPlayerGate(){
    const live=()=>JSON.parse(engine.ccall('u7_fp_state','string',['number'],[0]));
    const from=live();
    const distance=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
    const friend=additional.reduce((a,b)=>distance(a.read(),from)>distance(b.read(),from)?a:b);
    const target=friend.read();
    press('KeyO','o');
    const picker=$('playerGate');
    assert.ok(picker?.open&&!engine.u7Paused,'Orb should open without pausing the world');
    const rows=[...picker.querySelectorAll('.stone-row')];
    assert.equal(rows.length,2,'only the two connected guests are destinations');
    rows.find(row=>row.querySelector('b').textContent.endsWith(friend.name)).click();
    assert.ok(picker.querySelector('.stone-name').textContent.endsWith(friend.name));
    const start=yield;
    picker.querySelector('[data-action="cast"]').click();
    assert.ok(!picker.open);
    let opened=false;
    for(;;){
      assert.ok((yield)-start<5000,'Timed out travelling to '+friend.name);
      const now=live(),gate=now.moongates?.find(g=>g.slot===0);
      if(!gate)continue;
      assert.equal(gate.target,target.hero.guest);
      assert.ok(gate.phase>0,'Gate failed with '+gate.phase);
      if(gate.phase===1){opened=true;continue;}
      assert.ok(opened&&gate.phase===2,'Host moongate opened and arrived');
      assert.equal(now.map,target.map);
      assert.ok(distance(now,from)>0&&distance(now,target)>0&&distance(now,target)<=6,'Host arrived beside the guest');
      assert.equal(distance(friend.read(),target),0,'Destination player stayed in place');
      console.log('Host opened the Orb with O and arrived through a moongate beside '+friend.name);
      break;
    }
  }
  // After the first guest leaves, keep playing with the two other guests.
  // Drive one through the regular network path with each host panel open.
  function* checkHostMenus(){
    assert.ok(walkedDuringTalk,'another player must be able to walk while the guest is speaking');
    const panels=[['I','.inventory'],['M','#atlas'],['J','#atlas.local'],['N','#journal'],['K','#company'],['F6','#crew']];
    for(const [letter,selector] of panels){
      const toggle=()=>letter==='F6'?press('F6','F6'):press('Key'+letter,letter.toLowerCase());
      toggle();
      if(letter==='I')yield* exchangeBoots();
      if(letter==='N')checkTranscript();
      if(letter==='M'||letter==='J'){
        const names=$('atlas').querySelector('.player-pins').getAttribute('aria-label');
        assert.ok(names.includes('North')&&names.includes('South'),'Map shows both remaining players');
      }
      const start=yield;
      let now=start;
      const {x,y}=runner.read();
      for(;;){
        assert.ok(window.document.querySelector(selector+'[open]'),'Host must have '+selector+' open');
        assert.ok(!engine.u7Paused,'Host '+selector+' paused the engine');
        const peer=runner.read();
        assert.ok(!peer.follow&&!peer.locked&&!peer.paused,'Host '+selector+' blocked a guest');
        if(peer.x!==x||peer.y!==y)break;
        assert.ok(now-start<5000,'Guest could not walk with host '+selector+' open');
        runner.drive(now,[2,0,4,6,1,3,5,7][Math.floor((now-start)/220)%8]);
        now=yield;
      }
      runner.drive(now,-1);
      console.log('Guest walked while host had '+selector+' open');
      toggle();
      // Give the stop packet time to arrive so this step can't also
      // count as movement in the next panel.
      while((yield)-now<300){}
      assert.ok(!window.document.querySelector('dialog[open]'),'Host could not close '+selector);
    }
    yield* checkPlayerGate();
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
  function sendIolo(to){
    press('KeyK','k');
    const panel=$('company');
    assert.ok(panel.open,'Open Party after sleep');
    const row=[...panel.querySelectorAll('.company-members button')].find(el=>/Iolo/.test(el.textContent));
    assert.ok(row,'Iolo must appear in the current leader’s party');
    row.click();
    const button=[...panel.querySelectorAll('.company-follow button')].find(el=>el.textContent.startsWith(to));
    assert.ok(button,'Missing recipient '+to+' in '+panel.querySelector('.company-follow').textContent);
    button.click();
    assert.ok(!panel.open);
    assert.ok(!engine.u7Paused);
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
    if(live.waitHours&&additional.length===2&&additional.every(p=>p.read()?.asleep&&p.read()?.locked)){
      assert.ok(live.asleep&&live.locked,'Host must sleep alongside the guests');
      otherPlayersAsleep=true;
    }
    // The engine can wake up a frame before the HUD samples the new state.
    if(otherPlayersAsleep&&!live.waitHours&&!live.locked&&!sentIolo&&$('hud').querySelector('.time-lapse').hidden){
      sendIolo('P2 ·');
      sentIolo=now;
    }
    if(sentIolo&&live.crewSerial&&!returnedIolo){
      assert.equal(live.crewResult,1,'Host could not send Iolo to P2');
      if(live.companions.some(p=>p.name==='Iolo')){
        returnedIolo=true;
        console.log('Iolo returned to the host after both players used the Party panel');
      }
    }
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
      assert.ok(otherPlayersAsleep,'The host and both other guests never slept together');
      assert.ok(returnedIolo,'Iolo must rejoin the host before P2 leaves');
      hostMenus??=checkHostMenus();
      if(!hostMenus.next(now).done)return;
      console.log('Four players received the shared world');
      for(const peer of additional.splice(0))peer.close();
    }
    if(quit===0&&!actor&&room.players.length===1){
      assert.ok(walk,'host never saw movement');
      assert.ok(hostMenus,'host menu checks never ran');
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
  function checkGuestSleep(now){
    if(!sleep){
      if(room.players.length<4||sample.locked||sample.follow)return;
      press('KeyK','k');
      assert.ok($('company').open,'Guest sleep panel');
      const button=$('company').querySelector('.company-time .gold');
      assert.equal(button.textContent,'Sleep together');
      assert.ok(!button.disabled,'Guest should be safe to sleep in Trinsic');
      $('company-hours').value='2';
      $('company-hours').dispatchEvent(new window.Event('input'));
      sleep={start:now,x:sample.x,y:sample.y,hour:sample.day*24+sample.hour};
      button.click();
      return;
    }
    assert.ok(now-sleep.start<10000,'Sleep never completed: '+$('notice').textContent);
    if(sample.waitHours){
      assert.ok(sample.locked&&sample.asleep,'Guest should be asleep');
      sleep.started=true;
      return;
    }
    if(!sleep.started||sample.locked)return;
    assert.ok(!sample.asleep&&!sample.waitReason,'Guest did not wake normally');
    assert.deepEqual([sample.x,sample.y],[sleep.x,sleep.y],'Sleep moved the guest');
    assert.ok(sample.day*24+sample.hour>=sleep.hour+2,'Sleep did not advance the clock');
    console.log('Guest started two hours of group sleep and woke in place');
    sleep.done=true;
    settled=now;
  }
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
    // Finish UI-driven requests before Iolo's fallback command, which
    // reserves the next request number outside the normal guest controls.
    if(!sleep?.done)return checkGuestSleep(now);
    if(!returnedIolo){
      assert.ok(now-sleep.start<18000,'Timed out waiting for the companion transfer');
      if(!sentIolo&&sample?.companions?.some(p=>p.name==='Iolo')){
        sendIolo('Host ·');
        sentIolo=now;
      }
      return;
    }
    assert.ok(!sample?.companions?.some(p=>p.name==='Iolo'),'Iolo left the guest party');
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
