import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {friend} from './child-defense-qa.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';

// Only change Iolo's double-click in this test VM. First visit the workshop
// with the notebook. Then simulate the Wisp exchange without unloading the
// area, leaving the original 06c1 trigger in its already-hatched state.
function prepare(fs){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,n>>8&255];
  const exchange=[0x13,0x43,0x57,1,0x25];
  const setup=[
    0x42,0x96,1,0x05,exchange.length,0,...exchange,
    0x13,0x43,0x96,1,...friend(1),
    0x14,0x14,...push(2),...push(642),0x13,0x39,0x2c,0,5,
    0x14,...push(1908),...push(2219),0x1e,3,0,...push(-357),0x39,0x3e,0,2
  ];
  const body=[0x48,0x13,0x22,0x05,setup.length,0,...setup,0x25];
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
}

export async function checkAlagner(game,saves){
  prepare(game.FS);
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const objects=()=>sceneSnapshot(game).objects;
  const iolo=()=>assert.equal(game._u7_fp_use(objects().find(o=>o.npc===1).id),1);
  async function until(done,message){
    const end=Date.now()+10000;
    while(!done()||world().locked){
      assert.ok(Date.now()<end,message);
      await delay(20);
    }
  }
  function checkScene(ready){
    assert.equal(game._u7_fp_party_has(642,-1,2),1,'the party keeps the notebook');
    assert.equal(game._u7_fp_flag(0x194),+ready,'workshop scene flag');
    const victim=objects().filter(o=>o.shape===867&&o.frame===3&&o.x===2234&&o.y===1913);
    assert.deepEqual(victim.map(o=>o.z),[ready?1:6],'the original scene moves from storage to the floor');
  }
  game.play();
  await until(()=>world().ready,'Trinsic');
  iolo();
  await until(()=>world().x===2219&&world().y===1908,'New Magincia');
  await delay(500); // Let the first proximity script finish before saving.
  await saves.request(1,false,'Before the exchange',{});
  await saves.request(1,true,'',{});
  assert.equal(game._u7_fp_flag(0x157),0);
  checkScene(false);
  iolo();
  await until(()=>game._u7_fp_flag(0x157),'Wisp exchange');
  checkScene(false);
  await saves.request(2,false,'Pending workshop',{});

  // A load already inside the area must work without taking another step.
  await saves.request(2,true,'',{});
  checkScene(true);
  await saves.request(3,false,'Workshop visited',{});
  await saves.request(3,true,'',{});
  checkScene(true);

  // A normal walking step must also work without a save or a long detour.
  await saves.request(1,true,'',{});
  iolo();
  await until(()=>game._u7_fp_flag(0x157),'Wisp exchange before walking');
  game._u7_fp_move(0,1,0,0);
  await until(()=>world().y!==1908,'stepping into the workshop');
  game._u7_fp_move(0,0,0,0);
  await until(()=>game._u7_fp_flag(0x194),'workshop after walking');
  checkScene(true);
}
