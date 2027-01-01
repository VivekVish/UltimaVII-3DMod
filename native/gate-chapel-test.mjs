import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installedCaves} from './cave-world.mjs';
import {follow} from './gate-walk.mjs';
import {createCaveGuide} from '../dist/first-person/cave-guide.js';

function route(world,...location){
  const base=world.region(...location),guide=createCaveGuide(world.read,world.fs);
  const find=(shape,x,y)=>base.objects.find(o=>o.shape===shape&&o.x===x&&o.y===y);
  const lower=(x,y)=>Object.assign(find(876,x,y),{shape:935,frame:0,h:0,solid:0});
  const walk=(start,done)=>follow(base,start,{step:{blackGate:true},done},guide);
  return {find,lower,walk};
}

test('Black Gate chapel follows the actual switch, altar, lock and invisible maze in sequence',t=>{
  const world=installedCaves(t);if(!world)return;
  const {walk,find,lower}=route(world,2858,2626,122);
  const button=find(788,2881,2679),jewel=find(955,2888,2647),door=find(270,2889,2622);
  // The hint scroll is optional. Approach the switch without stepping
  // back onto the teleporter in the middle of the room.
  const lever=walk({x:2882,y:2697},(at,next)=>at.x<2885&&next.focus?.id===button.id&&/Press E/.test(next.pause));
  lower(2889,2673);
  const altar=walk(lever,(at,next)=>at.y<2650&&next.focus?.id===jewel.id&&/Press R/.test(next.pause));
  jewel.hidden=true;
  walk(altar,(_,next)=>next.waitForGate?.y===2640);
  lower(2887,2640);lower(2891,2640);
  const stop=walk(altar,(_,next)=>next.focus?.id===door.id&&/Press U/.test(next.pause));
  door.locked=false;door.frame=16;
  walk(stop,(_,next)=>next.focus?.id===door.id&&/Press E/.test(next.pause));
  Object.assign(door,{shape:376,frame:17,w:1,d:4});
  const gate=walk(stop,(at,next)=>at.y===2578&&next.waitForGate?.x===2809);
  lower(2809,2577);
  assert.deepEqual(walk(gate,pink),{x:2797,y:2553});
});

const pink=(_,next)=>next.pause?.includes('pink platform');

test('Black Gate long route leads to the pink platform on each side of the teleport',t=>{
  const world=installedCaves(t);if(!world)return;
  const spiders=route(world,2895,2504,80);
  assert.deepEqual(spiders.walk({x:2873,y:2558},pink),{x:2888,y:2456});
  const passage=route(world,2912,2280,120);
  for(const start of [{x:2918,y:2360},{x:2888,y:2201}]){
    assert.deepEqual(passage.walk(start,(at,next)=>pink(at,next)&&next.face===0),{x:2887,y:2197});
  }
  const blocked=world.region(2887,2209,40);
  const field={shape:768,id:9999,x:2887,y:2202,w:1,d:1,h:3,z:0,solid:true};
  blocked.objects.push(field);
  follow(blocked,{x:2887,y:2213},{step:{blackGate:true},
    done:(at,next)=>next.focus?.id===field.id&&at.y===2205&&/Dispel Field/.test(next.pause)},
    createCaveGuide(world.read,world.fs));
  const pads=route(world,2800,2559,35);
  assert.deepEqual(pads.walk({x:2800,y:2559},pink),{x:2797,y:2553});
});
