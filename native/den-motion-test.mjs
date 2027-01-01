import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from '../dist/first-person/lib/three.module.min.js';
import {batchGeometry} from '../dist/first-person/arch-geometry.js';
import {denMotion} from '../dist/first-person/den-motion.js';

const state=frame=>({x:1541,y:1967,z:0,objects:[{id:21,shape:725,x:1544,y:1970,z:0,frame}]});
function spin(frame){
  const scene=new T.Scene(),material=new T.MeshBasicMaterial();
  const games=denMotion(scene,(group,batches)=>{
    for(const batch of batches)group.add(new T.Mesh(batchGeometry(batch),material));
  });
  games.survey(state(frame));
  const wheel=scene.children[0],rotor=wheel.getObjectByName('Roulette rotor');
  function position(time){
    games.animate(time);
    return -rotor.rotation.y*16/Math.PI;
  }
  return {scene,games,wheel,rotor,position};
}

test('roulette turns clockwise between engine ticks, across frame 31 and through repeated surveys',()=>{
  const {scene,games,wheel,rotor,position}=spin(30);
  const geometry=rotor.children.map(m=>m.geometry);
  const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
  close(position(0),30);
  let last=position(.19);
  for(const [frame,start] of [[1,.2],[4,.4],[7,.6],[12,.8],[14,1.2]]){
    assert.equal(games.sample(state(frame)),false);
    close(position(start),last);
    const ticks=start<.8?12:24;
    for(let i=1;i<=ticks;i++){
      if(i===3)games.survey(state(frame));
      const current=position(start+i/60);
      assert.ok(current>last&&current-last<.35&&current<32+frame);
      last=current;
    }
  }
  close(position(2),46);
  close(position(9),46);
  assert.equal(scene.children[0],wheel);
  assert.equal(wheel.rotation.y,0);
  assert.deepEqual(wheel.position.toArray(),[1543,0,1969]);
  assert.equal(wheel.getObjectByName('Roulette rotor'),rotor);
  rotor.children.forEach((m,i)=>assert.equal(m.geometry,geometry[i]));
});

test('roulette fully disposes both assemblies and restores the saved frame on re-entry',()=>{
  const {scene,games,wheel}=spin(1);
  let meshes=0,disposed=0;
  wheel.traverse(m=>{
    if(!m.geometry)return;
    meshes++;
    m.geometry.addEventListener('dispose',()=>disposed++);
  });
  games.survey({objects:[]});
  assert.ok(meshes>1);
  assert.equal(disposed,meshes);
  assert.equal(scene.children.length,0);
  games.survey(state(24));
  games.animate(12);
  assert.equal(scene.getObjectByName('Roulette rotor').rotation.y,-24*Math.PI/16);
  games.reset();
  assert.equal(scene.children.length,0);
});
