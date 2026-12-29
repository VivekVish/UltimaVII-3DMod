// Exercise the shipped VM, stock and merchant in the engine test's private
// profile. Replace only Iolo's interaction in memory to set up the visit.
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {createChronicle} from '../dist/first-person/chronicle.js';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';

function prepareShop(fs,gold,full){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const move=(who,x,y)=>[0x14,...push(y),...push(x),0x1e,3,0,...push(who),0x39,0x3e,0,2];
  // With the prologue skipped the Avatar starts alone with ten coins.
  const setup=[0x14,...push(-359),...push(-359),...push(644),...push(gold-10),0x39,0x2c,0,5];
  // Make the starting equipment exceed carrying capacity (strength = 1).
  if(full)setup.push(0x13,0x14,...push(-356),0x38,0x20,0,2,0x0a,0x14,...push(-356),0x39,0x21,0,3);
  setup.push(...move(-357,947,1766),...move(-173,948,1766),
    ...push(7),...push(-173),0x39,0x1d,0,2); // tend shop
  const body=[0x48,0x13,0x22,0x05,setup.length,0,...setup,0x25]; // double click only
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
}

export async function checkPawsSale(game,saves,mode){
  const gold=mode==='paws-short'?19:40;
  prepareShop(game.FS,gold,mode==='paws-full');
  const history=createChronicle(game,s=>s.trim());
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const objects=()=>sceneSnapshot(game).objects;
  const talk=npc=>assert.equal(game._u7_fp_use(objects().find(o=>o.npc===npc).id),1);
  const count=shape=>game._u7_fp_party_count(shape,-1,-1);
  const stock=()=>objects().filter(o=>o.shape===650&&o.x===947&&o.y===1764&&o.z===2).length;
  let waiting=false;
  game.fpWaiting=active=>{waiting=active;};
  game.play();
  while(!world().ready||world().locked)await delay(20);
  talk(1);
  // Loading the destination yields before the merchant moves to the shop.
  while(world().x!==947||game._u7_fp_guide(173)%4096<945)await delay(20);
  assert.deepEqual([count(644),count(650),stock()],[gold,0,1]);

  async function visit(buy){
    talk(173);
    const choices=['job','House of Items','buy','many fine things'];
    if(buy)choices.push('sextant','Yes');
    choices.push('bye');
    while(choices.length||history.speaking||world().locked){
      await delay(20);
      if(!waiting)continue;
      waiting=false;
      const answers=game.fpAnswers;
      if(!answers.length){game._u7_fp_key(32,0);continue;}
      const choice=choices.shift();
      if(choice==='sextant'||choice==='bye'){
        assert.ok(answers.includes('lute')&&answers.includes('hourglass'));
        assert.equal(answers.includes('sextant'),choice==='sextant');
        const sale=history.sextantSale(173,answers);
        if(choice==='bye'&&buy&&mode==='paws-sale')assert.match(sale.note,/party inventory/);
        else assert.equal(sale,undefined);
      }
      const index=answers.indexOf(choice);
      assert.ok(index>=0,'Missing choice '+choice+' in '+answers.join(', '));
      game._u7_fp_key('123456789abcdefghijklmnopqrstuvwxyz'.charCodeAt(index),0);
    }
  }
  await visit(true);
  if(mode!=='paws-sale'){
    assert.deepEqual([count(644),count(650),stock()],[gold,0,1]);
    const failure=mode==='paws-full'?'no room':'not have enough money';
    assert.ok(history.talks.at(-1).lines.some(l=>l.text.includes(failure)));
    assert.equal(history.sextantSale(173,['lute','sextant']),undefined);
    return;
  }
  assert.deepEqual([count(644),count(650),stock()],[20,1,0]);
  await saves.request(-1,false,'After buying the sextant',{});
  await saves.request(-1,true,'',{});
  // A pre-fix save with this same receipt but the old stock still on
  // display should show pickup directions instead of another paid offer.
  const prior=history.sextantSale(173,['lute','sextant']);
  assert.equal(prior.omit,1);
  assert.match(prior.note,/press R/);
  await visit(false);
  assert.deepEqual([count(644),count(650),stock()],[20,1,0]);
}
