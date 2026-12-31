// Synthetic fixtures only. The renderer should leave the same walking
// lanes open as the engine, from either side of each transition.
import {test,mock,after} from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {registerModules} from './modules.mjs';

registerModules(resolve(import.meta.dirname,'../dist'));
const T=await import('./three.mjs');
const textures=mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
after(()=>textures.mock.restore());
const {buildArchitecture}=await import('../dist/first-person/architecture.js');
const {falseWall}=await import('../dist/first-person/arch-deceit.js');
const {planArchitecture}=await import('../dist/first-person/arch-layout.js');
const {batchGeometry}=await import('../dist/first-person/arch-geometry.js');
const {buildCrags}=await import('../dist/first-person/crags.js');

test('The west passage dissolves in both directions and the blank backing stays invisible',()=>{
  const front={x:2615,y:972,z:0,shape:152,frame:1,name:'wall',w:4,d:1,h:5,solid:0};
  const objects=[];
  for(const x of [2615,2619]){
    for(const y of [972,975])objects.push({...front,x,y});
    objects.push({...front,x:x-1,y:973,frame:8});
  }
  const group=buildArchitecture(objects,{map:0,dungeon:true,x:2615,y:974});
  assert.equal(group.children.length,4);
  for(const part of group.children){
    assert.equal(part.name,'Deceit illusion');
    assert.ok(part.material.transparent&&!part.material.depthWrite);
    assert.equal(part.material.side,T.DoubleSide);
  }
  group.updateMatrixWorld();
  for(const dir of [-1,1])for(let x=2612;x<=2617;x++){
    const ray=new T.Raycaster(new T.Vector3(x,1.72,dir>0?971:976),new T.Vector3(0,0,dir),0,5);
    assert.deepEqual(ray.intersectObject(group).map(hit=>hit.point.z),dir>0?[972,975]:[975,972]);
  }
  for(const change of [{solid:1},{z:1},{x:2616},{y:973},{frame:8}])
    assert.equal(falseWall({...front,...change}),false);
  assert.ok(falseWall({...front,x:2703,y:919,shape:151}));
  assert.ok(falseWall({...front,x:2165,y:1647}));
  for(const part of group.children)part.geometry.dispose();
});

// Check the whole swept lane, including the gaps between tile centres.
function clear(g,x,y,right,bottom){
  const lane=new T.Box3(new T.Vector3(x-.2,.36,y-.2),new T.Vector3(right+.2,1.9,bottom+.2));
  const tri=new T.Triangle(),p=g.attributes.position;
  for(let i=0;i<g.index.count;i+=3){
    tri.a.fromBufferAttribute(p,g.index.getX(i));
    tri.b.fromBufferAttribute(p,g.index.getX(i+1));
    tri.c.fromBufferAttribute(p,g.index.getX(i+2));
    if(lane.intersectsTriangle(tri))assert.fail('Scenery cuts into lane at '+[x,y]+' – '+[right,bottom]);
  }
}

function gallery(viewerX){
  const walls=[];
  for(let x=2655;x<=2719;x+=4)for(const y of [1027,1036])
    walls.push({x,y,z:0,w:4,d:1,h:5,name:'wall',shape:253,frame:0,solid:1});
  return planArchitecture(walls,{x:viewerX,y:1031,z:0,map:0,dungeon:true});
}

test('A raised brass plate marks the safe tile under each of the 17 arrow slits',()=>{
  const {batches}=gallery(2716);
  const mesh=new T.Mesh(batchGeometry(batches.find(b=>b.finish==='brass')));
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,.24);
  function raised(x,y){
    ray.ray.origin.set(x,.24,y);
    return (ray.intersectObject(mesh)[0]?.point.y??0)>.04;
  }
  // Include the distant bays where smaller details are culled.
  for(let x=2652;x<=2716;x+=4){
    assert.ok(raised(x,1028),String(x));
    assert.ok(!raised(x+1,1028));
    assert.ok(!raised(x,1028.5));
    assert.ok(!raised(x,1035));
  }
  mesh.geometry.dispose();
  mesh.material.dispose();
});

test('The arrow gallery keeps its lights and both outside lanes',()=>{
  for(const x of [2656,2690,2716]){
    const {batches,lights}=gallery(x);
    assert.equal(lights.length,9);
    for(const batch of batches){
      if(['aura','shadow'].includes(batch.finish))continue;
      const g=batchGeometry(batch);
      for(const y of [1028,1035])clear(g,2652,y,2718,y);
      g.dispose();
    }
  }
});

test('Entrance lamps sit inside the stone niches beside the passage',()=>{
  const fixtures=[{x:2713,y:1102,z:0,shape:198,w:7,d:5,h:0}];
  for(const x of [2707,2716])for(const y of [1095,1099])
    fixtures.push({x,y,z:0,w:1,d:4,h:5,name:'wall',shape:348,frame:0,solid:1});
  const {batches,lights}=planArchitecture(fixtures,{x:2711,y:1097,z:0,map:0,dungeon:true});
  assert.equal(lights.length,2);
  for(const batch of batches){
    if(['aura','shadow'].includes(batch.finish))continue;
    const g=batchGeometry(batch);
    clear(g,2708,1092,2715,1099);
    g.dispose();
  }
});

test('Both Deceit mouths widen at the threshold and leave room to turn inside',()=>{
  for(const [x,y] of [[2711,1104],[2695,944]])for(const compact of [true,false])for(const dungeon of [true,false]){
    const rocks=[
      {x:x+3,y,z:5,w:4,d:1,h:1,shape:931},
      {x:x-2,y:y+3,z:0,w:2,d:4,h:5,shape:197},
      {x:x+4,y:y+3,z:0,w:2,d:4,h:5,shape:197}
    ];
    if(!dungeon)for(const u of [x,x+8])rocks.push({x:u,y:y-1,z:5,w:8,d:8,h:1,shape:180});
    const {geometry}=buildCrags(rocks,compact,rocks,{map:0,x,y,dungeon},()=>false);
    clear(geometry,x-3,y-6,x+4,y-1);
    clear(geometry,x-1,y-1,x+2,y+4);
    clear(geometry,x-3,y+4,x+4,y+4);
    geometry.dispose();
  }
});
