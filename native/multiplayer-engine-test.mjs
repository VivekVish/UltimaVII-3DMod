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
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {createSaveStore} from '../dist/first-person/save-store.js';

async function session(saveDir,resume){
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
    if(resume){
      // Only in the second VM, have Iolo put a hostile at a known tile.
      // Leave the real opening, recruitment and host save untouched.
      const patch='/blackgate/patch/usecode',setup=stand(173,1079,2209,2);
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
    game.play();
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
    const door=()=>sceneSnapshot(game).objects.find(o=>o.door&&o.x===1071&&o.y===2207);
    assert.equal(door().shape,resume?270:376,'host saves the change to the stable door');
    for(const slot of [0,1,2,3,4])send(slot);
    const joined=await until(w=>guests(w).length===3,'three guest spawns');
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
    await walk(0,o=>o.y<=(resume?2210:2208));
    assert.deepEqual(tile(world()),tile(host));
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
    await saves.request(1,false,'Host with three guests',{});
    assert.equal(guests(world()).length,3,'saving keeps everyone connected');
  }finally{
    await game.close();
  }
}

if(process.argv[2]==='--guest-session'){
  try{await session(process.argv[3],process.argv[4]==='resume');}
  catch(error){console.error(error);process.exit(1);}
  process.exit(0);
}else{
  test('three guests move, use doors and fight in the host world without entering the save',t=>{
    const profile=mkdtempSync(join(tmpdir(),'britannia-guests-'));
    t.after(()=>rmSync(profile,{recursive:true,force:true}));
    for(const mode of ['start','resume']){
      execFileSync(process.execPath,[import.meta.filename,'--guest-session',profile,mode],
        {windowsHide:true,timeout:90000});
    }
  });
}
