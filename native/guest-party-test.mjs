// Exercise the shipped engine in an isolated in-memory adventure. Usecode
// sets up the party, injuries and travel to a carpet. All changes of
// leader, boarding and movement use the player APIs.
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
import {installUsecodeFixes} from '../dist/first-person/usecode-fixes.js';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {createSaveStore} from '../dist/first-person/save-store.js';
import {createChronicle} from '../dist/first-person/chronicle.js';

const visitors=[74,24,102];

function prepare(fs,mode){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,n>>8&255];
  function onUse(id,commands){
    const body=[0x48,0x13,0x22,0x05,commands.length&255,commands.length>>8,...commands,0x25];
    const size=8+body.length;
    fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),id&255,id>>8,size&255,size>>8,0,0,1,0,0,0,0,0,...body]));
  }
  const revival=mode==='revival';
  if(mode!=='travel'){
    onUse(0x401,[...friend(1),...[3,4,5,7,8].flatMap((n,i)=>[...stand(n,1076+i,2212),...friend(n)]),
      ...(revival?visitors.flatMap((n,i)=>stand(n,1078+i,2214)):[])]);
    // Each visitor can drain the interacting guest's health on the same
    // round of inputs. Respawn and party handling run in the actual game.
    if(revival)for(const n of visitors)onUse(0x400+n,[...push(-100),...push(3),...push(-356),0x39,0x21,0,3]);
  }else onUse(0x401,[...stand(4,1079,2214),...friend(4),...friend(1),
    0x14,0x13,...push(44),...push(797),0x13,0x39,0x2c,0,5]);
  // In the revival scenario one companion falls before the host travels.
  const casualty=revival?[...push(-8),0x39,0x49,0,1]:[];
  onUse(594,[...casualty,...push(0),...push(1049),...push(624),0x1e,3,0,...push(-357),0x39,0x3e,0,2]);
}

async function session(saveDir,mode){
  const options={saveDir,dist:resolve(import.meta.dirname,'../dist'),gameDir:process.env.U7_TEST_GAME_DIR,
    width:1280,height:720,audio:false};
  setupDom(options);
  globalThis.requestAnimationFrame=callback=>setTimeout(()=>callback(performance.now()),16);
  globalThis.cancelAnimationFrame=clearTimeout;
  const game=await loadEngine(options);
  try{
    assert.ok(installUsecodeFixes(game.FS,game.FS.readFile('/blackgate/static/usecode')));
    prepare(game.FS,mode);
    const saves=createSaveStore(game);
    createChronicle(game,s=>s);
    const read=(name,...args)=>JSON.parse(game.ccall('u7_fp_'+name,'string',args.map(()=>'number'),args));
    const view=slot=>slot?read('guest_state',slot,0):read('state',0);
    const npc=(slot,n)=>view(slot).objects.find(o=>o.npc===n);
    const player=slot=>view().players.find(p=>p.slot===slot).id;
    const group=slot=>view(slot).companions.slice(1).map(p=>p.id).sort();
    const drive=(slot,d=-1)=>game._u7_fp_guest(slot,1,d,1,0,0);
    const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    async function until(check,label,timeout=9000){
      const limit=Date.now()+timeout;
      do{
        await delay(16);
        assert.equal(window.ultimaStartup.failed,false);
        if(check())return;
      }while(Date.now()<limit);
      assert.fail('Timed out waiting for '+label);
    }
    let serial=0;
    async function command(slot,verb,id,arg=-1,actor=0){
      const n=++serial;
      assert.equal(slot?game._u7_fp_guest_request(slot,n,verb,id,arg,actor,0,0):game._u7_fp_crew(n,verb,id,arg,actor),1);
      await until(()=>slot?view(slot).ack===n:view().crewSerial===n,'action '+n);
      return slot?view(slot).result:view().crewResult;
    }
    const give=(from,id,to,expected=player(to))=>command(from,37,id,to,expected);
    game.play();
    await until(()=>view().ready&&!view().locked,'Trinsic');
    assert.equal(game._u7_fp_use(npc(0,1).id),1);
    await until(()=>group(0).length===(mode==='travel'?2:6)&&!view().locked,'companions recruited');
    const iolo=npc(0,1).id,dupre=npc(0,4).id;
    game._u7_fp_coop(1);
    const name=(slot,key,display='Guest '+key)=>game.ccall('u7_fp_guest_name',null,['number','string','string'],[slot,display,key.repeat(32)]);
    for(const slot of [1,2,3]){
      if(mode!=='travel')name(slot,'abc'[slot-1]);
      drive(slot);
      await until(()=>view(slot).ready,'guest '+slot);
      assert.deepEqual(group(slot),[]);
    }
    await until(()=>gap(view(),npc(0,1))<5,'Iolo joins the Avatar');
    if(mode==='reunion'){
      // Object handles change on load. Check the actual nearby NPCs by number.
      function checkGroup(slot,expected){
        const {companions,objects}=view(slot);
        assert.deepEqual(companions.slice(1).map(p=>objects.find(o=>o.id===p.id)?.npc).sort(),expected,'companions of player '+slot);
        assert.ok(companions.every(p=>p.near),'companions physically present with player '+slot);
      }
      async function load(save){
        await saves.request(save,true,'',{});
        await until(()=>view().ready&&!view().locked&&view().companions.length===7&&view().companions.every(p=>p.near),'host gathers the whole party');
        game._u7_fp_coop(1);
        checkGroup(0,[1,3,4,5,7,8]);
      }
      async function connect(slot,key,expected,display){
        name(slot,key,display);
        drive(slot);
        await until(()=>view(slot).ready,'guest '+key+' returns');
        checkGroup(slot,expected);
      }
      for(const [slot,numbers] of [[1,[1,3]],[2,[4,5]],[3,[7]]]){
        for(const n of numbers)assert.equal(await give(0,npc(0,n).id,slot),1);
      }
      const dagger=read('pack',0).items.find(o=>o.shape===594);
      assert.equal(game._u7_fp_item(7,dagger.id,-1),1);
      await until(()=>view().x===624&&!view().locked&&npc(0,8)&&!npc(0,1),'host leaves the guests in Trinsic');
      await saves.request(1,false,'Three guests',{});
      await load(1);
      await connect(1,'d',[],'Guest a');
      await connect(2,'c',[7]);
      await connect(3,'a',[1,3],'Renamed');
      checkGroup(0,[4,5,8]);
      // Giving one of B's companions to D overrides only that assignment.
      // Both B and D are away when the host makes the next save.
      const follower=npc(0,5).id;
      await until(()=>view().companions.find(p=>p.id===follower)?.transferNear,'companion enters transfer range');
      assert.equal(await give(0,follower,1),1);
      game._u7_fp_guest(1,0,-1,0,0,0);
      await until(()=>group(0).length===3,'host takes over for D');
      await saves.request(2,false,'B and D away',{});
      await load(2);
      await connect(1,'b',[4]);
      await connect(2,'a',[1,3]);
      await connect(3,'d',[5]);
      checkGroup(0,[7,8]);
      await load(1);
      await connect(1,'b',[4,5]);
      await connect(2,'c',[7]);
      await connect(3,'a',[1,3]);
      checkGroup(0,[8]);
      // Swap A and B before the next tick. Slot 1 must be able to reclaim
      // the group from slot 3 even though the engine processes slot 1 first.
      await Promise.all([connect(1,'a',[1,3]),connect(3,'b',[4,5])]);
      checkGroup(0,[8]);
      checkGroup(2,[7]);
      return;
    }
    if(mode==='revival'){
      const reassigned=npc(0,7).id,fallen=npc(0,8).id;
      const groups=[[iolo,npc(0,3).id,fallen],[dupre,reassigned],[npc(0,5).id]];
      const slots=[1,2,3];
      for(const slot of slots){
        for(const id of groups[slot-1])assert.equal(await give(0,id,slot),1);
        assert.deepEqual(group(slot),[...groups[slot-1]].sort());
      }
      for(const slot of slots){
        const id=npc(slot,visitors[slot-1]).id;
        assert.equal(game._u7_fp_guest_request(slot,++serial,20,id,-1,0,0,0),1);
      }
      await until(()=>slots.every(s=>!view(s).ready),'all guests awaiting resurrection');
      assert.deepEqual(group(0),groups.flat().sort(),'host gathers the survivors');
      // A different user takes the last slot before the next tick.
      game._u7_fp_guest(3,0,-1,0,0,0);
      name(3,'d');
      drive(3);
      await until(()=>view(3).ready,'replacement guest');
      assert.deepEqual(group(3),[],'new guest cannot inherit a previous guest’s group');
      // An explicit change of leader overrides a pending reunion, even
      // when the companion is then sent back to the host.
      assert.equal(await give(0,reassigned,3),1);
      assert.equal(await give(3,reassigned,0),1);
      assert.ok(!view(1).ready&&!view(2).ready,'original guests still recovering');
      const dagger=read('pack',0).items.find(o=>o.shape===594);
      assert.equal(game._u7_fp_item(7,dagger.id,-1),1);
      await until(()=>view().x===624&&!view().locked,'host travelled during recovery');
      await until(()=>slots.every(s=>view(s).ready),'guests resurrected',20000);
      assert.equal(game._u7_fp_dead(8),1,'resurrecting a player leaves a fallen companion dead');
      assert.deepEqual(group(0),[...groups[2],reassigned].sort(),'departed and reassigned followers stay with the host');
      assert.deepEqual(group(3),[]);
      for(const slot of [1,2]){
        const guest=view(slot);
        assert.ok(guest.hp>0&&guest.map===view().map&&gap(guest,view())<9,'resurrected near host');
        const survivors=groups[slot-1].filter(id=>id!==reassigned&&id!==fallen);
        assert.deepEqual(group(slot),survivors.sort(),'original followers rejoin guest '+slot);
        assert.ok(guest.companions.every(p=>p.near),'entire group physically present');
      }
      return;
    }
    const deedOf=id=>read('pack',id).items.flatMap(o=>[o,...(o.contents??[])]).find(o=>o.shape===797&&o.quality===44);
    const deed=deedOf(0);
    assert.ok(deed);
    assert.equal(game._u7_fp_item(8,deed.id,iolo),1);
    await until(()=>view().transfer===1,'Iolo carries the ship deed');
    assert.equal(deedOf(iolo)?.id,deed.id);
    assert.equal(await give(1,iolo,2),-1,'cannot take a member of another group');
    assert.equal(await give(0,iolo,1,player(2)),-1,'stale recipient');
    assert.equal(await give(0,player(3),2),-1,'cannot transfer a player');
    assert.equal(await give(0,iolo,1),1);
    assert.deepEqual(group(0),[dupre]);
    assert.deepEqual(group(1),[iolo]);
    assert.equal(read('pack',iolo),null,'former leader cannot manage Iolo’s pack');
    assert.ok(view().vehicles.some(v=>v.quality===44),'the deed stays available to the whole crew');
    assert.equal(view(1).companions[1].transferNear,1);
    assert.equal(await give(0,iolo,2),-1,'old leader has lost control');
    assert.equal(await give(1,iolo,2),1);
    assert.deepEqual(group(1),[]);
    assert.deepEqual(group(2),[iolo]);
    assert.equal(await give(2,iolo,0),1);
    assert.equal(deedOf(iolo)?.id,deed.id,'the same deed returned with Iolo');
    assert.equal(await give(0,iolo,1),1);
    const origin=view(1);
    // Spawn locations vary. Head east, trying adjacent directions when
    // another player or scenery blocks the direct path.
    let last=origin,stalled=Date.now();
    await until(()=>{
      const w=view(1);
      if(gap(w,last)){last=w;stalled=Date.now();}
      drive(1,[2,3,4,1,0,5,6,7][Math.floor((Date.now()-stalled)/215)%8]);
      return gap(w,origin)>9;
    },'guest walks east with Iolo');
    drive(1);
    await until(()=>gap(npc(1,1),view(1))<3,'Iolo catches his own leader');
    assert.ok(gap(npc(1,1),origin)>6,'Iolo physically followed the guest');
    const dagger=read('pack',0).items.find(o=>o.shape===594);
    assert.equal(game._u7_fp_item(7,dagger.id,-1),1);
    await until(()=>view().x===624&&!view().locked&&npc(0,4)&&!npc(0,1),'host takes only Dupre to the carpet');
    assert.ok(npc(1,1)&&!npc(1,4));
    assert.equal(await give(1,iolo,0),-4,'distant players cannot exchange companions');
    assert.equal(await give(0,dupre,1),-4);

    await saves.request(1,false,'Two parties',{});
    assert.deepEqual(group(1),[iolo]);
    assert.ok(npc(1,1));
    assert.equal(game._u7_fp_travel_to(1,0,player(0)),1);
    await until(()=>view(1).x<650,'guest moongate');
    assert.ok(npc(1,1)&&gap(npc(1,1),view(1))<=6,'follower arrives with guest');
    const here=view(1);
    const carpet=sceneSnapshot(game,1).objects.filter(o=>o.shape===840).sort((a,b)=>gap(a,here)-gap(b,here))[0];
    assert.ok(carpet);
    assert.equal(await command(1,30,carpet.id),1);
    assert.ok(npc(1,1).aboard);
    assert.ok(await give(1,iolo,0)<0,'cannot transfer a rider in transit');
    const x=view(1).x;
    await until(()=>{drive(1,2);return view(1).x>=x+5;},'guest flies away');
    drive(1);
    assert.ok(npc(1,1).aboard);
    game._u7_fp_guest(1,0,-1,0,0,0);
    await until(()=>group(0).includes(iolo),'return to host after disconnect');
    assert.ok(npc(0,1)&&!npc(0,1).aboard);
    drive(1);
    await until(()=>view(1).ready,'slot reused');
    assert.deepEqual(group(1),[]);
    await saves.request(1,true,'',{});
    await until(()=>view().ready&&!view().locked,'solo reload');
    await until(()=>view().companions.length===3&&npc(0,1)&&npc(0,4)&&view().companions.every(p=>p.near),'both companions return to the host on load');
  }finally{await game.close();}
}

if(process.argv[2]==='--party'){
  try{await session(process.argv[3],process.argv[4]);}
  catch(error){console.error(error);process.exit(1);}
  process.exit(0);
}else for(const [mode,description] of [
  ['travel','nearby party transfers follow their leader through travel, disconnect and reload'],
  ['revival','guests resurrect near the host with their own surviving companions after simultaneous deaths'],
  ['reunion','saved companions rejoin their players by identity across different join orders and absences']
])test(description,t=>{
  const dir=mkdtempSync(join(tmpdir(),'britannia-party-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  execFileSync(process.execPath,[import.meta.filename,'--party',dir,mode],{windowsHide:true,timeout:90000,stdio:'inherit'});
});
