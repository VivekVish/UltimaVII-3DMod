import {after,mock,test} from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {registerModules} from './modules.mjs';
import {installedCaves} from './cave-world.mjs';

registerModules(resolve(import.meta.dirname,'../dist'));
const T=await import('./three.mjs');
const textures=mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
after(()=>textures.mock.restore());
const {buildCrags,lintel,rockMesh}=await import('../dist/first-person/crags.js');
const {cavern}=await import('../dist/first-person/cavern.js');

function compare(mesh){
  const g=mesh.geometry,actual=g.attributes.normal.array;
  g.deleteAttribute('normal');
  g.computeVertexNormals();
  assert.deepEqual(actual,g.attributes.normal.array,mesh.name);
  g.dispose();
}

test('rock normals match Three at shared edges, degenerate faces and unused vertices',()=>{
  for(const last of [4,65536]){
    const p=new Float32Array(3*(last+1));
    p.set([0,0,0, 1,0,.1, .3,2,0]);
    p.set([.3,.5,1.4],3*last);
    const mesh=rockMesh('Ridge',p,[],[],[0,1,2, 0,2,last, 1,1,last]);
    assert.equal(mesh.geometry.index.array.BYTES_PER_ELEMENT,last===4?2:4);
    compare(mesh);
  }
  compare(rockMesh('Empty',[],[],[],[]));
});

test('the Cube return cavern and cliffs preserve every vertex normal',t=>{
  const source=installedCaves(t);
  if(!source)return;
  const state={...source.region(1767,2786,52),map:0,dungeon:true,z:0};
  const rocks=state.objects.filter(o=>o.name==='mountain');
  const cliffs=rocks.filter(o=>o.z===0||lintel(o));
  const cave=cavern(state.objects,rocks,false,state);
  assert.ok(cave.mesh.geometry.index.count&&cliffs.length);
  compare(cave.mesh);
  compare(buildCrags(cliffs,false,state.objects,state));
});
