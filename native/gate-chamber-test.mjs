import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installedCaves} from './cave-world.mjs';
import {follow,followSurface,gap} from './gate-walk.mjs';
import {createCaveGuide} from '../dist/first-person/cave-guide.js';
import {chamberPassage,mountedPrism} from '../dist/first-person/gate-chamber.js';

const landing={x:2600,y:2605,z:0,map:0};
const quest={blackGate:true,threshold:true,prisms:[true,true,true]};
function guidance(at,step=quest){
  const current={...step};
  chamberPassage(current,at);
  return current;
}

test('The final landing waits for the confrontation and combat before approaching sockets',()=>{
  const batlin={...landing,actor:true,shape:403};
  const hook={...landing,actor:true,hostile:true,npc:291,shape:506,hp:30};
  const before=guidance({...landing,y:2617,actors:[batlin]},{threshold:false});
  assert.deepEqual([before.point.x,before.point.y],[2600,2607]);
  for(const [actors,message] of [[[batlin],/Confront/],[[batlin,hook],/Defeat Hook/],
    [[{...hook,asleep:true,hp:0}],/still alive/]]){
    const step=guidance({...landing,actors});
    assert.match(step.localHint,message);
    assert.equal(step.point,undefined);
  }
});

test('The Black Gate walk reaches all three pedestals from outside the barrier and leaves the ending unmarked',async t=>{
  const world=installedCaves(t);if(!world)return;
  const base=world.region(2600,2600,85),objects=base.objects;
  const step={...quest,prisms:[...quest.prisms]};
  let at=landing;
  for(const frame of [1,0,2]){
    const socket=objects.find(o=>o.shape===577&&o.frame===frame);
    assert.ok(socket);
    at=await followSurface(base,at,{step,
      done:(p,turn)=>p.z===0&&gap(p,socket)===2&&turn.focus?.id===socket.id});
    assert.match(guidance({...at,objects},step).localHint,/Press E/);
    objects.push({...socket,shape:981,id:10000+frame,z:3,h:1,movable:true});
    assert.equal(mountedPrism(objects,frame),true);
    step.prisms[frame]=false;
  }
  const waiting=guidance({...at,objects},step);
  assert.match(waiting.localHint,/barrier/);
  assert.equal(waiting.point,undefined);
  for(const wand of [true,false]){
    const end=guidance({...at,objects:objects.filter(o=>o.shape!==168)},{...step,wand,advice:true});
    assert.match(end.localHint,wand?/Wand/:/Decide/);
    assert.equal(end.point,undefined);
    assert.equal(end.approach,undefined);
    assert.equal(end.caveTurn,undefined);
  }
});

test('A cave chart still leads around the shield from the far corner of the chamber',t=>{
  const world=installedCaves(t);if(!world)return;
  const base=world.region(2600,2600,85),guide=createCaveGuide(world.read,world.fs);
  const socket=base.objects.find(o=>o.shape===577&&o.frame===2);
  follow(base,{x:2585,y:2585},{step:{...quest,prisms:[false,false,true]},
    done:(at,turn)=>gap(at,socket)===2&&turn.focus?.id===socket.id},guide);
});

test('A dropped prism is collected before fitting it and a missing prism does not hide available work',async t=>{
  const world=installedCaves(t);if(!world)return;
  const base=world.region(2600,2600,85),objects=base.objects;
  const step={...quest,prisms:[true,false,true]};
  const loose={shape:981,id:10000,frame:1,x:2592,y:2604,z:0,w:1,d:1,h:1,movable:true};
  objects.push(loose);
  assert.equal(mountedPrism(objects,1),false);
  const at=await followSurface(base,landing,{step,
    done:(p,turn)=>gap(p,loose)<=2&&turn.focus?.id===loose.id});
  assert.match(guidance({...at,objects},step).localHint,/Press R/);
  loose.hidden=true;
  assert.equal(guidance({...at,objects},step).approach.focus.id,objects.find(o=>o.shape===577&&o.frame===0).id);
  const missing=guidance({...at,objects},{...step,prisms:[false,false,false]});
  assert.match(missing.localHint,/missing/);
  assert.equal(missing.point,undefined);
});
