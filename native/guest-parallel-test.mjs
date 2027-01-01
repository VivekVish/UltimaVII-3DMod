// node --test native/guest-parallel-test.mjs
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
import {talkContexts} from '../dist/first-person/multiplayer-dialog.js';

// This temporary profile brings three merchants to Trinsic through Iolo.
// Spark supplies spending money. All three merchants run their real scripts.
function prepare(fs){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  function onUse(npc,setup){
    const body=[0x48,0x13,0x22,0x05,setup.length,0,...setup,0x25];
    fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),npc,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
  }
  const push=n=>[0x1f,n&255,(n>>8)&255];
  onUse(1,[...stand(74,1078,2214),...stand(2,1079,2213),...stand(24,1078,2213),
    ...stand(102,1080,2214),...stand(11,1079,2215)]);
  onUse(2,[0x14,...push(-359),...push(-359),...push(644),...push(47),...push(-356),0x39,0xb8,0,6]);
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
    const read=(name,...args)=>JSON.parse(game.ccall('u7_fp_'+name,'string',args.map(()=>'number'),args));
    const view=slot=>slot?read('guest_state',slot,0):read('state',0);
    const pack=slot=>slot?read('guest_pack',slot):read('pack',0);
    const target=(slot,npc)=>view(slot).objects.find(o=>o.npc===npc)?.id;
    const drive=(slot,direction=-1)=>game._u7_fp_guest(slot,1,direction,1,0,0);
    const active=slot=>!!game._u7_fp_talking(slot);
    async function until(check,label){
      const limit=Date.now()+12000;
      do{
        await delay(15);
        assert.equal(window.ultimaStartup.failed,false);
        if(check())return;
      }while(Date.now()<limit);
      assert.fail('Timed out waiting for '+label);
    }
    game.play();
    await until(()=>view(0).ready&&!view(0).locked,'Trinsic');
    assert.equal(game._u7_fp_use(target(0,1)),1);
    await until(()=>target(0,102)&&target(0,74)&&target(0,24)&&!view(0).locked,'the three merchants');
    const talks=talkContexts(game),prompts=new Map(),purchases=[],lines=[];
    game.fpWaiting=(on,conversation)=>{
      const slot=talks.slot;
      if(!on){prompts.delete(slot);return;}
      assert.ok(conversation&&slot>=0,'all interactive merchant waits must be local to one player');
      assert.equal(game._u7_fp_guest_owner(),slot,'correct actor is paying and receiving items');
      prompts.set(slot,{answers:[...game.fpAnswers],shop:game.fpReagentShop});
    };
    game.fpLine=(face)=>lines.push([talks.slot,face]);
    game.fpReagentPurchase=(units,paid)=>purchases.push([talks.slot,units,paid]);
    game._u7_fp_coop(1);
    await until(()=>{
      for(const slot of [1,2,3])drive(slot);
      return [1,2,3].every(s=>view(s).ready);
    },'the three players');

    let serial=0;
    async function request(slot,npc,result=1){
      const id=target(slot,npc),n=++serial;
      assert.ok(id,'Merchant '+npc+' visible to guest '+slot);
      assert.equal(game._u7_fp_guest_request(slot,n,20,id,-1,0,0,0),1,'guest '+slot+' interaction');
      await until(()=>view(slot).ack===n,'guest '+slot+' acknowledgment');
      assert.equal(view(slot).result,result,'guest '+slot+' result for NPC '+npc);
    }
    async function reply(slot,topic){
      const current=prompts.get(slot);
      assert.ok(current&&active(slot),'missing prompt for player '+slot);
      if(topic){
        const index=current.answers.indexOf(topic);
        assert.ok(index>=0,'Missing '+topic+' in '+current.answers.join(', '));
        talks.get(slot).fpReply=index;
      }else assert.equal(current.answers.length,0,'expected a statement');
      assert.equal(game._u7_fp_talk_reply(slot,32),1,'accept the owner’s reply');
      assert.equal(game._u7_fp_talk_reply(slot,32),0,'duplicate reply must not skip a page');
      await until(()=>!active(slot)||prompts.has(slot)&&prompts.get(slot)!==current,'next page for player '+slot);
    }
    async function readToChoice(slot){
      for(let n=0;n<30&&active(slot);n++){
        const p=prompts.get(slot);
        if(p?.answers.length||p?.shop)return p;
        await reply(slot);
      }
      assert.ok(!active(slot),'too many consecutive pages for player '+slot);
    }
    const gold=slot=>pack(slot).items.find(o=>o.shape===644)?.quantity??0;
    const hostGold=gold(0);
    await request(1,2);
    assert.equal(gold(1),47);
    await request(1,74);
    const first=await readToChoice(1);
    assert.ok(first.answers.includes('job'));
    await request(2,24);
    const second=await readToChoice(2);
    assert.ok(second.answers.includes('job'));
    assert.equal(prompts.get(1),first,'starting the second conversation left the first menu untouched');
    assert.equal(view(0).locked,0,'the host remains free while two guests speak');
    assert.equal(talks.slot,-1);
    assert.equal(game._u7_fp_guest_owner(),0);
    assert.equal(game._u7_fp_talk_reply(3,32),0,'a player who is not speaking has no reply channel');
    await request(3,74,-14);
    assert.ok(!active(3),'only one player can speak to the same NPC');
    let busy=false;
    game.fpTalkBusy=()=>{busy=true;};
    assert.equal(game._u7_fp_use(target(0,74)),1);
    await until(()=>busy,'the host is told Rudyom is busy');
    assert.equal(prompts.get(1),first);

    // Start a third simultaneous conversation as the host. The remaining
    // player can still cross a tile while all three menus remain open.
    assert.equal(game._u7_fp_use(target(0,102)),1);
    await until(()=>active(0)&&prompts.has(0),'host conversation');
    const host=await readToChoice(0);
    assert.ok(host.answers.includes('job'));
    const start=view(3);
    let attempt=0;
    await until(()=>{
      const w=view(3);
      if(w.x!==start.x||w.y!==start.y)return true;
      drive(3,[0,2,4,6,1,3,5,7][Math.floor(attempt++/8)%8]);
    },'free player movement during three conversations');
    drive(3);
    // Movement commands and the game clock run on separate paths. A
    // modal time-queue pause could leave one working without the other.
    assert.ok(Number.isInteger(start.minute));
    await until(()=>view(3).minute!==start.minute,'the world clock advances during three conversations');
    assert.equal(game.ccall('u7_fp_file','number',['number','number','string'],[-1,0,'Test']),0,
      'cannot save a partially executed conversation');
    await request(3,11);
    assert.ok([0,1,2,3].every(slot=>active(slot)&&prompts.has(slot)),'four simultaneous conversations');
    game._u7_fp_guest(3,0,-1,0,0,0);
    await until(()=>!active(3)&&!view(3).ready,'cancel fourth conversation');
    drive(3);
    await until(()=>view(3).ready,'reuse the fourth seat');
    for(const [slot,p] of [[0,host],[1,first],[2,second]]){
      assert.ok(active(slot));
      assert.equal(prompts.get(slot),p);
      assert.deepEqual(talks.get(slot).fpAnswers,p.answers);
    }

    await reply(1,'job');
    await readToChoice(1);
    await reply(1,'reagents');
    const {shop}=await readToChoice(1);
    assert.equal(shop.gold,47);
    assert.equal(prompts.get(0),host);
    assert.equal(prompts.get(2),second);
    await reply(2,'job');
    await readToChoice(2);
    assert.equal(talks.get(1).fpReagentShop,shop,'other replies leave the pending order alone');
    assert.equal(prompts.get(0),host);
    shop.order=[{frame:0,quantity:2}];
    await reply(1);
    await readToChoice(1);
    assert.deepEqual(purchases,[[1,2,10]]);
    assert.deepEqual([gold(0),gold(1),gold(2)],[hostGold,37,0]);
    assert.equal(pack(1).items.find(o=>o.shape===842)?.quantity,2);
    for(const [slot,npc] of [[0,102],[1,74],[2,24]]){
      assert.ok(lines.some(([s,face])=>s===slot&&face===npc),'expected NPC '+npc+' for player '+slot);
    }

    // A departure releases just this NPC. Another player can start a
    // fresh exchange while the host and first guest finish normally.
    game._u7_fp_guest(2,0,-1,0,0,0);
    await until(()=>!active(2)&&!view(2).ready,'merchant released after a disconnect');
    assert.equal(game._u7_fp_talk_reply(2,32),0);
    await request(3,24);
    assert.ok((await readToChoice(3)).answers.includes('job'));
    for(const slot of [1,0,3]){
      await reply(slot,'bye');
      assert.equal(await readToChoice(slot),undefined);
    }
    assert.ok(!active(-1));
    assert.equal(view(0).locked,0);

    // Stopping a room must release parked scripts and their input channels.
    await request(1,74);
    await request(3,24);
    assert.ok(active(1)&&active(3));
    game._u7_fp_coop(0);
    await until(()=>!active(-1),'cancellation on stop hosting');
    assert.equal(game._u7_fp_talk_reply(1,32),0);
    assert.equal(game._u7_fp_talk_reply(3,32),0);
    assert.equal(talks.slot,-1);
  }finally{await game.close();}
}

if(process.argv[2]==='--parallel'){
  try{await session(process.argv[3]);}
  catch(error){console.error(error);process.exit(1);}
  process.exit(0);
}else{
  test('four players can speak independently while movement and the world clock continue',t=>{
    const saveDir=mkdtempSync(join(tmpdir(),'britannia-parallel-'));
    t.after(()=>rmSync(saveDir,{recursive:true,force:true}));
    execFileSync(process.execPath,[import.meta.filename,'--parallel',saveDir],{windowsHide:true,timeout:90000});
  });
}
