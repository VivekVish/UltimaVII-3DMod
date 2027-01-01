import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installedCaves} from './cave-world.mjs';
import {follow} from './gate-walk.mjs';
import {createCaveGuide} from '../dist/first-person/cave-guide.js';
import {curtainBoxes} from '../dist/first-person/curtain.js';
import {prepareSigns,readInscriptions} from '../dist/first-person/signs.js';

test('Throne plaques stay on the curtain rail with the passage open or closed',t=>{
  const world=installedCaves(t);if(!world)return;
  const words=readInscriptions(world.fs.readFile('/blackgate/static/usecode'));
  for(const [x,y] of [[2727,2285],[2615,2477],[2615,2525],[2791,2525],[2775,2189]]){
    const {objects}=world.region(x,y,6);
    const plaque=objects.find(o=>o.shape===820&&o.x===x&&o.y===y);
    const curtain=objects.find(o=>o.shape===657&&o.y===y-2);
    const original={...plaque};
    for(const frame of [curtain.frame,curtain.frame^1]){
      curtain.frame=frame;
      prepareSigns(objects,words);
      const {sign,...native}=plaque;
      assert.deepEqual(native,original,'keep the scripted object on its original tile');
      assert.equal(sign.text,y===2189?'The Throne of Virtue':'The Throne of Many Changes');
      assert.ok(sign.plaque&&!sign.back&&!sign.vertical);
      const [{min,max}]=curtainBoxes(curtain);
      assert.equal(sign.cx,(min.x+max.x)/2);
      assert.ok(sign.width<max.x-min.x);
      assert.ok(sign.cy-sign.height/2>=min.y&&sign.cy+sign.height/2<=max.y);
      assert.ok(sign.cz>max.z&&sign.cz-max.z<.1,'mounted just in front of the valance');
    }
  }
});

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
