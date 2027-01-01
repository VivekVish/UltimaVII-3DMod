// Run directly on a prepared Windows build with node native/monster-test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {resolve} from 'node:path';
import {registerModules} from './modules.mjs';

registerModules(resolve(import.meta.dirname,'../dist'));
const T=await import('./three.mjs');

// Include the named, egg and summoned forms. Don't depend on a particular
// campaign having kept one of every monster alive in the same location.
const forms=[
  [501,-1,'cyclops'],[380,107,'iskander'],[533,-1,'troll'],[861,111,'gharl'],
  [861,154,'hill-troll'],[519,141,'horance'],[354,-1,'lich'],[952,-1,'ferryman'],
  [337,-1,'ghost'],[1015,293,'golem'],[883,-1,'gargoyle'],[805,274,'forskis'],
  [274,181,'warrior'],[473,-1,'winged'],[475,-1,'worker'],[226,-1,'summoned'],
  [480,-1,'red'],[805,298,'gate'],[514,-1,'headless'],[528,-1,'skeleton'],
  [513,-1,'gremlin'],[532,-1,'harpy'],[753,261,'guardian'],[753,-1,'stone'],
  [519,-1,'shade'],[380,-1,'giant'],[274,-1,'fighter']
];

function checkGargoyle(model,shape){
  const look=shape===805?'forskis':[475,883].includes(shape)?'gargoyle-wingless':
    shape===473?'gargoyle':'gargoyle-warrior';
  assert.equal(model.userData.monsterId,look);
  assert.equal(model.getObjectsByProperty('name','Monster eyes').length,2);
  // At the midpoint between eye and mouth the profile stays flat.
  // Both dark slits must sit behind the skin on the midline.
  const {position:p,color}=model.getObjectByName('Monster face').geometry.attributes;
  const pits=[Infinity,Infinity];
  let center=0;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    if(Math.abs(p.getY(i)-1.843)>.009||Math.abs(x)>.022||z<.178)continue;
    assert.ok(z<.205,look+' protruding nose');
    if(Math.abs(x)<.004)center=Math.max(center,z);
    else if(color.getX(i)<.1){
      const k=Number(x>0);
      pits[k]=Math.min(pits[k],z);
    }
  }
  assert.ok(pits.every(z=>center-z>.006),look+' paired nasal slits');
}

function checkSkull(model,pose,head,chin){
  const skull=model.getObjectByName('Monster skull'),jaw=model.getObjectByName('Monster mandible');
  assert.equal(model.getObjectByName('Monster face'),undefined);
  assert.equal(skull.geometry.attributes.skinIndex.getX(0),head);
  assert.equal(jaw.geometry.attributes.skinIndex.getX(0),chin);
  const hinge=jaw.skeleton.bones[chin],pivot=hinge.position.clone();
  pose(.23,3,{delivery:{jaw:0}});
  const closed=hinge.rotation.x;
  pose(.23,3,{delivery:{jaw:1}});
  assert.ok(hinge.rotation.x>closed+.15);
  assert.deepEqual(hinge.position,pivot);
  assert.ok(model.getObjectByName('Monster sparks').visible);
}

async function checkFerryman(model,pose,draw){
  const skull=model.getObjectByName('Monster skull'),jaw=model.getObjectByName('Monster mandible');
  checkSkull(model,pose,2,3);
  assert.ok(model.getObjectByName('Monster robe'));
  const limbs=model.getObjectByName('Monster bones').geometry.attributes.skinIndex;
  const joints=new Set(Array.from({length:limbs.count},(_,i)=>limbs.getX(i)));
  for(const joint of [6,9,12,15])assert.ok(joints.has(joint),'Ferryman hands and feet');

  // The scripted crossing has its own prop, pose and dialogue controller.
  const {buildFerryman}=await import('../dist/first-person/ferryman.js');
  const {addGeometry}=await import('../dist/first-person/architecture.js');
  const guide={x:.5,y:.5,z:0};
  const cancelled=buildFerryman(guide,addGeometry);
  cancelled.root.userData.dispose();
  assert.equal(await cancelled.ready,false);
  const boat=buildFerryman(guide,addGeometry);
  try{
    assert.ok(await boat.ready);
    const {root,update}=boat,chin=root.getObjectByName('Jaw');
    assert.equal(root.getObjectByName('Ferryman skull').geometry.index.count,skull.geometry.index.count);
    assert.equal(chin.getObjectByName('Ferryman mandible').geometry.index.count,jaw.geometry.index.count);
    assert.ok(root.getObjectByName('Ferryman sparks'));
    const line={active:true,face:285,lineId:1,line:'Pay my price'};
    update(1,.12,line,0,2,false,{jaw:0});
    const palm=root.getObjectByName('Toll hand'),rest=palm.rotation.x;
    assert.equal(chin.rotation.x,0);
    update(1.12,.12,line,0,2,false,{jaw:1});
    assert.ok(chin.rotation.x>.15&&palm.rotation.x<rest);
    draw(root,'ferryman-toll',false,2.8);
    root.userData.eyeHeight=1.882;
    draw(root,'ferryman-deck',true);
  }finally{boat.root.userData.dispose();}
}

const original=new Set([337,513,533,1015]);

function checkPose(model,name,shape,base){
  const bounds=new T.Box3(),p=new T.Vector3();
  model.updateMatrixWorld(true);
  if(original.has(shape)){
    const skin=model.children[0],face=skin.userData.cowl??skin;
    assert.equal(model.userData.monsterId,undefined,name);
    assert.equal('monsterReady' in model.userData,false,name+' requested a fit');
    assert.equal(model.getObjectByName('Monster face'),undefined,name);
    assert.equal(skin.geometry,base,name+' original body');
    assert.ok(face.layers.isEnabled(0)&&face.geometry.drawRange.count===Infinity,name+' original face');
  }
  let points=0;
  model.traverseVisible(m=>{
    if(!m.isMesh||!m.layers.isEnabled(0))return;
    if(original.has(shape)){
      // The ghost's mist uses vertex Z for a particle index, not depth.
      if(m.geometry!==base&&m!==model.children[0].userData.cowl)return;
    }else if(!m.name.startsWith('Monster ')&&m.name!=='Headless'&&!(shape===528&&m.geometry!==base))return;
    const {position,normal,skinWeight,skinIndex}=m.geometry.attributes;
    for(let i=0;i<position.count;i++){
      if(m.isSkinnedMesh){
        // A zero normal in the fitted skin can spread black pixels through the glow pass.
        assert.ok(Math.abs(p.fromBufferAttribute(normal,i).lengthSq()-1)<.03,name+' '+m.name+' normal '+i);
        const w=skinWeight.array,j=skinIndex.array,k=4*i;
        assert.ok(Math.abs(w[k]+w[k+1]+w[k+2]+w[k+3]-1)<.01,name+' weights');
        assert.ok(Math.max(j[k],j[k+1],j[k+2],j[k+3])<m.skeleton.bones.length,name+' joints');
      }
      if(i%9===0){
        m.getVertexPosition(i,p).applyMatrix4(m.matrixWorld);
        assert.ok(p.lengthSq()<25,name+' invalid pose');
        bounds.expandByPoint(p);
        points++;
      }
    }
  });
  assert.ok(points>350,name+' missing detail');
  assert.ok(Number.isFinite(model.userData.eyeHeight),name+' missing eye height');
  return bounds;
}

const skip=process.env.NODE_TEST_CONTEXT?'Run node native/monster-test.mjs after native/build.ps1':false;
test('selected humanoids animate, render, switch distance and release in DirectX',{skip},async t=>{
  const dir=mkdtempSync(resolve(import.meta.dirname,'../build/dx12/test-monsters-'));
  t.diagnostic('Creature frames in '+dir);
  const {studio}=await import('./actor-studio.mjs');
  const draw=await studio(t,dir);
  const {createPerson}=await import('../dist/first-person/people.js');
  const {fallenBody}=await import('../dist/first-person/arch-body.js');
  for(const [shape,npc,name] of forms){
    const actor={actor:1,id:npc>0?npc:1000+shape,hp:30,shape,npc,frame:0,x:0,y:0,z:0};
    const model=createPerson(actor),data=model.userData,base=model.children[0].geometry;
    const pose=(time,range,ctx={},frame=0,voice=0)=>{
      data.animate(time,frame===1,voice,frame,false,{actor,distance:range,...ctx});
    };
    try{
      pose(.01,3);
      if(!original.has(shape)){
        assert.equal(await data.monsterReady,true,name);
        assert.ok(data.monsterId,name+' dialogue appearance');
      }
      pose(.23,3);
      const bounds=checkPose(model,name,shape,base);
      const height=Math.max(data.eyeHeight+.4,bounds.max.y+.1);
      draw(model,name,false,height);
      draw(model,name+'-head',true);
      if(shape===952)await checkFerryman(model,pose,draw);
      if(name==='lich'||name==='shade'){
        assert.equal(data.monsterId,'lich');
        checkSkull(model,pose,3,5);
        draw(model,name+'-speaking',true);
      }
      if([226,274,473,475,480,805,883].includes(shape))checkGargoyle(model,shape);
      if(shape===501||shape===380){
        assert.equal(model.getObjectsByProperty('name','Monster eye').length,1);
        assert.equal(model.getObjectByName('Monster eyes'),undefined);
        pose(.29,3,{delivery:{blink:1}});
        assert.equal(model.getObjectByName('Monster face').morphTargetInfluences[2],1);
        draw(model,name+'-blink',true);
      }
      pose(.31,3,{},1);
      pose(.44,3,{battle:{thrust:.89,flinch:.18},delivery:{jaw:.8,spread:.27}},6,1);
      checkPose(model,name,shape,base);
      if([380,501,861,805].includes(shape))
        assert.ok(model.getObjectByName('Monster face').morphTargetInfluences[0]>.5,name+' jaw');
      if(shape===1015)assert.ok(model.children[0].skeleton.bones[3].rotation.x>.09,name+' jaw');
      if(name==='horance'){
        assert.equal(data.monsterId,'horance');
        assert.equal(model.getObjectByName('Monster skull'),undefined);
        assert.equal(model.getObjectsByProperty('name','Monster eyes').length,2);
        assert.ok(model.getObjectByName('Monster hood'));
        assert.ok(model.getObjectByName('Monster cloak'));
        const face=model.getObjectByName('Monster face');
        const beard=model.getObjectByName('Monster beard');
        assert.ok(face.morphTargetInfluences[0]>.5);
        assert.deepEqual(beard.morphTargetInfluences,face.morphTargetInfluences);
        assert.ok(beard.geometry.morphAttributes.position[0].array.some(d=>Math.abs(d)>.005));
        draw(model,name+'-speaking',true);
      }
      if(shape===533)assert.equal(model.getObjectByName('Monster body'),undefined,name+' original torso');
      model.rotation.y=.65;
      draw(model,name+'-strike',false,height);
      pose(1,36);
      assert.equal(model.getObjectByName('Monster face'),undefined,name+' distant face');
      assert.equal(model.getObjectByName('Headless'),undefined,name+' distant body');
      assert.equal(model.children[0].geometry,base,name+' distant geometry');
      if(shape===952){
        assert.equal(model.getObjectByName('Monster skull'),undefined);
        assert.equal(model.getObjectByName('Monster robe'),undefined);
        assert.ok(model.children[0].layers.isEnabled(0));
        draw(model,name+'-distant',false,height);
      }
      if(shape===354||shape===519){
        assert.equal(model.getObjectByName('Monster skull'),undefined);
        assert.equal(model.getObjectByName('Monster hood'),undefined);
        assert.equal(model.getObjectByName('Monster beard'),undefined);
        draw(model,name+'-distant',false,height);
        draw(model,name+'-distant-head',true);
      }
      pose(2,36,{delivery:{jaw:.2}});
      if(!original.has(shape))assert.ok(await data.monsterReady,name+' reload');
      pose(2.1,36,{delivery:{jaw:.4}});
      checkPose(model,name,shape,base);
      pose(2.3,19);
      checkPose(model,name,shape,base);
      pose(2.5,36);
      pose(2.6,2);
      const pending=data.monsterReady;
      pose(2.7,36);
      assert.equal(await pending,original.has(shape)?undefined:false,name+' outdated load');
    }finally{data.dispose();}
  }
  t.diagnostic('Checked '+forms.length+' humanoid encounters');
  // Look down at the actual body containers, including a corpse without
  // a live actor handle and the named wizard on the same sheet.
  for(const [shape,frame,name,liveShape,liveNpc] of [
    [762,8,'lich'],[762,8,'horance',519,141],[778,4,'cyclops'],[778,5,'hill-troll',861,154],
    [762,16,'skeleton'],[762,6,'headless'],[414,1,'gargoyle'],[762,5,'harpie']
  ]){
    const figure=fallenBody({body:1,shape,frame,x:0,y:0,z:0,liveShape,liveNpc},0,0);
    try{
      assert.ok(await figure.userData.monsterReady,name+' remains');
      const stage=new T.Group(),height=shape===778?3.25:2.67;
      stage.add(figure);
      stage.rotation.x=1.19;
      stage.position.y=height/2;
      draw(stage,name+'-remains',false,height);
    }finally{figure.userData.dispose();}
  }
});
