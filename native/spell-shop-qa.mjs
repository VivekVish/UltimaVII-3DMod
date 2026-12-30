import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {friend,stand} from './child-defense-qa.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {spellStatus} from '../dist/first-person/spells.js';

// In this test profile only, bring the sellers to Trinsic. Iolo joins
// with extra gold. Leave the merchant scripts and inventory logic intact.
function prepare(fs,reagents){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,n>>8&255];
  function onUse(npc,setup){
    const body=[0x48,0x13,0x22,0x05,setup.length,0,...setup,0x25];
    fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),npc,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
  }
  const give=(who,shape,frame,count)=>[0x14,...push(frame),...push(-359),...push(shape),...push(count),...push(who),0x39,0xb8,0,6];
  const supplies=reagents?[...give(-356,842,0,4),...give(-1,842,0,2),...give(-1,842,5,7)]:[];
  onUse(1,[...stand(74,1078,2214),...stand(2,1079,2213),...friend(1),...give(-1,644,-359,100),...supplies]);
  if(reagents){
    // Leave the Avatar overburdened and Iolo with 0.3 stones to spare.
    const strength=(who,n)=>[...push(n),0x14,...push(who),0x38,0x20,0,2,0x0a,0x14,...push(who),0x39,0x21,0,3];
    onUse(2,[...strength(-356,1),...strength(-1,8)]);
    return;
  }
  // In the spell test Spark gives Iolo a spellbook with Cure.
  onUse(2,[...stand(24,1078,2213),...stand(102,1080,2214),
    ...stand(153,1078,2215),...stand(216,1080,2215),
    ...push(761),0x38,0x24,0,1,0x12,0,0,
    0x21,0,0,0x14,...push(9),0x39,0x52,0,3,...push(-1),0x39,0x36,0,1]);
}

async function startShopping(game,reagents){
  prepare(game.FS,reagents);
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const talk=npc=>assert.equal(game._u7_fp_use(sceneSnapshot(game).objects.find(o=>o.npc===npc).id),1);
  const gold=()=>game._u7_fp_party_count(644,-1,-1);
  let waiting=false;
  game.fpWaiting=(active,conversation)=>{waiting=active&&conversation;};
  game.play();
  while(!world().ready||world().locked)await delay(20);
  talk(1);
  while(gold()<110||world().locked)await delay(20);
  const starting=gold();
  assert.ok(starting<185);

  async function shopAt(npc,order,check){
    let opened=false,finished=false;
    const topics=reagents?['job','reagents']:['job',...({
      24:['magic','spells'],153:['shelves','they','sell','which day'],216:['sell','spells']
    }[npc]??['spells'])];
    game.fpConversationEnded=()=>{finished=true;};
    talk(npc);
    while(!finished||world().locked){
      await delay(15);
      if(!waiting)continue;
      waiting=false;
      const shop=reagents?game.fpReagentShop:game.fpSpellShop,answers=game.fpAnswers;
      if(shop){
        assert.ok(!opened);
        opened=true;
        assert.equal(topics.length,0);
        check(shop);
        shop.order=order;
      }else if(answers.length){
        const topic=opened?'bye':topics.shift();
        const index=answers.indexOf(topic);
        assert.ok(index>=0,'Missing '+topic+' in '+answers.join(', '));
        game._u7_fp_key('123456789abcdefghijklmnopqrstuvwxyz'.charCodeAt(index),0);
        continue;
      }
      game._u7_fp_key(32,0);
    }
    assert.ok(opened);
  }
  return {world,talk,gold,starting,shopAt};
}

export async function checkSpellShop(game,saves){
  const {world,talk,gold,starting,shopAt}=await startShopping(game,false);
  const learned=id=>!!spellStatus(game,id).learned;
  function visit(order,known,avatarGold,partyGold,npc=74){
    return shopAt(npc,order,shop=>{
      assert.equal(shop.hasBook,known.length>0);
      assert.equal(shop.avatarGold,avatarGold);
      assert.equal(shop.gold,partyGold);
      const stock=new Map(shop.offers.map(o=>[o.id,o]));
      assert.equal(stock.size,npc===216?24:32);
      assert.deepEqual(shop.offers.filter(o=>o.owned).map(o=>o.id),known.filter(id=>stock.has(id)));
      if(npc===74){
        assert.equal(stock.get(10).price,25);
        assert.equal(stock.get(25).price,65);
      }
      if(npc===153){ // Mariah quotes different prices within a circle.
        assert.equal(stock.get(13).price,40);
        assert.equal(stock.get(10).price,100);
      }
      if(npc===216)assert.ok(shop.offers.every(o=>o.id<56));
    });
  }
  await visit([10],[],10,starting);
  assert.equal(gold(),starting);
  talk(2);
  while(!learned(9)||world().locked)await delay(20);
  // Bypass the disabled UI to exercise the engine's whole-order checks.
  // Cancel, duplicate, owned, not sold here, invalid id, over budget.
  for(const order of [[],[10,10],[10,9],[10,8],[10,72],[10,70]]){
    await visit(order,[9],10,starting);
    assert.equal(gold(),starting);
    assert.ok(!learned(10));
  }
  await visit([10,25],[9],10,starting);
  assert.equal(gold(),starting-90);
  assert.ok(learned(9)&&learned(10)&&learned(25));
  await saves.request(1,false,'After buying spells',{});
  await saves.request(1,true,'',{});
  for(const npc of [74,24,102,153,216])await visit([],[9,10,25],0,starting-90,npc);
  assert.equal(gold(),starting-90);
}

export async function checkReagentShop(game,saves){
  const {world,talk,gold,starting,shopAt}=await startShopping(game,true);
  const counts=()=>Array.from({length:8},(_,frame)=>game._u7_fp_party_count(842,frame,-1));
  const initial=[6,0,0,0,0,7,0,0],bought=[8,0,0,0,0,11,0,0];
  assert.deepEqual(counts(),initial);
  const purchases=[];
  game.fpReagentPurchase=(units,paid)=>purchases.push([units,paid]);
  function visit(order,after=false){
    return shopAt(74,order,shop=>{
      assert.equal(shop.avatarGold,after?0:10);
      assert.equal(shop.gold,after?starting-18:starting);
      assert.deepEqual(shop.offers.map(o=>[o.frame,o.price]),[[0,5],[1,3],[3,5],[5,2],[7,4]]);
      for(const {frame,owned,max} of shop.offers){
        assert.equal(owned,(after?bought:initial)[frame]);
        assert.equal(max,20);
      }
    });
  }
  const row=(frame,quantity)=>({frame,quantity});
  const order=[row(0,2),row(5,4)];
  // Bypass UI limits. A bad second row must invalidate the entire sale.
  for(const bad of [[],[...order,row(0,1)],[row(0,1),row(2,1)],[row(0,20),row(3,20)],
    ...[0,-1,1.5,21].map(n=>[row(0,2),row(5,n)])]){
    await visit(bad);
    assert.deepEqual(counts(),initial);
    assert.equal(gold(),starting);
  }
  await visit(order);
  assert.deepEqual(purchases.at(-1),[6,18]);
  assert.deepEqual(counts(),bought);
  assert.equal(gold(),starting-18);
  await saves.request(1,false,'After buying reagents',{});
  await saves.request(1,true,'',{});
  assert.deepEqual(counts(),bought);
  talk(2);
  const pack=()=>JSON.parse(game.ccall('u7_fp_pack','string',['number'],[0]));
  while(world().locked||pack().maxHealth!==1)await delay(20);
  // Failure on the last line must undo both a stack increase and a new pile.
  const smaller=[row(0,1),row(1,20)];
  await visit([...smaller,row(5,20)],true);
  assert.deepEqual(purchases.at(-1),[41,-1]);
  assert.deepEqual(counts(),bought);
  assert.equal(gold(),starting-18);
  await visit(smaller,true);
  assert.deepEqual(purchases.at(-1),[21,65]);
  assert.deepEqual(counts(),[9,20,0,0,0,11,0,0]);
  assert.equal(gold(),starting-83);
}
