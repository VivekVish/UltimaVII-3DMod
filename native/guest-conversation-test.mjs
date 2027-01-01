// node --test native/guest-conversation-test.mjs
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

// In this isolated profile, Iolo brings Rudyom and Spark to Trinsic.
// Spark gives gold to the initiating Avatar (-356). Leave the original
// merchant, dialogue, stock, payment and delivery code untouched.
function prepare(fs){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  function onUse(npc,setup){
    const body=[0x48,0x13,0x22,0x05,setup.length,0,...setup,0x25];
    fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),npc,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
  }
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const coins=(who,count)=>[0x14,...push(-359),...push(-359),...push(644),...push(count),...push(who),0x39,0xb8,0,6];
  onUse(1,[...stand(74,1078,2214),...stand(2,1079,2213),...friend(1),...coins(-1,50)]);
  onUse(2,coins(-356,47));
}

function count(items,shape){
  return items.reduce((n,o)=>n+(o.shape===shape?o.quantity:0)+count(o.contents??[],shape),0);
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
    const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
    const view=slot=>JSON.parse(game.ccall('u7_fp_guest_state','string',['number','number'],[slot,0]));
    const pack=slot=>JSON.parse(game.ccall('u7_fp_guest_pack','string',['number'],[slot]));
    const funds=()=>game._u7_fp_party_count(644,-1,-1);
    const owner=()=>game._u7_fp_guest_owner();
    async function until(condition,message){
      const deadline=Date.now()+20000;
      for(;;){
        await delay(15);
        assert.equal(window.ultimaStartup.failed,false);
        if(condition())return;
        assert.ok(Date.now()<deadline,message);
      }
    }
    game.play();
    await until(()=>world().ready&&!world().locked,'Trinsic');
    const talk=npc=>assert.equal(game._u7_fp_use(sceneSnapshot(game).objects.find(o=>o.npc===npc).id),1);
    talk(1);
    await until(()=>funds()>=60&&!world().locked,'merchant and host purse');
    const host=world(),starting=funds();
    await until(()=>{
      for(const slot of [1,2])game._u7_fp_guest(slot,1,-1,0,0,0);
      return view(1).ready&&view(2).ready;
    },'guest actors');
    const guest=view(1).hero.id;
    const purse=count(pack(1).items,644),other=pack(2).items;
    function request(npc,serial){
      const target=view(1).objects.find(o=>o.npc===npc);
      assert.ok(target);
      assert.equal(game._u7_fp_guest_request(1,serial,20,target.id,-1,0,0,0),1);
    }
    request(2,1);
    await until(()=>view(1).ack===1,'Spark responds to guest');
    assert.equal(view(1).result,1);
    assert.equal(count(pack(1).items,644),purse+47);
    assert.equal(funds(),starting);
    assert.equal(owner(),0);

    const topics=['job','reagents','bye'],payments=[];
    let waiting=false,opened=false,lines=0;
    game.fpLine=()=>lines++;
    game.fpWaiting=(active,conversation)=>{waiting=active&&conversation;};
    game.fpReagentPurchase=(units,paid)=>payments.push([units,paid]);
    request(74,2);
    await until(()=>{
      if(!waiting)return view(1).ack===2;
      waiting=false;
      assert.equal(owner(),1,'guest owns the suspended dialogue');
      const merchant=view(2).objects.find(o=>o.npc===74);
      assert.equal(game._u7_fp_guest_request(2,1,20,merchant.id,-1,0,0,0),0,
        'another guest cannot interrupt the suspended dialogue');
      const here=world();
      assert.deepEqual([here.x,here.y],[host.x,host.y]);
      assert.equal(here.hero.id,host.hero.id,'host camera remains on the Avatar');
      assert.equal(view(1).hero.id,guest);
      assert.equal(sceneSnapshot(game,2).hero.guest,2);
      assert.equal(sceneSnapshot(game).hero.id,host.hero.id);
      assert.deepEqual(pack(2).items,other);
      assert.equal(owner(),1,'nested snapshot and inventory reads restore the dialogue owner');
      if(game.fpReagentShop){
        assert.ok(!opened);
        opened=true;
        const shop=game.fpReagentShop;
        assert.equal(shop.gold,purse+47,'the guest cannot spend the host or companions’ gold');
        assert.equal(shop.avatarGold,shop.gold);
        shop.order=[{frame:0,quantity:2}];
      }else if(game.fpAnswers.length){
        const topic=topics.shift(),index=game.fpAnswers.indexOf(topic);
        assert.ok(index>=0,'Missing '+topic+' in '+game.fpAnswers.join(', '));
        game._u7_fp_key('123456789abcdefghijklmnopqrstuvwxyz'.charCodeAt(index),0);
        return false;
      }
      game._u7_fp_key(32,0);
      return false;
    },'guest conversation and purchase');
    assert.ok(lines>0&&opened);
    assert.deepEqual(topics,[]);
    assert.deepEqual(payments,[[2,10]]);
    assert.equal(owner(),0);
    assert.equal(view(1).result,1);
    assert.equal(view(2).ack,0);
    assert.equal(funds(),starting);
    assert.equal(count(pack(1).items,644),purse+37);
    assert.equal(count(pack(1).items,842),2);
    assert.deepEqual(pack(2).items,other);
    talk(2);
    await until(()=>funds()===starting+47,'the host controls the next interaction');
    assert.equal(count(pack(1).items,644),purse+37);
  }finally{await game.close();}
}

if(process.argv[2]==='--guest-shop'){
  try{await session(process.argv[3]);}
  catch(error){console.error(error);process.exit(1);}
  process.exit(0);
}else{
  test('a guest talks to Rudyom, pays and receives reagents without borrowing the party’s packs',t=>{
    const saveDir=mkdtempSync(join(tmpdir(),'britannia-guest-shop-'));
    t.after(()=>rmSync(saveDir,{recursive:true,force:true}));
    execFileSync(process.execPath,[import.meta.filename,'--guest-shop',saveDir],{windowsHide:true,timeout:90000});
  });
}
