import assert from 'node:assert/strict';
import {test} from 'node:test';
import {quests,guideToContact} from '../dist/first-person/journal-quests.js';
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
    [7,/hammer/],[8,/lockpick/],[9,/plain ring/],[10,/spindle of thread/],[11,/gold coin/]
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
