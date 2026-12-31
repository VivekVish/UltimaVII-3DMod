import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {penumbraPlaque} from '../dist/first-person/signs.js';

const rings=[[295,0],[296,0],[297,0],[298,0],[640,0],[640,1],[759,0],[759,1]];

// Replace Iolo’s interaction in the disposable test profile to start at
// Penumbra’s doorstep. Lockpicks and coins are in the original starting pack.
function prepare(fs){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const give=(shape,frame=0)=>[0x14,...push(frame),...push(-359),...push(shape),0x13,0x39,0x2c,0,5];
  const setup=[...give(623),...give(654),...rings.flatMap(([s,f])=>give(s,f)),
    0x14,...push(1396),...push(2728),0x1e,3,0,...push(-357),0x39,0x3e,0,2];
  const body=[0x48,0x13,0x22,0x05,setup.length,0,...setup,0x25];
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
}

export async function checkRings(game,saves){
  prepare(game.FS);
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const objects=()=>sceneSnapshot(game).objects;
  const plaque=()=>objects().find(penumbraPlaque);
  const inventory=items=>items.flatMap(o=>[o,...inventory(o.contents??[])]);
  const choices=()=>inventory(JSON.parse(game.ccall('u7_fp_pack','string',['number'],[0])).items);
  async function waitFor(predicate,message){
    const until=Date.now()+24000;
    while(!predicate()||world().locked){
      assert.ok(Date.now()<until,message);
      await delay(20);
    }
  }
  // The first offering plays dialogue before opening the next inscription.
  // Wait until the inscription closes before attempting another placement.
  let reading=false,read=false;
  game.fpInscription=()=>{reading=true;};
  game.fpWaiting=(active,conversation)=>{
    if(active)setTimeout(()=>conversation?game._u7_fp_key(32,0):game._u7_fp_continue(),20);
    else if(reading){read=true;reading=false;}
  };
  async function offer(shape,x,y,next,frame){
    const item=choices().find(o=>o.shape===shape&&(frame===undefined||o.frame===frame));
    assert.ok(item,'available in pack '+shape+'/'+frame);
    read=false;
    assert.equal(game._u7_fp_place(item.id,x,y,0,0,1,+(item.quantity>1)),1);
    await waitFor(()=>(!next||read)&&plaque()?.quality===next,'plaque after '+shape+'/'+frame);
    return item;
  }
  game.play();
  await waitFor(()=>world().ready,'Trinsic');
  assert.equal(game._u7_fp_use(objects().find(o=>o.npc===1).id),1);
  await waitFor(()=>plaque()?.quality===7,'Moonglow');

  await offer(623,2727,1395,8);
  await offer(627,2729,1394,9);
  await saves.request(1,false,'Ring clue',{});
  // The rings are all in the pack, but placing a torch must leave the clue unchanged.
  const torch=choices().find(o=>o.shape===595);
  assert.equal(game._u7_fp_place(torch.id,2730,1394,0,0,1,0),1);
  await waitFor(()=>objects().some(o=>o.id===torch.id),'torch placed');
  assert.equal(plaque().quality,9);

  for(const [shape,frame] of rings){
    await saves.request(1,true,'',{});
    await waitFor(()=>plaque()?.quality===9,'ring clue restored');
    const item=await offer(shape,2730,1394,10,frame);
    const placed=objects().find(o=>o.id===item.id);
    assert.ok(placed,'original ring remains on the ground');
    assert.deepEqual([placed.shape,placed.frame],[shape,frame]);
    assert.equal(game._u7_fp_take(item.id),1);
    await waitFor(()=>choices().some(o=>o.id===item.id),'same ring recovered');
    assert.equal(plaque().quality,10);
  }
  await offer(654,2728,1394,11);
  await offer(644,2728,1395);
  assert.ok(objects().some(o=>o.shape===641&&o.x===2728&&o.y===1393));
}
