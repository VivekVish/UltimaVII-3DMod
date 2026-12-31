import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {test} from 'node:test';
import {setTimeout as delay} from 'node:timers/promises';
import {setupDom} from './dom.mjs';
import {loadEngine} from './engine.mjs';
import {root} from './engine-profile.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {installUsecodeFixes} from '../dist/first-person/usecode-fixes.js';

async function bakery(saveDir){
  const options={saveDir,dist:resolve(import.meta.dirname,'../dist'),gameDir:process.env.U7_TEST_GAME_DIR,
    width:1280,height:720,audio:false};
  setupDom(options);
  globalThis.requestAnimationFrame=fn=>setTimeout(()=>fn(performance.now()),8);
  globalThis.cancelAnimationFrame=clearTimeout;
  const game=await loadEngine(options),fs=game.FS;
  installUsecodeFixes(fs,fs.readFile('/blackgate/static/usecode'));
  // In this VM only, use Iolo to move the party to Britain. Leave the
  // baker, his work surfaces and his entire schedule alone.
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,n>>8&255];
  const move=[0x14,...push(1416),...push(872),0x1e,3,0,...push(-357),0x39,0x3e,0,2];
  const body=[0x48,0x13,0x22,0x05,move.length,0,...move,0x25];
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const baker=s=>s.objects.find(o=>o.npc===52)?.work;
  game.play();
  while(!world().ready||world().locked)await delay(15);
  const clock=Date.now;
  let now=clock(),polls=0;
  Date.now=()=>now;
  Object.defineProperty(game,'fpHurry',{configurable:true,get(){polls++;return false;}});
  try{
    assert.equal(game._u7_fp_use(sceneSnapshot(game).objects.find(o=>o.npc===1).id),1);
    const stages=new Set();
    let id,table;
    for(let i=0;i<360;i++){
      const before=polls;
      now+=125;
      while(polls===before)await delay(2);
      const s=world(),work=baker(s);
      if(!work)continue;
      assert.equal(s.workItems,1);
      const {phase,dough,transfer}=work;
      if(phase==='scoop')assert.equal(work.bag.shape,863);
      if(!id&&phase==='toTable'&&transfer){
        id=dough.id;
        table=transfer.to;
        assert.equal(table.z,work.table.z+work.table.h);
      }
      if(!id)continue;
      assert.equal(dough.id,id);
      assert.equal(dough.shape,658);
      const floor=s.objects.filter(o=>o.id===id);
      assert.equal(floor.length,dough.held?0:1,'the item is either carried or on the table');
      if(!dough.held){
        for(const k of ['shape','frame','x','y','z'])assert.equal(floor[0][k],dough[k],k);
        for(const k of ['x','y','z'])assert.equal(dough[k],table[k],k);
      }
      if(transfer){
        assert.equal(transfer.id,id);
        assert.deepEqual(transfer.to,table);
        assert.equal(transfer.pickup,+(phase==='pickup'));
        assert.equal(!!transfer.held,!!dough.held);
        assert.equal(!!dough.held,transfer.step>=2?!!transfer.pickup:!transfer.pickup);
      }
      const stage=phase==='knead'?'knead'+dough.frame:phase+transfer?.step;
      if(!stages.has(stage)){
        stages.add(stage);
        assert.deepEqual(baker(sceneSnapshot(game)),work,'a scenery refresh preserves the transfer');
      }
      if(stage==='pickup2')break;
    }
    for(const key of ['toTable0','toTable1','toTable2','knead0','knead1','knead2','pickup1','pickup2'])
      assert.ok(stages.has(key),'missing '+key+' in '+[...stages].join(', '));
  }finally{
    Date.now=clock;
    delete game.fpHurry;
    await game.close();
  }
}

if(process.argv[2]==='--session'){
  try{await bakery(process.argv[3]);}
  catch(error){console.error(error);process.exit(1);}
  process.exit(0);
}else test('Britain baker carries, places, kneads and retrieves one actual item',t=>{
  const folder=mkdtempSync(join(tmpdir(),'britannia-work-'));
  t.after(()=>{
    assert.equal(dirname(folder),resolve(tmpdir()));
    rmSync(folder,{recursive:true,force:true});
  });
  execFileSync(process.execPath,[import.meta.filename,'--session',folder],{timeout:60000,windowsHide:true});
});
