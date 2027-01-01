import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installedCaves} from './cave-world.mjs';
import {follow,gap} from './gate-walk.mjs';
import {createCaveGuide} from '../dist/first-person/cave-guide.js';

test('The southern fork reaches both switches and keys before the chapel teleporter',t=>{
  const world=installedCaves(t);if(!world)return;
  const base=world.region(2800,2840,110),guide=createCaveGuide(world.read,world.fs);
  const find=(shape,x,y)=>base.objects.find(o=>o.shape===shape&&o.x===x&&o.y===y);
  function lower(shape,x,y){
    Object.assign(find(shape,x,y),{shape:shape===303?936:935,frame:0,h:0,solid:0});
  }
  const step={blackGate:true};
  let at={x:2791,y:2775};
  function leg(done){
    at=follow(base,at,{step,done},guide);
  }
  const face=(obj,action)=>leg((p,turn)=>gap(p,obj)<=3&&turn.focus?.id===obj.id&&action.test(turn.pause));
  for(const y of [2734,2785])Object.assign(find(845,2793,y),{shape:828,w:1,d:4,frame:5});
  lower(876,2793,2798);
  face(find(788,2787,2856),/Press E/);
  find(303,2777,2841).frame=2;
  leg((p,turn)=>turn.waitForGate?.x===2777);
  for(const y of [2841,2873])lower(303,2777,y);
  const key=find(641,2776,2856);
  assert.equal(key.quality,60);
  face(key,/Press R/);
  step.wellKey=true;
  Object.assign(find(376,2769,2857),{shape:270,w:4,d:1,frame:17});
  face(find(788,2775,2849),/Press E/);
  find(876,2795,2876).frame=1;
  leg((p,turn)=>turn.waitForGate?.y===2876);
  for(const x of [2791,2795])lower(876,x,2876);
  const door=find(270,2843,2895);
  assert.equal(door.quality,key.quality);
  face(door,/well key/);
  Object.assign(door,{shape:376,w:1,d:4,frame:13});
  leg((p,turn)=>/Defeat the Juggernaut/.test(turn.pause));
  const fallen={liveNpc:259,body:true,id:30000,x:2837,y:2901,z:0,w:3,d:4};
  base.objects.push(fallen);
  face(fallen,/Press E to search/);
  step.juggernautKey=true;
  const last=find(376,2814,2905);
  assert.equal(last.quality,61);
  face(last,/Juggernaut’s key/);
  Object.assign(last,{shape:270,w:4,d:1,frame:13});
  leg((p,turn)=>p.x===2809&&/teleport to the chapel/.test(turn.pause));
});
