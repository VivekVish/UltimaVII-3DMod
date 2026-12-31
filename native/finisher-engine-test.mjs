// Exercise the distributed engine with normal hit rolls in a disposable VM.
// The fixture changes only Iolo's double-click in that VM's usecode patch.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {test} from 'node:test';
import {setTimeout as delay} from 'node:timers/promises';
import {stand} from './child-defense-qa.mjs';
import {setupDom} from './dom.mjs';
import {loadEngine} from './engine.mjs';
import {root} from './engine-profile.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {createSaveStore} from '../dist/first-person/save-store.js';
import {installUsecodeFixes} from '../dist/first-person/usecode-fixes.js';

function fixture(fs,mode){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const call=(id,...args)=>[...args.reverse().flatMap(push),0x39,id,0,args.length];
  const set=(key,value)=>[...push(value),...push(key),...push(-116),0x38,0x20,0,2,0x0a,
    ...push(key),...push(-116),0x39,0x21,0,3];
  const setup=[
    ...stand(54,1064,2214,2),...call(0x49,-54),
    ...stand(116,mode==='throw'?1074:1078,2214,mode==='neutral'?0:2),
    ...set(0,mode==='knockout'?63:mode==='downed'?6:1),...set(3,mode==='downed'?-2:1),
    0x14,0x14,...push(-359),...push(707),0x13,0x39,0x2c,0,5
  ];
  if(mode==='ghost')setup.push(...call(0x0d,-116,337));
  if(mode==='downed')setup.push(...call(0x1d,-116,0),...call(0x6c,-116,45));
  const body=[0x48,0x13,0x22,0x05,setup.length,0,...setup,0x25];
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
}

async function run(mode,saveDir){
  const options={saveDir,dist:resolve(import.meta.dirname,'../dist'),gameDir:process.env.U7_TEST_GAME_DIR,
    width:1280,height:720,audio:false};
  setupDom(options);
  globalThis.requestAnimationFrame=callback=>setTimeout(()=>callback(performance.now()),16);
  const game=await loadEngine(options);
  const state=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const actor=npc=>state().objects?.find(o=>o.npc===npc);
  async function waitFor(predicate,message){
    const until=Date.now()+10000;
    while(!predicate()){
      assert.ok(Date.now()<until,message);
      await delay(15);
    }
  }
  assert.ok(installUsecodeFixes(game.FS,game.FS.readFile('/blackgate/static/usecode')));
  const saves=createSaveStore(game);
  fixture(game.FS,mode);
  game.play();
  await waitFor(()=>state().ready&&!state().locked&&actor(1),'Iolo ready');
  assert.equal(game._u7_fp_use(actor(1).id),1);
  const neutral=mode==='neutral',ranged=mode==='throw';
  await waitFor(()=>actor(116)?.hostile===+!neutral&&!state().locked,'target in range');
  assert.equal(game._u7_fp_dead(54),1);
  assert.equal(state().killSerial,0,'scripted death ignored');
  if(!ranged&&mode!=='knockout'){
    const flatten=items=>items.flatMap(o=>[o,...flatten(o.contents??[])]);
    const pack=JSON.parse(game.ccall('u7_fp_pack','string',['number'],[0]));
    const sword=flatten(pack.items).find(o=>o.shape===707);
    assert.equal(game._u7_fp_item(4,sword.id,-2),1);
    await waitFor(()=>state().weapon===707,'Black Sword equipped');
  }
  await saves.request(1,false,'Before strike',{});
  for(let attempt=0;attempt<9;attempt++){
    if(attempt)await saves.request(1,true,'',{});
    const before=actor(116);
    assert.equal(before.hostile,+!neutral);
    if(mode==='ghost')assert.equal(before.shape,337);
    if(mode==='downed')assert.equal(before.downed,1);
    assert.equal(state().killSerial,0);
    assert.equal(game._u7_fp_attack(before.id,0,+neutral,+ranged,-1),1);
    await waitFor(()=>state().strike!==0,'swing resolved');
    const result=state().strike;
    if(ranged){
      assert.equal(result,2,'dagger released');
      assert.equal(state().killSerial,0,'launch alone is not lethal');
      await waitFor(()=>state().killSerial||!state().attackMs,'projectile landed');
    }else if(result===-1||result===-8){
      assert.equal(state().killSerial,0,'miss or armour prevented damage');
      continue;
    }else assert.equal(result,1);
    if(mode==='knockout'||neutral){
      const dead=game._u7_fp_dead(116);
      if(neutral&&!dead)continue;
      if(!neutral&&(dead||!(actor(116)?.hp<=0)))continue;
      assert.equal(state().killSerial,0);
      assert.equal(state().kill,undefined);
      await game.close();
      return;
    }
    if(!game._u7_fp_dead(116))continue;
    const {kill,killSerial}=state();
    assert.equal(killSerial,1);
    assert.equal(kill.serial,1);
    assert.equal(kill.weapon,ranged?594:707);
    assert.equal(kill.ranged,+ranged);
    for(const key of ['id','shape','npc','x','y','z','w','d','h','hostile'])
      assert.equal(kill.victim[key],before[key],key);
    if(mode==='downed')assert.equal(kill.victim.downed,1);
    if(mode==='ghost')assert.equal(kill.body,0);
    else assert.ok(kill.body>0);
    // The cinematic owns the paused world. Game time, attack recovery and
    // event age must resume where they left off without catching up.
    game._u7_web_pause(1);
    const paused=state();
    await delay(245);
    assert.deepEqual(state().kill,paused.kill);
    assert.equal(state().attackMs,paused.attackMs);
    game._u7_web_pause(0);
    assert.ok(state().kill.age-paused.kill.age<60);
    if(kill.body)await waitFor(()=>sceneSnapshot(game).objects.some(o=>o.id===kill.body&&o.body&&o.liveNpc===116),
      'exact corpse available');
    assert.equal(state().killSerial,1);
    await waitFor(()=>!state().kill,'event expired');
    assert.equal(state().killSerial,1);
    await saves.request(1,true,'',{});
    assert.equal(state().killSerial,0);
    assert.equal(state().kill,undefined);
    await game.close();
    return;
  }
  assert.fail('no suitable original hit roll after nine attempts');
}

if(process.argv[2]==='--session'){
  try{await run(process.argv[3],process.argv[4]);}
  catch(error){console.error(error);process.exit(1);}
  process.exit(0);
}else for(const mode of ['sword','throw','knockout','ghost','downed','neutral']){
  test('confirmed player kills and paused presentation / '+mode,t=>{
    const folder=mkdtempSync(join(tmpdir(),'britannia-finishers-'));
    t.after(()=>rmSync(folder,{recursive:true,force:true}));
    execFileSync(process.execPath,[import.meta.filename,'--session',mode,folder],{timeout:90000,windowsHide:true});
  });
}
