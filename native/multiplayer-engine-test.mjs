// node --test native/multiplayer-engine-test.mjs
// Each process runs the shipped Exult build against the same temporary host save.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import {setupDom} from './dom.mjs';
import {loadEngine} from './engine.mjs';
import {stand} from './child-defense-qa.mjs';
import {installUsecodeFixes} from '../dist/first-person/usecode-fixes.js';
import {worldGuest,worldHost} from '../dist/first-person/multiplayer.js';
import {startHostedAdventure} from '../dist/first-person/multiplayer-menu.js';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {createSaveStore} from '../dist/first-person/save-store.js';

// In a private VM only, make Iolo's first double-click take the original
// party to Paws or Despise. His second takes them home, even after a reload.
function trip(x,y){
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const travel=(x,y)=>[0x14,...push(y),...push(x),0x1e,3,0,...push(-357),0x39,0x3e,0,2];
  const home=[...travel(1076,2214),0x25];
  return [0x42,0x96,1,0x05,home.length,0,...home,0x13,0x43,0x96,1,...travel(x,y)];
}

async function session(saveDir,mode){
  const resume=mode!=='start',roam=mode==='roam';
  const options={saveDir,dist:resolve(import.meta.dirname,'../dist'),gameDir:process.env.U7_TEST_GAME_DIR,
    width:1280,height:720,audio:false};
  setupDom(options);
  globalThis.requestAnimationFrame=callback=>setTimeout(()=>callback(performance.now()),16);
  globalThis.cancelAnimationFrame=clearTimeout;
  const game=await loadEngine(options);
  try{
    assert.equal(game.resume,resume);
    const fs=game.FS;
    assert.ok(installUsecodeFixes(fs,fs.readFile('/blackgate/static/usecode')));
    if(resume&&mode!=='fresh'&&mode!=='selected'){
      // Leave the real opening, recruitment and host save untouched.
      const patch='/blackgate/patch/usecode';
      const setup=roam?trip(951,1780):mode==='portal'?trip(616,981):stand(173,1079,2209,2);
      const body=[0x48,0x13,0x22,0x05,setup.length,0,...setup,0x25];
      fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
    }
    const saves=createSaveStore(game);
    const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
    const guests=w=>w.objects.filter(o=>o.guest).sort((a,b)=>a.guest-b.guest);
    const send=(slot,heading=-1,action=0,id=0)=>game._u7_fp_guest(slot,1,heading,1,action,id);
    const tile=o=>[o.x,o.y,o.z];
    async function until(condition,message,timeout=6000){
      const limit=Date.now()+timeout;
      for(;;){
        await delay(20);
        assert.equal(window.ultimaStartup.failed,false);
        const w=world();
        if(w.ready&&condition(w))return w;
        assert.ok(Date.now()<limit,message);
      }
    }
    let waiting=false,choices=0;
    game.fpWaiting=active=>{waiting=active;};
    game.fpHurry=!resume;
    if(mode==='selected'||mode==='fresh'){
      // The last save was in Paws. Pick the earlier Trinsic save explicitly,
      // then start a new character in another process using the same profile.
      const save=saves.entries().find(e=>e.slot===1);
      assert.ok(save&&saves.entries().some(e=>e.slot===2));
      const last=saves.entries().find(e=>e.slot===(mode==='selected'?2:1));
      assert.equal(saves.continueProgress(),'Day '+(last.day+1)+' in '+last.location);
      const choice=mode==='selected'?{kind:'load',save}:
        {kind:'new',character:{name:'Mira',female:true,portrait:'black'}};
      game._u7_fp_coop(1);
      await startHostedAdventure(choice,game,saves,()=>game.play());
      const first=await until(()=>true,'hosted world ready');
      assert.ok(!guests(first).length);
      if(mode==='selected'){
        assert.deepEqual(tile(first),[1076,2214,0]);
        assert.equal(first.companions[0].name,'Avatar');
        assert.equal(saves.continueProgress(),'Day '+(first.day+1)+' in Trinsic');
      }else{
        assert.equal(first.companions[0].name,'Mira');
        assert.equal(saves.portrait(),'black');
        assert.ok(saves.entries().some(e=>e.name.startsWith('Previous adventure')));
        assert.equal(saves.entries().find(e=>e.slot===1).name,save.name);
      }
      return;
    }
    await startHostedAdventure({kind:resume?'continue':'new'},game,saves,()=>game.play());
    const host=await until(w=>{
      if(waiting){
        waiting=false;
        game._u7_fp_key(game.fpAnswers.length?(++choices===1?49:50):32,0);
      }else return (resume||choices>=2)&&!w.locked;
    },'Trinsic opening',45000);
    game.fpHurry=false;
    assert.deepEqual(tile(host),[1076,2214,0]);
    function checkSolo(){
      const scene=sceneSnapshot(game);
      assert.ok(!scene.objects.some(o=>o.guest||o.actor&&o.party&&o.npc<0),'no temporary guest in the save');
      assert.ok(scene.objects.some(o=>o.npc===1&&o.party),'Iolo stays with the host');
    }
    checkSolo();
    if(resume){
      await saves.request(1,true,'',{});
      checkSolo();
    }
    const door=(scene=sceneSnapshot(game))=>scene.objects.find(o=>o.door&&o.x===1071&&o.y===2207);
    assert.equal(door().shape,resume?270:376,'host saves the change to the stable door');
    const view=slot=>JSON.parse(game.ccall('u7_fp_guest_state','string',['number','number'],[slot,0]));
    const talk=()=>assert.equal(game._u7_fp_use(world().objects.find(o=>o.npc===1).id),1);
    if(mode==='portal'){
      talk();
      await until(w=>w.x===616&&w.y===981&&!w.locked&&w.objects.some(o=>o.npc===1),'Despise entrance');
      send(1);
      await until(()=>view(1).ready,'spawn near passage');
      const start=view(1);
      talk();
      await until(w=>w.x===host.x&&w.y===host.y&&!w.locked,'host returns alone');
      assert.deepEqual(tile(view(1)),tile(start));
      await until(()=>{
        const g=view(1);
        if(g.x===647&&g.y===967)return true;
        send(1,g.x<615?2:g.x>616?6:0);
      },'guest walks into Despise');
      send(1);
      const area=sceneSnapshot(game,1);
      assert.equal(area.hero.id,start.hero.id);
      assert.ok(area.dungeon&&!world().dungeon);
      assert.ok(!area.objects.some(o=>o.host));
      assert.deepEqual(tile(world()),tile(host));
      send(1,-1,3);
      await until(w=>guests(w).some(o=>o.id===start.hero.id),'regroup from the dungeon');
      return;
    }
    const joined=await until(w=>{
      // The player keeps sending idle input through the last prologue
      // transition. A one-shot connection can precede the engine reset.
      for(const slot of [0,1,2,3,4])send(slot);
      return guests(w).length===3;
    },'three guest spawns');
    const actors=guests(joined);
    assert.deepEqual(actors.map(o=>o.guest),[1,2,3]);
    assert.equal(new Set(actors.map(o=>o.id)).size,3);
    assert.ok(actors.every(o=>o.human&&o.actor&&o.party&&!o.hostile&&o.hp>0&&o.npc<0));
    assert.equal(joined.companions.length,host.companions.length);
    assert.deepEqual(guests(sceneSnapshot(game)).map(o=>o.id),actors.map(o=>o.id));

    // Spawn order varies. Take the easternmost guest through the clear
    // lane to the north wall without moving the host or other players.
    const scout=actors.reduce((a,b)=>b.x>a.x?b:a);
    const find=w=>w.objects.find(o=>o.id===scout.id);
    async function walk(direction,reached){
      await until(w=>{
        if(reached(find(w)))return true;
        send(scout.guest,direction);
      },'guest movement in direction '+direction);
      send(scout.guest);
    }
    await walk(2,o=>o.x>=1079);
    await walk(0,o=>o.y<=(mode==='resume'?2210:2208));
    assert.deepEqual(tile(world()),tile(host));
    if(roam){
      const [runner,witness]=actors.filter(o=>o!==scout).map(o=>o.guest);
      const before=view(scout.guest);
      assert.ok(before.objects.some(o=>o.host));
      const stable=door(sceneSnapshot(game,scout.guest));
      game._u7_fp_guest(runner,0,-1,0,0,0);
      await until(w=>guests(w).length===2,'free a slot before leaving town');
      talk();
      await until(w=>w.x===951&&w.y===1780&&!w.locked&&w.objects.some(o=>o.npc===1),'host arrives in Paws');
      assert.deepEqual(guests(world()),[]);
      assert.deepEqual(tile(view(scout.guest)),tile(before),'host travel leaves the scout in Trinsic');
      assert.equal(view(scout.guest).hero.id,scout.id);
      assert.ok(!view(scout.guest).objects.some(o=>o.host));

      // Reuse a slot in another town. Walk down the road through the
      // superchunk boundary at y=1792 and out of the host's survey radius.
      send(runner);
      await until(w=>guests(w).some(o=>o.guest===runner),'rejoin in Paws');
      const start=view(runner);
      assert.ok(start.objects.some(o=>o.host));
      // A random spawn can put the Avatar or Iolo directly ahead.
      const west=start.x<951||start.x===951&&start.objects.some(o=>o.actor&&o.x===952&&o.y===start.y);
      await until(()=>{
        const {x}=view(runner);
        if(west?x<=946:x>=956)return true;
        send(runner,west?6:2);
      },'step clear of the party');
      await until(()=>{
        if(view(runner).y>=1845)return true;
        send(runner,4);
      },'run south beyond the host view',18000);
      send(runner);
      // Deliver a real frame to each guest. Neither scenery arrays nor
      // actor IDs may be shared accidentally between the three cameras.
      const players=[0,1,2,3].map(slot=>({slot,name:'Player '+slot}));
      const clients=players.map(({slot})=>worldGuest(slot));
      const room=worldHost(game,packet=>clients[packet.slot].receive(packet.data));
      room.roster(players);
      const town=sceneSnapshot(game);
      town.cells=game.fpGround;
      room.update(performance.now(),world(),town,false,'');
      const road=clients[runner].read().scene;
      assert.equal(door(clients[witness].read().scene).id,stable.id);
      assert.equal(clients[scout.guest].read().light.hero.id,scout.id);
      assert.ok(road.y-start.y>road.radius);
      assert.equal(road.hero.guest,runner);
      assert.ok(!road.objects.some(o=>o.host));
      const width=2*road.radius+1;
      const ground=(x,y)=>road.cells[(y-road.y+road.radius)*width+x-road.x+road.radius];
      assert.equal(road.cells.length,width**2);
      assert.equal(ground(951,1876),25,'road across the swamp');
      assert.equal(ground(970,1876),0x8000|8,'water east of the road');
      assert.ok(road.objects.some(o=>o.x===957&&o.y===1853&&o.shape===379),'roadside sign beyond the host view');
      assert.deepEqual(guests(sceneSnapshot(game)),[]);
      assert.deepEqual(tile(world()),[951,1780,0]);

      // A survey in Paws must not invalidate a Trinsic object handle.
      await until(()=>{
        if(view(scout.guest).x<=1072)return true;
        send(scout.guest,6);
      },'walk in Trinsic while the host is in Paws');
      send(scout.guest);
      assert.equal(door(sceneSnapshot(game,witness)).id,stable.id);
      sceneSnapshot(game);
      send(scout.guest,-1,2,stable.id);
      await until(()=>door(view(witness))?.shape===376,'the other guest sees the stable door close');
      await saves.request(2,false,'Host and guests in different towns',{day:world().day,location:'Paws'});
      assert.equal(door(view(scout.guest)).shape,376);
      assert.deepEqual(tile(view(runner)),tile(road));
      send(runner,-1,3);
      await until(w=>guests(w).some(o=>o.id===road.hero.id),'regroup without replacing the traveller');
      assert.equal(view(runner).hp,road.hp);
      assert.equal(door(view(scout.guest)).shape,376,'regroup affects one guest only');
      await saves.request(2,true,'',saves.entries().find(e=>e.slot===2));
      checkSolo();
      for(const slot of [1,2,3])assert.ok(!view(slot).ready,'restoring alone clears remote actors');
      talk();
      await until(w=>w.x===host.x&&w.y===host.y&&!w.locked&&w.objects.some(o=>o.npc===1),'return to Trinsic');
      checkSolo();
      assert.equal(door().shape,376,'distant door change survives the save');
      return;
    }
    if(resume){
      assert.equal(game._u7_fp_use(world().objects.find(o=>o.npc===1).id),1);
      const target=w=>w.objects.find(o=>o.npc===173&&o.hostile);
      const foe=target(await until(w=>!w.locked&&target(w),'hostile in reach'));
      send(scout.guest,-1,1,foe.id);
      // The hit roll is random. The attack frame is present on a miss too.
      await until(w=>(find(w).frame&15)===6,'guest sword strike');
      return;
    }
    await walk(6,o=>o.x<=1072);
    const stable=door();
    send(scout.guest,-1,2,stable.id);
    await until(w=>!w.locked&&door()?.shape===270,'guest turns the stable door');
    assert.deepEqual(tile(world()),tile(host));

    const other=actors.find(o=>o!==scout);
    game._u7_fp_guest(other.guest,0,-1,0,0,0);
    const left=await until(w=>guests(w).length===2,'guest leaves');
    assert.ok(find(left)&&!left.objects.some(o=>o.id===other.id));
    send(other.guest);
    await until(w=>guests(w).length===3,'slot can be reused');
    await saves.request(1,false,'Host with three guests',{day:world().day,location:'Trinsic'});
    assert.equal(guests(world()).length,3,'saving keeps everyone connected');
  }finally{
    await game.close();
  }
}

if(process.argv[2]==='--guest-session'){
  try{await session(process.argv[3],process.argv[4]);}
  catch(error){console.error(error);process.exit(1);}
  process.exit(0);
}else{
  test('three guests travel independently, use doors and fight across towns without entering the save',t=>{
    const profile=mkdtempSync(join(tmpdir(),'britannia-guests-'));
    t.after(()=>rmSync(profile,{recursive:true,force:true}));
    for(const mode of ['start','resume','portal','roam','selected','fresh']){
      execFileSync(process.execPath,[import.meta.filename,'--guest-session',profile,mode],
        {windowsHide:true,timeout:90000,stdio:'inherit'});
    }
  });
}
