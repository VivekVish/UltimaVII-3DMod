import test,{after} from 'node:test';
import {mkdtempDisposableSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {setupDom} from './dom.mjs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {registerModules} from './modules.mjs';

const dist=resolve(import.meta.dirname,'../dist');
registerModules(dist);
const profile=mkdtempDisposableSync(resolve(tmpdir(),'u7-baker-'));
const ui=setupDom({dist,saveDir:profile.path,width:256,height:144});
after(async()=>{
  await ui.happyDOM.close();
  profile.remove();
});
globalThis.fetch=async url=>new Response(readFileSync(new URL(url.url??url)));
const T=await import('./three.mjs');
const {workshopHands}=await import('../dist/first-person/workshop-hands.js');

const flour={id:37,x:866,y:1410,z:2,w:1,d:1,h:1,shape:658,frame:0};
const table={x:868,y:1410,z:0,w:4,d:2,h:2,shape:1018};
const oven={x:878,y:1411,z:0,w:3,d:1,h:2,shape:831};
const dest={x:877,y:1411,z:1};
function scene(t,x=866,y=1411){
  const stage=new T.Scene(),hands=workshopHands(stage),model=new T.Group();
  t.after(hands.reset);
  const o={x,y,z:0,actor:1,schedule:18,hp:12,id:101,work:{}};
  const state={x,y,map:0,skipLift:5,revision:1,workItems:1,objects:[o,table,oven]};
  hands.survey(state);
  function frame(time,work,loose,blocked=false){
    o.work=work;
    state.objects=loose?[o,loose]:[o];
    hands.sample(state);
    hands.begin();
    model.position.set(x,0,y);
    const context={move:{travel:0},distance:1};
    hands.perform({o,model},context,state,time,1/30,blocked);
    hands.end(state);
    return context.work;
  }
  const prop=key=>stage.children.find(g=>g.visible&&g.userData.stockId===key);
  const ground=()=>stage.children.filter(g=>g.visible&&g.userData.stockId==null);
  return {frame,ground,prop,hands,stage,model,state};
}
function centre(stream,start){
  const points=stream.children[0].geometry.attributes.position;
  const first=start?0:points.count-9,mean=new T.Vector3();
  for(let i=0;i<8;i++)mean.add(new T.Vector3().fromBufferAttribute(points,first+i));
  return stream.localToWorld(mean.multiplyScalar(1/8));
}
function bounds(prop){
  const g=prop.children[0].geometry;
  g.computeBoundingBox();
  return g.boundingBox.getSize(new T.Vector3());
}

test('one flour pile, two pours from moving rims, followed by pressure and a fold',t=>{
  const {frame,prop,ground}=scene(t);
  const work={phase:'toTable',table,dough:flour};
  const held={...flour,held:1,to:flour,step:1,pickup:0};
  for(let i=0;i<10;i++)frame((i-10)/30,{...work,dough:held,transfer:held});
  frame(0,work,flour);
  const first=frame(.222,work,flour);
  assert.ok(prop('measure').position.distanceTo(first.right)<1e-5);
  const dry=prop('flour'),mass=prop('mass');
  assert.equal(ground().length,0);
  assert.ok(centre(dry,true).distanceTo(prop('measure').localToWorld(new T.Vector3(0,.047,.294)))<.001);
  assert.ok(centre(dry,false).distanceTo(mass.position)<.1);
  work.phase='knead';
  frame(.73,work,flour);
  assert.equal(prop('flour'),undefined);
  const green=()=>mass.children[0].geometry.attributes.color.getY(0);
  const before=green();
  const second=frame(1.216,work,flour);
  assert.ok(prop('cup').position.distanceTo(second.left)<1e-5);
  const water=prop('water');
  assert.ok(centre(water,true).distanceTo(prop('cup').localToWorld(new T.Vector3(0,.094,.223)))<.001);
  const end=centre(water,false);
  assert.ok(centre(water,true).y>end.y+.18);
  assert.ok(end.distanceTo(mass.position)<.1&&green()<before);
  const wet={...flour,frame:1};
  work.dough=wet;
  frame(2.33,work,wet);
  assert.ok(!prop('cup')&&!prop('water'));
  const rest=bounds(mass),pose=frame(2.65,work,wet),pressed=bounds(mass);
  assert.ok(pressed.y<rest.y&&pressed.z>rest.z);
  for(const hand of [pose.left,pose.right]){
    assert.equal(hand.press,1);
    assert.ok(mass.position.distanceTo(hand)<.23);
  }
  frame(2.82,work,wet);
  assert.ok(bounds(mass).y>pressed.y);
  assert.equal(ground().length,0);
});

test('palms take the edges before the dough leaves the table, then carry it level',t=>{
  const {frame,prop,ground}=scene(t);
  const flat={...flour,frame:2};
  const work={phase:'pickup',table,dough:flat};
  const transfer={...flat,pickup:1,to:flat,step:1};
  for(let i=0;i<=8;i++)frame(i/30,{...work,transfer},flat);
  const held={...transfer,held:1,step:2};
  for(let i=9;i<=30;i++){
    const pose=frame(i/30,{...work,transfer:held,dough:held});
    const base=prop(658*256+2).position;
    assert.ok(!prop('paddle'));
    assert.equal(ground().length,0);
    const mid=new T.Vector3().lerpVectors(pose.left,pose.right,.5);
    assert.ok(mid.distanceTo(base)<.065);
    assert.ok(Math.abs(pose.right.y-pose.left.y)<.001);
    if(i===9)assert.equal(base.y,1);
    if(i===30)assert.ok(base.y>1.12);
  }
});

test('the peel reaches a diagonal oven even if the actor stops several steps away',t=>{
  const {frame,prop,ground}=scene(t,879,1413);
  const cooked={...flour,...dest,shape:377,frame:2};
  const transfer={...cooked,pickup:1,to:dest,step:1};
  const w={phase:'unload',transfer,batch:cooked,oven};
  for(let i=0;i<=8;i++)frame(i/30,w,cooked);
  const tip=prop('paddle').position;
  assert.ok(Math.hypot(tip.x-dest.x,tip.z-dest.y)<.001);
  assert.ok(tip.y>.5&&tip.y<.56);
  const held={...transfer,step:2,held:1};
  for(let i=9;i<=24;i++){
    frame(i/30,{...w,transfer:held,batch:held});
    assert.ok(prop('paddle').position.distanceTo(prop(377*256+2).position)<.01);
    assert.equal(ground().length,0);
  }
  assert.ok(tip.y>1);
});

test('talk, interruptions, removal and map changes release all temporary work props',t=>{
  const {frame,ground,prop,stage,state,hands}=scene(t);
  const w={phase:'knead',table,dough:flour};
  frame(0,w,flour);
  assert.ok(prop('mass'));
  frame(.5,w,flour,true);
  assert.equal(ground().length,1);
  assert.equal(stage.children.length,1);
  const solids=[];
  hands.targets(solids,item=>item.id);
  assert.equal(solids[0].box,flour.id);
  frame(.8,{phase:'search'});
  assert.equal(stage.children.length,0);
  frame(1,w,flour);
  assert.ok(prop('mass'));
  hands.survey({...state,map:1,objects:[]});
  assert.ok(!hands.managed(flour));
  assert.equal(stage.children.length,0);
});
