import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {registerModules} from './modules.mjs';

registerModules(resolve(import.meta.dirname,'../dist'));
const T=await import('./three.mjs');
const {createArms}=await import('../dist/first-person/arms.js');

// Capture the actual glove and grip transforms without needing a GPU.
function hands(weapon=599,shield=543,ranged=0){
  const camera=new T.PerspectiveCamera(58,16/9,.018,3);
  const state={combat:1,hp:30,blocks:0,weapon,shield,ranged,attackMs:0};
  let time=0,groups;
  const arms=createArms({
    clearDepth(){},
    render(scene){groups??=scene.children.filter(o=>o.isGroup);}
  },new T.Scene(),camera,false);
  function frame(change={},speed=0){
    Object.assign(state,change);
    camera.position.z-=speed/60;
    arms.render(state,time+=1/60,1/60);
    return groups;
  }
  for(let i=0;i<60;i++)frame();
  return frame;
}

test('walking hands trade reach, turn at the wrists and settle on stopping',()=>{
  const frame=hands(),[left,right]=frame();
  const rest=right.position.clone(),roll=right.rotation.z;
  const samples=Array.from({length:90},()=>{
    frame({},4);
    return {z:right.position.z-rest.z,other:left.position.z,turn:right.rotation.z-roll};
  });
  const front=samples.find(s=>s.z<-.015),back=samples.find(s=>s.z>.015);
  assert.ok(front&&back&&front.other>back.other);
  assert.ok(samples.some(s=>Math.abs(s.turn)>.03));
  for(let i=0;i<60;i++)frame();
  assert.ok(Math.abs(right.position.z-rest.z)<.001);
  assert.ok(Math.abs(right.rotation.z-roll)<.001);
  // Moving through the air should not start another walking cycle.
  for(let i=0;i<24;i++){
    frame({jump:1},4);
    assert.ok(Math.abs(right.position.z-rest.z)<.001);
  }
});

test('the shield leads the weapon into guard and absorbs a block first',()=>{
  const frame=hands();
  const positions=guard=>frame({guard}).slice(0,2).map(hand=>hand.position.x);
  const [l0,r0]=positions(0),[l1,r1]=positions(1);
  for(let i=0;i<30;i++)frame();
  const [l2,r2]=positions(1);
  assert.ok(l2>l1&&l1>l0&&r2<r1&&r1<r0);
  assert.ok((l1-l0)/(l2-l0)>(r1-r0)/(r2-r0));
  const recoil=Array.from({length:12},()=>frame({blocks:1}).slice(0,2).map(hand=>hand.position.z));
  const peak=index=>{
    const depth=recoil.map(pair=>pair[index]);
    return depth.indexOf(Math.max(...depth));
  };
  assert.ok(peak(0)<peak(1));
});

test('cuts arc higher than thrusts, meet at impact and return lower',()=>{
  function sample(weapon){
    const frame=hands(weapon,0);
    return [80,145,330].map(ms=>frame({swing:1,attackDuration:520,
      impactMs:145,attackMs:520-ms,strike:ms>=145?1:0})[1].position.clone());
  }
  const cut=sample(599),jab=sample(592);
  assert.ok(cut[0].y>jab[0].y+.01);
  assert.ok(Math.abs(cut[1].y-jab[1].y)<.001&&jab[1].z<cut[1].z);
  assert.ok(cut[2].y<jab[2].y-.01);
});

test('the bow and crossbow grips follow the walking hands',()=>{
  for(const [weapon,index] of [[597,0],[598,1]]){
    const frame=hands(weapon,0,1);
    for(let i=0;i<60;i++){
      const groups=frame({},4);
      assert.ok(groups[2].position.distanceTo(groups[index].position)<1e-6);
    }
  }
});
