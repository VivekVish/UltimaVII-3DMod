import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {friend,stand} from './child-defense-qa.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {spellStatus} from '../dist/first-person/spells.js';

// In this test profile only, bring the sellers to Trinsic. Iolo joins
// with extra gold and Spark gives him a spellbook with Cure. Leave
// the merchant scripts, the sale and the book's save format untouched.
function prepare(fs){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,n>>8&255];
  function onUse(npc,setup){
    const body=[0x48,0x13,0x22,0x05,setup.length,0,...setup,0x25];
    fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),npc,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
  }
  onUse(1,[...stand(74,1078,2214),...stand(2,1079,2213),...friend(1),
    0x14,...push(-359),...push(-359),...push(644),...push(100),...push(-1),0x39,0xb8,0,6]);
  onUse(2,[...stand(24,1078,2213),...stand(102,1080,2214),
    ...stand(153,1078,2215),...stand(216,1080,2215),
    ...push(761),0x38,0x24,0,1,0x12,0,0,
    0x21,0,0,0x14,...push(9),0x39,0x52,0,3,...push(-1),0x39,0x36,0,1]);
}

export async function checkSpellShop(game,saves){
  prepare(game.FS);
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const talk=npc=>assert.equal(game._u7_fp_use(sceneSnapshot(game).objects.find(o=>o.npc===npc).id),1);
  const gold=()=>game._u7_fp_party_count(644,-1,-1);
  const learned=id=>!!spellStatus(game,id).learned;
  let waiting=false;
  game.fpWaiting=(active,conversation)=>{waiting=active&&conversation;};
  game.play();
  while(!world().ready||world().locked)await delay(20);
  talk(1);
  while(gold()<110||world().locked)await delay(20);
  const starting=gold();
  assert.ok(starting<185);

  async function visit(order,known,avatarGold,partyGold,npc=74){
    let opened=false,finished=false;
    const topics=['job',...({
      24:['magic','spells'],153:['shelves','they','sell','which day'],216:['sell','spells']
    }[npc]??['spells'])];
    game.fpConversationEnded=()=>{finished=true;};
    talk(npc);
    while(!finished||world().locked){
      await delay(15);
      if(!waiting)continue;
      waiting=false;
      const shop=game.fpSpellShop,answers=game.fpAnswers;
      if(shop){
        assert.ok(!opened);
        opened=true;
        assert.equal(shop.hasBook,known.length>0);
        assert.equal(shop.avatarGold,avatarGold);
        assert.equal(shop.gold,partyGold);
        assert.equal(topics.length,0);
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
