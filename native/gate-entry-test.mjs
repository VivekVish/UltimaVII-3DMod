import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installedCaves} from './cave-world.mjs';
import {follow,followSurface} from './gate-walk.mjs';
import {guideToContact} from '../dist/first-person/journal-quests.js';

// Opening a leaf rotates its footprint. An unopened partner stays
// locked. Neither walker here has an automatic door-opening callback.
function open(door){
  if(door.shape===432)door.x-=3;
  if(door.shape===433)door.y-=3;
  door.frame=(door.frame&~3)+1;
  door.shape={270:376,432:433,376:270,433:432}[door.shape];
  [door.w,door.d]=[door.d,door.w];
}

for(const side of ['left','right'])test('Black Gate entrance follows the open '+side+' leaves to the Guardian hall',async t=>{
  const world=installedCaves(t);if(!world)return;
  const base=world.region(2680,2802,110);
  const door=(x,y)=>base.objects.find(o=>o.x===x&&o.y===y&&o.z===0&&o.door);
  const step={blackGate:true,key:true};
  const left=side==='left';
  let start={x:left?2719:2720,y:2845};
  for(const row of [2839,2832]){
    const leaf=door(left?2719:2723,row);
    start=await followSurface(base,start,{step,done:(at,next)=>next.focus.id===leaf.id});
    open(leaf);
  }
  for(let i=0;i<5&&start.x!==2640;i++)
    start=await followSurface(base,start,{step,done:(at,next)=>at.x===next.x&&at.y===next.y});
  assert.deepEqual(start,{x:2640,y:2791,z:0});
  const fromCave={x:2639,y:2791};
  const north=door(2634,2791),south=door(2634,2795);
  const approach=follow(base,fromCave,{step,checkDoors:true,
    done:(at,next)=>next.focus?.id===north.id&&/Press E/.test(next.pause)});
  open(left?north:south);
  const exit=follow(base,approach,{step,checkDoors:true,
    done:(at,next)=>at.x===2632&&next.face===-Math.PI/2&&/throne room/.test(next.pause)});
  assert.equal(exit.y,left?2790:2793);
});

test('The entrance leaves a player cave marker alone',()=>{
  const step={blackGate:true,key:true};
  const at={x:2639,y:2791,map:0,z:0,dungeon:true,caveMarker:{}};
  guideToContact({id:'black-gate',steps:[step]},()=>-1,at,'black-gate');
  assert.equal(step.caveTurn,undefined);
});
