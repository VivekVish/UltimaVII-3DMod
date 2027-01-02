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
    const item=(inventory,shape)=>inventory.items.find(o=>o.shape===shape);
    const find=(slot,shape)=>item(pack(slot),shape);
    const offline=(slot,name)=>pack(slot).offline?.find(p=>p.name===name);
    const onGround=id=>sceneSnapshot(game).objects.some(o=>o.id===id);
    const join=(slot,identity,name='Guest '+identity)=>{
      game.ccall('u7_fp_guest_name',null,['number','string','string'],[slot,name,identity.repeat(32)]);
      game._u7_fp_guest(slot,1,-1,0,0,0);
    };
    async function leave(slot){
      game._u7_fp_guest(slot,0,-1,0,0,0);
      await until(()=>pack(slot)===null,'guest detached');
    }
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
    async function hostTake(id,owner,success){
      const queued=game._u7_fp_take_offline(id,owner);
      if(!success&&queued!==1)return;
      assert.equal(queued,1);
      await until(()=>world().transfer!==0,'host takes from offline pack');
      if(success)assert.equal(world().transfer,1);
      else assert.ok(world().transfer<0,'stale pack cannot grant an item');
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
    game._u7_fp_coop(1);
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
    const hostWeight=pack(0).weight,guestWeight=pack(1).weight;
    assert.ok(guestWeight>0&&pack(2).weight>0);
    const hostOnly=()=>{
      const {items,weight,party}=pack(0);
      assert.equal(weight,hostWeight,'offline guest gear adds no weight to the host');
      assert.equal(party[0].weight,hostWeight);
      assert.ok(!items.some(o=>o.heldForGuest||[594,801,644].includes(o.shape)));
    };
    const personal=slot=>{
      assert.equal(pack(slot).weight,guestWeight);
      assert.equal(pack(slot).items.length,2,'restore each item exactly once');
      assert.equal(find(slot,594)?.slot,dagger.slot);
      assert.equal(find(slot,801)?.slot,1);
      assert.equal(find(slot,801).contents.find(o=>o.shape===627)?.quantity,3);
      assert.ok(!find(slot,801).contents.some(o=>o.shape===644));
    };
    personal(1);
    await saves.request(1,false,'Two full guest packs',{});
    personal(1);
    hostOnly();
    assert.equal(find(2,644).quantity,10);
    await leave(1);
    hostOnly();
    assert.ok(!onGround(dagger.id)&&!onGround(bag.id),'gear stays out of the world');
    const away=offline(0,'Guest a');
    assert.ok(Number.isInteger(away.id)&&away.id>0);
    assert.equal(item(away,801).contents.find(o=>o.shape===627).quantity,3);
    assert.equal(offline(2,'Guest a').id,away.id,'online players see the same offline inventory');
    assert.ok(!JSON.stringify(offline(2,'Guest a')).includes('a'.repeat(32)),'identity stays private');
    assert.equal(offline(0,'Guest b'),undefined,'active players are never listed as offline');
    await saves.request(2,false,'One guest away',{});
    join(1,'c','Guest a');
    await until(()=>guest(1).ready,'new player takes the same slot');
    assert.equal(pack(1).items.length,0,'matching the slot and name does not grant the pack');
    join(3,'a','Renamed');
    await until(()=>guest(3).ready,'prior player rejoins another slot');
    personal(3);
    hostOnly();
    assert.equal(offline(0,'Guest a'),undefined);
    assert.equal(offline(2,'Guest a'),undefined);
    await hostTake(item(away,594).id,away.id,false);
    assert.ok(await request(2,38,item(away,801).id,away.id)<0,'cannot take gear once its owner is online');
    personal(3);

    // The first save held both players online. The second mixed one live
    // inventory with a disconnected one. Both load into a host-only world.
    await saves.request(1,true,'',{});
    hostOnly();
    assert.equal(pack(3),null);
    assert.equal(item(offline(0,'Guest b'),644).quantity,10);
    join(2,'a');
    await until(()=>guest(2).ready,'return after loading an online save');
    personal(2);
    hostOnly();
    await saves.request(2,true,'',{});
    game._u7_fp_coop(0);
    hostOnly();
    await saves.request(3,false,'Host alone',{});
    await saves.request(3,true,'',{});
    hostOnly();
    game._u7_fp_coop(1);
    join(2,'a');join(1,'b');
    await until(()=>guest(2).ready&&guest(1).ready,'both players reclaim their packs');
    personal(2);
    assert.equal(find(1,644).quantity,10);
    assert.equal(pack(1).items.length,1);
    hostOnly();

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

    // Both a guest and the host can recover gear without inheriting the
    // whole pack. Taking an item out of a bag keeps the bag with its owner.
    await saves.request(3,true,'',{});
    hostOnly();
    join(2,'b');
    await until(()=>guest(2).ready,'second guest can recover gear for the party');
    const shelf=offline(2,'Guest a');
    const stackInBag=item(shelf,801).contents.find(o=>o.shape===627);
    sceneSnapshot(game);
    assert.equal(offline(0,'Guest a').id,shelf.id,'an offline pack can stay open across scene updates');
    assert.equal(await request(2,38,stackInBag.id,shelf.id),1);
    assert.equal(find(2,627).quantity,3);
    await hostTake(stackInBag.id,shelf.id,false);
    hostOnly();
    const storedDagger=item(offline(0,'Guest a'),594);
    sceneSnapshot(game);
    await hostTake(storedDagger.id,shelf.id,true);
    assert.ok(await request(2,38,storedDagger.id,shelf.id)<0,'the same dagger can only be taken once');
    assert.equal(pack(0).weight,hostWeight+dagger.weight);
    await leave(2);
    await saves.request(4,false,'Recovered gear',{});
    await saves.request(4,true,'',{});
    join(1,'a');
    await until(()=>guest(1).ready,'guest reclaims only retained items');
    assert.ok(find(1,801)&&!find(1,594));
    assert.equal(find(1,801).slot,1);
    assert.ok(!find(1,801).contents.some(o=>o.shape===627));
    const recovered=find(0,594);
    assert.equal(recovered.heldForGuest,undefined);
    assert.equal(pack(0).weight,hostWeight+recovered.weight);

    join(2,'b');
    await until(()=>guest(2).ready,'second guest joins for spellbook check');
    assert.equal(find(2,627).quantity,3);
    assert.equal(find(2,644).quantity,10);
    assert.equal(await request(1,26),-12,'no spellbook yet');
    await hostItem(8,recovered.id,guest(1).hero.id);
    assert.equal(await request(1,7,recovered.id),1);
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
  test('guest packs stay separate through reconnects, solo saves and offline item recovery',t=>{
    const profile=mkdtempSync(join(tmpdir(),'britannia-guest-items-'));
    t.after(()=>rmSync(profile,{recursive:true,force:true}));
    execFileSync(process.execPath,[import.meta.filename,'--guest-items',profile],{windowsHide:true,timeout:90000});
  });
}
