import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {registerModules} from './modules.mjs';

registerModules(resolve(import.meta.dirname,'../dist'));
const T=await import('./three.mjs');
const {tradeMotion}=await import('../dist/first-person/trade-motion.js');
const vec=(...p)=>new T.Vector3(...p);
const point=({x,y,z,w=1,d=1})=>vec(x-(w-1)/2,z/2,y-(d-1)/2);
const touch=(a,b)=>assert.ok(a.distanceTo(b)<.001);

// Solve at the end of the actor's approach, with the same prop retention
// as the game. Use the real moving parts without starting the renderer.
function station(schedule,x,y,seat=false){
  const o={x,y,z:0,schedule},state={objects:[]};
  const model=new T.Group(),mem={},parts={},hidden=new Set();
  const hide=item=>{if(item?.id!=null)hidden.add(item.id);};
  function prop(key,item){
    const group=parts[key]??=typeof item==='function'?item():new T.Group();
    group.visible=true;
    hide(item);
    return group;
  }
  function stand(p,distance,{yaw=Math.atan2(p.x-x,p.z-y),shift=0,seated=false}={}){
    model.rotation.y=yaw;
    if(!seated)model.position.set(p.x-distance*Math.sin(yaw)+shift*Math.cos(yaw),
      0,p.z-distance*Math.cos(yaw)-shift*Math.sin(yaw));
    return 1;
  }
  function frame(time,work){
    hidden.clear();
    for(const part of Object.values(parts))part.visible=false;
    model.position.copy(point(o));
    o.work=work;
    return tradeMotion({model,mem,o,point,seat,state,time,stand,prop,hide});
  }
  return {model,state,hidden,frame,parts};
}

test('lifting wool follows the transfer back down and leaves a tuft in hand',()=>{
  const {frame,parts}=station(19,2,0);
  const bale={id:44,x:1,y:0,z:0,w:2,d:1};
  const work={phase:'wool',bale,transfer:{pickup:1,step:1}};
  frame(0,work);
  const lift={...work,bale:{...bale,x:2,held:1},transfer:{pickup:1,step:2}};
  frame(.25,lift);
  const grip=frame(.61,lift);
  assert.ok(parts.wool.position.y>.39);
  assert.ok(grip.left.y>parts.wool.position.y&&grip.right.y===grip.left.y);
  const drop={...work,transfer:{pickup:0,step:2}};
  frame(.87,drop);
  const release=frame(1.55,{phase:'wool',bale});
  touch(parts.wool.position,point(bale));
  touch(parts.tuft.position,release.left);
  assert.equal(release.right.weight,0);
});

test('spun yarn connects both palms and stays anchored to the bobbin',()=>{
  const {frame,parts}=station(19,3,0,true);
  const work={phase:'spin',wheel:{x:2,y:0,z:0,w:3,d:1}};
  frame(0,work);
  let anchor,previous;
  for(const t of [.42,.8,1.55]){
    const {left,right}=frame(t,work);
    touch(parts.tuft.position,left);
    touch(parts.draw.localToWorld(vec(0,-.5,0)),left);
    touch(parts.draw.localToWorld(vec(0,.5,0)),right);
    touch(parts.wind.localToWorld(vec(0,-.5,0)),right);
    const end=parts.wind.localToWorld(vec(0,.5,0));
    if(anchor){
      touch(anchor,end);
      assert.ok(Math.abs(previous-parts.draw.scale.y)>.045);
    }
    anchor=end;
    previous=parts.draw.scale.y;
  }
  frame(2,{phase:'search'});
  assert.ok(Object.values(parts).every(p=>!p.visible));
});

test('a rotated loom pulls the near hand with its travelling beater',()=>{
  const {frame,model}=station(19,1,3);
  const loom={id:41,x:1,y:2,z:0,w:3,d:4,frame:0};
  const sample=t=>frame(t,{phase:'weave',loom});
  sample(0);
  const start=sample(1);
  loom.frame=4;
  const end=sample(1.8);
  assert.ok(Math.abs(end.left.x-start.left.x+.162)<.001);
  assert.ok(model.worldToLocal(vec().copy(end.left)).z<.64);
  assert.ok(model.worldToLocal(vec().copy(end.right)).x<0);
  const cloth={id:43,shape:851,frame:2};
  const pickup=t=>frame(t,{phase:'takeCloth',loom,cloth});
  pickup(2);
  const pose=pickup(2.8);
  assert.ok(model.worldToLocal(vec().copy(pose.right)).z<.45);
});

test('the shears close on the fold while the opposite palm holds it down',()=>{
  const {frame,parts,hidden}=station(19,2,0);
  const table={x:1,y:2,z:0,w:3,d:5,h:2};
  const work={phase:'sew',table,cuts:1,cloth:{shape:851,id:33},shears:{shape:698,id:34,held:1}};
  frame(0,work);
  const pose=frame(.34,work);
  assert.ok(hidden.has(33)&&hidden.has(34));
  const [a,b]=parts.shears.children;
  touch(parts.shears.position,pose.left);
  assert.equal(pose.right.press,1);
  assert.ok(Math.abs(a.rotation.x-b.rotation.x)<.001);
  assert.ok(Math.abs(a.localToWorld(vec(0,0,.215)).y-parts.cloth.position.y-.13)<.025);
  frame(.65,work);
  assert.ok(Math.abs(a.rotation.x-b.rotation.x)>.32);
  const take={...work,phase:'takeClothes',cloth:{...work.cloth,shape:249,held:1}};
  frame(.7,take);
  take.shears={shape:698,id:34,x:0,y:0,z:2};
  const carry=frame(2.3,take);
  assert.ok(parts.shears.position.distanceTo(carry.left)>.1);
  assert.ok(parts.cloth.position.distanceTo(carry.right)<.25);
});

test('the scythe passes through the crop with both hands on its shaft',()=>{
  const {frame,parts}=station(6,2,0);
  const work={phase:'cut',crop:{x:0,y:0,z:0},tool:{shape:618,held:1}};
  let nearest=Infinity;
  for(let i=0;i<=60;i++){
    const pose=frame(i/60,work);
    for(const hand of [pose.left,pose.right]){
      const p=parts.scythe.worldToLocal(vec().copy(hand));
      assert.ok(Math.hypot(p.x,p.z)<.001);
    }
    const p=parts.scythe.localToWorld(vec(-.34,.454,0));
    nearest=Math.min(nearest,p.distanceTo(vec(0,.3,0)));
  }
  assert.ok(nearest<.135);
});

test('the ladle dips through the liquid inside the cauldron rim',()=>{
  const {frame,parts}=station(21,0,2);
  const cauldron={x:1,y:1,z:0,w:2,d:2,frame:1};
  frame(0,{phase:'cauldron',cauldron});
  const pose=frame(.5,{phase:'stir',cauldron});
  touch(parts.ladle.position,pose.right);
  const tip=parts.ladle.localToWorld(vec(0,-.514,.046)).sub(point(cauldron));
  assert.ok(Math.hypot(tip.x,tip.z)<.7&&tip.y<.917&&tip.y>.64);
  assert.ok(parts.ripples.children.some(wave=>wave.material.opacity>.1));
  const surface=parts.ladle.worldToLocal(parts.ripples.position.clone());
  assert.ok(Math.hypot(surface.x,surface.z)<.006);
  frame(.6,{phase:'stir',cauldron:{...cauldron,frame:0}});
  assert.ok(!parts.ripples.visible);
});

test('a bottle arrives at its engine tile and lifts again after removal',()=>{
  const {frame,state,parts,hidden}=station(21,1,0);
  const spot={x:0,y:0,z:2},bottle={shape:340,id:52,...spot};
  const approach={phase:'potion',spot},transfer={phase:'bottle',spot};
  frame(0,approach);
  state.objects=[bottle];
  frame(.5,transfer);
  const midway=frame(.7,transfer);
  assert.ok(hidden.has(52));
  touch(parts.bottle.localToWorld(vec(0,.311,0)),midway.right);
  frame(.91,transfer);
  touch(parts.bottle.position,point(spot));
  frame(2,approach);
  state.objects=[];
  frame(2.5,transfer);
  touch(parts.bottle.position,point(spot));
  frame(2.91,transfer);
  assert.ok(parts.bottle.position.distanceTo(point(spot))>.3);
  assert.equal(hidden.size,0);
});
