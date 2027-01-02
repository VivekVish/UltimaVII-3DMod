// Run with node native/cast-test.mjs. Use a private profile and the native
// player's hidden Direct3D device, never a campaign or its saved preferences.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {resolve} from 'node:path';
import {registerModules} from './modules.mjs';
const dist=resolve(import.meta.dirname,'../dist');
registerModules(dist);
const {studio}=await import('./actor-studio.mjs');
const T=await import('./three.mjs');
const {castId}=await import('../dist/first-person/cast-identity.js');
const {useOriginalModel}=await import('../dist/first-person/model-selection.js');

// Enumerate the game's accepted slot/shape pairs without shipping a second
// copy of the game's NPC records. Prefer each original over costume aliases.
function cast(){
  const all=new Map();
  for(let npc=-1;npc<=301;npc++)for(let shape=0;shape<1024;shape++){
    const key=castId({npc,shape});
    if(!key||key.startsWith('npc-')&&Number(key.slice(4))!==npc)continue;
    assert.ok(!all.has(key),key);
    all.set(key,{npc,shape});
  }
  all.set('npc-141',{npc:141,shape:519,liberated:true});
  all.set('erethian',{npc:-1,shape:154,x:2192,y:1525});
  assert.equal(all.size,257);
  return all;
}

// Sample the posed vertices, including bone deformation. A valid local mesh can
// still disappear or explode if its weights were bound to another skeleton.
function checkPose(model,id){
  model.updateMatrixWorld(true);
  const bounds=new T.Box3(),point=new T.Vector3();
  let face=false,torso=false;
  model.traverseVisible(mesh=>{
    if(!mesh.isMesh||!mesh.layers.isEnabled(0))return;
    const portrait=mesh.userData.detailedSpeech!=null&&useOriginalModel(id);
    if(portrait||mesh.name==='Cast face')face=true;
    if(mesh.name==='Cast body'||mesh===model.children[0])torso=true;
    if(!portrait&&!mesh.name.startsWith('Cast ')&&mesh!==model.children[0])return;
    const {position}=mesh.geometry.attributes;
    assert.ok(position.count>0,id);
    for(let i=0;i<position.count;i+=Math.max(1,Math.floor(position.count/96))){
      mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
      assert.ok(point.lengthSq()<25,id+' unbound '+mesh.name);
      bounds.expandByPoint(point);
    }
  });
  assert.ok(face&&torso&&!bounds.isEmpty(),id+' missing face or body');
  assert.ok(model.userData.eyeHeight>0&&model.userData.eyeHeight<3,id+' eye height');
  return bounds;
}

function fittedSpeech(model,id,actor,shot,pose){
  const face=model.getObjectByName('Cast face'),beard=model.getObjectByName('Cast beard');
  const [jaw,,,,,spread]=face.morphTargetInfluences;
  assert.ok(jaw>0&&spread<0,id+' speaking');
  if([7,11,31,142].includes(actor.npc))
    assert.equal(jaw,.46*(actor.shape===864?.3:.6),id+' follows the filtered jaw cue');
  if(beard)assert.equal(beard.morphTargetInfluences[5],spread,id+' beard follows lips');
  assert.ok(face.geometry.morphAttributes.position[5].array.some(x=>x!==0),id+' lip shape');
  const teeth=model.getObjectByName('Cast teeth');
  const [bite,,,smile]=teeth.geometry.morphAttributes.position;
  assert.ok(!smile.array.some(x=>x!==0),id+' fixed bite when smiling');
  // The two rows dominate the mesh. The tongue retains flexible weights.
  let fixed=0,moving=0,drop=0;
  for(let i=0;i<bite.count;i++)drop=Math.min(drop,bite.getY(i));
  for(let i=0;i<bite.count;i++){
    if(bite.getY(i)===0)fixed++;
    if(bite.getY(i)===drop)moving++;
  }
  assert.ok(drop<0&&Math.min(fixed,moving)>bite.count/3,id+' rigid tooth rows');
  shot?.(model,id+'-portrait',true);
  if(actor.npc===226){
    // Blacktooth's introduction reveals one dark upper incisor between
    // lighter teeth, even after his voice has fallen silent.
    pose(0,false,0,{delivery:{jaw:0,smile:1}});
    const {position,color}=teeth.geometry.attributes;
    const dark=[],enamel=[];
    for(let i=0;i<bite.count;i++){
      if(bite.getY(i)!==0)continue;
      // Exclude the red tongue vertices fixed at the back of the mouth.
      if(color.getX(i)<.06&&color.getZ(i)>=color.getX(i))dark.push(position.getX(i));
      if(color.getX(i)>.4)enamel.push(position.getX(i));
    }
    const left=Math.min(...dark),right=Math.max(...dark);
    assert.ok(right-left>.005&&right-left<.012,'one black incisor');
    assert.ok(Math.min(...enamel)<left&&Math.max(...enamel)>right,'surrounding enamel');
    assert.ok(face.morphTargetInfluences[0]>.4,'Blacktooth holds his grin');
    for(const mesh of [face,beard])
      assert.ok(mesh.geometry.morphAttributes.position[3].array.some((x,i)=>i%3===1&&x>.007),
        mesh.name+' lifts clear of teeth');
    shot?.(model,id+'-grin',true);
  }
  assert.ok(face.geometry.morphAttributes.position[6].array.some(x=>x!==0),id+' lip contact');
  for(const [contact,jaw,spread] of [[-.78,0,-.06],[1,.12,.12],[0,0,0]]){
    pose(0,false,1,{delivery:{mouth:1,jaw,spread,contact,smile:.6}});
    assert.equal(face.morphTargetInfluences[6],contact,id+' contact and release');
    if(beard)assert.equal(beard.morphTargetInfluences[6],contact,id+' facial hair');
    if(contact)assert.ok(Math.abs(face.morphTargetInfluences[0]-jaw*(actor.shape===864?.3:.6))<1e-6,
      id+' contact during a smile');
    if(contact&&actor.npc===226)assert.equal(face.morphTargetInfluences[3],0,'grin yields to contact');
  }
}

function exercise(model,id,actor,shot){
  const data=model.userData;
  const eye=new T.Vector3(0,1.75,3);
  let seconds=0;
  function pose(frame,walking=false,voice=0,context={}){
    actor.frame=frame;
    const cue=context.delivery??{mouth:voice,jaw:.46*voice,spread:-.5*voice,smile:.6*voice,nod:.35*voice};
    for(let i=0;i<6;i++){
      seconds+=.1;
      if(id==='time-lord')data.animate(seconds,eye,voice,cue);
      else data.animate(seconds,walking,voice,frame,!!voice,
        {actor,delivery:cue,distance:2,viewer:eye,...context});
    }
    return checkPose(model,id);
  }
  const rest=pose(0);
  assert.ok(rest.min.y<.32&&rest.max.y>data.eyeHeight,id+' standing height');
  if(actor.shape===864)assert.ok(rest.max.y<1.1,id+' nursery scale');
  shot?.(model,id);
  pose(0,false,1);
  const original=useOriginalModel(id),face=model.getObjectByName('Cast face');
  if(original){
    assert.equal(face,undefined,id);
    let portrait;
    model.traverseVisible(mesh=>{if(mesh.userData.detailedSpeech!=null)portrait=mesh;});
    assert.ok(portrait.morphTargetInfluences[0]>0,id+' speaking');
    shot?.(model,id+'-portrait',true);
  }else fittedSpeech(model,id,actor,shot,pose);
  if(id==='time-lord')return;
  if(actor.npc===131){
    const locket=model.getObjectByName(original?'Gold locket':'Cast locket');
    assert.ok(locket.visible);
    actor.gaveLocket=true;
    pose(0);
    assert.equal(locket.visible,false);
  }
  if(actor.npc===142){
    const eyes=model.getObjectByName('Cast eyes');
    assert.equal(eyes.material.uniforms.fire.value,1);
    actor.acceptedRing=true;
    pose(0);
    assert.equal(eyes.material.uniforms.fire.value,0);
    shot?.(model,id+'-reunited',true);
  }
  pose(1,true);
  if(face)assert.equal(face.morphTargetInfluences[5],0,id+' releases lips in silence');
  pose(10);
  pose(12);
  const lying=pose(13);
  assert.ok(lying.max.y<rest.max.y,id+' sleeping pose');
  pose(0);
  if(actor.party){
    const mantle=model.getObjectByName('Cast cloak'),original=mantle?.geometry;
    for(const helm of [638,444,0]){
      actor.outfit[0]=helm;
      actor.outfit[9]=helm?569:0;
      pose(0,false,0,{preview:true});
      const visible=[];
      model.traverseVisible(m=>{if(m.name==='Headgear')visible.push(m);});
      assert.equal(visible.length,Number(!!helm),id+' helmet '+helm);
      const hair=model.getObjectByName('Cast hair');
      if(hair)assert.equal(hair.visible,!helm,id+' hair under helmet');
      if(mantle)assert.equal(mantle.geometry===original,!helm,id+' mantle fit');
      if(helm===638)shot?.(model,id+'-helm',true);
    }
  }
}

// Exercise the GPU only when explicitly running this standalone check.
const skip=process.env.NODE_TEST_CONTEXT?'Run node native/cast-test.mjs after native/build.ps1':false;
test('cast models load, animate and render in the DirectX player',{skip},async t=>{
  const saveDir=mkdtempSync(resolve(import.meta.dirname,'../build/dx12/test-cast-'));
  t.diagnostic('Cast frames in '+saveDir);
  const draw=await studio(t,saveDir);
  const {createPerson}=await import('../dist/first-person/people.js');
  const {createTimeLord}=await import('../dist/first-person/arch-timelord.js');
  const all=cast();
  const ids=process.env.U7_CAST_IDS?.split(',')??[...all.keys()];
  for(const id of ids){
    const a=all.get(id);
    assert.ok(a,'Unknown cast ID '+id);
    const actor={actor:1,human:1,hp:30,id:a.npc>0?a.npc:1000+a.shape,
      x:0,y:0,z:0,frame:0,party:a.npc>0&&a.npc<=10,outfit:[],...a};
    const model=id==='time-lord'?createTimeLord({x:0,y:0,z:0},{x:0,y:2}):createPerson(actor);
    try{
      const original=useOriginalModel(id);
      assert.equal(await model.userData.castReady,original?undefined:true,id+' assets');
      assert.equal(model.userData.castId,original?undefined:id);
      const capture=process.env.U7_CAST_IDS||actor.party||actor.shape===864||
        [299,317,519].includes(actor.shape)||['erethian','time-lord','shape-806','npc-291'].includes(id);
      exercise(model,id,actor,capture?draw:null);
      if(id==='npc-300'){
        // Check the first render synchronously. The living Elizabeth's
        // portrait is already resident when the new skeleton takes over.
        const face=model.getObjectByName('Cast face');
        assert.ok(face);
        model.userData.collapse(4);
        model.userData.falling(0);
        assert.equal(model.getObjectByName('Cast face')?.geometry,face.geometry);
        model.userData.falling(1);
      }
      if(actor.npc===1||actor.npc===7||actor.npc===141){
        // Swapping distance bands must restore the inexpensive figure, then
        // recover the fitted wardrobe on the same live skeleton.
        const step=(time,distance)=>model.userData.animate(time,false,0,0,false,{actor,distance});
        step(7,35);
        assert.ok(model.children[0].layers.isEnabled(0));
        assert.equal(model.getObjectByName('Cast face'),undefined);
        step(8,1);
        assert.equal(await model.userData.castReady,original?undefined:true);
        checkPose(model,id);
      }
    }finally{
      model.userData.dispose();
    }
  }
  t.diagnostic('Exercised '+ids.length+' appearances');
});
