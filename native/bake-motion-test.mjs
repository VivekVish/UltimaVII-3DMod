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
const {createPerson}=await import('../dist/first-person/people.js');

const flour={id:37,x:866,y:1410,z:2,w:1,d:1,h:1,shape:658,frame:0};
const table={x:868,y:1410,z:0,w:4,d:2,h:2,shape:1018};
const oven={x:878,y:1411,z:0,w:3,d:1,h:2,shape:831};
const dest={x:877,y:1411,z:1};
const baker={id:101,npc:52,shape:455,frame:0,facing:0,human:1,actor:1,schedule:18,hp:12};
function scene(t,x=866,y=1411,model=new T.Group()){
  const stage=new T.Scene(),hands=workshopHands(stage);
  t.after(hands.reset);
  const o={...baker,x,y,z:0,work:{}};
  const state={x,y,map:0,skipLift:5,revision:1,workItems:1,objects:[o,table,oven]};
  hands.survey(state);
  function frame(time,work,loose,blocked=false){
    o.work=work;
    state.objects=loose?[o,loose]:[o];
    hands.sample(state);
    hands.begin();
    model.position.set(x,0,y);
    const context={move:{travel:0},distance:1,actor:o};
    hands.perform({o,model},context,state,time,1/30,blocked);
    if(model.userData.animate){
      model.userData.animate(time+o.id%11,context.move.travel>0,0,o.frame,false,context);
      hands.pose(model,context);
      model.updateMatrixWorld(true);
    }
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
    assert.ok(Math.hypot(mid.x-base.x,mid.z-base.z)<.05);
    assert.ok(mid.y-base.y>.08&&mid.y-base.y<.1);
    assert.ok(Math.abs(pose.right.y-pose.left.y)<.001);
    if(i===9)assert.equal(base.y,1);
    if(i===30)assert.ok(base.y>1.12);
  }
});

test('the fitted baker clears the table through kneading, search and pickup',async t=>{
  const model=createPerson({...baker});
  t.after(()=>model.userData.dispose());
  assert.ok(await model.userData.castReady);
  model.rotation.y=Math.PI;
  const {frame}=scene(t,866,1411,model),body=model.getObjectByName('Cast body');
  const top=(table.z+table.h)*.5,point=new T.Vector3(),touch=new Set();
  let geometry,vertices;
  // Follow the actual forearms, wrists and fingers. The palm anchors
  // alone can clear the top while curled fingers pass through it.
  for(let i=0;i<=165;i++){
    const time=i/30;
    const phase=time<.7?'toTable':time<3.8?'knead':time<4.5?'search':'pickup';
    const step=time<4.7?0:time<4.95?1:2;
    const dough={...flour,frame:time<1.9?0:time<3.35?1:2,held:step===2};
    const transfer=phase==='pickup'?{...dough,to:flour,pickup:1,step}:undefined;
    const pose=frame(time,{phase,table,dough,transfer},dough.held?null:dough);
    assert.ok(pose?.left&&pose?.right,`${phase} lost the hands at ${time}`);
    for(const [side,index] of [['right',14],['left',16]]){
      const hand=body.skeleton.bones[index];
      assert.ok(hand?.getWorldPosition(point).distanceTo(pose[side])<.018,
        `${side} hand off target at ${time}s during ${phase}`);
    }
    if(geometry!==body.geometry){
      geometry=body.geometry;
      const {skinIndex,skinWeight}=geometry.attributes;
      vertices=[];
      for(let v=0;v<skinIndex.count;v++)for(let j=0;j<4;j++){
        const n=skinIndex.getComponent(v,j);
        if(skinWeight.getComponent(v,j)>.4&&[5,10,14,15,16,17].includes(n)){
          vertices.push([v,n===5||n===14||n===15?'right':'left']);
          break;
        }
      }
    }
    for(const [v,side] of vertices){
      body.getVertexPosition(v,point).applyMatrix4(body.matrixWorld);
      if(Math.abs(point.x-table.x+(table.w-1)*.5)>=table.w*.5||
        Math.abs(point.z-table.y+(table.d-1)*.5)>=table.d*.5)continue;
      if(point.y<top-.0001)assert.fail(`${side} hand below table at ${time}s during ${phase}: ${point.y}`);
      if(point.y<top+.1)touch.add(phase+' '+side);
    }
  }
  for(const phase of ['knead','pickup'])for(const side of ['left','right'])
    assert.ok(touch.has(phase+' '+side),`${side} hand never reached the dough during ${phase}`);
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

test('the loaded peel stays under the food and slides clear before lifting away',t=>{
  const counter={x:871,y:1409,z:0,w:4,d:2,h:2};
  const shelf={x:870,y:1409,z:2};
  for(const [phase,x,y,to,shape,index] of [
    ['load',878,1412,dest,658,2],['unload',879,1413,dest,377,6],
    ['unload',877,1412,dest,377,1],['display',869,1410,shelf,377,6],['display',870,1410,shelf,377,1]
  ]){
    const {frame,prop,ground}=scene(t,x,y);
    const item={...flour,...to,shape,frame:index},fetch=phase==='unload';
    const level=to.z*.5;
    let together=0,sliding=0;
    for(let i=-32;i<45;i++){
      const step=i<0?0:i<15?1:i<30?2:3;
      const held=fetch?step>=2:step<2;
      const batch={...item,held},transfer={...batch,to,pickup:+fetch,step};
      frame(i/60,{phase,transfer,batch,oven,counter},held?null:item);
      const board=prop('paddle');
      if(!board||i<0)continue;
      const food=prop(shape*256+index)??ground()[0];
      const {position:p}=board,q=food.position;
      const distance=Math.hypot(p.x-q.x,p.z-q.z);
      const msg=phase+' '+index+' at frame '+i;
      const bottom=new T.Box3().setFromObject(food,true).min.y;
      assert.ok(p.y>=level+.03&&bottom>=level-.001,msg);
      if(held){
        assert.ok(distance<.001&&Math.abs(bottom-p.y)<.01,msg);
        together++;
      }else{
        assert.ok(Math.hypot(q.x-to.x,q.z-to.y)<.001,msg);
        if(distance>.12&&distance<.46)sliding++;
      }
      if(distance<.6)assert.ok(bottom>=p.y,msg+' pierced the food');
    }
    assert.ok(together>10&&sliding>0,phase);
  }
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
