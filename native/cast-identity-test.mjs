import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {registerModules} from './modules.mjs';

registerModules(resolve(import.meta.dirname,'../dist'));
const {castId,isCastSpirit}=await import('../dist/first-person/cast-identity.js');
const {useOriginalModel}=await import('../dist/first-person/model-selection.js');
const {visionActor}=await import('../dist/first-person/vision.js');

test('the selected model follows the appearance across party and costume changes',()=>{
  for(const [npc,shape] of [[1,465],[4,488],[23,466],[83,459],[137,265],[234,469]]){
    for(const party of [true,false])
      assert.ok(useOriginalModel(castId({npc,shape,party})),String(npc));
  }
  assert.ok(useOriginalModel(castId({npc:26,shape:403})));
  assert.ok(useOriginalModel(castId({npc:301,shape:482})));
  assert.ok(useOriginalModel(castId({npc:-1,shape:720})));
  assert.equal(useOriginalModel(castId({npc:14,shape:720})),false);
  assert.ok(useOriginalModel(castId({npc:268,shape:154})));
  assert.equal(useOriginalModel(castId({npc:-1,shape:154})),false);
});

test('only the fitted Alagner vision borrows the sage rig',()=>{
  const first=visionActor({npc:270,shape:227}),second=visionActor({npc:272,shape:227});
  assert.equal(first.shape,227);
  assert.equal(castId(first),'npc-270');
  assert.ok(useOriginalModel(castId(first)));
  assert.equal(second.shape,318);
  assert.equal(castId(second),'npc-272');
  assert.equal(useOriginalModel(castId(second)),false);
});

test('named appearances stay with the actor and original shape',()=>{
  for(const [npc,shape] of [[1,465],[2,489],[31,864],[32,864],[33,864],[248,318],[249,318],
      [259,247],[270,227],[272,227],[273,506],[275,881],[276,882],[301,403]]){
    const key='npc-'+String(npc).padStart(3,'0');
    assert.equal(castId({npc,shape,id:9,party:true,frame:10}),key);
    assert.equal(castId({npc,shape,id:50,fallVariant:1,frame:13}),key);
    assert.equal(castId({npc,shape:479}),undefined);
    assert.equal(castId({npc,shape,remains:true}),undefined);
  }
  assert.equal(castId({npc:26,shape:403}),'npc-301');
  assert.equal(castId({npc:301,shape:482}),'npc-026');
  for(const castNpc of [270,272])
    assert.equal(castId({castNpc,npc:246,shape:318}),'npc-'+castNpc);
});

test('spirit costumes follow the restored appearance, independent of dialogue flags',()=>{
  const lich={npc:141,shape:519};
  assert.equal(castId(lich),undefined);
  assert.equal(castId({...lich,liberated:true}),'npc-141');
  for(const npc of [140,141,142,143,144,145,146,147,247]){
    const shape=npc>=143&&npc<=145?299:317;
    assert.ok(isCastSpirit({npc,shape}));
    for(const acceptedRing of [false,true])
      assert.equal(castId({npc,shape,acceptedRing}),'npc-'+npc);
    assert.equal(castId({npc,shape:337}),undefined);
  }
});

test('distinguish shared appearances, special speakers and unsupported actors',()=>{
  const mage={npc:-1,shape:154,id:91,actor:true,x:2192,y:1525};
  assert.equal(castId(mage),'erethian');
  assert.equal(castId({...mage,x:100}),'shape-154');
  assert.equal(castId({...mage,npc:268}),'npc-268');
  assert.equal(castId({npc:284,shape:617}),'time-lord');
  assert.equal(castId({npc:-1,shape:806,id:259}),'shape-806');
  for(const [npc,shape] of [[0,721],[0,989],[151,382],[6,479],[298,805],[1,806],
      [259,806],[-1,337],[-1,730],[-1,867],[-1,987],[0,394]])
    assert.equal(castId({npc,shape}),undefined);
});
