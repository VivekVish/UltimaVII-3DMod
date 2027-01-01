import assert from 'node:assert/strict';
import {test} from 'node:test';
import {resolve} from 'node:path';
import {registerModules} from './modules.mjs';
import * as T from '../dist/first-person/lib/three.module.min.js';
import {batchGeometry,construction} from '../dist/first-person/arch-geometry.js';
import {denHouse} from '../dist/first-person/arch-den-house.js';
import {tableAction} from '../dist/first-person/den-games.js';
import {denMotion} from '../dist/first-person/den-motion.js';

registerModules(resolve(import.meta.dirname,'../dist'));
const {switchBox}=await import('../dist/first-person/interaction.js');

function geometryFor(o,finish){
  const b=construction();
  assert.ok(denHouse(b,o,[]));
  return batchGeometry(b.finish().find(batch=>batch.finish===finish));
}

test('Triples drums line up with all three inlays and retain their own play targets',()=>{
  const reels=[1515,1516,1517].map((x,i)=>({id:i+1,x,y:1958,z:0,shape:809,frame:i*8}));
  const lever={id:4,x:1518,y:1959,z:0,shape:818};
  const brass=new T.Mesh(geometryFor(lever,'brass'));
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,.6);
  for(const [i,o] of reels.entries()){
    // Measure the circular rims. Numerals project beyond the ivory.
    const drum=geometryFor(o,'brass');
    drum.computeBoundingBox();
    const {x,z}=drum.boundingBox.getCenter(new T.Vector3());
    assert.ok(Math.abs(x-(1516.5+(i-1)*2/3))<.001);
    assert.equal(z,1958);
    ray.ray.origin.set(x,1,1959);
    assert.ok(ray.intersectObject(brass).length,'gold inlay under reel '+o.id);
    ray.ray.origin.z=z;
    const hits=reels.filter(r=>ray.ray.intersectsBox(switchBox(r)));
    assert.deepEqual(hits,[o]);
    assert.equal(tableAction(hits[0],ray.ray,reels).id,o.id);
    const face=geometryFor(o,'polished');
    face.computeBoundingBox();
    assert.ok(switchBox(o).containsBox(face.boundingBox),'the target includes the raised numeral');
    face.dispose();
    drum.dispose();
  }
  assert.equal(tableAction(lever,null,reels).id,reels[2].id);
  brass.geometry.dispose();
});

test('Triples lettering sits on the wager rows, including the four split bets',()=>{
  const board={x:1530,y:1960,z:0,shape:814};
  const marks=geometryFor(board,'polished'),p=marks.attributes.position;
  const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0));
  for(const x of [1525,1526,1527,1528,1529])for(const y of [1958,1959,1960]){
    ray.origin.set(x,2,y);
    const action=tableAction(board,ray,[]);
    const bounds=new T.Box3();
    for(let i=0;i<p.count;i++)if(p.getY(i)>1&&Math.round(p.getX(i))===x&&Math.round(p.getZ(i))===y)
      bounds.expandByPoint(new T.Vector3().fromBufferAttribute(p,i));
    if(y===1959&&(x===1525||x===1529)){
      assert.ok(bounds.isEmpty());
      assert.equal(action.kind,'hint');
    }else{
      assert.equal(action.kind,'stake');
      assert.ok(Math.abs(bounds.getCenter(new T.Vector3()).z-action.y)<.01,action.label);
    }
  }
  marks.dispose();
});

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
