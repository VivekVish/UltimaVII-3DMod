import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installedCaves} from './cave-world.mjs';
import {follow} from './gate-walk.mjs';
import {createCaveGuide} from '../dist/first-person/cave-guide.js';
import {createCaveMap} from '../dist/first-person/atlas-caves.js';
import {walkingRoute} from '../dist/first-person/footpath.js';
import {guideToContact} from '../dist/first-person/journal-quests.js';

// All shutters in a circuit move together. Apply the native end shapes
// after each prompted interaction, then restart P with an empty chart.
function toggle(objects,quality){
  for(const o of objects){
    if(o.quality!==quality)continue;
    if(quality===2&&o.shape===845){
      Object.assign(o,{shape:828,frame:5,w:1,d:4});
    }else if([303,876,935,936].includes(o.shape)){
      const up=o.h===0;
      Object.assign(o,{shape:o.w===1?(up?303:936):(up?876:935),frame:up?4:0,solid:+up,h:up?5:0});
    }
  }
}
function puzzle(world){
  const base=world.region(2770,2759,110),guide=createCaveGuide(world.read,world.fs);
  const {objects}=base;
  function run(start){
    let here=start;
    const pressed=[];
    for(let i=0;i<14;i++){
      let target;
      here=follow(base,here,{step:{blackGate:true,innerKey:true},done:(at,t)=>{
        target=objects.find(o=>o.id===t.focus?.id);
        return target&&(target.shape===787||target.shape===788)&&/Press E/.test(t.pause);
      }},guide);
      pressed.push(target.quality);
      toggle(objects,target.quality);
      if(target.shape===787)return {here,pressed};
    }
    assert.fail('Switch loop from '+JSON.stringify(start)+' '+pressed);
  }
  return {base,objects,guide,run};
}
test('The partition puzzle routes to seven wall switches and the central lever, then leaves north',t=>{
  const world=installedCaves(t);if(!world)return;
  const {objects,run,base,guide}=puzzle(world);
  const door=objects.find(o=>o.x===2713&&o.y===2761&&o.door);
  Object.assign(door,{shape:270,frame:13,w:4,d:1});
  const {here,pressed}=run({x:2711,y:2759});
  assert.deepEqual(pressed,[3,5,4,6,7,6,4,2]);
  follow(base,here,{step:{blackGate:true,innerKey:true},
    done:(at,turn)=>at.y<=2733&&turn.focus?.id===objects.find(o=>o.x===2785&&o.y===2727&&o.shape===788).id},guide);
});
test('The switch puzzle recovers from alternate pulls, including a southern approach',t=>{
  const world=installedCaves(t);if(!world)return;
  for(const [x,y,changes] of [[2755,2759,[4]],[2774,2769,[4,5]],[2789,2775,[4,5,6]],
    [2773,2751,[4,5,6,7]],[2753,2757,[4,5,7]],[2767,2758,[5,7]]]){
    const {objects,run}=puzzle(world);
    for(const change of changes)toggle(objects,change);
    assert.equal(run({x,y}).pressed.at(-1),2);
  }
});

test('A moving partition can finish raised or lowered before P selects another switch',()=>{
  const wall={x:2764,y:2759,z:0,shape:303,frame:2};
  const at={x:2754,y:2756,z:0,map:0,dungeon:true,objects:[wall]};
  const step={blackGate:true};
  guideToContact({id:'black-gate',steps:[step]},()=>-1,at,'black-gate');
  assert.equal(step.caveTurn.waitForGate.settle,true);
  for(const shape of [303,936]){
    const walker=walkingRoute(null,()=>0,undefined,createCaveMap());
    walker.survey([wall]);
    assert.ok(walker.explore(at,0,0,step.caveTurn));
    assert.ok(walker.update(at,undefined,1).sliding);
    walker.survey([{...wall,shape,frame:shape===303?4:0}]);
    assert.ok(walker.update(at,undefined,2).replan);
  }
});

test('Inside the optional south cell P faces the switch from outside the poison trigger',t=>{
  const world=installedCaves(t);if(!world)return;
  const {objects,base,guide}=puzzle(world);
  toggle(objects,2);
  toggle(objects,7);
  const door=objects.find(o=>o.door&&o.x===2809&&o.y===2769);
  Object.assign(door,{shape:376,frame:5,w:1,d:4});
  const step={blackGate:true};
  const here=follow(base,{x:2807,y:2771},{step,done:(at,turn)=>
    at.x===2804&&at.y===2775&&turn.focus?.y===2775},guide);
  toggle(objects,8);
  follow(base,here,{step,done:(at,turn)=>turn.focus?.y===2856},guide);
});
