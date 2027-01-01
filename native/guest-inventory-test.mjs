// Run the shipped engine in a fresh profile with two guests. Use the
// ordinary starting gear for inventory, trading and save checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {setupDom} from './dom.mjs';
import {loadEngine} from './engine.mjs';
import {installUsecodeFixes} from '../dist/first-person/usecode-fixes.js';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {createSaveStore} from '../dist/first-person/save-store.js';
import {spellNeedsTarget} from '../dist/first-person/spells.js';

// For the final spell check only, double-clicking the dagger grants a
// real spellbook to the active Avatar. As in spell-range-qa.mjs, append
// a short test function in memory without changing any installed data.
const glimmer=4;
function prepareSpellbook(fs){
  const patch='/blackgate/patch/usecode',dagger=594;
  const push=n=>[0x1f,n&255,n>>8&255];
  const setup=[...push(761),0x38,0x24,0,1,0x12,0,0,
    0x21,0,0,0x14,...push(glimmer),0x39,0x52,0,3,...push(-356),0x39,0x36,0,1];
  const body=[0x48,0x13,0x22,0x05,setup.length,0,...setup,0x25];
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),dagger&255,dagger>>8,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
}

async function session(saveDir){
  const options={saveDir,dist:resolve(import.meta.dirname,'../dist'),gameDir:process.env.U7_TEST_GAME_DIR,
    width:1280,height:720,audio:false};
  setupDom(options);
  globalThis.requestAnimationFrame=callback=>setTimeout(()=>callback(performance.now()),16);
  globalThis.cancelAnimationFrame=clearTimeout;
  const game=await loadEngine(options);
  try{
    const read=(name,...args)=>JSON.parse(game.ccall('u7_fp_'+name,'string',args.map(()=>'number'),args));
    const world=()=>read('state',0),guest=slot=>read('guest_state',slot,0);
    const pack=slot=>slot?read('guest_pack',slot):read('pack',0);
    const find=(slot,shape)=>pack(slot).items.find(o=>o.shape===shape);
    const onGround=id=>sceneSnapshot(game).objects.some(o=>o.id===id);
    const join=(slot,identity)=>{
      game.ccall('u7_fp_guest_name',null,['number','string','string'],[slot,'Guest '+identity,identity.repeat(32)]);
      game._u7_fp_guest(slot,1,-1,0,0,0);
    };
    async function until(check,message,timeout=6000){
      const deadline=Date.now()+timeout;
      do{
        await delay(20);
        assert.equal(window.ultimaStartup.failed,false);
        if(check())return;
      }while(Date.now()<deadline);
      assert.fail(message);
    }
    let serial=0;
    async function request(slot,verb,id=0,arg=-1,x=0,y=0,z=0){
      const n=++serial;
      assert.equal(game._u7_fp_guest_request(slot,n,verb,id,arg,x,y,z),1,'queue guest action '+n);
      await until(()=>guest(slot).ack===n,'complete guest action '+n+' verb '+verb);
      assert.equal(game._u7_fp_guest_owner(),0,'host context restored after guest action');
      return guest(slot).result;
    }
    async function hostItem(verb,id,arg){
      assert.equal(game._u7_fp_item(verb,id,arg),1);
      await until(()=>world().transfer!==0,'host action');
      assert.equal(world().transfer,1);
    }
    assert.ok(installUsecodeFixes(game.FS,game.FS.readFile('/blackgate/static/usecode')));
    prepareSpellbook(game.FS);
    const saves=createSaveStore(game);
    let waiting=false,choices=0;
    game.fpWaiting=active=>{waiting=active;};
    game.fpHurry=true;
    game.play();
    await until(()=>{
      if(waiting){
        waiting=false;
        game._u7_fp_key(game.fpAnswers.length?(++choices===1?49:50):32,0);
      }else return choices>=2&&world().ready&&!world().locked;
    },'Trinsic opening',45000);
    game.fpHurry=false;
    const dagger=find(0,594),bag=find(0,801),boots=find(0,587);
    await hostItem(6,dagger.id,2);
    await hostItem(6,bag.id,4);
    assert.ok(onGround(dagger.id)&&onGround(bag.id));
    await until(()=>{
      join(1,'a');join(2,'b');
      return guest(1).ready&&guest(2).ready;
    },'both guests spawned');
    for(const slot of [1,2]){
      assert.equal(await request(slot,22),1);
      assert.deepEqual(pack(slot).items,[]);
      assert.equal(pack(slot).party.length,1);
    }
    assert.ok(await request(1,4,boots.id)<0,'guest cannot equip host gear');
    assert.equal(find(0,587).slot,boots.slot);
    const results=await Promise.all([request(1,21,dagger.id),request(2,21,dagger.id)]);
    assert.deepEqual(results.map(r=>r===1),[true,false],'only the first pickup wins');
    assert.ok(!onGround(dagger.id));
    assert.ok(await request(2,4,dagger.id)<0,'cannot equip another guest’s possessions');
    const a=guest(1).hero.id,b=guest(2).hero.id;
    assert.ok(await request(1,8,dagger.id,boots.id)<0,'a non-player handle cannot receive a gift');
    assert.ok(await request(1,8,dagger.id,a)<0,'cannot give to self');
    assert.ok(await request(1,8,boots.id,b)<0,'cannot give away the host’s items');
    assert.ok(await request(2,8,dagger.id,b)<0,'cannot take from another guest');
    assert.equal(await request(1,8,dagger.id,b),1);
    assert.equal(find(1,594),undefined);
    assert.equal(find(2,594).id,dagger.id);
    assert.equal(await request(2,8,dagger.id,a),1);
    assert.equal(find(1,594).id,dagger.id);
    assert.equal(find(2,594),undefined);
    const host=sceneSnapshot(game,1).objects.find(o=>o.host);
    assert.equal(await request(1,8,dagger.id,host.id),1);
    assert.equal(find(0,594).id,dagger.id);
    await hostItem(8,dagger.id,a);
    assert.equal(find(1,594).id,dagger.id);
    assert.equal(find(0,594),undefined);
    assert.equal(await request(1,4,dagger.id),1);
    assert.equal(find(1,594).slot,dagger.slot);
    assert.equal(guest(1).weapon,594);
    assert.equal(await request(1,5,dagger.id),1);
    assert.equal(find(1,594).slot,-1);
    assert.equal(await request(1,6,dagger.id,0),1);
    assert.ok(onGround(dagger.id));
    assert.equal(await request(1,21,dagger.id),1);
    assert.equal(await request(1,4,dagger.id),1);

    // Two guests can inspect the same world container. Every transfer
    // rechecks the actual owner and the current reach of the opener.
    assert.equal(await request(1,20,bag.id),1);
    assert.equal(await request(2,20,bag.id),1);
    const coins=pack(2).loot.items.find(o=>o.shape===644);
    assert.equal(coins.quantity,10);
    assert.equal(await request(1,8,coins.id,b),1,'give loot directly to another player');
    assert.equal(find(2,644).quantity,10);
    assert.equal(await request(2,3,coins.id),1);
    assert.equal(await request(2,1,coins.id),1);
    assert.ok(await request(1,1,coins.id)<0);
    assert.equal(find(2,644).quantity,10);
    assert.equal(await request(2,3,coins.id),1);
    assert.equal(find(2,644),undefined);
    assert.equal(await request(2,2,bag.id),1);
    assert.equal(pack(2).loot.items.length,0);
    for(const o of pack(2).items)if(o.id!==coins.id)assert.equal(await request(2,3,o.id),1);
    assert.equal(await request(1,23),1);
    assert.equal(await request(1,21,bag.id),1);
    assert.equal(pack(2).loot,undefined,'the bag has moved out of reach');
    assert.equal(await request(1,4,bag.id),1);
    assert.equal(find(1,801).slot,1);
    assert.equal(await request(1,7,bag.id),1);
    assert.equal(pack(1).loot.id,bag.id,'using a carried bag opens it only for its owner');
    assert.equal(pack(2).loot,undefined);
    assert.equal(await request(1,23),1);
    assert.ok(await request(2,24,coins.id,0,1000,2214)<0,'placement must be within reach');
    assert.equal(await request(2,24,coins.id,0,1080,2214),1);
    assert.equal(await request(2,25,coins.id,0,1079,2214),1);
    assert.equal(await request(2,21,coins.id),1);
    assert.equal(find(2,644).quantity,10);
    assert.deepEqual(pack(1).palette,[]);
    assert.ok(!JSON.stringify(pack(1)).includes('"pixels"'));
    const personal=slot=>{
      assert.equal(find(slot,594)?.slot,dagger.slot);
      assert.equal(find(slot,801)?.slot,1);
      assert.equal(find(slot,801).contents.find(o=>o.shape===627)?.quantity,3);
      assert.ok(!find(slot,801).contents.some(o=>o.shape===644));
    };
    personal(1);
    await saves.request(1,false,'Two full guest packs',{});
    personal(1);
    assert.equal(find(0,594),undefined,'saving keeps the live packs separate');
    assert.equal(find(2,644).quantity,10);
    game._u7_fp_guest(1,0,-1,0,0,0);
    await until(()=>!!find(0,594),'departing player returns items to host');
    assert.equal(find(0,594).heldForGuest,true);
    join(1,'c');
    await until(()=>guest(1).ready,'new player takes the same slot');
    assert.equal(pack(1).items.length,0);
    join(3,'a');
    await until(()=>guest(3).ready,'prior player rejoins another slot');
    personal(3);
    assert.equal(find(0,594),undefined);

    await saves.request(1,true,'',{});
    assert.equal(find(0,594).slot,-1,'offline host can recover the dagger');
    assert.equal(find(0,594).heldForGuest,true);
    assert.equal(find(0,644).quantity,10);
    assert.equal(pack(3),null);
    await saves.request(2,false,'Host alone',{});
    await saves.request(2,true,'',{});
    join(2,'a');join(1,'b');
    await until(()=>guest(2).ready&&guest(1).ready,'both players reclaim their packs');
    personal(2);
    assert.equal(find(1,644).quantity,10);
    assert.equal(pack(1).items.length,1);
    assert.ok(!find(0,644)&&!find(0,594)&&!find(0,801));

    // Follow the clear lane toward Trinsic's north wall. An old player
    // handle is no longer a valid recipient once the players separate.
    const scout=guest(1).x>=guest(2).x?1:2;
    const destination=guest(2).hero.id,stack=find(1,644).id;
    await until(()=>{
      const pos=guest(scout);
      if(pos.x>=1079&&pos.y<=2208)return true;
      game._u7_fp_guest(scout,1,pos.x<1079?2:0,1,0,0);
    },'walk out of trading range');
    game._u7_fp_guest(scout,1,-1,0,0,0);
    assert.ok(Math.abs(guest(1).y-guest(2).y)>4);
    assert.ok(await request(1,8,stack,destination)<0,'cannot give across the map');
    assert.equal(find(1,644).quantity,10);
    assert.equal(find(2,644),undefined);

    // If the host has equipped an offline item, the old owner must not
    // reclaim it or receive a copy, even after the host unequips it.
    await saves.request(2,true,'',{});
    const id=find(0,594).id;
    await hostItem(4,id,-1);
    await hostItem(5,id,-1);
    join(1,'a');
    await until(()=>guest(1).ready,'guest reclaims only untouched items');
    assert.ok(find(1,801)&&!find(1,594));
    assert.equal(find(0,594).id,id);
    assert.equal(find(0,594).heldForGuest,undefined);

    join(2,'b');
    await until(()=>guest(2).ready,'second guest joins for spellbook check');
    assert.equal(await request(1,26),-12,'no spellbook yet');
    await hostItem(8,id,guest(1).hero.id);
    assert.equal(await request(1,7,id),1);
    assert.equal(await request(1,26),1);
    const book=guest(1).spellbook;
    assert.ok(book);
    assert.equal(read('grimoire',book),null,'host has no open book');
    assert.equal(read('guest_grimoire',2,book),null);
    assert.equal(await request(2,26),-12,'other guest has no book');
    assert.ok(await request(2,27,book,glimmer,glimmer)<0,'other guest cannot cast from this book');
    assert.ok(read('guest_grimoire',1,book).spells.some(s=>s.id===glimmer&&s.ready));
    assert.equal(await request(1,27,book,glimmer,-1),1,'set bookmark without casting');
    assert.equal(read('guest_grimoire',1,book),null);
    assert.equal(await request(1,26),1);
    assert.equal(read('guest_grimoire',1,book).mark,glimmer);
    assert.equal(await request(1,27,book,glimmer,18),-13,'cannot cast unlearned magic');
    assert.equal(await request(1,26),1);
    const casts=[];
    game.fpAimSpell=spellNeedsTarget;
    game.fpCast=spell=>casts.push([game._u7_fp_guest_owner(),spell]);
    assert.equal(await request(1,27,book,glimmer,glimmer),1);
    assert.deepEqual(casts,[[1,glimmer]]);
    assert.equal(read('guest_grimoire',1,book),null);
  }finally{
    await game.close();
  }
}

if(process.argv[2]==='--guest-items'){
  try{await session(process.argv[3]);}
  catch(error){console.error(error);process.exit(1);}
  process.exit(0);
}else{
  test('guest packs preserve ownership across pickups, trades, containers, reconnects, saves and spellcasting',t=>{
    const profile=mkdtempSync(join(tmpdir(),'britannia-guest-items-'));
    t.after(()=>rmSync(profile,{recursive:true,force:true}));
    execFileSync(process.execPath,[import.meta.filename,'--guest-items',profile],{windowsHide:true,timeout:90000});
  });
}
