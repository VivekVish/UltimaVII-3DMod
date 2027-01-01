// Exercise the installed game with a temporary save profile. Only the
// test VM moves these NPCs or gives them setup scripts.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {setupDom} from './dom.mjs';
import {loadEngine} from './engine.mjs';
import {root} from './engine-profile.mjs';
import {stand} from './child-defense-qa.mjs';
import {installUsecodeFixes} from '../dist/first-person/usecode-fixes.js';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';

function prepare(fs){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  function onUse(npc,commands){
    const body=[0x48,0x13,0x22,0x05,commands.length&255,commands.length>>8,...commands,0x25];
    const size=8+body.length;
    fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),npc,4,size&255,size>>8,0,0,1,0,0,0,0,0,...body]));
  }
  const push=n=>[0x1f,n&255,n>>8&255];
  const tile=(x,y)=>[0x14,...push(y),...push(x),0x1e,3,0];
  onUse(1,[...stand(74,1078,2214),...stand(2,1079,2213),...stand(24,1078,2213),...stand(11,1079,2215),
    ...push(1011),0x39,0x24,0,1,...tile(1080,2218),0x39,0x26,0,1]);
  onUse(74,[...tile(951,1780),...push(-357),0x39,0x3e,0,2]); // The host goes to Paws.
  onUse(2,stand(173,1084,2214,2)); // A hostile near the players left behind.
  onUse(24,stand(173,1084,2214,0));
  onUse(11,[...push(-8),...push(3),...push(-356),0x39,0x21,0,3]); // Wound the speaker.
}

async function session(saveDir){
  const options={saveDir,dist:resolve(import.meta.dirname,'../dist'),gameDir:process.env.U7_TEST_GAME_DIR,
    width:1280,height:720,audio:false};
  setupDom(options);
  globalThis.requestAnimationFrame=callback=>setTimeout(()=>callback(performance.now()),16);
  globalThis.cancelAnimationFrame=clearTimeout;
  const game=await loadEngine(options);
  try{
    assert.ok(installUsecodeFixes(game.FS,game.FS.readFile('/blackgate/static/usecode')));
    prepare(game.FS);
    const view=slot=>JSON.parse(game.ccall(slot?'u7_fp_guest_state':'u7_fp_state','string',
      slot?['number','number']:['number'],slot?[slot,0]:[0]));
    const npc=(slot,id)=>view(slot).objects.find(o=>o.npc===id);
    const drive=(slot,heading=-1)=>game._u7_fp_guest(slot,1,heading,1,0,0);
    const pos=s=>[s.map,s.x,s.y,s.z];
    const hour=s=>s.day*24+s.hour;
    const players=[0,1,2,3];
    let serial=0;
    async function until(check,label){
      const limit=Date.now()+15000;
      do{
        await delay(16);
        assert.equal(window.ultimaStartup.failed,false);
        if(check())return;
      }while(Date.now()<limit);
      assert.fail('Timed out waiting for '+label);
    }
    async function request(slot,verb,id=0,arg=-1){
      assert.equal(game._u7_fp_guest_request(slot,++serial,verb,id,arg,0,0,0),1);
      await until(()=>view(slot).ack===serial,'guest receipt');
      return view(slot).result;
    }
    game.play();
    await until(()=>view(0).ready&&!view(0).locked,'Trinsic');
    assert.equal(game._u7_fp_use(npc(0,1).id),1);
    await until(()=>npc(0,74)&&!view(0).locked,'setup');
    game._u7_fp_coop(1);
    const bed=sceneSnapshot(game).objects.find(o=>o.shape===1011&&o.x===1080&&o.y===2218);
    assert.ok(bed,'test bed');
    let opened;
    game.fpBed=(id,reason)=>{opened={id,reason};};
    assert.equal(game._u7_fp_use(bed.id),1);
    await until(()=>opened,'host bed prompt');
    assert.deepEqual(opened,{id:bed.id,reason:0});
    assert.equal(game._u7_fp_wait_hours(1,npc(0,74).id),11,'reject a substituted bed');
    assert.equal(game._u7_fp_wait_hours(2,bed.id),0);
    assert.ok(view(0).asleep);
    assert.equal(game._u7_fp_wait_hours(-1),0);
    assert.equal(view(0).waitHours,0);
    await until(()=>{
      for(const slot of [1,2])drive(slot);
      return view(1).ready&&view(2).ready;
    },'guests');
    assert.equal(await request(1,20,bed.id),3,'guest bed prompt');
    assert.equal(await request(1,28,0,13),-5);
    assert.equal(await request(1,20,npc(1,11).id),1);
    const injured=view(1).hp;
    assert.ok(injured<view(1).maxHp);
    assert.equal(game._u7_fp_use(npc(0,74).id),1);
    await until(()=>view(0).x===951&&!view(0).locked,'host in Paws');
    await until(()=>{drive(3);return view(3).ready;},'third guest');
    const positions=players.map(s=>pos(view(s)));
    assert.ok(Math.abs(view(1).x-view(0).x)>100);
    assert.equal(await request(2,20,npc(2,2).id),1);
    assert.ok(npc(1,173).hostile&&!npc(0,173));
    const before=hour(view(0));
    assert.equal(game._u7_fp_wait_hours(2),3,'enemy too far away for host to see');
    assert.equal(await request(3,28,0,2),-23,'a safe guest cannot bypass remote danger');
    assert.equal(view(0).waitHours,0);
    assert.equal(hour(view(0)),before);
    assert.equal(await request(2,20,npc(2,24).id),1);
    assert.equal(game._u7_fp_wait_hours(0),0,'safe to sleep');
    assert.equal(await request(1,28,bed.id,3),1,'guest initiates sleep from Trinsic');
    for(const s of players){
      const state=view(s);
      assert.ok(state.asleep&&state.locked&&state.waitHours>0,'sleeping player '+s);
      if(s)drive(s,2);
    }
    assert.equal(game._u7_fp_checkpoint_safe(),0);
    assert.equal(game._u7_fp_wait_hours(1),1,'one clock for the whole party');
    await until(()=>!view(0).waitHours,'wake');
    assert.equal(view(0).waitReason,0);
    assert.equal(hour(view(0)),before+3);
    assert.ok(view(1).hp>injured,'distant guest healed');
    assert.deepEqual(players.map(s=>pos(view(s))),positions,'rest in place');
    assert.ok(players.every(s=>!view(s).asleep&&!view(s).locked));
    assert.equal(game._u7_fp_wait_hours(4),0);
    game._u7_fp_guest(3,0,-1,0,0,0);
    await until(()=>!view(3).ready,'guest disconnect');
    drive(3);
    await until(()=>!view(0).waitHours,'new arrival interrupts rest');
    assert.equal(view(0).waitReason,8,'stop before advancing time with an unspawned guest');
    await until(()=>view(3).ready,'rejoined');
    assert.ok(!view(1).asleep);
  }finally{await game.close();}
}

if(process.argv[2]==='--sleep'){
  try{await session(process.argv[3]);}
  catch(error){console.error(error);process.exit(1);}
  process.exit(0);
}else{
  test('a bed or party rest checks every player and advances one clock across distant towns',t=>{
    const dir=mkdtempSync(join(tmpdir(),'britannia-sleep-'));
    t.after(()=>rmSync(dir,{recursive:true,force:true}));
    execFileSync(process.execPath,[import.meta.filename,'--sleep',dir],{windowsHide:true,timeout:90000});
  });
}
