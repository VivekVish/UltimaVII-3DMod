import * as T from 'three';
import {batchGeometry,construction} from './arch-geometry.js';
import {materials} from './arch-materials.js';
import {retreatProp} from './arch-retreat.js';
import {terfinProp} from './arch-terfin.js';
import {doorLeaf} from './arch-door-art.js';
import {doorMotion,leafScale} from './door-motion.js';
import {fadeMaterial} from './scenery-fade.js';

// Local +X points from the hinge to the handle. Keep the bespoke doors
// in Terfin and at the Retreat, rotating their original hardware as well.
export function leafGeometry(d,near=true){
  const b=construction(near?undefined:{x:32,y:0}),o=d.frame;
  b.origin(0,0,0,d.special&&[270,376].includes(o.shape)?Math.PI:0);
  if(d.special==='terfin')terfinProp(b,o);
  else if(d.special)retreatProp(b,o,[]);
  else {
    doorLeaf(b,o,4,o.h*.5);
    b.shade(0,0,0,5,1);
  }
  return b.finish();
}

// A survey is shared across all the visible buildings. Reuse the GPU
// buffers across movement, opening and closing, including paired panels.
export function createDoors(scene,onSwing){
  const motion=doorMotion(onSwing);
  const groups=new Map(),matrix=new T.Matrix4(),inverse=new T.Matrix4();
  const scale=new T.Vector3(leafScale,1,1);
  const ray=new T.Ray(),bounds=new T.Box3();
  function transform(d){
    const {yaw,x,z}=d.pose;
    return matrix.makeRotationY(yaw).scale(scale).setPosition(x,d.frame.z*.5,z);
  }
  function update(entry){
    const {meshes,leaves}=entry;
    for(let i=0;i<leaves.length;i++){
      transform(leaves[i]);
      for(const mesh of meshes)mesh.setMatrixAt(i,matrix);
    }
    for(const mesh of meshes){
      mesh.count=leaves.length;
      mesh.instanceMatrix.needsUpdate=true;
      mesh.computeBoundingSphere();
    }
  }
  function dispose(entry){
    for(const mesh of entry.meshes){
      scene.remove(mesh);
      mesh.dispose();
      mesh.geometry.dispose();
    }
  }
  function survey(stationary,immediate,center){
    const live=motion.survey(stationary,immediate);
    for(const entry of groups.values())entry.leaves.length=0;
    for(const d of live.values()){
      const o=d.frame;
      const near=!center||(o.x-center.x)**2+(o.y-center.y)**2<24**2;
      const style=d.special||[o.shape,o.frame&31,o.h].join('/');
      const key=near?style:style+'/far';
      if(!groups.has(key))groups.set(key,{meshes:[],leaves:[],capacity:0,near});
      groups.get(key).leaves.push(d);
    }
    for(const [key,entry] of groups){
      const {leaves}=entry;
      if(!leaves.length){dispose(entry);groups.delete(key);continue;}
      if(leaves.length>entry.capacity){
        dispose(entry);
        entry.capacity=T.MathUtils.ceilPowerOfTwo(leaves.length);
        entry.meshes=leafGeometry(leaves[0],entry.near).map(batch=>{
          const finish=fadeMaterial(materials()[batch.finish]);
          const mesh=new T.InstancedMesh(batchGeometry(batch),finish,entry.capacity);
          mesh.castShadow=mesh.receiveShadow=!finish.transparent&&!finish.isMeshBasicMaterial;
          mesh.name='Hinged door · '+batch.finish;
          mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
          scene.add(mesh);
          return mesh;
        });
      }
      update(entry);
    }
    return live;
  }
  function animate(dt,camera,yaw,instant){
    if(motion.advance(dt,camera,yaw,instant))for(const entry of groups.values())update(entry);
  }
  // Reticle intersections follow the visible leaf during the swing. The
  // engine still owns passability and the reach check for activation.
  function intersect(o,probe,hit,box){
    const d=motion.live.get(o.id);
    if(!d||d.phase===Number(d.open))return probe.intersectBox(box,hit);
    bounds.min.set(-2,-.06,-.18);
    bounds.max.set(2,d.frame.h*.5,.18);
    ray.copy(probe).applyMatrix4(inverse.copy(transform(d)).invert());
    if(!ray.intersectBox(bounds,hit))return null;
    return hit.applyMatrix4(matrix);
  }
  return {survey,animate,intersect,changed:motion.changed,
    get live(){return motion.live;},
    moving(o){const d=motion.live.get(o.id);return !!d&&d.phase!==Number(d.open);},
    clear(){survey([],true);}};
}
