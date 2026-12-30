import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {stand} from './child-defense-qa.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {beyondReach} from '../dist/first-person/fight.js';

// Iolo's double-click in this VM creates a bed and puts the shopkeeper
// on her regular sleep schedule. Give her enough HP to survive the blow.
function prepareBed(fs,{shape,x,y,start}){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const call=(id,...args)=>[...args.reverse().flatMap(push),0x39,id,0,args.length];
  const setup=[...call(0x24,shape),0x14,...push(y),...push(x),0x1e,3,0,0x39,0x26,0,1,
    ...stand(173,...start),...call(0x21,-173,0,40),...call(0x21,-173,3,40),...call(0x1d,-173,14)];
  const body=[0x48,0x13,0x22,0x05,setup.length,0,...setup,0x25];
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
}

export async function checkSleeper(game,saves,mode){
  // At the pillow the sleeper is close and her saved tile is far away.
  // Reverse that arrangement to test a throw from beyond the footboard.
  const ranged=mode==='sleeper-throw';
  const bed=ranged?{shape:696,x:1077,y:2214,start:[1077,2215],heading:6}:
    mode==='sleeper-north'?{shape:1011,x:1078,y:2218,start:[1079,2217],heading:5}:
    {shape:696,x:1083,y:2213,start:[1082,2214],heading:1};
  prepareBed(game.FS,bed);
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
    const target=actor(173);
    assert.deepEqual([target.x,target.y,target.z,target.asleep,target.hostile],[bed.x,bed.y,1,1,0]);
    assert.equal(beyondReach(world(),target,false),ranged);
    assert.equal(game._u7_fp_attack(target.id,0,force,aimed,bed.heading),1);
    await waitFor(()=>world().strike!==0,'the swing should resolve');
    return world().strike;
  }
  game.play();
  await waitFor(()=>world().ready&&!world().locked&&actor(1),'Iolo should be present');
  assert.equal(game._u7_fp_use(actor(1).id),1);
  await waitFor(()=>actor(173)?.asleep&&!world().locked,'the shopkeeper should fall asleep');
  const {x,y,throwBeyond}=world();
  assert.equal(Math.max(Math.abs(bed.x-x),Math.abs(bed.y-y))>throwBeyond,!ranged);
  const {hp}=actor(173);
  await saves.request(1,false,'Before attacking',{});
  if(ranged)assert.equal(await strike(1),-6,'do not throw without aiming');
  else assert.equal(await strike(0),-5,'ordinary swings must spare neutral sleepers');
  assert.equal(actor(173).hp,hp);
  assert.equal(actor(173).asleep,1);

  // Keep Exult's hit and armour rolls. Restore the same scene after a
  // miss or a resisted blow, and require a damaging hit within six tries.
  for(let attempt=0;attempt<6;attempt++){
    await saves.request(1,true,'',{});
    destination=undefined;
    const result=await strike(1,+ranged);
    if(ranged){
      assert.equal(result,2);
      assert.deepEqual(destination,[1075,2214]);
      await waitFor(()=>!world().attackMs,'the throw should finish');
      if(actor(173).hp===hp)continue;
    }else{
      if(result===-1||result===-8)continue;
      assert.equal(result,1,'the swing should resolve as a melee hit');
    }
    const after=actor(173);
    assert.ok(after.hp>0&&after.hp<hp,'the shopkeeper should take damage');
    assert.ok(!after.asleep,'the blow should wake the shopkeeper');
    return;
  }
  assert.fail('six deliberate strikes missed or did no damage');
}
