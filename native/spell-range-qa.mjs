import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {stand,friend} from './child-defense-qa.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {spellNeedsTarget,spellStatus} from '../dist/first-person/spells.js';

const ignite=6,fireBlast=18,heal=25;

// Only change Iolo’s double-click in this session. Add a spellbook, one
// candle and enough reagents to compare a tile cast and a direct attack.
function prepareSpells(fs){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const learn=id=>[0x21,0,0,0x14,...push(id),0x39,0x52,0,3];
  const reagent=(frame,count=1)=>[0x14,...push(frame),...push(-359),...push(842),...push(count),0x39,0x2c,0,5];
  const setup=[...push(761),0x38,0x24,0,1,0x12,0,0,...learn(ignite),...learn(fireBlast),...learn(heal),
    ...push(-356),0x39,0x36,0,1,...reagent(0,2),...reagent(7,2),...reagent(4),...reagent(5),...reagent(6),
    ...push(336),0x39,0x24,0,1,0x14,...push(2214),...push(1053),0x1e,3,0,0x39,0x26,0,1,
    ...friend(1),...stand(2,1074,2213),...friend(2),
    ...push(-3),...push(3),...push(-2),0x39,0x21,0,3]; // Give Spark a wound to heal.
  const body=[0x48,0x13,0x22,0x05,setup.length&255,setup.length>>8,...setup,0x25];
  const size=8+body.length;
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,size&255,size>>8,0,0,1,0,0,0,0,0,...body]));
}

export async function checkSpellRange(game){
  prepareSpells(game.FS);
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const objects=()=>sceneSnapshot(game).objects;
  const candle=()=>objects().find(o=>o.x===1053&&o.y===2214&&(o.shape===336||o.shape===338));
  const supplies=()=>spellStatus(game,fireBlast);
  let aiming=false,cast,flight,impact,igniteFlight;
  const objections=[];
  game.fpBark=(line,npc)=>{if(line.startsWith('!defend-'))objections.push([line,npc]);};
  game.fpAimSpell=spellNeedsTarget;
  game.fpWaiting=(active,conversation,x,y,w,h,selecting)=>{aiming=active&&selecting;};
  game.fpCast=id=>{cast=id;};
  game.fpLaunch=(id,weapon)=>{
    if(weapon===856)flight=id;
    if(weapon===280)igniteFlight=id;
  };
  game.fpAdvance=(id,x,y,z,ms,done)=>{if(done&&id===flight)impact=[x,y];};
  async function waitFor(condition,message){
    const deadline=Date.now()+10000;
    while(!condition()){
      assert.ok(Date.now()<deadline,message);
      await delay(30);
    }
  }
  async function aim(id){
    assert.equal(game._u7_fp_cast_favorite(id),1);
    await waitFor(()=>aiming,'spell should request a target');
  }
  game.play();
  while(!world().ready||world().locked)await delay(20);
  assert.equal(game._u7_fp_use(objects().find(o=>o.npc===1).id),1);
  await waitFor(()=>supplies().ready&&!world().locked,'spellbook and reagents should be ready');
  const before=supplies(),{x,y}=world(),target=candle();
  assert.equal(target.shape,336);
  assert.deepEqual([target.x,target.y],[x-26,y]);

  await aim(fireBlast);
  assert.equal(world().targetRange,24);
  assert.equal(game._u7_fp_target(0,-25,0),0);
  assert.equal(game._u7_fp_target(target.id,0,0),0);
  game._u7_fp_cancel_target();
  await waitFor(()=>!aiming&&!world().locked,'targeting should end');
  assert.equal(cast,undefined);
  assert.deepEqual(supplies(),before);

  await aim(fireBlast);
  assert.equal(game._u7_fp_target(0,-24,0),1);
  await waitFor(()=>!aiming&&!world().locked,'targeting should end');
  assert.equal(cast,fireBlast);
  const after=supplies();
  assert.equal(after.mana,before.mana-before.cost);
  assert.deepEqual(after.reagents,[1,0,0,0,1,1,1,1]);
  await waitFor(()=>impact,'Fire Blast should reach the targeted tile');
  assert.deepEqual(impact,[x-24,y]);

  await aim(ignite);
  assert.equal(world().targetRange,30);
  assert.equal(game._u7_fp_target(target.id,0,0),1);
  await waitFor(()=>candle()?.shape===338,'Ignite should light the candle 26 tiles away');
  assert.equal(cast,ignite);

  const spark=()=>objects().find(o=>o.npc===2);
  assert.equal(spark().party,1);
  const candleFlight=igniteFlight;
  await aim(ignite);
  assert.equal(game._u7_fp_target(spark().id,0,0),1);
  await waitFor(()=>igniteFlight!==candleFlight&&!world().locked,'harmless Ignite should launch');
  const wounded=spark().hp;
  await aim(heal);
  assert.equal(game._u7_fp_target(spark().id,0,0),1);
  await waitFor(()=>!world().locked&&spark().hp>wounded,'Heal should treat Spark without a fight');
  assert.equal(world().companions.length,3);
  assert.deepEqual(objections,[]);

  await aim(fireBlast);
  const first=flight;
  assert.equal(game._u7_fp_target(spark().id,0,0),1);
  await waitFor(()=>flight!==first,'second Fire Blast should launch');
  assert.deepEqual(objections,[['!defend-child',1],['!defend-child',2]]);
  assert.equal(world().companions.length,1);
  assert.ok(supplies().reagents.every(n=>n===0));
}
