import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {spellNeedsTarget,spellStatus} from '../dist/first-person/spells.js';

const ignite=6,fireBlast=18;

// Only change Iolo’s double-click in this session. Add a spellbook, one
// cast’s worth of reagents and an unlit candle west of the Trinsic start.
function prepareSpells(fs){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const learn=id=>[0x21,0,0,0x14,...push(id),0x39,0x52,0,3];
  const reagent=frame=>[0x14,...push(frame),...push(-359),...push(842),0x13,0x39,0x2c,0,5];
  const setup=[...push(761),0x38,0x24,0,1,0x12,0,0,...learn(ignite),...learn(fireBlast),
    ...push(-356),0x39,0x36,0,1,...reagent(0),...reagent(7),
    ...push(336),0x39,0x24,0,1,0x14,...push(2214),...push(1053),0x1e,3,0,0x39,0x26,0,1];
  const body=[0x48,0x13,0x22,0x05,setup.length,0,...setup,0x25];
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
}

export async function checkSpellRange(game){
  prepareSpells(game.FS);
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const objects=()=>sceneSnapshot(game).objects;
  const candle=()=>objects().find(o=>o.x===1053&&o.y===2214&&(o.shape===336||o.shape===338));
  const supplies=()=>spellStatus(game,fireBlast);
  let aiming=false,cast,flight,impact;
  game.fpAimSpell=spellNeedsTarget;
  game.fpWaiting=(active,conversation,x,y,w,h,selecting)=>{aiming=active&&selecting;};
  game.fpCast=id=>{cast=id;};
  game.fpLaunch=(id,weapon)=>{if(weapon===856)flight=id;};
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
  assert.ok(after.reagents.every(n=>n===0));
  await waitFor(()=>impact,'Fire Blast should reach the targeted tile');
  assert.deepEqual(impact,[x-24,y]);

  await aim(ignite);
  assert.equal(world().targetRange,30);
  assert.equal(game._u7_fp_target(target.id,0,0),1);
  await waitFor(()=>candle()?.shape===338,'Ignite should light the candle 26 tiles away');
  assert.equal(cast,ignite);
}
