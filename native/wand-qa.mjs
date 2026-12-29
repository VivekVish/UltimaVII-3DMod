import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {stand,friend} from './child-defense-qa.mjs';
import {sceneSnapshot,explosionSource} from '../dist/first-person/scene-snapshot.js';

// Replace only Iolo’s double-click in memory. Give the Avatar three wands
// and a potion. Place two powder kegs just beyond the blackrock west of Trinsic.
function prepareRange(fs){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const give=shape=>[0x14,0x14,...push(shape===629?8:-359),...push(shape),0x13,0x39,0x2c,0,5];
  const place=(shape,x)=>[...push(shape),0x39,0x24,0,1,
    0x14,...push(2214),...push(x),0x1e,3,0,0x39,0x26,0,1];
  const setup=[...give(771),...give(629),...give(630),...give(340),
    ...place(914,1059),...place(704,1055),...place(704,1051),
    ...friend(1),...stand(171,1055,2215),...stand(31,1072,2213)];
  const body=[0x48,0x13,0x22,0x05,setup.length,0,...setup,0x25];
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
}

export async function checkWand(game){
  prepareRange(game.FS);
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const objects=()=>sceneSnapshot(game).objects;
  const rock=()=>objects().find(o=>o.shape===914&&o.x===1059&&o.y===2214);
  const inventory=items=>items.flatMap(item=>[item,...inventory(item.contents??[])]);
  let aiming=false;
  const objections=[];
  game.fpBark=(line,npc)=>{if(line.startsWith('!defend-'))objections.push([line,npc]);};
  game.fpWaiting=(active,conversation,x,y,w,h,selecting)=>{aiming=active&&selecting;};
  function findItem(shape){
    const pack=JSON.parse(game.ccall('u7_fp_pack','string',['number'],[0]));
    return inventory(pack.items).find(o=>o.shape===shape);
  }
  async function aim(shape){
    const item=findItem(shape);
    assert.equal(game._u7_fp_item(7,item.id,-1),1);
    while(!aiming)await delay(20);
  }
  async function finish(){
    while(aiming||world().locked)await delay(20);
  }
  game.play();
  while(!world().ready||world().locked)await delay(20);
  assert.equal(game._u7_fp_use(objects().find(o=>o.npc===1).id),1);
  while(!rock()||world().locked)await delay(20);
  const {x,y,hp}=world(),target=rock();
  assert.equal(Math.hypot(x-target.x,y-target.y),20);

  for(const shape of [629,630]){
    await aim(shape);
    assert.equal(world().targetRange,16);
    assert.equal(game._u7_fp_target(0,-17,0),0);
    assert.equal(game._u7_fp_target(0,-16,0),1);
    await finish();
  }

  await aim(771);
  game._u7_fp_cancel_target();
  await finish();
  await aim(340);
  assert.equal(game._u7_fp_target(target.id,0,0),0,'cancelling the wand must not extend potion reach');
  game._u7_fp_cancel_target();
  await finish();

  await aim(771);
  assert.equal(world().blackrockRange,31);
  assert.equal(game._u7_fp_target(0,-20,0),0,'the extra range is only for blackrock');
  const scene=objects();
  const kegs=scene.filter(o=>o.shape===704&&o.y===target.y&&[1051,1055].includes(o.x));
  assert.equal(kegs.length,2);
  assert.ok(scene.some(o=>o.npc===171&&!o.hostile&&o.x===1055&&o.y===2215));
  const blasts=new Set();
  game.fpSpark=(id,x,y,z)=>{
    if(id===4){
      const source=explosionSource(scene,x,y,z);
      if(source)blasts.add(source.x);
    }
  };
  assert.equal(game._u7_fp_target(target.id,0,0),1,'the wand should reach the rock');
  // The script also removes the rock on a timer, even if the attack fails.
  // Check the blast at each object's mid-lift as well as its disappearance.
  const targets=[target,...kegs],deadline=Date.now()+10000;
  while(world().locked||objects().some(o=>targets.some(t=>t.id===o.id))){
    assert.ok(Date.now()<deadline,'blackrock and both kegs should disappear');
    await delay(50);
  }
  assert.deepEqual([...blasts],[1059,1055,1051],'the last keg is only in range of the first keg');
  const after=world();
  assert.deepEqual([after.x,after.y,after.hp],[x,y,hp]);
  assert.equal(after.companions.length,2,'the child beside a powder keg was never directly targeted');
  assert.deepEqual(objections,[]);

  const toddler=objects().find(o=>o.npc===31);
  assert.equal(toddler.hostile,0);
  // The lightning wand needs charges and must be readied to launch.
  assert.equal(game._u7_fp_item(4,findItem(629).id,-2),1);
  while(!world().transfer)await delay(20);
  assert.equal(world().transfer,1);
  let launched=false;
  game.fpLaunch=(id,weapon)=>{if(weapon===629)launched=true;};
  await aim(629);
  assert.equal(game._u7_fp_target(toddler.id,0,0),1);
  await finish();
  const until=Date.now()+4000;
  while(!launched&&Date.now()<until)await delay(30);
  assert.ok(launched,'lightning wand should launch');
  assert.deepEqual(objections,[['!defend-toddler',1]]);
  assert.equal(world().companions.length,1);
}
