import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';

// Usecode arguments are stacked in reverse order. These helpers also set
// up witnesses and targets for the wand and spell tests.
const push=n=>[0x1f,n&255,(n>>8)&255];
const call=(id,...args)=>[...args.reverse().flatMap(n=>Array.isArray(n)?n:push(n)),0x39,id,0,args.length];
const tile=(x,y)=>[0x14,...push(y),...push(x),0x1e,3,0];
const move=(npc,x,y)=>call(0x3e,-npc,tile(x,y));
export const friend=npc=>call(0x1e,-npc);
export const stand=(npc,x,y,alignment=0)=>[...move(npc,x,y),...call(0x1d,-npc,15),...call(0x3d,-npc,alignment)];

function prepareParty(fs){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  function onUse(id,commands){
    const body=[0x48,0x13,0x22,0x05,commands.length&255,commands.length>>8,...commands,0x25];
    const size=8+body.length;
    fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),
      id&255,id>>8,size&255,size>>8,0,0,1,0,0,0,0,0,...body]));
  }
  // In this VM only, using Iolo recruits Dupre first, then Iolo. The
  // four adjacent actors stand still. Catherine is in throwing range
  // due south, while Coop is outside weapon range to the west.
  onUse(0x401,[...move(4,1080,2215),...friend(4),...friend(1),
    ...stand(171,1078,2214),...stand(31,1079,2213),...stand(173,1080,2214),
    ...stand(178,1078,2213,2),...stand(54,1061,2214),...stand(213,1079,2220),
    ...call(0x24,336),...call(0x26,tile(1078,2215))]);
  // Use a candle to call the normal recruitment intrinsic after combat.
  // Moving the shopkeeper proves the script ran even when both refuse.
  onUse(336,[...friend(4),...friend(1),...stand(173,1083,2214)]);
}

export async function checkChildDefense(game,saves){
  prepareParty(game.FS);
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const objects=()=>sceneSnapshot(game).objects;
  const actor=npc=>objects().find(o=>o.npc===npc);
  const lines=[];
  game.fpBark=(text,npc,shape)=>{
    if(text.startsWith('!defend-'))lines.push([text,npc,shape]);
  };
  async function waitFor(condition,message){
    const deadline=Date.now()+10000;
    while(!condition()){
      assert.ok(Date.now()<deadline,message);
      await delay(20);
    }
  }
  function checkParty(hostile){
    const scene=objects();
    assert.equal(world().companions.length,hostile?1:3);
    for(const id of [4,1]){
      const npc=scene.find(o=>o.npc===id);
      assert.deepEqual([npc.party,npc.hostile],[1-hostile,hostile],npc.name);
    }
  }
  async function strike(npc,force,aimed=0){
    await saves.request(1,true,'',{});
    checkParty(0);
    lines.length=0;
    const target=actor(npc);
    assert.equal(target.hostile,Number(npc===178));
    assert.equal(game._u7_fp_attack(target.id,0,force,aimed,-1),1);
    await waitFor(()=>world().strike!==0,'the strike should resolve');
    return world().strike;
  }
  game.play();
  await waitFor(()=>world().ready&&!world().locked&&actor(1),'Iolo should be present');
  assert.equal(game._u7_fp_use(actor(1).id),1);
  await waitFor(()=>actor(4)?.party&&!world().locked,'Dupre should join');
  checkParty(0);
  await saves.request(1,false,'Before combat',{});

  for(const [npc,force,result] of [
    [171,0,-5], // No explicit attack on an innocent.
    [54,1,-2],  // Out of range.
    [178,1],    // Already hostile, even with force held.
    [173,1]     // Innocent adult.
  ]){
    const actual=await strike(npc,force);
    if(result)assert.equal(actual,result);
    else assert.ok(actual===1||actual===-1,'expected a hit or a miss');
    checkParty(0);
    assert.deepEqual(lines,[]);
  }

  // For an aimed throw, both companions object before the projectile
  // leaves the Avatar's hand, regardless of its eventual hit roll.
  const {weapon,x,y}=world();
  let atLaunch;
  game.fpLaunch=(id,shape)=>{if(shape===weapon)atLaunch=lines.slice();};
  assert.equal(await strike(213,1,1),2);
  checkParty(1);
  assert.deepEqual(atLaunch,[['!defend-child',4,488],['!defend-child',1,465]]);
  await waitFor(()=>{
    const dupre=actor(4);
    return dupre.x===x&&dupre.y===y+1;
  },'Dupre should step between the Avatar and Catherine');

  for(const [npc,text] of [[31,'!defend-toddler'],[171,'!defend-child']]){
    await strike(npc,1);
    checkParty(1);
    assert.deepEqual(lines,[[text,4,488],[text,1,465]]);
    if(npc===31){
      // The engine only publishes this countdown for an attack aimed at the Avatar.
      await waitFor(()=>actor(4)?.incomingMs>=0,'Dupre should swing at the Avatar');
    }
  }

  await saves.request(2,false,'After defending the child',{});
  await saves.request(2,true,'',{});
  checkParty(1);
  await waitFor(()=>actor(4)?.incomingMs>=0,'Dupre should resume attacking the Avatar after loading');
  if(world().combat)game._u7_fp_key(99,0);
  await waitFor(()=>!world().combat,'the Avatar should sheathe the weapon');
  const candle=objects().find(o=>o.shape===336&&o.x===1078&&o.y===2215);
  assert.equal(game._u7_fp_use(candle.id),1);
  await waitFor(()=>actor(173)?.x===1083,'the recruitment script should have run');
  checkParty(1);
  await saves.request(1,true,'',{});
  checkParty(0);
}
