// Exercise the distributed engine with normal hit rolls in a disposable VM.
// The fixture changes only Iolo's double-click in that VM's usecode patch.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {test} from 'node:test';
import {setTimeout as delay} from 'node:timers/promises';
import {friend,stand} from './child-defense-qa.mjs';
import {registerModules} from './modules.mjs';
import {playback} from '../dist/first-person/finishers/playback.js';
import {setupDom} from './dom.mjs';
import {loadEngine} from './engine.mjs';
import {root} from './engine-profile.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {createSaveStore} from '../dist/first-person/save-store.js';
import {installUsecodeFixes} from '../dist/first-person/usecode-fixes.js';

const loadouts={
  eyes:{weapon:597,ammo:722,ranged:true},
  inferno:{weapon:553,ranged:true,explosive:true},
  thunder:{weapon:629,ranged:true},
  whip:{weapon:549},
  musket:{weapon:278,ammo:581,ranged:true},
  sling:{weapon:474,ranged:true},
  blowgun:{weapon:563,ranged:true},
  firedoom:{weapon:553,ranged:true,explosive:true},
  starburst:{weapon:565,ranged:true,explosive:true},
  burstArrow:{weapon:597,ammo:554,ranged:true,explosive:true}
};

const duos={
  shared:{combo:'crosscut',assists:[1,4]},
  split:{combo:'kneel',assists:[1]},
  partner:{combo:'guard',assists:[0],cue:'block'},
  eyes:{combo:'eyes',assists:[1]},
  inferno:{combo:'inferno',assists:[4],cue:'ignite'},
  thunder:{combo:'thunder',assists:[4],cue:'shock'}
};

function fixture(fs,mode){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const call=(id,...args)=>[...args.reverse().flatMap(push),0x39,id,0,args.length];
  const set=(key,value,npc=116)=>[...push(value),...push(key),...push(-npc),0x38,0x20,0,2,0x0a,
    ...push(key),...push(-npc),0x39,0x21,0,3];
  const {weapon=707,ammo,ranged}=loadouts[mode]??{};
  const give=(shape,count,quality=-359)=>[0x14,0x14,...push(quality),...push(shape),...push(count),0x39,0x2c,0,5];
  const setup=[
    ...stand(54,1064,2214,2),...call(0x49,-54),
    ...stand(116,ranged||['throw','dupre','iolo'].includes(mode)?1074:1078,2214,mode==='neutral'?0:2),
    ...set(0,mode==='knockout'?63:mode==='downed'?6:1),...set(3,mode==='downed'?-2:1),
    ...give(weapon,1,[553,629].includes(weapon)?12:-359)
  ];
  if(ammo)setup.push(...give(ammo,10));
  if(mode==='ghost')setup.push(...call(0x0d,-116,337));
  if(mode==='downed')setup.push(...call(0x1d,-116,0),...call(0x6c,-116,45));
  if(mode==='dupre')setup.push(...stand(4,1075,2214,1),...friend(4));
  if(mode==='iolo')setup.push(...stand(1,1078,2214,1),...friend(1));
  if(mode==='partner')setup.push(...stand(4,1077,2214,1),...friend(4));
  if(mode==='shared'||mode==='split'){
    // Two armed companions are in range. Give each an explicit opponent
    // via Exult's own set_opponent, including a different nearby actor.
    setup.push(...stand(4,1077,2214,1),...friend(4),...stand(1,1072,2213,1),...friend(1),
      ...stand(173,1077,2215),...call(0xb2,-4,mode==='shared'?-116:-173),...call(0xb2,-1,-116));
  }
  if(mode==='eyes'||mode==='inferno'||mode==='thunder'){
    const npc=mode==='eyes'?1:4;
    setup.push(...call(0x0d,-116,461),...stand(npc,npc===1?1075:1073,2213,1),
      ...friend(npc),...call(0xb2,-npc,-116));
  }
  if(mode==='group')setup.push(...stand(173,1080,2214,2),...set(0,1,173),...set(3,1,173));
  // Both hostiles die to a single blast. Only the victory casualty can play.
  if(mode==='starburst')setup.push(...stand(173,1074,2215,2),...set(0,1,173),...set(3,1,173));
  const body=[0x48,0x13,0x22,0x05,setup.length&255,setup.length>>8,...setup,0x25];
  const size=8+body.length;
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,size&255,size>>8,0,0,1,0,0,0,0,0,...body]));
}

// Exercise the real event with the staging camera, skinned companion,
// weapon and victim. GPU presentation is covered by the DirectX suites.
async function partyShot(options,game,{combo,cue}={}){
  registerModules(options.dist);
  globalThis.fetch=async url=>new Response(readFileSync(new URL(url.url??url)));
  const T=await import('./three.mjs');
  const {createFinisher}=await import('../dist/first-person/finishers/scene.js');
  const {comboOptions}=await import('../dist/first-person/finishers/combos.js');
  const {scene,camera,backdrop}={scene:new T.Scene(),camera:new T.PerspectiveCamera(60,16/9),
    backdrop:new T.Group()};
  let draws=0;
  const contacts=[];
  const player=playback({random:()=>0,pause:on=>game._u7_web_pause(+on),
    stage(s,k){
      const foot=new T.Vector3(s.x,0,s.y);
      const duo=comboOptions(s,k).find(o=>o.combo===combo);
      if(combo)assert.ok(duo,combo);
      return createFinisher({scene,camera,backdrop,people:new Map(),foot,solids:[],
        shadow:()=>new T.Group(),draw(){
          const stage=scene.children[0].children[0];
          const fighter=stage.children.find(o=>o.userData.rig);
          assert.ok(fighter);
          const avatarRig=o=>Object.hasOwn(o.userData,'portrait');
          assert.equal(avatarRig(fighter),!(duo?.lead??k.killer).npc);
          if(duo)assert.ok(stage.children.some(group=>group.children.some(o=>o.userData.rig&&
            avatarRig(o)===!duo.partner.npc)),'second performer uses the expected party rig');
          draws++;
        }},s,k,(key,heavy)=>{if(heavy)contacts.push(key);},undefined,duo);
    }});
  return {player,verify(held){
    let resumed;
    for(let i=0;i<40&&player.active;i++)resumed=player.advance(i===19?.11:.1);
    assert.equal(resumed,held);
    assert.equal(player.active,false);
    assert.deepEqual(contacts,cue?[cue,'hit']:['hit']);
    if(combo)assert.ok(draws>20);
    else assert.equal(draws,20);
    assert.equal(scene.children.length,0);
    assert.equal(player.observe(held,true),false);
  }};
}

async function run(mode,saveDir){
  const options={saveDir,dist:resolve(import.meta.dirname,'../dist'),gameDir:process.env.U7_TEST_GAME_DIR,
    width:1280,height:720,audio:mode==='group'?'silent':false};
  setupDom(options);
  globalThis.requestAnimationFrame=callback=>setTimeout(()=>callback(performance.now()),16);
  const game=await loadEngine(options);
  // Listen for the engine's choice of cue without playing the score.
  const victories=[];
  if(mode==='group')game.fpMusic={
    play(_bytes,_repeat,_volume,name){
      if(/^(09|15)bg\.ogg$/.test(name))victories.push(name);
      return true;
    },
    playing:()=>true,position:()=>0,length:()=>60000,volume(){},repeat(){},stop(){}
  };
  const duo=duos[mode];
  const camera=duo||['iolo','dupre'].includes(mode)?await partyShot(options,game,duo):null;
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
  const gear=loadouts[mode];
  const neutral=mode==='neutral',ranged=mode==='throw'||!!gear?.ranged;
  const weapon=gear?.weapon??(mode==='throw'?594:707);
  const ally=mode==='dupre'||mode==='partner'?4:mode==='iolo'?1:0;
  await waitFor(()=>actor(116)?.hostile===+!neutral&&!state().locked,'target in range');
  assert.equal(game._u7_fp_dead(54),1);
  assert.equal(state().killSerial,0,'scripted death ignored');
  if(!ally&&mode!=='throw'&&mode!=='knockout'){
    const flatten=items=>items.flatMap(o=>[o,...flatten(o.contents??[])]);
    const find=shape=>flatten(JSON.parse(game.ccall('u7_fp_pack','string',['number'],[0])).items)
      .find(o=>o.shape===shape);
    if(gear?.ammo){
      const ammo=find(gear.ammo);
      assert.equal(game._u7_fp_item(4,ammo.id,-2),1);
      await waitFor(()=>find(gear.ammo)?.slot===ammo.gearSlot,'ammunition readied');
    }
    assert.equal(game._u7_fp_item(4,find(weapon).id,-2),1);
    await waitFor(()=>state().weapon===weapon,'weapon equipped');
  }
  await saves.request(1,false,'Before strike',{});
  for(let attempt=0;attempt<9;attempt++){
    if(attempt)await saves.request(1,true,'',{});
    if(camera)assert.equal(camera.player.observe(state(),true),false);
    const before=actor(116);
    const adjacent=mode==='starburst'?actor(173):null;
    assert.equal(before.hostile,+!neutral);
    if(mode==='ghost')assert.equal(before.shape,337);
    if(mode==='downed')assert.equal(before.downed,1);
    assert.equal(state().killSerial,0);
    // For the reverse pairing, let the Avatar aim at the same actor
    // but miss the forward arc. Dupre alone rolls the lethal blow.
    const heading=mode==='partner'?2:-1;
    assert.equal(game._u7_fp_attack(before.id,0,+neutral,+ranged,heading),1);
    await waitFor(()=>state().strike!==0,'swing resolved');
    const result=state().strike;
    if(ally){
      // Combat starts, but the Avatar's dagger misses. Let Exult's
      // companion schedule roll its own attacks with the real equipment.
      assert.ok(result<0,'Avatar did not land a blow');
      let approached=false;
      await waitFor(()=>{
        const attacker=actor(ally);
        if(attacker?.meleeTarget){
          assert.equal(attacker.meleeTarget,before.id);
          assert.ok(attacker.meleeMs>=0);
          assert.equal(attacker.incomingMs,undefined);
          approached=true;
        }
        return game._u7_fp_dead(116);
      },'companion landed a lethal hit');
      assert.equal(approached,ally===4,'Dupre closes on his opponent, Iolo fires from range');
    }else if(ranged){
      assert.equal(result,2,'projectile released');
      assert.equal(state().killSerial,0,'launch alone is not lethal');
      // Firedoom can detonate well after the Avatar has recovered.
      const deadline=Date.now()+2000;
      await waitFor(()=>game._u7_fp_dead(116)||(gear?.explosive?Date.now()>deadline:!state().attackMs),
        'projectile landed');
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
    assert.equal(!!kill.explosive,!!gear?.explosive);
    assert.equal(!!kill.victory,mode!=='group','only the victory kill qualifies');
    if(mode==='starburst')assert.equal(game._u7_fp_dead(173),1,'adjacent enemy defeated');
    if(mode==='group'){
      assert.equal(actor(173)?.hostile,1);
      assert.equal(victories.length,0);
      for(let swing=0;swing<9&&!game._u7_fp_dead(173);swing++){
        await waitFor(()=>!state().attackMs,'swing recovered');
        assert.equal(game._u7_fp_attack(actor(173).id,0,0,0,-1),1);
        await waitFor(()=>state().attackMs||game._u7_fp_dead(173),'next swing started');
        await waitFor(()=>!state().attackMs||game._u7_fp_dead(173),'next swing resolved');
      }
      const last=state().kill;
      assert.equal(last?.serial,2);
      assert.equal(last.victim.npc,173);
      assert.equal(last.victory,1);
      assert.equal(victories.length,1);
      await game.close();
      return;
    }
    assert.equal(kill.weapon,ally===4?599:ally===1?598:weapon);
    assert.equal(kill.ranged,+(ranged||ally===1));
    const fighter=ally?actor(ally):state().hero;
    for(const key of ['id','npc','shape','x','y','z','female','facing'])
      assert.equal(kill.killer[key],fighter[key],'attacker '+key);
    assert.equal(kill.killer.party,1);
    assert.equal(kill.killer.weapon,kill.weapon);
    assert.equal(kill.killer.shield,kill.shield);
    if(ally){
      assert.notEqual(kill.killer.id,state().hero.id);
      assert.equal(kill.shield,ally===4?545:0);
      assert.deepEqual(kill.killer.outfit,fighter.outfit);
      assert.deepEqual(kill.killer.outfitFrames,fighter.outfitFrames);
    }
    const assists=kill.assists??[];
    assert.deepEqual(assists.map(a=>a.npc).sort(),duo?.assists??[],'only actual in-range co-targets');
    for(const a of assists){
      const ally=a.npc?actor(a.npc):state().hero;
      assert.equal(a.party,1);
      assert.notEqual(a.id,kill.killer.id);
      for(const key of ['id','npc','shape','female'])assert.equal(a[key],ally[key],key);
      assert.equal(a.weapon,a.npc===4?599:a.npc===1?598:594);
      assert.equal(a.shield,a.npc===4?545:0);
      assert.equal(a.ranged,+(a.npc===1));
      assert.equal(a.ammo,a.npc===1?723:0);
      assert.deepEqual(a.outfit,a.npc?ally.outfit:state().outfit);
      assert.deepEqual(a.outfitFrames,a.npc?ally.outfitFrames:state().outfitFrames);
    }
    const victim=adjacent&&kill.victim.npc===173?adjacent:before;
    for(const key of ['id','shape','npc','x','y','z','w','d','h','hostile'])
      assert.equal(kill.victim[key],victim[key],key);
    if(mode==='downed')assert.equal(kill.victim.downed,1);
    if(mode==='ghost')assert.equal(kill.body,0);
    else assert.ok(kill.body>0);
    // The cinematic owns the paused world. Game time, attack recovery and
    // event age must resume where they left off without catching up.
    const held=state();
    if(camera)assert.ok(camera.player.observe(held,true),'actual party event starts a shot');
    else game._u7_web_pause(1);
    const paused=state();
    await delay(245);
    assert.deepEqual(state().kill,paused.kill);
    assert.equal(state().attackMs,paused.attackMs);
    if(camera)camera.verify(held);
    else game._u7_web_pause(0);
    assert.ok(state().kill.age-paused.kill.age<60);
    if(kill.body){
      await waitFor(()=>sceneSnapshot(game).objects.some(o=>o.id===kill.body&&o.body&&o.liveNpc===victim.npc&&
        o.fallenActor===victim.id),'exact corpse linked to the living rig');
      if(mode==='sword')assert.equal(state().lastFallenBody,kill.body,'request the scenery before losing the actor');
    }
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
}else for(const mode of ['group','sword','throw','dupre','iolo','shared','split','partner','knockout','ghost','downed','neutral',...Object.keys(loadouts)]){
  test('confirmed party kills and paused presentation / '+mode,t=>{
    const folder=mkdtempSync(join(tmpdir(),'britannia-finishers-'));
    t.after(()=>rmSync(folder,{recursive:true,force:true}));
    execFileSync(process.execPath,[import.meta.filename,'--session',mode,folder],{timeout:90000,windowsHide:true});
  });
}
