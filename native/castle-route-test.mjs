import {test} from 'node:test';
import assert from 'node:assert/strict';
import {walkingRoute} from '../dist/first-person/footpath.js';
import {guideToContact} from '../dist/first-person/journal-quests.js';

// The west edge rises one lift per tile from the passage to the parapet.
const lift=y=>Math.min(5,y-1216);
const footing=(x,y,z)=>x===925&&y>=1216&&y<=1223&&Math.abs(z-lift(y))<=1?lift(y):-1;
function returnLeg(at){
  const step={contact:[23,'Lord British']};
  guideToContact({id:'weston',steps:[step]},()=>-1,at,'weston');
  return step.approach??step.point;
}

for(const start of [1223,1218])test('Weston return from y='+start+' walks off the last stair before changing directions',async()=>{
  const shortcut=start===1223;
  const at={x:925,y:start,z:lift(start),map:0,
    objects:shortcut?[{x:926,y:1215,z:0,shape:828,frame:1}]:[]};
  const walker=walkingRoute({cost:()=>10},footing);
  const stairs=returnLeg(at);
  assert.equal(stairs.name,'Castle prison stairs');
  const path=await walker.plan(at,stairs);
  assert.ok(walker.begin(at,stairs,0,'weston'));
  for(let y=start;y>1216;y--){
    const next=walker.update(at,returnLeg(at),(start-y)*.25,'weston');
    assert.deepEqual([next.dx,next.dy],[0,-1],next.message);
    at.y--;
    at.z=footing(at.x,at.y,at.z);
    assert.equal(at.z,lift(at.y));
    assert.equal(path[start-at.y].y,at.y);
  }
  const next=returnLeg(at);
  assert.equal(next.name,shortcut?'Castle hall':'Stair passage lever');
  assert.ok(walker.update(at,next,2,'weston').replan);
});
