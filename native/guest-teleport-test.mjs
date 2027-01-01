// This temporary VM puts the host in Paws and leaves two guests in
// Trinsic. The mod chooses every moongate destination and landing tile.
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
import {friend,stand} from './child-defense-qa.mjs';
import {checkShip} from './ship-qa.mjs';
import {installUsecodeFixes} from '../dist/first-person/usecode-fixes.js';

function prepare(fs){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  function onUse(npc,commands){
    const body=[0x48,0x13,0x22,0x05,commands.length&255,commands.length>>8,...commands,0x25];
    const size=8+body.length;
    fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),npc,4,size&255,size>>8,0,0,1,0,0,0,0,0,...body]));
  }
  const push=n=>[0x1f,n&255,n>>8&255];
  const moveParty=(x,y)=>[0x14,...push(y),...push(x),0x1e,3,0,...push(-357),0x39,0x3e,0,2];
  onUse(1,[...friend(1),...stand(74,1078,2214),...stand(2,1079,2214)]);
  onUse(74,moveParty(951,1780));
  onUse(2,moveParty(647,967));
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
    if(process.argv[4]==='ship'){
      await checkShip(game,true);
      return;
    }
    prepare(game.FS);
    const read=(name,...args)=>JSON.parse(game.ccall('u7_fp_'+name,'string',args.map(()=>'number'),args));
    const view=slot=>slot?read('guest_state',slot,0):read('state',0);
    const target=slot=>view(slot).hero.id;
    const pos=s=>[s.map,s.x,s.y,s.z];
    const npc=n=>view(0).objects.find(o=>o.npc===n);
    const gate=(slot,viewer=0)=>view(viewer).moongates?.find(g=>g.slot===slot);
    const travel=(slot,to,id=target(to))=>game._u7_fp_travel_to(slot,to,id);
    const players=[0,1,2,3];
    async function until(check,label){
      const limit=Date.now()+15000;
      do{
        await delay(16);
        assert.equal(window.ultimaStartup.failed,false);
        if(check())return;
      }while(Date.now()<limit);
      assert.fail('Timed out waiting for '+label);
    }
    async function join(...slots){
      await until(()=>{
        for(const slot of slots)game._u7_fp_guest(slot,1,-1,0,0,0);
        return slots.every(slot=>view(slot).ready);
      },'guest spawn');
    }
    function markers(){
      const points=view(0).players;
      assert.deepEqual(points.map(p=>p.slot),players);
      for(const p of points){
        const s=view(p.slot);
        assert.equal(p.id,s.hero.id);
        assert.deepEqual(pos(p),pos(s));
        assert.equal(p.dungeon,s.dungeon);
        assert.equal(p.inside,s.inside);
      }
    }
    async function passage(slot,to){
      const before=players.map(s=>pos(view(s))),ids=players.map(target);
      assert.equal(travel(slot,to),1);
      assert.equal(travel(slot,to),-2,'cannot replace a pending passage');
      assert.equal(game._u7_fp_wait_hours(1),1,'sleep cannot skip a crossing');
      const opening=gate(slot);
      assert.equal(opening.phase,1);
      assert.deepEqual(pos(opening),before[slot]);
      assert.ok(view(slot).locked&&!view(to).locked);
      assert.equal(gate(slot,to).serial,opening.serial);
      await until(()=>gate(slot)?.phase!==1,'travel to player '+to);
      const arrival=gate(slot,to),live=view(slot),dest=view(to);
      assert.equal(arrival.phase,2);
      assert.equal(arrival.serial,opening.serial);
      assert.deepEqual(pos(arrival),pos(live));
      assert.equal(live.map,dest.map);
      assert.ok(!live.locked&&Math.max(Math.abs(live.x-dest.x),Math.abs(live.y-dest.y))<=6);
      assert.notDeepEqual(pos(live),pos(dest),'distinct landing square');
      for(const p of players)if(p!==slot)assert.deepEqual(pos(view(p)),before[p],'other players stay put');
      assert.deepEqual(players.map(target),ids);
      markers();
    }

    game.play();
    await until(()=>view(0).ready&&!view(0).locked,'Trinsic');
    assert.equal(game._u7_fp_use(npc(1).id),1);
    await until(()=>npc(74)&&!view(0).locked,'Iolo joins');
    game._u7_fp_coop(1);
    await join(1,2);
    const dagger=read('pack',0).items.find(item=>item.shape===594);
    assert.equal(game._u7_fp_item(8,dagger.id,target(1)),1);
    await until(()=>view(0).transfer===1,'host sends the dagger');
    assert.equal(game._u7_fp_use(npc(74).id),1);
    await until(()=>view(0).x===951&&!view(0).locked&&npc(1)?.party,'Paws');
    await join(3);
    assert.ok(!view(0).objects.some(o=>o.guest===1));
    markers();
    assert.equal(travel(-1,1),-1);
    assert.equal(travel(0,4,target(1)),-1);
    assert.equal(travel(3,3),-1);
    assert.equal(travel(1,3,target(2)),-1);
    await passage(1,3); // Guest to guest.
    assert.ok(read('guest_pack',1).items.some(item=>item.id===dagger.id));
    await passage(0,2); // Host to guest.
    // The engine can yield while it centers the view before moving followers.
    await until(()=>npc(1)?.party,'Iolo follows the host');
    await passage(1,0); // Guest to host.
    assert.ok(read('guest_pack',1).items.some(item=>item.id===dagger.id));
    const stale=target(3),home=pos(view(1));
    assert.equal(travel(1,3),1);
    game._u7_fp_guest(3,0,-1,0,0,0);
    await join(3);
    await until(()=>gate(1)?.phase===-1,'cancelled after a disconnect');
    assert.notEqual(target(3),stale);
    assert.equal(travel(1,3,stale),-1,'old map marker cannot target a replacement player');
    assert.deepEqual(pos(view(1)),home);
    assert.ok(!view(1).locked);
    assert.equal(game._u7_fp_use(npc(2).id),1);
    await until(()=>view(0).dungeon&&!view(0).locked&&npc(1)?.party,'Despise');
    await passage(3,0);
    assert.ok(view(3).dungeon&&!view(2).dungeon);
    await passage(1,3);
    assert.ok(view(1).dungeon);
    await until(()=>!view(0).moongates,'all gates close');
    game._u7_fp_coop(0);
    assert.equal(travel(0,2),-1);
    assert.equal(view(0).players,undefined);
  }finally{await game.close();}
}

if(process.argv[2]==='--teleport'){
  try{await session(process.argv[3]);}
  catch(error){console.error(error);process.exit(1);}
  process.exit(0);
}else{
  for(const [mode,description] of [
    ['land','live map markers and moongates follow the right player across distant towns'],
    ['ship','passengers stay on the map as the ship moves and when they disembark']
  ])test(description,t=>{
    const dir=mkdtempSync(join(tmpdir(),'britannia-teleport-'));
    t.after(()=>rmSync(dir,{recursive:true,force:true}));
    execFileSync(process.execPath,[import.meta.filename,'--teleport',dir,mode],{windowsHide:true,timeout:90000});
  });
}
