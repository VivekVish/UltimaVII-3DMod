import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/first-person/lib/three.module.min.js';
import {shadowView} from '../dist/first-person/shadow-view.js';
import {registerModules} from '../native/modules.mjs';
import {resolve} from 'node:path';

registerModules(resolve(import.meta.dirname,'../dist'));
const {nearMirror}=await import('../dist/first-person/mirrors.js');

function fixture(){
  const camera=new T.PerspectiveCamera(65,3440/1440,.045,135);
  const sun=new T.DirectionalLight();
  Object.assign(sun.shadow.camera,{left:-22,right:22,bottom:-22,top:22,near:1,far:93});
  sun.shadow.camera.updateProjectionMatrix();
  const frustum=sun.shadow.getFrustum(),{update,restore}=shadowView(sun,camera);
  function frame(direction,mirrors=false){
    sun.position.copy(sun.target.position).addScaledVector(direction,45);
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();
    update(mirrors);
    sun.shadow.updateMatrices(sun);
    return new T.Frustum().copy(frustum);
  }
  return {camera,sun,frustum,frame,restore};
}

test('offscreen shadows reach the road with the sun behind the camera, even at low angles',()=>{
  const {camera,frustum,frame}=fixture();
  const behind=new T.Sphere(new T.Vector3(0,0,20),.2);
  const light=new T.Vector3(0,0,-1);
  const ordinary=frame(light);
  assert.ok(ordinary.intersectsSphere(behind));
  assert.ok(!frustum.intersectsSphere(behind));
  frame(light.negate());
  assert.ok(frustum.intersectsSphere(behind));
  camera.rotation.y=Math.PI;
  frame(light.negate());
  assert.ok(frustum.intersectsSphere(behind));
});

test('preserve the clamped border, the near-eye light shafts and the complete map for mirrors',()=>{
  const {sun,frustum,frame}=fixture();
  const direction=new T.Vector3(0,0,-1);
  frame(direction);
  const sphere=(x,z)=>new T.Sphere(new T.Vector3(x,0,z),.1);
  assert.ok(frustum.intersectsSphere(sphere(21.95,6)));
  assert.ok(!frustum.intersectsSphere(sphere(23,6)));
  assert.ok(frustum.intersectsSphere(sphere(0,0)));
  assert.ok(!frustum.intersectsSphere(sphere(0,6)));
  frame(direction,true);
  assert.ok(frustum.intersectsSphere(sphere(0,6)));
  frame(direction);
  assert.ok(!frustum.intersectsSphere(sphere(0,6)));
  sun.shadow.autoUpdate=false;
  frame(direction);
  assert.ok(frustum.intersectsSphere(sphere(0,6)));
});

test('Three checks the current animated bounds and the full instanced batch',()=>{
  const {frustum,frame}=fixture();
  frame(new T.Vector3(0,0,-1));
  const actor=new T.SkinnedMesh();
  actor.boundingSphere=new T.Sphere(new T.Vector3(),1);
  actor.position.z=8;
  actor.updateMatrixWorld();
  assert.ok(!frustum.intersectsObject(actor));
  actor.position.z=-2;
  actor.updateMatrixWorld();
  assert.ok(frustum.intersectsObject(actor));
  const grove=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),2);
  grove.setMatrixAt(0,new T.Matrix4().makeTranslation(0,0,8));
  grove.setMatrixAt(1,new T.Matrix4().makeTranslation(0,0,-4));
  assert.ok(frustum.intersectsObject(grove));
});

test('distant mirrors allow culling and a sudden arrival refreshes the full map once',()=>{
  const {camera,frustum,frame,restore}=fixture();
  const pane=new T.Object3D(),mirrors=[{pane}];
  pane.position.z=-45;
  const direction=new T.Vector3(0,0,-1),behind=new T.Sphere(new T.Vector3(0,0,8),1);
  frame(direction,nearMirror(mirrors,camera.position));
  assert.ok(!frustum.intersectsSphere(behind));
  assert.ok(restore());
  assert.ok(frustum.intersectsSphere(behind));
  assert.ok(!restore());
  pane.position.z=-21;
  frame(direction,nearMirror(mirrors,camera.position));
  assert.ok(frustum.intersectsSphere(behind));
  assert.ok(!restore());
});

test('keep casters along rays from visible receivers during turns, zoom and high camera shots',()=>{
  const {camera,sun,frustum,frame}=fixture();
  sun.target.position.set(1069,0,2196);
  let checked=0;
  for(let j=0;j<24;j++){
    camera.position.copy(sun.target.position).add(new T.Vector3(j%5,j%3===1?12:1.6,0));
    camera.rotation.set(-.11*(j%8),j*.59,.035,'YXZ');
    camera.fov=[8,65,90][j%3];
    camera.aspect=[.7,3440/1440,16/9][j%3];
    camera.updateProjectionMatrix();
    const light=new T.Vector3(Math.cos(j),.42+Math.sin(j)**2*.7,.77).normalize();
    const ordinary=frame(light);
    for(const x of [-1,-.7,0,.5,1])for(const y of [-1,0,1]){
      const ray=new T.Vector3(x,y,.5).unproject(camera).sub(camera.position).normalize();
      for(const distance of [0,1,6,18,30,80])for(const length of [0,2,12,32]){
        const center=camera.position.clone().addScaledVector(ray,distance).addScaledVector(light,length);
        // The shadow caster can extend into the light ray even when its
        // centre lies beyond the edge of the screen.
        center.x+=.8*Math.sign(x);
        const sphere=new T.Sphere(center,.8);
        if(!ordinary.intersectsSphere(sphere))continue;
        checked++;
        assert.ok(frustum.intersectsSphere(sphere));
      }
    }
  }
  assert.ok(checked>2000);
});

test('an ultrawide camera turning among casters skips substantial shadow work',()=>{
  const {camera,frustum,frame}=fixture();
  const light=new T.Vector3(.25,1,.72).normalize();
  camera.position.y=1.6;
  let before=0,after=0;
  for(let turn=0;turn<32;turn++){
    camera.rotation.y=turn*Math.PI/16;
    const ordinary=frame(light);
    for(let x=-30;x<=30;x+=2)for(let z=-30;z<=30;z+=2){
      const sphere=new T.Sphere(new T.Vector3(x,1,z),.6);
      before+=Number(ordinary.intersectsSphere(sphere));
      after+=Number(frustum.intersectsSphere(sphere));
    }
  }
  assert.ok(after>0&&after<before*.7,`Expected fewer shadow draws, measured ${before} to ${after}`);
});
