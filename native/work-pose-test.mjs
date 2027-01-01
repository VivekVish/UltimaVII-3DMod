import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {registerModules} from './modules.mjs';
import {setupDom} from './dom.mjs';

const dist=resolve(import.meta.dirname,'../dist'),saveDir=mkdtempSync(join(tmpdir(),'work-pose-'));
registerModules(dist);
const T=await import('./three.mjs');
setupDom({dist,saveDir,width:480,height:480});
globalThis.fetch=window.fetch=async url=>new Response(readFileSync(url));
after(async()=>{
  await window.happyDOM.close();
  rmSync(saveDir,{recursive:true,force:true});
});
const {createPerson}=await import('../dist/first-person/people.js');
const {workPose}=await import('../dist/first-person/work-pose.js');

async function worker(t,npc,shape,fitted=true){
  const actor={npc,id:npc,shape,actor:1,human:1,frame:0,x:0,y:0,z:0,hp:17};
  const model=createPerson(actor),data=model.userData;
  t.after(()=>data.dispose());
  if(fitted)assert.ok(await data.castReady);
  else assert.equal(data.castReady,undefined);
  model.position.set(71,.5,162);
  model.rotation.y=1.7;
  const skin=model.children[0],body=model.getObjectByName('Cast body');
  const at=(x,y,z)=>model.localToWorld(new T.Vector3(x,y,z));
  let seconds=0;
  function frame(work,walking=!!work?.walking){
    data.animate(seconds+=.05,walking,0,work?.seated?10:0,false,{actor,distance:1,work});
    if(work)workPose(model,work);
    model.updateMatrixWorld(true);
  }
  frame();
  return {model,body,skin,at,frame,bones:skin.skeleton.bones};
}

// Check both the joint and the actual fitted skin. A correct IK solution
// can still leave a visible gap if a morph drags a hand back to the skirt.
function contact(body,hand,index){
  const wrist=body.skeleton.bones[index];
  assert.ok(wrist.getWorldPosition(new T.Vector3()).distanceTo(hand)<.001);
  const {position,skinIndex,skinWeight}=body.geometry.attributes;
  const centre=new T.Vector3(),point=new T.Vector3();
  let count=0;
  for(let i=0;i<position.count;i++){
    if(skinIndex.getY(i)!==index||skinWeight.getY(i)<.7)continue;
    centre.add(body.getVertexPosition(i,point).applyMatrix4(body.matrixWorld));
    count++;
  }
  assert.ok(count>30);
  assert.ok(centre.divideScalar(count).distanceTo(hand)<.028);
}

test('fitted palms follow the work surface, drop to the floor and release cleanly',async t=>{
  for(const [npc,shape] of [[52,455],[22,452],[74,445],[178,471]]){
    const {skin,body,bones,at,frame}=await worker(t,npc,shape);
    const {geometry,skeleton}=body;
    const indices=geometry.attributes.skinIndex.array.slice();
    const hinges=bones.map(b=>b.position.clone());
    for(const [y,press] of [[1.05,1],[.125,0]]){
      const left={...at(.2,y,.55),press,grip:1-press};
      const right={...at(-.2,y,.55),press,grip:1-press};
      frame({left,right,look:at(0,y,.55)});
      contact(body,right,14);
      contact(body,left,16);
      assert.ok(press?bones[1].rotation.x<.75:skin.morphTargetInfluences[0]>.95);
      const fingers=body.skeleton.bones[17];
      assert.ok(press?fingers.rotation.z>0:fingers.rotation.z<-.7);
    }
    frame();
    assert.equal(body.geometry,geometry);
    assert.equal(body.skeleton,skeleton);
    assert.deepEqual(geometry.attributes.skinIndex.array,indices);
    for(const i of [4,5,9,10]){
      assert.ok(bones[i].position.equals(hinges[i]));
      assert.equal(bones[i].rotation.y,0);
    }
  }
});

// Carlyn keeps her original sleeves. The palms are part of each forearm
// mesh, so measure the skin directly instead of looking for a wrist bone.
function originalPalm(skin,hand,index){
  const {position,skinIndex,skinWeight}=skin.geometry.attributes;
  const centre=new T.Vector3(),point=new T.Vector3();
  let count=0;
  for(let i=0;i<position.count;i++){
    if(skinIndex.getZ(i)!==index||skinWeight.getZ(i)<.75||position.getY(i)>.07)continue;
    centre.add(skin.getVertexPosition(i,point).applyMatrix4(skin.matrixWorld));
    count++;
  }
  assert.ok(count>30);
  assert.ok(centre.divideScalar(count).distanceTo(hand)<.028);
}

for(const [npc,shape,fitted] of [[118,454,false],[22,452,true]])
test('both loom heights stay within reach through a full turn for NPC '+npc,async t=>{
  const {at,frame,bones,body,skin}=await worker(t,npc,shape,fitted);
  for(let n=0;n<32;n++){
    const a=n*Math.PI/16;
    const left=at(.304+.162*Math.sin(a),1.11,.629);
    const right=at(-.363+.142*Math.sin(a),.657+.142*Math.cos(a),.284);
    frame({left,right,look:at(0,1,1),twist:.067*Math.cos(a)});
    assert.ok(bones[1].rotation.x<.9,'shoulders above the loom');
    if(fitted){
      contact(body,left,16);
      contact(body,right,14);
    }else{
      originalPalm(skin,left,10);
      originalPalm(skin,right,5);
    }
  }
});

test('the spindle follows a seated hand and a carried load leaves the gait intact',async t=>{
  const {at,frame,body}=await worker(t,22,452);
  const left=at(.16,.91,.37),right=at(-.09,.85,.58);
  for(let n=0;n<15;n++)frame({left,right,seated:true});
  contact(body,left,16);
  contact(body,right,14);
  const moving=await worker(t,52,455),reference=await worker(t,52,455);
  for(let n=0;n<20;n++){
    const right=moving.at(-.21,1.08,.37);
    moving.frame({right,walking:true});
    reference.frame(undefined,true);
    contact(moving.body,right,14);
    for(const i of [0,6,7,8,11,12,13]){
      assert.ok(moving.bones[i].position.equals(reference.bones[i].position));
      assert.ok(moving.bones[i].quaternion.equals(reference.bones[i].quaternion));
    }
  }
});

test('armoured workers free their sleeves, then recover the original outfit',async t=>{
  const {at,frame,body,skin}=await worker(t,121,462);
  const left=at(.2,1.05,.48),right=at(-.2,1.05,.48);
  frame({left,right});
  assert.equal(body.visible,false);
  assert.ok(Number.isFinite(skin.geometry.drawRange.count));
  frame();
  assert.equal(body.visible,true);
  assert.equal(skin.geometry.drawRange.count,Infinity);
});
