import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCaveGuide} from '../dist/first-person/cave-guide.js';
import {installedCaves} from './cave-world.mjs';
import {follow} from './gate-walk.mjs';

test('The northern branch leads through both dragon gates and over the lake to the chapel switch',t=>{
  const world=installedCaves(t);if(!world)return;
  const base=world.region(2834,2722,82),guide=createCaveGuide(world.read,world.fs);
  const item=(shape,x,y)=>base.objects.find(o=>o.shape===shape&&o.x===x&&o.y===y);
  const step={blackGate:true,innerKey:true};
  const walk=(start,done)=>follow(base,start,{step,done},guide);
  const aim=o=>(at,turn)=>turn.focus?.id===o.id;
  const open=(shape,x,y)=>Object.assign(item(shape,x,y),{shape:shape===303?936:935,frame:0,h:0});
  Object.assign(item(845,2793,2734),{shape:828,w:1,d:4});
  let at=walk({x:2791,y:2734},aim(item(788,2785,2727)));
  item(303,2798,2729).frame=1;
  walk(at,(p,turn)=>turn.waitForGate?.x===2798);
  open(303,2798,2729);
  for(const [x,row] of [[2829,2771],[2832,2768]]){
    at=walk(at,aim(item(788,x,2771)));
    item(876,2839,row).frame=2;
    walk(at,(p,turn)=>turn.waitForGate?.y===row);
    for(const u of [2839,2843])open(876,u,row);
  }
  const island=walk(at,aim(item(797,2840,2697)));
  assert.deepEqual(island,{x:2839,y:2699});
  step.clue=true;
  const stop=walk(island,(at,turn)=>turn.waitForGate?.x===2880&&turn.waitForGate.y===2695);
  for(const y of [2695,2699])open(303,2880,y);
  for(const start of [stop,island,{x:2855,y:2670},{x:2823,y:2710}])
    walk(start,aim(item(788,2881,2679)));
});

test('The western trap has a way back to the island without retracing the closed gate',t=>{
  const world=installedCaves(t);if(!world)return;
  const base=world.region(2832,2690,80),guide=createCaveGuide(world.read,world.fs);
  const step={blackGate:true};
  const lever=follow(base,{x:2812,y:2696},{step,done:(at,turn)=>
    at.y===2705&&turn.focus?.y===2709&&/trapped/.test(turn.pause)},guide);
  const panel=base.objects.find(o=>o.shape===828&&o.x===2816&&o.y===2693);
  Object.assign(panel,{shape:845,w:4,d:1});
  follow(base,lever,{step,done:(at,turn)=>turn.focus?.y===2696.5&&/scroll/.test(turn.pause)},guide);
});
