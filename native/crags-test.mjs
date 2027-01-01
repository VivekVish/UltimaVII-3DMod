// Check the shared cliff mesh without a device, campaign or installed map.
import {test,mock,after} from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {registerModules} from './modules.mjs';

registerModules(resolve(import.meta.dirname,'../dist'));
const T=await import('./three.mjs');
const textures=mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
after(()=>textures.mock.restore());
const {buildCrags,distantCrags}=await import('../dist/first-person/crags.js');
const {buildGround}=await import('../dist/first-person/terrain.js');

function mountain(x,y,shape,w=4,d=4,z=0){
  return {name:'mountain',x,y,shape,w,d,z,h:z?1:5};
}
function outside(rocks,compact){
  const {x,y}=rocks[0];
  return buildCrags(rocks,compact,rocks,{x,y,map:0,dungeon:false},()=>false);
}

test('Only blank ground inside the rock gets stone and the shoreline stays one tile deep',()=>{
  const radius=5,side=2*radius+1,cells=new Uint16Array(side*side).fill(12);
  const centre=radius*side+radius;
  const rock={...mountain(1000,1700,195),solid:true};
  cells[centre]=rock.shape;
  cells[centre-2]=21; // An existing floor remains intact.
  cells[centre+1]=0x8008;
  const ground=buildGround({x:rock.x,y:rock.y,map:0,radius,cells,objects:[rock]},false);
  const counts={};
  for(const mesh of ground.children)if(mesh.isInstancedMesh){
    counts[mesh.material.customProgramCacheKey()]=mesh.count;
    mesh.dispose();
  }
  assert.deepEqual(counts,{rock:14,water:2,floor:1,void:side*side-17});
});

test('A distant peak uses neighbouring rocks across the block edge without drawing them twice',()=>{
  const peak=mountain(1216,1408,180,8,8,5),west=mountain(1208,1408,183,8,8,5);
  const left=distantCrags([west],null,[west,peak]);
  const right=distantCrags([peak],null,[west,peak]);
  const live=outside([west,peak],true).geometry;
  assert.deepEqual([...left.attributes.position.array,...right.attributes.position.array],
    [...live.attributes.position.array]);
  left.dispose();
  right.dispose();
  live.dispose();
});

for(const compact of [false,true]){
  const mode=compact?'compact':'detailed';
  test(`The south doors in the Guardian's hall stay visible under the mountain roof (${mode})`,()=>{
    const rocks=[];
    for(const x of [2615,2623])for(const [y,shape] of [[2815,180],[2823,969],[2831,969],[2839,983],[2847,983]])
      rocks.push(mountain(x,y,shape,8,8,5));
    const roof=outside(rocks,compact);
    const passage=new T.Box3(new T.Vector3(2611.5,0,2807.5),new T.Vector3(2619.5,2.2,2843.5));
    const g=roof.geometry,tri=new T.Triangle();
    for(let i=0;i<g.index.count;i+=3){
      tri.setFromAttributeAndIndices(g.attributes.position,g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2));
      assert.ok(!passage.intersectsTriangle(tri),'rock in the doorway');
    }
    for(let x=2612;x<=2619;x++)for(let y=2810;y<2844;y+=8){
      const ray=new T.Raycaster(new T.Vector3(x,0,y),new T.Vector3(0,1,0),2.2,2.7);
      assert.ok(ray.intersectObject(roof).length,'missing ceiling above tile '+[x,y]);
    }
    g.dispose();
  });

  test(`Exposed faces and loose boulders stay on their mountain tiles (${mode})`,()=>{
    for(const o of [mountain(1879,507,195),mountain(615,1047,195),
        mountain(1011,1111,197,2,4),mountain(1011,1111,197,4,2),mountain(1055,967,969,8,8,5)]){
      const geometry=outside([o],compact).geometry;
      geometry.computeBoundingBox();
      const {min,max}=geometry.boundingBox;
      assert.ok(min.x>=o.x-o.w+.5&&max.x<=o.x+.5&&min.z>=o.y-o.d+.5&&max.z<=o.y+.5,
        `shape ${o.shape} at ${o.x},${o.y} extends beyond ${o.w}×${o.d}`);
      assert.ok(min.y<0&&max.y>2.5);
      geometry.dispose();
    }
  });

  test(`Ridges overlap across solid joins and leave the inside corner clear (${mode})`,()=>{
    const rocks=[mountain(1879,507,195),mountain(1883,507,395),mountain(1879,511,396)];
    const geometry=outside(rocks,compact).geometry;
    const p=geometry.attributes.position,index=geometry.index.array;
    let overlap=false;
    for(let i=0;i<index.length;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2];
      const right=Math.max(p.getX(a),p.getX(b),p.getX(c));
      const bottom=Math.max(p.getZ(a),p.getZ(b),p.getZ(c));
      if(right>1879.5&&Math.min(p.getX(a),p.getX(b),p.getX(c))<1879.5)overlap=true;
      assert.ok(right<=1879.5||bottom<=507.5,'triangle cuts across a walkable corner');
    }
    assert.ok(overlap,'adjacent rocks should still meet');
    geometry.dispose();
  });

  test(`The paths beside Despise and across cave mouths stay open (${mode})`,()=>{
    const despise=outside([mountain(615,1047,195),mountain(634,1040,931,4,1,5),
      mountain(629,1043,197,2,4),mountain(635,1043,197,2,4),mountain(639,1039,183,8,8,5)],compact);
    const east=outside([mountain(1792,345,959,1,4,5),mountain(1791,343,180,8,8,5)],compact);
    const hall=outside([mountain(810,668,931,4,1,5)],compact);
    function walk(mesh,x,z,dx,dz){
      for(const h of [.65,1.72,2.1]){
        const ray=new T.Raycaster(new T.Vector3(x,h,z),new T.Vector3(dx,0,dz).normalize(),0,Math.hypot(dx,dz));
        assert.equal(ray.intersectObject(mesh).length,0,`rock on walk from ${x},${z} at height ${h}`);
      }
    }
    walk(despise,616,1045,0,5);
    walk(despise,618,1044,21,0);
    walk(east,1796,339,0,9);
    walk(hall,805,665,5,0);
    for(let i=0;i<4;i++){
      walk(despise,630+i,1044,0,-4);
      walk(east,1796,342+i,-4,0);
    }
    for(const mesh of [despise,east,hall])mesh.geometry.dispose();
  });
}
