import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {registerModules} from './modules.mjs';
import {setupDom} from './dom.mjs';

const dist=resolve(import.meta.dirname,'../dist');
registerModules(dist);
const T=await import('./three.mjs');
const {addCrops}=await import('../dist/first-person/arch-crops.js');
const {harvestField}=await import('../dist/first-person/harvest-motion.js');
const {tradeMotion}=await import('../dist/first-person/trade-motion.js');
const {workPose}=await import('../dist/first-person/work-pose.js');
const vec=(...xyz)=>new T.Vector3(...xyz);
const crop=Object.freeze({id:1340,x:814,y:1651,z:0,shape:423,frame:25});

function fieldTest(){
  const scene=new T.Scene(),field=harvestField(scene),mem={};
  // Nastassia wears the same dress as Camille with a fitted wrist rig.
  const actor={id:989,npc:75,shape:452,actor:1,human:1,female:1,hp:9,frame:0,
    x:812,y:1650,z:0,schedule:6};
  const tool={shape:618,held:1};
  function layer(frame=crop.frame){
    const group=new T.Group();
    addCrops(group,[[423,frame,814,0,1651,true],[423,25,810,0,1647,true]]);
    scene.add(group);
    return group;
  }
  let blade;
  function sample(model,time,phase='cut'){
    field.step(time);
    actor.work=phase==='search'?{phase,tool}:{phase,tool,crop};
    return tradeMotion({o:actor,model,mem,field,time,
      point:p=>vec(p.x,p.z*.5,p.y),
      prop:(_,build)=>blade??=build(),
      stand(p,r){
        const a=model.rotation.y=Math.atan2(p.x-actor.x,p.z-actor.y);
        model.position.set(p.x-r*Math.sin(a),0,p.z-r*Math.cos(a));
      }});
  }
  return {field,layer,actor,scene,sample,get blade(){return blade;}};
}

test('a broad two-handed swing keeps both fitted wrists on the snath down to the wheat roots',async t=>{
  const saveDir=mkdtempSync(join(tmpdir(),'harvest-pose-'));
  setupDom({dist,saveDir,width:480,height:480});
  globalThis.fetch=window.fetch=async url=>new Response(readFileSync(url));
  const {createPerson}=await import('../dist/first-person/people.js');
  const f=fieldTest(),model=createPerson(f.actor),data=model.userData;
  t.after(async()=>{
    data.dispose();
    await window.happyDOM.close();
    rmSync(saveDir,{recursive:true,force:true});
  });
  assert.ok(await data.castReady);
  const body=model.getObjectByName('Cast body');
  let nearest=Infinity,low=Infinity,high=-Infinity;
  for(let i=0;i<=84;i++){
    const time=i/60,work=f.sample(model,time,i<72?'cut':'toCrop');
    data.animate(time,false,0,0,false,{actor:f.actor,distance:1,work});
    workPose(model,work);
    model.updateMatrixWorld(true);
    for(const [index,target] of [[14,work.right],[16,work.left]]){
      const wrist=body.skeleton.bones[index].getWorldPosition(vec());
      assert.ok(wrist.distanceTo(target)<.006,'wrist detached at '+time);
      const grip=f.blade.worldToLocal(wrist);
      assert.ok(Math.hypot(grip.x,grip.z)<.004);
    }
    const hit=f.blade.localToWorld(vec(-.34,.459,-.084));
    nearest=Math.min(nearest,hit.distanceTo(vec(crop.x,.14,crop.y)));
    const side=model.worldToLocal(hit).x;
    low=Math.min(low,side);
    high=Math.max(high,side);
  }
  assert.ok(nearest<.12);
  assert.ok(high-low>1.95);
});

test('successive passes remove stalks and the refreshed field retains the real stubble',()=>{
  const {field,layer,sample,scene}=fieldTest(),model=new T.Group();
  const original=layer(),mesh=original.children[0],a=mesh.instanceMatrix.array;
  const before=a.slice(),patch=()=>scene.getObjectByName('Reaping wheat');
  function tall(){
    const p=patch().geometry.attributes.position;
    let count=0;
    for(let j=0;j<p.count;j++)if(p.getY(j)>.76)count++;
    return count;
  }
  for(let i=0;i<15;i++)sample(model,i/20);
  assert.equal(a[13],-500);
  assert.deepEqual(a.slice(16),before.slice(16),'the neighbouring crop is untouched');
  const standing=tall();
  assert.ok(standing>0);
  for(let i=15;i<25;i++)sample(model,i/20);
  assert.ok(patch().getObjectByName('Loose chaff').count>0);
  sample(model,1.4,'toCrop');
  field.survey({objects:[crop]});
  // A new architecture layer can arrive even before the next strike.
  scene.remove(original);
  const second=layer();
  sample(model,1.45);
  sample(model,2);
  const remaining=tall();
  assert.ok(remaining>0&&remaining<standing);
  for(let i=41;i<=53;i++)sample(model,i/20);
  sample(model,2.7,'search');
  field.step(3.3);
  assert.equal(tall(),0,'the last heads fall even before scenery catches up');
  field.survey({objects:[{...crop,frame:27}]});
  scene.remove(second);
  const cut=layer(27),stubble=cut.getObjectByName('Field stubble');
  field.step(3.5);
  assert.equal(stubble.instanceMatrix.array[13],0);
  field.step(9);
  assert.equal(patch(),undefined);
  assert.equal(crop.frame,25);
});

test('reset or a missing crop releases the replacement without leaving invisible wheat',()=>{
  for(const reset of [true,false]){
    const {field,layer,sample,scene}=fieldTest(),model=new T.Group();
    const matrix=layer().children[0].instanceMatrix.array,before=matrix.slice();
    sample(model,0);
    sample(model,.94);
    assert.notDeepEqual(matrix,before);
    if(reset)field.reset();
    else field.survey({objects:[]});
    assert.deepEqual(matrix,before);
    assert.equal(scene.getObjectByName('Reaping wheat'),undefined);
  }
});
