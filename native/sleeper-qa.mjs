import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {stand} from './child-defense-qa.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {attackTarget,beyondReach} from '../dist/first-person/fight.js';
import {bedSleeper,isBed} from '../dist/first-person/arch-bed.js';

// Iolo's double-click in this VM creates a bed. The shopkeeper follows
// her regular sleep schedule and has enough HP to survive a blow.
function prepareBed(fs,{shape,x,y,start},{npc,standing,hit}){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const call=(id,...args)=>[...args.reverse().flatMap(push),0x39,id,0,args.length];
  const setup=[...call(0x24,shape),0x14,...push(y),...push(x),0x1e,3,0,0x39,0x26,0,1];
  if(npc===116){
    // set_npc_prop takes a delta, so subtract the current value first.
    const set=(prop,value)=>[...push(value),...push(prop),...push(-116),0x38,0x20,0,2,0x0a,
      ...push(prop),...push(-116),0x39,0x21,0,3];
    setup.push(...stand(116,...start));
    if(hit){
      // Ben actually goes to bed. At 1 HP a light blow knocks him out,
      // with 21 more points of damage available before death.
      setup.push(...set(0,63),...set(3,1),...call(0x1d,-116,14));
    }else{
      // Older saves can have Ben in combat without the sleep flag, either
      // standing or prone. At strength 6, any damage below -2 HP kills.
      setup.push(...set(0,6),...set(3,-2),...call(0x1d,-116,0),
        0x13,...push(y),...push(x),0x1e,3,0,...push(-116),0x39,0x3e,0,2,
        ...call(0x6c,-116,standing?32:45));
    }
  }else setup.push(...stand(173,...start),...call(0x21,-173,0,40),...call(0x21,-173,3,40),...call(0x1d,-173,14));
  const body=[0x48,0x13,0x22,0x05,setup.length,0,...setup,0x25];
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
}

export async function checkSleeper(game,saves,mode){
  // At the pillow the sleeper is close and her saved tile is far away.
  // Reverse that arrangement to test a throw from beyond the footboard.
  const ranged=mode==='sleeper-throw',standing=mode==='sleeper-standing';
  const knockout=mode==='sleeper-knockout'||standing,hit=mode==='sleeper-hit'||mode==='sleeper-hit-reload';
  const npc=knockout||hit?116:173;
  const bed=ranged?{shape:696,x:1077,y:2214,start:[1077,2215],heading:6}:
    mode==='sleeper-north'?{shape:1011,x:1078,y:2218,start:[1079,2217],heading:5}:
    {shape:696,x:1083,y:2213,start:[1082,2214],heading:1};
  prepareBed(game.FS,bed,{npc,standing,hit});
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const actor=npc=>sceneSnapshot(game).objects.find(o=>o.npc===npc);
  async function waitFor(condition,message){
    const deadline=Date.now()+10000;
    while(!condition()){
      assert.ok(Date.now()<deadline,message);
      await delay(20);
    }
  }
  let destination;
  game.fpLaunch=(id,weapon,projectile,sprite,x,y,z,tx,ty)=>{if(weapon===594)destination=[tx,ty];};
  async function strike(force,aimed=0){
    const target=actor(npc);
    assert.deepEqual([target.x,target.y,target.z,target.hostile,target.party],[bed.x,bed.y,1,0,0]);
    if(knockout){
      assert.equal(game._u7_fp_dead(npc),0);
      // The recovery timer can mend a point immediately after a load.
      assert.ok(target.hp>=-2&&target.hp<=0);
      assert.deepEqual([target.frame,target.schedule],[45,0]);
      assert.equal(target.downed,1);
      assert.deepEqual([target.strikeX,target.strikeY],[bed.x-4,bed.y]);
    }else assert.equal(target.asleep,1);
    assert.equal(beyondReach(world(),target,false),ranged);
    assert.equal(attackTarget(target),0,'ordinary swings must spare neutral NPCs');
    assert.equal(attackTarget(target,target.id+1),0);
    assert.equal(attackTarget(target,target.id),target.id);
    // Pass the actual ID even for ordinary swings to check engine consent too.
    assert.equal(game._u7_fp_attack(target.id,0,force,aimed,bed.heading),1);
    await waitFor(()=>world().strike!==0,'the swing should resolve');
    return world().strike;
  }
  game.play();
  await waitFor(()=>world().ready&&!world().locked&&actor(1),'Iolo should be present');
  assert.equal(game._u7_fp_use(actor(1).id),1);
  if(knockout)await waitFor(()=>actor(npc)?.hp===-2&&!world().locked,'Ben should be unconscious');
  else await waitFor(()=>actor(npc)?.asleep&&!world().locked,'the NPC should fall asleep');
  const {x,y,throwBeyond}=world();
  assert.equal(Math.max(Math.abs(bed.x-x),Math.abs(bed.y-y))>throwBeyond,!ranged);
  if(knockout){
    assert.ok(!actor(npc).asleep);
    assert.equal(actor(npc).frame,standing?32:45);
  }
  await saves.request(1,false,'Before attacking',{});
  if(standing)await saves.request(1,true,'',{});
  const {hp,asleep}=actor(npc);
  if(ranged)assert.equal(await strike(1),-6,'do not throw without aiming');
  else assert.equal(await strike(0),-5,'ordinary swings must spare neutral NPCs');
  if(standing)assert.ok(actor(npc).hp>=hp);
  else assert.equal(actor(npc).hp,hp);
  assert.equal(actor(npc).asleep,asleep);

  // Keep Exult's hit and armour rolls. Restore the same scene after a
  // miss or a resisted blow, and require a damaging hit within six tries.
  for(let attempt=0;attempt<6;attempt++){
    // Keep the live sleep schedule and its bed pointer for the first hit.
    if(mode==='sleeper-hit'&&!attempt)await waitFor(()=>!world().attackMs,'the ordinary swing should finish');
    else await saves.request(1,true,'',{});
    destination=undefined;
    const before=actor(npc);
    const result=await strike(1,+ranged);
    if(ranged){
      assert.equal(result,2);
      assert.deepEqual(destination,[1075,2214]);
      await waitFor(()=>!world().attackMs,'the throw should finish');
      if(actor(npc).hp===hp)continue;
    }else{
      if(result===-1||result===-8)continue;
      assert.equal(result,1,'the swing should resolve as a melee hit');
    }
    if(knockout){
      if(before.hp>-2&&actor(npc)?.hp<before.hp&&!game._u7_fp_dead(npc))continue;
      assert.equal(game._u7_fp_dead(npc),1);
      const body=()=>sceneSnapshot(game).objects.find(o=>o.body&&o.liveNpc===npc&&(o.frame&31)===27);
      await waitFor(()=>body()&&!actor(npc),'Ben should leave his own body');
      assert.equal(body().fallenActor,before.id,'the body should take over the visible sleeper');
      const pose=bedSleeper(sceneSnapshot(game).objects.filter(isBed),before);
      assert.ok(pose);
      await saves.request(2,false,'After death',{});
      await saves.request(2,true,'',{});
      const corpse=body();
      const beds=sceneSnapshot(game).objects.filter(isBed);
      assert.deepEqual(bedSleeper(beds,corpse),pose,'Search should stay at the pillow after reloading');
      assert.equal(bedSleeper(beds,{...corpse,z:0}),undefined,'a body moved to the floor leaves the bed');
      assert.equal(game._u7_fp_use(corpse.id),1);
      await waitFor(()=>world().loot===corpse.id,'E should open the body from beside the bed');
      return;
    }
    const after=actor(npc);
    if(hit){
      // Allow for a high lethal roll or a very light blow that can heal
      // back above zero on the next recovery check.
      if(game._u7_fp_dead(npc)||after.hp>=-1)continue;
      const checkDowned=()=>{
        const ben=actor(npc);
        assert.deepEqual([ben.x,ben.y,ben.z,ben.frame,ben.schedule],[bed.x,bed.y,1,45,0]);
        assert.equal(ben.downed,1);
        assert.equal(ben.asleep,1);
        assert.deepEqual([ben.strikeX,ben.strikeY],[before.strikeX,before.strikeY]);
        assert.equal(attackTarget(ben,ben.id),ben.id);
      };
      checkDowned();
      await waitFor(()=>!world().attackMs,'the swing should finish');
      await saves.request(2,false,'After knockout',{});
      await saves.request(2,true,'',{});
      checkDowned();
      return;
    }
    assert.ok(after.hp>0&&after.hp<hp,'the shopkeeper should take damage');
    assert.ok(!after.asleep,'the blow should wake the shopkeeper');
    assert.equal(after.z,0,'the survivor should get off the bed even after a reload');
    assert.equal(after.hostile,1);
    assert.equal(attackTarget(after),after.id);
    return;
  }
  assert.fail('six deliberate strikes did not produce the expected injury');
}
