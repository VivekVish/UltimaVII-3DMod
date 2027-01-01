import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installedCaves} from './cave-world.mjs';
import {follow} from './gate-walk.mjs';
import {createCaveGuide} from '../dist/first-person/cave-guide.js';

test('The throne route follows the actual hall, keys and doors from each landing',t=>{
  const world=installedCaves(t);if(!world)return;
  const guide=createCaveGuide(world.read,world.fs);
  const first=world.region(2758,2520,70),second=world.region(2608,2528,45);
  const third=world.region(2736,2280,112),fourth=world.region(2616,2464,42);
  const step={blackGate:true};
  function reach(room,starts,shape,u,v,hint){
    const item=room.objects.find(o=>o.shape===shape&&o.x===u&&o.y===v);
    assert.ok(item);
    for(const [x,y] of starts)follow(room,{x,y},{step,checkDoors:true,
      done:(at,turn)=>turn.focus?.id===item.id&&Math.abs(at.y-v)===2&&hint.test(turn.pause)
    },guide);
    return item;
  }
  reach(first,[[2710,2503],[2807,2501]],292,2791,2516,/sit on/);
  reach(second,[[2615,2517],[2588,2504]],801,2604,2550,/backpack/);
  // Skipping the key must still lead to the next change of room.
  reach(third,[[2727,2277],[2744,2261]],292,2727,2276,/sit on/);
  step.northKey=true;
  reach(second,[[2604,2552]],292,2615,2516,/sit on/);
  const magic=reach(third,[[2727,2277],[2697,2375]],270,2777,2207,/Press U to cast Unlock Magic/);
  magic.frame=12;
  reach(third,[[2775,2209]],270,2777,2207,/open the door/);
  const swing=door=>Object.assign(door,{shape:376,frame:13,w:1,d:4});
  swing(magic);
  swing(reach(third,[[2775,2209]],270,2777,2197,/key from the backpack/));
  reach(third,[[2775,2199]],292,2775,2180,/Throne of Virtue/);
  step.virtue=true;
  reach(third,[[2775,2183],[2744,2249]],292,2727,2276,/sit on/);
  for(const [x,y] of [[2615,2469],[2634,2483]])follow(fourth,{x,y},{step,
    done:(at,turn)=>at.x===2600&&at.y===2439&&turn.face===0&&/teleporter/.test(turn.pause)
  },guide);
});
