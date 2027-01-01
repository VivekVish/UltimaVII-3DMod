// Run from the repository root with node --test native/engine-test.mjs.
// All runs use temporary save profiles, no display and no audio device.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import {DatabaseSync} from 'node:sqlite';
import {setupDom} from './dom.mjs';
import {loadEngine} from './engine.mjs';
import {openProfile} from './engine-profile.mjs';
import {readPackage} from './engine-package.mjs';
import {installUsecodeFixes} from '../dist/first-person/usecode-fixes.js';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {createSaveStore} from '../dist/first-person/save-store.js';
import {createMusic} from '../dist/first-person/music.js';
import {checkPawsSale} from './paws-qa.mjs';
import {checkAlagner} from './alagner-qa.mjs';
import {checkRings} from './penumbra-ring-qa.mjs';
import {checkGenerator} from './generator-qa.mjs';
import {checkWand} from './wand-qa.mjs';
import {checkSpellRange} from './spell-range-qa.mjs';
import {checkStones} from './stone-qa.mjs';
import {checkSpellShop,checkReagentShop} from './spell-shop-qa.mjs';
import {checkCarpet} from './carpet-qa.mjs';
import {checkShip} from './ship-qa.mjs';
import {checkChildDefense} from './child-defense-qa.mjs';
import {checkTalkPause} from './talk-pause-qa.mjs';
import {checkSleeper} from './sleeper-qa.mjs';
import {checkDeceitQuake} from './deceit-quake-qa.mjs';
import {checkGuardian} from './guardian-qa.mjs';
import {checkRoyalHealing} from './royal-healing-qa.mjs';

const dist=resolve(import.meta.dirname,'../dist'),engine=join(dist,'engine-3d');
const gameDir=process.env.U7_TEST_GAME_DIR;

function temporary(t) {
  const path=mkdtempSync(join(tmpdir(),'britannia-engine-'));
  t.after(()=>{
    assert.equal(dirname(path),resolve(tmpdir()));
    rmSync(path,{recursive:true,force:true});
  });
  return path;
}

async function checkRunning(game,origin){
  const state=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  game._u7_fp_key(99,0); // Enter combat on the clear stretch of road in Trinsic.
  const deadline=Date.now()+5000;
  while(!state().combat){
    assert.ok(Date.now()<deadline,'Avatar should enter combat');
    await delay(10);
  }
  let dx=1;
  for(const level of [0,1,2]){
    game._u7_fp_difficulty(level);
    game._u7_fp_move(dx,0,1,0);
    const start=game._u7_web_game_ticks();
    let x=state().x,lastStep=0;
    // Keep running past both former time limits, turning before the road ends.
    while(game._u7_web_game_ticks()-start<10000){
      await delay(5);
      const s=state();
      if(s.x===x)continue;
      lastStep=game._u7_web_game_ticks()-start;
      x=s.x;
      assert.ok(s.combat&&s.sprintDanger);
      assert.equal(s.stamina,undefined);
      assert.equal(s.winded,undefined);
      assert.equal(!!s.sprintLimited,level===2);
      if((x-origin)*dx>=4){
        dx=-dx;
        game._u7_fp_move(dx,0,1,0);
      }
    }
    assert.ok(lastStep>9000,'Avatar should still be running after nine seconds on difficulty '+level);
  }
  game._u7_fp_move(0,0,0,0);
}

// A new process per session also checks that the disk save survives exit.
async function session(saveDir,mode) {
  const resume=mode==='resume';
  const audio=mode==='start'||mode==='guardian'?'silent':false;
  const options={saveDir,dist,gameDir,width:1280,height:720,audio};
  const quest=mode==='quest-use'&&await import('./quest-use-qa.mjs');
  setupDom(options);
  globalThis.requestAnimationFrame=callback=>setTimeout(()=>callback(performance.now()),16);
  globalThis.cancelAnimationFrame=clearTimeout;
  const game=await loadEngine(options);
  assert.throws(()=>openProfile(saveDir),/already open/);
  assert.equal(game.resume,resume);
  assert.ok(installUsecodeFixes(game.FS,game.FS.readFile('/blackgate/static/usecode')));
  const saves=createSaveStore(game);
  if(quest||mode==='alagner'||mode==='deceit-quake'||mode==='rings'||mode==='wand'||mode==='spells'||mode==='stones'||mode==='spell-shop'||mode==='reagent-shop'||mode==='ship'||mode.startsWith('carpet')||mode==='child-defense'||mode==='talk-pause'||mode==='royal-healing'||mode.startsWith('sleeper-')||mode.startsWith('guardian')||mode.startsWith('paws-')||mode.startsWith('generator-')){
    if(mode==='wand')await checkWand(game);
    else if(mode==='alagner')await checkAlagner(game,saves);
    else if(quest)await quest.checkQuestUses(game);
    else if(mode==='rings')await checkRings(game,saves);
    else if(mode.startsWith('generator-'))await checkGenerator(game,mode.slice('generator-'.length));
    else if(mode==='spells')await checkSpellRange(game);
    else if(mode==='stones')await checkStones(game,saves);
    else if(mode==='spell-shop')await checkSpellShop(game,saves);
    else if(mode==='reagent-shop')await checkReagentShop(game,saves);
    else if(mode==='ship')await checkShip(game);
    else if(mode.startsWith('carpet'))await checkCarpet(game,mode==='carpet-castle');
    else if(mode==='child-defense')await checkChildDefense(game,saves);
    else if(mode==='talk-pause')await checkTalkPause(game);
    else if(mode==='royal-healing')await checkRoyalHealing(game,saves);
    else if(mode.startsWith('sleeper-'))await checkSleeper(game,saves,mode);
    else if(mode==='deceit-quake')await checkDeceitQuake(game);
    else if(mode.startsWith('guardian'))await checkGuardian(game,!!audio);
    else await checkPawsSale(game,saves,mode);
    await game.close();
    return;
  }
  game.fpMusic=createMusic(()=>game.SDL2?.audioContext);
  let choices=0,lines=0,waiting=false;
  game.fpWaiting=active=>{waiting=active;};
  game.fpLine=()=>lines++;
  game.fpHurry=!resume;
  game.play();
  game.fpMusic.ready();
  let start;
  for(;;) {
    await delay(50);
    assert.equal(window.ultimaStartup.failed,false);
    const world=JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
    if(!world.ready)continue;
    if(resume) {
      assert.equal(saves.entries()[0]?.slot,-1);
      assert.equal(world.x,saves.pose().x);
      assert.equal(world.y,saves.pose().y);
      break;
    }
    if(waiting) {
      waiting=false;
      const key=game.fpAnswers.length?(++choices===1?49:50):32;
      game._u7_fp_key(key,0);
    } else if(choices>=2&&!world.locked) {
      if(mode==='running'){
        // Keep the opening's accelerated game clock for the long run.
        await checkRunning(game,world.x);
        break;
      }
      game.fpHurry=false;
      start??=world.x;
      if(world.x===start)game._u7_fp_move(-1,0,0,0);
      else {
        game._u7_fp_move(0,0,0,0);
        assert.ok(lines>0);
        assert.ok(world.x<start);
        assert.ok(sceneSnapshot(game).objects.length>100);
        assert.equal(game.SDL2.audioContext.state,'running');
        assert.equal(game.SDL2.audio.currentOutputBuffer.numberOfChannels,2);
        await saves.request(-1,false,'Test quicksave',{pose:{x:world.x,y:world.y}});
        break;
      }
    }
  }
  await game.close();
}

if(process.argv[2]==='--test-session') {
  try {await session(process.argv[3],process.argv[4]);}
  catch(error){console.error(error);process.exit(1);}
  process.exit(0);
} else {
  test('Trinsic dialogue, movement, silent mixer, quicksave and resume',t=>{
    const profile=temporary(t);
    for(const mode of ['start','resume']) {
      execFileSync(process.execPath,[import.meta.filename,'--test-session',profile,mode],
        {windowsHide:true,timeout:90000});
    }
  });

  test('Combat running never drains stamina and only Veteran limits speed',t=>{
    execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'running'],
      {windowsHide:true,timeout:90000});
  });

  test('Nearby speakers pause between steps and answer while distant walkers keep moving',t=>{
    execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'talk-pause'],
      {windowsHide:true,timeout:90000});
  });

  test('Walking through the Deceit earthquake keeps the party moving toward the generator',t=>{
    execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'deceit-quake'],
      {windowsHide:true,timeout:90000});
  });

  for(const mode of ['guardian','guardian-muted']){
    test('Guardian speech keeps the Avatar walking '+(mode==='guardian'?'with audio':'without audio'),t=>{
      execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),mode],
        {windowsHide:true,timeout:90000});
    });
  }

  test('Alagner’s workshop recovers on arrival or load after an earlier visit before the Wisp exchange',t=>{
    execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'alagner'],
      {windowsHide:true,timeout:90000});
  });

  test('Penumbra’s plaque accepts every ring and leaves it available to pick up',t=>{
    execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'rings'],
      {windowsHide:true,timeout:90000});
  });

  for(const [id,name] of [['tetra','Tetrahedron'],['sphere','Sphere'],['cube','Cube']]){
    test(name+' generator collapses over three seconds and leaves the original prism',t=>{
      execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'generator-'+id],
        {windowsHide:true,timeout:90000});
    });
  }

  test('Quest commands survive a change of state in the Avatar’s pack',t=>{
    execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'quest-use'],
      {windowsHide:true,timeout:90000});
  });

  test('Rudyom’s wand detonates blackrock 20 tiles away without hurting the Avatar',t=>{
    execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'wand'],
      {windowsHide:true,timeout:90000});
  });

  test('Fire Blast lands at 24 tiles and Ignite lights a candle at 26 tiles',t=>{
    execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'spells'],
      {windowsHide:true,timeout:90000});
  });

  test('Mark and Recall only spend supplies for confirmed Virtue Stones and preserve the mark through reload',t=>{
    execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'stones'],
      {windowsHide:true,timeout:90000});
  });

  test('Rudyom sells a whole selection once and the spells and payment survive a reload',t=>{
    execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'spell-shop'],
      {windowsHide:true,timeout:90000});
  });

  test('Reagent orders count companion supplies, survive reload and require room for every item',t=>{
    execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'reagent-shop'],
      {windowsHide:true,timeout:90000});
  });

  test('Companions defend a deliberately targeted innocent child or toddler and remember after a reload',t=>{
    execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'child-defense'],
      {windowsHide:true,timeout:90000});
  });

  test('Lord British heals, cures and revives the whole party with one reply, even after a reload',t=>{
    execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'royal-healing'],
      {windowsHide:true,timeout:90000});
  });

  for(const direction of ['west','north']){
    test('A deliberate melee strike hits a sleeping adult on a bed facing '+direction,t=>{
      execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'sleeper-'+direction],
        {windowsHide:true,timeout:90000});
    });
  }

  test('An aimed throw travels to the sleeper when only the bed frame is in melee reach',t=>{
    execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'sleeper-throw'],
      {windowsHide:true,timeout:90000});
  });

  for(const [mode,description] of [
    ['hit','Knocking out a sleeping logger keeps him prone and targetable through a reload'],
    ['hit-reload','A sleeping logger knocked out after loading a save stays targetable on the mattress'],
    ['knockout','After a reload the unconscious logger in bed can be deliberately struck and his body searched'],
    ['standing','Loading a standing unconscious logger restores the bed pose and allows a follow-up strike']
  ]){
    test(description,t=>{
      execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'sleeper-'+mode],
        {windowsHide:true,timeout:90000});
    });
  }

  test('The Golden Ankh turns, holds an oblique course and furls its sails',t=>{
    execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'ship'],
      {windowsHide:true,timeout:90000});
  });

  test('The carpet takes off and lands quickly, cruises at full speed and lines up one tile at a time',t=>{
    execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'carpet'],
      {windowsHide:true,timeout:90000});
  });

  test('The carpet flies and turns over Castle Britannia without moving or landing through roofs',t=>{
    execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),'carpet-castle'],
      {windowsHide:true,timeout:90000});
  });

  for(const [mode,outcome] of [
    ['paws-sale','one purchase survives a reload and retires the offer'],
    ['paws-full','no charge when nobody can carry it'],
    ['paws-short','19 gold leaves the stock and purse intact']
  ]){
    test('Beverlea’s sextant · '+outcome,t=>{
      execFileSync(process.execPath,[import.meta.filename,'--test-session',temporary(t),mode],
        {windowsHide:true,timeout:90000});
    });
  }

  test('failed startup releases the exclusive save lock',async t=>{
    const saveDir=temporary(t);
    openProfile(saveDir).close();
    const db=new DatabaseSync(join(saveDir,'campaign.sqlite'));
    db.exec("INSERT INTO saves VALUES ('/first-person/../invalid',0,X'00')");
    db.close();
    const options={saveDir,dist,gameDir,width:640,height:400,audio:false};
    setupDom(options);
    await assert.rejects(loadEngine(options),/Invalid path/);
    openProfile(saveDir).close();
  });

  if(existsSync(join(engine,'static.tsv'))) {
    test('explicit invalid game paths and a same-length wrong file never fall back to another installation',t=>{
      const bad=temporary(t),folder=join(bad,'STATIC');
      assert.throws(()=>readPackage(engine,bad),/ENOENT/);
      mkdirSync(folder);
      const [name,size]=readFileSync(join(engine,'static.tsv'),'utf8').split(/\r?\n/)[1].split('\t');
      assert.match(name,/^[a-z0-9_][a-z0-9_.-]*$/);
      writeFileSync(join(folder,name),Buffer.alloc(+size));
      assert.throws(()=>readPackage(engine,folder),/Unsupported game file/);
    });
  }
}
