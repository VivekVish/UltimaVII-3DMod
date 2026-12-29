import {test} from 'node:test';
import assert from 'node:assert/strict';
import {travelTime} from '../dist/first-person/travel-time.js';

const carpet={id:1,carpet:1};
const enemy={hostile:1,hp:10,x:3,y:0,z:0};

function check(ship,changes){
  const travel=travelTime({});
  const state={ready:true,x:0,y:0,z:ship?.carpet?10:0,hp:20,ship};
  travel.start(state);
  return travel.check({...state,...changes},()=>true);
}

test('Pass Time keeps flying over nearby enemies and enemies in combat',()=>{
  assert.equal(check(carpet,{objects:[enemy]}),undefined);
  assert.equal(check(carpet,{objects:[{...enemy,x:20,schedule:0}]}),undefined);
});

test('Pass Time still stops for nearby enemies on foot and at sea',()=>{
  assert.equal(check(null,{objects:[enemy]}).threat,enemy);
  assert.equal(check({id:2},{objects:[enemy]}).threat,enemy);
});

test('Blocked flight and actual damage still stop Pass Time',()=>{
  assert.match(check(carpet,{ship:{...carpet,blocked:1}}).message,/Flight blocked/);
  assert.match(check(carpet,{hp:19}).message,/Party in danger/);
});
