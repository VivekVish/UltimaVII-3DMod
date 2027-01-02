// Exercise the game scripts in a disposable campaign. Only the NPCs
// arranging the scenario and an Orb probe are patched, in memory.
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
import {root} from './engine-profile.mjs';
import {stand} from './child-defense-qa.mjs';

function prepare(fs){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  function onUse(id,commands){
    const body=[0x48,0x13,0x22,0x05,commands.length&255,commands.length>>8,...commands,0x25];
    const size=8+body.length;
    fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),id&255,id>>8,size&255,size>>8,0,0,1,0,0,0,0,0,...body]));
  }
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const call=(op,id,args)=>[...args.reverse().flatMap(v=>Array.isArray(v)?v:push(v)),op,id,0,args.length];
  const value=(id,...args)=>call(0x38,id,args);
  const action=(id,...args)=>call(0x39,id,args);
  const give=(shape,quantity=1,quality=-359,frame=-359)=>action(0xb8,-356,quantity,shape,quality,frame,0);
  const check=(flag,actual,expected)=>[...actual,...push(expected),0x22,0x43,flag&255,flag>>8];
  // Iolo sets a locked chest and a tetrahedral socket beside the visitors.
  // Spark gives the speaking guest the matching key, prism, gold and Orb.
  const tile=(x,y)=>[...push(0),...push(y),...push(x),0x1e,3,0];
  onUse(0x401,[...stand(2,1079,2213),...stand(24,1078,2213),
    ...action(0x15,value(0x24,522),253),...action(0x26,tile(1078,2216)),
    ...action(0x13,value(0x24,577),2),...action(0x26,tile(1080,2214))]);
  onUse(0x402,[...give(641,1,253,0),...give(981,1,-359,2),...give(644,47),...give(785),...give(726,1,-359,0)]);
  // The dagger moves the host to the original Dark Core in the Forge.
  onUse(594,action(0x3e,-357,tile(2212,1516)));
  // While the Orb runs, the user is its effective owner and location.
  // The original object must remain in the lender's inventory.
  const self=[0x3e];
  onUse(785,[
    ...value(0x6e,self),...value(0x22),0x22,0x43,0xe7,2,
    ...check(0x2e8,value(0x19,-356,self),0),
    ...value(0x18,self),...value(0x18,-356),0x22,0x43,0xe9,2,
    ...check(0x2ea,value(0x28,-356,641,253,-359),1)
  ]);
  // Use the ordinary party intrinsics for the second player's dialogue.
  // Record each result independently, including an unsuccessful purchase.
  const key=[641,253,-359];
  onUse(0x418,[
    ...check(0x2e0,value(0x28,-357,...key),1),
    ...check(0x2e1,value(0x11,value(0x29,-357,...key)),641),
    ...check(0x2e2,value(0x28,-357,644,-359,-359),0),
    ...check(0x2e3,value(0x2b,1,644,-359,-359,0),0),
    ...check(0x2e4,value(0x2b,1,...key,0),1),
    ...check(0x2e5,value(0x28,-357,...key),0)
  ]);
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
    const view=slot=>slot?read('guest_state',slot,0):read('state',0);
    const pack=slot=>slot?read('guest_pack',slot):read('pack',0);

    const target=(slot,npc)=>view(slot).objects.find(o=>o.npc===npc)?.id;
    const count=(shape,frame=-1,quality=-1)=>game._u7_fp_party_count(shape,frame,quality);
    const carried=(slot,shape)=>pack(slot).items.find(o=>o.shape===shape);
    const shared=(slot,shape)=>pack(slot).shared?.find(o=>o.shape===shape);
    const socket=()=>sceneSnapshot(game).objects.find(o=>o.shape===577&&o.frame===2);
    async function until(check,message){
      const deadline=Date.now()+15000;
      do{
        await delay(20);
        assert.equal(window.ultimaStartup.failed,false);
        if(check())return;
      }while(Date.now()<deadline);
      assert.fail(message);
    }
    async function join(slot,identity){
      game.ccall('u7_fp_guest_name',null,['number','string','string'],[slot,'Guest '+identity,identity.repeat(32)]);
      game._u7_fp_guest(slot,1,-1,0,0,0);
      await until(()=>view(slot).ready,'guest joins');
    }
    let serial=0;
    async function request(slot,verb,id,x=0,y=0,z=0){
      const n=++serial;
      assert.equal(game._u7_fp_guest_request(slot,n,verb,id,0,x,y,z),1,'queue guest action');
      await until(()=>view(slot).ack===n,'guest action '+verb);
      return view(slot).result;
    }
    assert.ok(installUsecodeFixes(game.FS,game.FS.readFile('/blackgate/static/usecode')));
    prepare(game.FS);
    const saves=createSaveStore(game);
    game.play();
    await until(()=>view(0).ready&&!view(0).locked,'Trinsic');
    assert.equal(game._u7_fp_use(target(0,1)),1);
    await until(()=>target(0,2)&&target(0,24)&&!view(0).locked,'visitors');
    const {x,y,z}=socket(),funds=count(644);
    game._u7_fp_coop(1);
    await join(1,'a');await join(2,'b');
    assert.equal(await request(1,20,target(1,2)),1);
    const flags=[0x2e0,0x2e1,0x2e2,0x2e3,0x2e4,0x2e5];
    async function useShared(online){
      const source=()=>online?pack(1):pack(0).offline.find(p=>p.name==='Guest a');
      const owned=shape=>source().items.find(o=>o.shape===shape);
      assert.equal(count(644),funds,'other players’ money is private');
      assert.equal(count(641,-1,253),1);
      assert.equal(game._u7_fp_stable_key(),1);
      assert.equal(count(981,1),0,'only the tetrahedron frame counts');
      assert.equal(count(981,2),1);
      assert.equal(owned(981).quantity,1);
      for(const viewer of [0,2]){
        for(const shape of [641,981,785])assert.equal(shared(viewer,shape).id,owned(shape).id);
        assert.equal(shared(viewer,981).frame,2);
        assert.equal(shared(viewer,981).quantity,1);
        assert.equal(shared(viewer,644),undefined);
      }
      if(online)assert.equal(shared(1,981),undefined,'no second copy in the owner’s pack');
      const orb=owned(785).id;
      assert.equal(await request(2,7,orb),1);
      assert.deepEqual([0x2e7,0x2e8,0x2e9,0x2ea].map(f=>game._u7_fp_flag(f)),[1,1,1,1],
        'a shared item sees the user, their location and the shared key');
      assert.equal(owned(785).id,orb);
      const chest=sceneSnapshot(game,2).objects.find(o=>o.x===1078&&o.y===2216&&o.shape===522);
      assert.ok(chest.locked&&chest.matchingKey);
      assert.equal(await request(2,20,chest.id),1);
      assert.equal(pack(2).loot?.id,chest.id,'the original key script opens the locked chest');
      assert.equal(await request(2,23,0),1);
      assert.equal(await request(2,20,target(2,24)),1);
      assert.deepEqual(flags.map(f=>game._u7_fp_flag(f)),flags.map(()=>1),
        'dialogue can find, count and spend the key but cannot count or spend someone else’s gold');
      assert.equal(owned(644).quantity,47);
      assert.equal(owned(641),undefined);
      assert.equal(shared(2,641),undefined);
      assert.equal(count(641,-1,253),0);
      const id=owned(981).id;
      assert.ok(await request(2,24,id,x-1,y,0)<0,'a shared prism cannot be dropped on the floor');
      if(online)assert.equal(await request(2,20,socket().id),1,'using the socket finds the shared prism');
      else assert.equal(await request(2,24,id,x,y,z+2),1,'place a prism from an offline pack');
      assert.equal(owned(981),undefined);
      assert.equal(shared(0,981),undefined);
      assert.equal(shared(2,981),undefined);
      assert.equal(count(981,2),0);
      const placed=sceneSnapshot(game).objects.filter(o=>o.shape===981);
      assert.deepEqual(placed.map(o=>[o.id,o.frame,o.x,o.y,o.z]),[[id,2,x,y,z+2]]);
    }
    await saves.request(1,false,'Carrying shared items',{});
    await useShared(true);
    await saves.request(1,true,'',{});
    await join(2,'b');
    await useShared(false);
    await saves.request(2,false,'Used shared items',{});
    await saves.request(2,true,'',{});
    await join(3,'a');
    assert.equal(carried(3,644).quantity,47);
    assert.equal(carried(3,785).quantity,1);
    assert.ok(!carried(3,641)&&!carried(3,981),'rejoining never recreates spent quest items');
    assert.equal(sceneSnapshot(game).objects.filter(o=>o.shape===981).length,1);

    // The Britannian lens stays in Trinsic with its owner. Only a valid
    // offering at the real Dark Core can remove it from that distant pack.
    const lens=carried(3,726);
    assert.deepEqual([lens.frame,lens.quantity,count(726,0)],[0,1,1]);
    assert.equal(game._u7_fp_item(7,carried(0,594).id,-1),1);
    await until(()=>view(0).x===2212&&!view(0).locked,'travel to the Forge');
    assert.ok(Math.abs(view(3).x-2212)>1000);
    assert.ok(sceneSnapshot(game).objects.some(o=>o.shape===990&&o.frame===0&&o.x===2216&&o.y===1514&&o.z===2));
    assert.equal(shared(0,726).id,lens.id);
    assert.ok(game._u7_fp_place(lens.id,2212,1515,0,0,1,0)<0,'no ordinary remote drops');
    assert.equal(game._u7_fp_place(lens.id,2212,1514,0,0,1,0),1);
    await until(()=>view(0).transfer!==0,'place the Britannian lens');
    assert.equal(view(0).transfer,1);
    assert.equal(carried(3,726),undefined);
    assert.equal(shared(0,726),undefined);
    assert.equal(count(726,0),0);
    assert.ok(game._u7_fp_place(lens.id,2212,1514,0,0,1,0)<0);
    const lenses=sceneSnapshot(game).objects.filter(o=>o.shape===726&&o.frame===0);
    assert.deepEqual(lenses.map(o=>[o.id,o.x,o.y,o.z]),[[lens.id,2212,1514,0]]);
  }finally{
    await game.close();
  }
}

if(process.argv[2]==='--quest'){
  try{await session(process.argv[3]);}
  catch(error){console.error(error);process.exit(1);}
  process.exit(0);
}else test('shared quest items support keys, dialogue, tetrahedral prism placement and the Britannian lens',t=>{
  const profile=mkdtempSync(join(tmpdir(),'britannia-shared-quest-'));
  t.after(()=>rmSync(profile,{recursive:true,force:true}));
  execFileSync(process.execPath,[import.meta.filename,'--quest',profile],{windowsHide:true,timeout:90000});
});
