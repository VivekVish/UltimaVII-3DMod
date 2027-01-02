// node --test native/guest-rewards-test.mjs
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
import {createSaveStore} from '../dist/first-person/save-store.js';

// In this temporary profile, visitors to Trinsic invoke the actual end
// events of each shrine and the king. Neither reward script is replaced.
function prepare(fs){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  function onUse(npc,commands){
    const body=[0x48,0x13,0x22,0x05,commands.length&255,commands.length>>8,...commands,0x25];
    const size=8+body.length;
    fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),npc,4,size&255,size>>8,0,0,1,0,0,0,0,0,...body]));
  }
  const push=n=>[0x1f,n&255,n>>8&255];
  const flag=n=>[0x13,0x43,n&255,n>>8];
  const event=[...push(2),0x4b];
  const shrine=frame=>[...push(0x356),0x38,0x24,0,1,0x12,0,0,
    ...push(frame),0x21,0,0,0x39,0x13,0,2,...event,0x21,0,0,0x47,0x56,3];
  const spend=(prop,n)=>[...push(-n),...push(prop),...push(-356),0x39,0x21,0,3];
  onUse(1,[...stand(74,1078,2214),...stand(2,1079,2213),...stand(24,1078,2213),
    ...stand(102,1080,2214),...stand(11,1079,2215),...stand(153,1078,2215),
    ...flag(0x316),...flag(0x31a),...flag(0x329)]);
  // Usecode awards half of each XP delta. Cross the 16-bit boundary and
  // spend two training points to catch truncation and repeated level-ups.
  onUse(153,[...Array(5).fill(spend(8,-30000)).flat(),...spend(7,2),...spend(9,6)]);
  onUse(2,shrine(16));
  onUse(24,shrine(14));
  onUse(11,shrine(15));
  onUse(102,[...flag(0x30c),...event,...push(-23),0x47,0x17,4]);
  // Model an early co-op save where the mark of Truth was set but the
  // host never received its intelligence bonus. Rewriting an existing
  // blessing flag while players are wounded must not heal them again.
  onUse(74,[...spend(3,7),...spend(5,4),...spend(2,3),...flag(0x30d)]);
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
    const saves=createSaveStore(game);
    const read=(name,...args)=>JSON.parse(game.ccall('u7_fp_'+name,'string',args.map(()=>'number'),args));
    const view=slot=>slot?read('guest_state',slot,0):read('state',0);
    const pack=slot=>slot?read('guest_pack',slot):read('pack',0);
    const target=(slot,npc)=>view(slot).objects.find(o=>o.npc===npc)?.id;
    async function until(check,label){
      const limit=Date.now()+12000;
      do{
        await delay(20);
        assert.equal(window.ultimaStartup.failed,false);
        if(check())return;
      }while(Date.now()<limit);
      assert.fail('Timed out waiting for '+label);
    }
    async function joinGuests(...slots){
      for (const slot of slots){
        const id=profiles[slot].repeat(32);
        game.ccall('u7_fp_guest_name',null,['number','string','string'],[slot,'Guest '+slot,id]);
      }
      await until(()=>{
        for(const slot of slots)game._u7_fp_guest(slot,1,-1,0,0,0);
        return slots.every(slot=>view(slot).ready);
      },'guest spawn');
    }
    let serial=0;
    async function visit(slot,npc,done){
      const id=target(slot,npc);
      assert.ok(id,'can reach NPC '+npc);
      if(slot){
        assert.equal(game._u7_fp_guest_request(slot,++serial,20,id,-1,0,0,0),1);
        await until(()=>view(slot).ack===serial,'guest interaction');
        assert.equal(view(slot).result,1);
      }else assert.equal(game._u7_fp_use(id),1);
      await until(()=>!view(slot).locked&&done(),'event at NPC '+npc);
    }
    function check(slots,expected){
      for(const slot of slots){
        const stats=pack(slot);
        for(const [key,n] of Object.entries(expected))assert.equal(stats[key],n,key+' for player '+slot);
      }
    }
    const profiles=['','a','b','c'];
    game.play();
    await until(()=>view(0).ready&&!view(0).locked,'Trinsic');
    const initial=pack(0);
    await visit(0,1,()=>target(0,102)&&target(0,74));
    game._u7_fp_coop(1);
    await joinGuests(1,2,3);
    const before=pack(3);
    await visit(3,153,()=>pack(3).experience===before.experience+75000);
    const {experience,level,training}=pack(3);
    assert.equal(training,before.training+3*(level-before.level)-2);
    assert.equal(view(3).food,18);
    assert.equal(pack(3).items.length,0,'character data is independent of belongings');
    game._u7_fp_guest(3,0,-1,0,0,0);
    await until(()=>!view(3).ready,'experienced guest left before the trials');
    const first=[0,1,2],all=[...first,3];
    check(first,{strength:initial.strength,dexterity:initial.dexterity,intelligence:initial.intelligence});
    await visit(1,2,()=>game._u7_fp_flag(0x318));
    const truth={intelligence:30,mana:30,maxMana:30};
    check(first,{...truth,dexterity:initial.dexterity,strength:initial.strength});
    await visit(0,24,()=>game._u7_fp_flag(0x327));
    const love={...truth,dexterity:30,combat:30};
    check(first,{...love,strength:initial.strength});
    await visit(2,11,()=>game._u7_fp_flag(0x341));
    await joinGuests(3);
    check(all,{...love,strength:30,health:30});
    check([3],{experience,level,training});
    assert.equal(view(3).food,18,'rejoining does not feed the guest');
    await visit(3,102,()=>game._u7_fp_flag(0x30d));
    const complete={...love,strength:60,health:60};
    check(all,complete);
    await visit(0,74,()=>pack(0).health===53);
    await visit(1,74,()=>pack(1).health===53);
    check([0,1],{...complete,intelligence:27,health:53,mana:26});
    check([2,3],complete);
    await saves.request(1,false,'Shared boons',{});
    await saves.request(1,true,'',{});
    profiles.splice(1,3,'b','c','a');
    await joinGuests(1,2,3);
    check([0],{...complete,health:53,mana:26});
    check([1,2],complete);
    check([2],{experience,level,training});
    assert.equal(view(2).food,18);
    const wounded={...complete,intelligence:27,health:53,mana:26};
    check([3],wounded);
    assert.notEqual(pack(1).experience,experience);

    // A solo save must retain both offline characters. Return in another
    // order with a fresh player occupying the previously experienced slot.
    for(const slot of [1,2,3])game._u7_fp_guest(slot,0,-1,0,0,0);
    await until(()=>[1,2,3].every(s=>!view(s).ready),'all guests left');
    game._u7_fp_coop(0);
    await saves.request(2,false,'Host alone',{});
    await saves.request(2,true,'',{});
    game._u7_fp_coop(1);
    profiles.splice(1,3,'c','d','a');
    await joinGuests(1,2,3);
    check([1],{...complete,experience,level,training});
    assert.equal(view(1).food,18);
    check([2],{...complete,experience:pack(0).experience});
    check([3],wounded);
  }finally{await game.close();}
}

if(process.argv[2]==='--rewards'){
  try{await session(process.argv[3]);}
  catch(error){console.error(error);process.exit(1);}
  process.exit(0);
}else{
  test('Forge trials and the royal blessing reward every player once and survive a host reload',t=>{
    const saveDir=mkdtempSync(join(tmpdir(),'britannia-rewards-'));
    t.after(()=>rmSync(saveDir,{recursive:true,force:true}));
    execFileSync(process.execPath,[import.meta.filename,'--rewards',saveDir],{windowsHide:true,timeout:90000});
  });
}
