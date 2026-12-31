import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {createJournal} from '../dist/first-person/journal.js';
import {quests,guideToContact,pedestalDirections} from '../dist/first-person/journal-quests.js';
import {activeStep} from '../dist/first-person/chronicle.js';

const threshold={x:2728,y:1393,z:0,frame:0};
const key={...threshold,shape:641,quality:237};
const plaque={...threshold,shape:820};

function hint(objects,y=1395){
  const quest=quests(new Set([0x07])).find(q=>q.id==='generators');
  guideToContact(quest,()=>-1,{map:0,x:2728,y,z:0,objects},quest.id);
  return activeStep(quest).localHint;
}

test('Penumbra’s quest names the current offering while the plaque covers the key',()=>{
  for(const [quality,answer] of [
    [7,/hammer/],[8,/lockpick/],[9,/any ring.*protection or invisibility/],[10,/spindle of thread/],[11,/gold coin/]
  ]){
    const instruction=hint([key,{...plaque,quality}]);
    assert.match(instruction,answer);
    assert.match(instruction,/press R/i);
  }
  assert.match(hint([key]),/Take the key/);
});

test('Penumbra’s answers stay at her doorstep and give way to the unlocked door',()=>{
  const ring={...plaque,quality:9};
  assert.equal(hint([ring],1410),undefined);
  assert.match(hint([ring,{door:true,locked:false,x:2729,y:1391,z:0}]),/Open the door/);
});

const talks=[{x:2738,y:1383,map:0,lines:[{face:150,speaker:'Penumbra',text:pedestalDirections}]}];
const shielding=[0x07,0x1f8,0x1df];
const stone=(id,x,y)=>({id,shape:914,movable:1,x,y,z:0});
const stands=[[2728,1383],[2747,1383],[2738,1378],[2738,1389]].map(([x,y])=>({shape:718,x,y,z:0}));
const table={shape:964,x:1625,y:1247};
const cove={map:0,x:1624,y:1256,z:0};

function shield({flags=shielding,lines=talks,count=0,blackrock,at=cove}={}){
  const supplies={count:shape=>shape===914?count:0,has:()=>false,blackrock};
  const quest=quests(new Set(flags),false,lines,supplies,at.objects).find(q=>q.id==='generators');
  guideToContact(quest,()=>4096*100+100,at,quest.id);
  return activeStep(quest);
}

test('the pickup objective follows loose blackrock, independent of Rudyom and Lord British',()=>{
  assert.equal(shield({lines:[]}).contact[0],150);
  for(const flags of [shielding,[...shielding,0x65]]){
    const step=shield({flags});
    assert.equal(step.point.name,'Rudyom’s workshop');
    assert.equal(step.contact,undefined);
    assert.match(step.text,/Press R.*floor.*Cove/);
  }
  const north=stone(1,1619,1237),south=stone(2,1622,1257);
  const first=shield({at:{...cove,objects:[north,south]}});
  assert.deepEqual(first.point,{name:'Blackrock',x:south.x,y:south.y});
  assert.equal(first.approach.focus.id,south.id);
  const next=shield({at:{...cove,objects:[north]},count:1});
  assert.equal(next.approach.focus.id,north.id);
  assert.match(next.localHint,/north.*1 carried/);
  assert.equal(next.text,first.text);
});

test('the Vesper storeroom leads through the magic lock and back out with four stones',()=>{
  const mine=(x,y,objects=[],count=0)=>shield({blackrock:{empty:true},at:{map:0,dungeon:1,x,y,z:0,objects},count});
  const door=mine(2026,935,[{x:2024,y:936,door:true,magicLock:true}]);
  assert.equal(door.point,undefined);
  assert.equal(door.magicDoor,true);
  assert.match(door.localHint,/U to cast Unlock Magic/);
  const room=mine(2008,935);
  assert.equal(room.magicDoor,false);
  assert.match(room.localHint,/barrel.*Space/);
  assert.match(mine(2015,935,[stone(3,2013,935)]).localHint,/barrel directly west/);
  assert.match(mine(1928,1066).localHint,/south door/);
  assert.match(mine(1895,1079).localHint,/mining machine.*belt/);
  assert.equal(mine(1895,1079,[],4).leaveMine,true);
  const done=mine(2008,935,[],4);
  assert.equal(done.leaveMine,true);
  assert.equal(done.point,undefined);
  assert.match(done.text,/pedestals.*press E/);
});

test('Penumbra rechecks all four stands when the room is loaded again',()=>{
  const placed=stands.map(({x,y},i)=>stone(i,x-1,y));
  const at={map:0,x:2738,y:1383,objects:[...stands,...placed]};
  assert.equal(shield({at}).contact[0],150);
  at.objects.pop();
  const missing=shield({at,blackrock:{placed:4},flags:[...shielding,0x1e2]});
  assert.equal(missing.gatherStones,'cove');
  assert.match(missing.localHint,/3\/4 placed/);
});

test('older journals can choose Vesper directly and remember depleted stock and partially filled pedestals per save',async t=>{
  const saveDir=mkdtempSync(join(tmpdir(),'penumbra-'));
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir,width:1280,height:720});
  t.after(async()=>{await w.happyDOM.close();rmSync(saveDir,{recursive:true,force:true});});
  globalThis.requestAnimationFrame=w.requestAnimationFrame.bind(w);
  let count=0,at={map:0,x:2738,y:1383,z:0,objects:stands},destination;
  const engine={
    _u7_fp_flag:id=>shielding.includes(id),_u7_fp_guide:()=>-1,_u7_fp_party_has:()=>false,
    _u7_fp_party_count:shape=>shape===914?count:0,
    ccall(name,type,types,args){
      assert.equal(name,'u7_fp_spell_status');
      assert.deepEqual(args,[39]);
      return JSON.stringify({book:1,learned:1,ready:1,mana:5,cost:4,mask:0,level:5});
    }
  };
  const journal=createJournal(engine,{location:()=>at,clean:s=>s,paper(){},finish(){}});
  journal.connect({pin(p){destination=p;},get destination(){return destination;}});
  const update=()=>journal.update(performance.now(),{},true);
  const restore=data=>{engine.fpReadChronicle(data);update();};
  const original=Buffer.from(JSON.stringify({version:1,talks,track:'generators',point:{x:1638,y:1255,name:'Rudyom'}})).toString('base64');
  restore(original);
  assert.equal(journal.contact,undefined);
  assert.equal(destination.name,'Rudyom’s workshop');
  journal.open({sextant:1});
  const change=()=>document.querySelector('#journal [data-cmd=blackrock]').click();
  change();
  assert.equal(destination.name,'Vesper mine');
  assert.match(document.querySelector('.journal-magic').textContent,/Unlock Magic/);
  restore(engine.fpWriteChronicle());
  assert.equal(destination.name,'Vesper mine');
  change();
  assert.equal(destination.name,'Rudyom’s workshop');
  document.querySelector('#journal [data-cmd=back]').click();
  at={...at,objects:[...stands,stone(5,2728,1383),stone(6,2747,1383)]};
  update();
  at={...cove,objects:[]};
  update();
  assert.equal(destination.name,'Rudyom’s workshop');
  at={...cove,objects:[table,stone(1,1622,1257)]};
  update();
  assert.equal(destination.name,'Blackrock');
  at.objects=[table];
  count=1;
  update();
  assert.equal(destination.name,'Vesper mine');
  at={map:0,x:1566,y:1305,z:0};
  restore(engine.fpWriteChronicle());
  assert.equal(destination.name,'Vesper mine');
  count=2;
  update();
  assert.equal(destination.name,'Penumbra’s house');
  restore(original);
  assert.equal(destination.name,'Rudyom’s workshop');
});
