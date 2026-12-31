import test,{after} from 'node:test';
import {mkdtempDisposableSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {setupDom} from './dom.mjs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {registerModules} from './modules.mjs';

const dist=resolve(import.meta.dirname,'../dist');
registerModules(dist);
const profile=mkdtempDisposableSync(resolve(tmpdir(),'u7-trades-'));
const ui=setupDom({dist,saveDir:profile.path,width:256,height:144});
after(async()=>{
  await ui.happyDOM.close();
  profile.remove();
});
globalThis.fetch=async url=>new Response(readFileSync(new URL(url.url??url)));
const T=await import('./three.mjs');
const {workshopHands}=await import('../dist/first-person/workshop-hands.js');
const {tradeMotion}=await import('../dist/first-person/trade-motion.js');
const {construction}=await import('../dist/first-person/arch-geometry.js');
const {clothDye}=await import('../dist/first-person/arch-textiles.js');
const {studyProp}=await import('../dist/first-person/arch-study.js');
const {clothProp}=await import('../dist/first-person/portable-cloth.js');
const vec=(...p)=>new T.Vector3(...p);
const point=({x,y,z,w=1,d=1})=>vec(x-(w-1)/2,z/2,y-(d-1)/2);
const touch=(a,b)=>assert.ok(a.distanceTo(b)<.001);

// Solve at the end of the actor's approach, with the same prop retention
// as the game. Use the real moving parts without starting the renderer.
function station(schedule,x,y,seat=false){
  const o={x,y,z:0,schedule},state={objects:[]};
  const model=new T.Group(),mem={},parts={},hidden=new Set(),floor=new Map();
  const hide=item=>{if(item?.id!=null)hidden.add(item.id);};
  function prop(key,item){
    const group=parts[key]??=typeof item==='function'?item():new T.Group();
    group.visible=true;
    group.userData.item=item;
    hide(item);
    return group;
  }
  function settle(item,group){
    assert.ok(!item.held&&!floor.has(item.id));
    floor.set(item.id,group);
    hidden.delete(item.id);
    for(const name of Object.keys(parts))if(parts[name]===group)delete parts[name];
    return true;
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
    return tradeMotion({model,mem,o,point,seat,state,time,stand,prop,hide,settle});
  }
  return {model,state,hidden,frame,parts,floor};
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

test('the palm centres leave room for fingers outside either end of the loom',()=>{
  for(const side of [-1,1]){
    const {frame}=station(19,1,side===1?3:-2);
    const loom={id:41,x:1,y:2,z:0,w:3,d:4,frame:0};
    const sample=t=>frame(t,{phase:'weave',loom});
    sample(0);
    for(let n=0;n<16;n++){
      loom.frame=n;
      const pose=sample(1+n*.2);
      const reach=hand=>side*(hand.z-point(loom).z);
      const wheel=reach(side>0?pose.right:pose.left)-1.8995;
      const beater=reach(side>0?pose.left:pose.right)-1.5385;
      assert.ok(wheel>.067&&wheel<.078);
      assert.ok(beater>.058&&beater<.073);
    }
  }
});

test('the shears close on the fold while the opposite palm holds it down',()=>{
  const {frame,parts,hidden,floor}=station(19,2,0);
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
  assert.ok(floor.get(34).position.distanceTo(carry.left)>.1);
  assert.ok(parts.cloth.position.distanceTo(carry.right)<.25);
});

test('the tailor leaves the closed shears exactly where the fingers open',()=>{
  const {frame,parts,floor,hidden}=station(19,2,0);
  const table={x:1,y:2,z:0,w:3,d:5,h:2},cloth={id:33,shape:738,held:1};
  const work={phase:'takeClothes',table,cloth,shears:{shape:698,id:34,held:1}};
  frame(0,work);
  const scissors=parts.shears;
  let last=scissors.position.clone();
  for(let i=1;i<=55;i++){
    if(i===36)work.shears={shape:698,id:34,x:0,y:0,z:2};
    if(i===51)delete work.shears;
    const pose=frame(i/30,work);
    const p=scissors.position;
    if(i<=29)assert.ok(p.distanceTo(pose.left)<.041);
    if(i<=38)assert.equal(parts.cloth.position.y,1);
    if(i>=40){
      assert.ok(parts.cloth.position.distanceTo(pose.left)<.25);
      assert.ok(parts.cloth.position.distanceTo(pose.right)<.25);
    }
    assert.ok(p.distanceTo(last)<.056);
    if(i>=36){
      assert.equal(floor.get(34),scissors);
      assert.ok(scissors.visible&&!hidden.has(34)&&!parts.shears);
      touch(last,p);
    }
    last=p.clone();
  }
  assert.ok(Math.abs(new T.Box3().setFromObject(scissors).min.y-1)<.004);
  assert.ok(scissors.children.every(blade=>Math.abs(blade.rotation.x)<1e-5));
});

test('a released tool keeps its visible location and pick box until the real item moves',t=>{
  const stage=new T.Scene(),hands=workshopHands(stage),model=new T.Group();
  t.after(hands.reset);
  const table={x:1,y:2,z:0,w:3,d:5,h:2},cloth={id:33,shape:738,frame:1,held:1};
  const shears={shape:698,frame:0,id:34,x:0,y:0,z:2,w:1,d:1,h:1};
  const work={phase:'takeClothes',table,cloth,shears};
  const o={actor:1,id:1,x:2,y:0,z:0,schedule:19,hp:10,work};
  const state={x:2,y:0,map:0,skipLift:5,revision:1,workItems:1,objects:[o,table,shears]};
  hands.survey(state);
  const targets=[];
  hands.targets(targets,()=>new T.Box3());
  function frame(time){
    hands.sample(state);
    hands.begin(time);
    model.position.copy(point(o));
    hands.perform({o,model},{move:{},distance:1},state,time,1/30,false);
    hands.end(state);
  }
  frame(0);
  const tool=stage.children.find(g=>g.userData.stockId==='shears');
  frame(1);
  const anchor=tool.position.clone();
  assert.ok(anchor.distanceTo(point(shears))>.5);
  assert.ok(targets[0].box.containsPoint(anchor));
  o.work={phase:'search'};
  frame(2);
  touch(tool.position,anchor);
  assert.ok(tool.visible&&tool.parent===stage);
  state.objects=[o,table,{...shears,x:-1}];
  frame(3);
  assert.equal(tool.parent,null);
  touch(stage.children.find(g=>g.visible).position,vec(-1,1,0));
});

test('the same dye survives tailoring, pickup and display in both garment models',()=>{
  for(const shape of [249,738]){
    const {frame,parts,floor}=station(19,2,0);
    const table={x:1,y:2,z:0,w:3,d:5,h:2},cloth={id:33,shape:851,frame:0};
    const sample=(t,cuts,item)=>frame(t,{phase:'sew',table,cuts,cloth:item,shears:{id:34,held:1}});
    sample(0,0,cloth);
    sample(.75,2,{...cloth,frame:3});
    assert.equal(parts.cloth.userData.item.frame,0);
    const finished={...cloth,shape,frame:1,x:0,y:0,z:2};
    sample(3,5,finished);
    const dye=clothDye(cloth.frame);
    assert.equal(parts.cloth.userData.item.dye,dye);
    frame(4,{phase:'takeClothes',cloth:{...finished,held:1},table});
    assert.equal(parts.cloth.userData.item.dye,dye);
    const display={phase:'display',cloth:finished,transfer:{step:2,pickup:0},counter:table};
    frame(5,display);
    frame(5.5,display);
    const stock=floor.get(cloth.id),item=stock.userData.item;
    frame(5.6,display);
    frame(6,{phase:'search'});
    assert.ok(stock.visible&&!parts.cloth);
    assert.equal(item.dye,dye);
    const b=construction();
    (shape===249?studyProp:clothProp)(b,item);
    const fabric=b.finish().find(batch=>batch.finish==='linen');
    const expected=new T.Color(dye),actual=new T.Color().fromArray(fabric.vertexData,8);
    assert.ok(actual.toArray().every((v,i)=>Math.abs(expected.toArray()[i]-v)<1e-5));
  }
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
  function upright(start){
    for(let i=0;i<=24;i++){
      const pose=frame(start+i/60,transfer);
      const flask=parts.bottle;
      const foot=flask.localToWorld(vec(0,0,0));
      assert.ok(foot.y>=1);
      touch(flask.localToWorld(vec(0,.311,0)),pose.right);
      assert.ok(Math.abs(flask.rotation.x)+Math.abs(flask.rotation.z)<1e-6);
    }
  }
  upright(.5);
  assert.ok(hidden.has(52));
  frame(.91,transfer);
  touch(parts.bottle.position,point(spot));
  frame(2,approach);
  state.objects=[];
  frame(2.5,transfer);
  touch(parts.bottle.position,point(spot));
  upright(2.5);
  frame(2.91,transfer);
  assert.ok(parts.bottle.position.distanceTo(point(spot))>.3);
  assert.equal(hidden.size,0);
});
