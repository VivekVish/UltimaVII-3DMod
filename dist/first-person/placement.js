import * as T from 'three';
import {planArchitecture} from './arch-layout.js';
import {batchGeometry,construction} from './arch-geometry.js';
import {museumProp} from './arch-museum.js';
import {museumLens} from './infinity.js';
import {lens,ritualLensYaw} from './museum-lens.js';
import {materials} from './arch-materials.js';
import {fallenBody} from './arch-body.js';
import {gateOccluders} from './interaction.js';
import {isDeck,isStair,stairwellRecess} from './stairs.js';

// Picking boxes intentionally shrink small props and omit most floors.
// Placement needs full tile footprints, including one-lift floors and steps.
function surfaces(objects,item) {
  const out=[];
  const recess=stairwellRecess(objects);
  for(const o of objects) {
    if(o.actor||(o.id&&o.id===item.id)||o.shape===336)continue;
    // A coin or talisman occupies a full half-metre collision cube. Aim at
    // its support instead, so an occupied near slot can't hide the far row.
    if(o.movable&&!o.container&&o.h===1)continue;
    if(o.shape===257){out.push(...gateOccluders(o));continue;}
    if(!o.solid&&!o.door&&!isDeck(o)&&!isStair(o))continue;
    if(!o.h)continue;
    const box=new T.Box3(new T.Vector3(o.x-o.w+.5,o.z*.5+recess(o),o.y-o.d+.5),
      new T.Vector3(o.x+.5,(o.z+o.h)*.5,o.y+.5));
    out.push({box,o});
  }
  return out;
}

// A faint wash and four bright corners outline the actual occupied tiles.
// Cross out a rejected destination so the result is readable without colour.
function footprint(w,d) {
  const points=[],colors=[],u=w*.5-.085,v=d*.5-.085;
  function strip(x,z,X,Z,width,alpha) {
    const k=width*.5/Math.hypot(X-x,Z-z),a=(Z-z)*k,b=(x-X)*k;
    for(const [px,pz,s] of [[x,z,1],[X,Z,1],[X,Z,-1],[x,z,1],[X,Z,-1],[x,z,-1]]) {
      points.push(px+s*a,.036,pz+s*b);
      colors.push(1,1,1,alpha);
    }
  }
  strip(-u,0,u,0,2*v,.105);
  for(const s of [-1,1]) {
    strip(-u,s*v,u,s*v,.012,.48);
    strip(s*u,-v,s*u,v,.012,.48);
    for(const t of [-1,1]) {
      strip(s*(u-.18),t*v,s*(u+.015),t*v,.031,.97);
      strip(s*u,t*(v-.18),s*u,t*v,.031,.97);
    }
  }
  const count=points.length/3;
  for(const s of [-1,1])strip(-.26,s*.26,.26,-s*.26,.046,.91);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({transparent:true,depthWrite:false,
    vertexColors:true,side:T.DoubleSide,toneMapped:false}));
  mesh.material.forceSinglePass=true;
  mesh.renderOrder=2;
  mesh.userData.validCount=count;
  return mesh;
}

export function createPlacement(scene,item,check) {
  const w=item.w||1,d=item.d||1,cx=(w-1)*.5,cz=(d-1)*.5;
  const root=new T.Group(),mark=footprint(w,d),hit=new T.Vector3();
  root.name='Placement preview';
  root.visible=false;
  root.add(mark);
  // Build once with the same orientation, meshes, textures and metal finishes
  // as the real object. Only the preview's private materials change tint.
  // A body leaving its bed needs a local preview at the new destination.
  const model={...item,w,d,h:item.h??1,x:cx,y:cz,z:0,bedPose:undefined,fallPose:undefined};
  const stock=materials(),{batches,figures}=planArchitecture([model],model);
  const originals=new Map(),finishes=[];
  let fixed=[],legal,checked,destination,support,blocker;
  function highlight(material){
    if(material.emissive)material.emissive.copy(mark.material.color).multiplyScalar(legal?.17:.38);
  }
  function tint(source) {
    const material=source.clone();
    // Three does not clone the fitted clothing and portrait shaders.
    material.onBeforeCompile=source.onBeforeCompile;
    material.customProgramCacheKey=source.customProgramCacheKey;
    material.transparent=true;
    material.opacity=.63;
    if(material.uniforms?.opacity)material.uniforms.opacity.value=.63;
    if(legal!==undefined)highlight(material);
    finishes.push(material);
    return material;
  }
  function tintMeshes(ghost) {
    ghost.traverse(mesh=>{
      if(!mesh.isMesh||originals.has(mesh))return;
      const {material}=mesh;
      // The figure's disposer needs its own materials back. Ordinary
      // scenery meshes only borrow their original shared finish.
      if(ghost.userData.dispose)originals.set(mesh,material);
      mesh.material=Array.isArray(material)?material.map(tint):tint(material);
      mesh.castShadow=mesh.receiveShadow=false;
      mesh.renderOrder=3;
    });
  }
  function addGhost(ghost) {
    tintMeshes(ghost);
    root.add(ghost);
    // A fitted body adds meshes after the first placement check. Give
    // them the current tint even when the pointer hasn't moved.
    const ready=ghost.userData.monsterReady??ghost.userData.castReady;
    ready?.then(ok=>{if(ok&&root.parent)tintMeshes(ghost);});
  }
  function addBatches(parts) {
    for(const batch of parts) {
      if(batch.finish==='shadow'||batch.finish==='aura')continue;
      addGhost(new T.Mesh(batchGeometry(batch),stock[batch.finish]));
    }
  }
  addBatches(batches);
  for(const args of figures)addGhost(fallenBody(...args));
  scene.add(root);
  // A lens lies flat except on its museum stand or by the Core. Cache
  // each pose on first use and keep the engine's placement test intact.
  const views=item.shape===726&&(item.frame===0||item.frame===1)?
    new Map([[0,root.children.slice(1)]]):null;
  let pose=0;
  function orientLens(o){
    const next=museumLens(o)?'museum':ritualLensYaw(o);
    if(pose===next)return;
    for(const m of views.get(pose))m.visible=false;
    if(!views.has(next)){
      const b=construction(),start=root.children.length;
      b.origin(0,0,0);
      if(next==='museum')museumProp(b,o,[]);
      else lens(b,o.frame===1,o);
      addBatches(b.finish());
      views.set(next,root.children.slice(start));
      legal=undefined;
    }
    pose=next;
    for(const m of views.get(pose))m.visible=true;
  }
  function show(x,y,z,result) {
    root.position.set(x-cx,z*.5,y-cz);
    root.visible=true;
    if(views)orientLens({...model,x,y,z});
    if(legal!==(result===1)) {
      legal=result===1;
      mark.geometry.setDrawRange(0,legal?mark.userData.validCount:Infinity);
      mark.material.color.setHex(legal?0x75ffcf:0xff7459);
      for(const material of finishes)highlight(material);
    }
    return {x,y,z,result};
  }
  return {
    rebuild(objects){fixed=surfaces(objects,item);checked=null;},
    get support(){return support;},
    get blocker(){return blocker;},
    // See over high work surfaces without putting the camera in a ceiling.
    eyeRise(eye) {
      let rise=.58;
      for(const {box:{min,max}} of fixed) {
        if(min.y<eye.y||min.y>eye.y+rise+.16||eye.x<min.x-.1||eye.x>max.x+.1||
          eye.z<min.z-.1||eye.z>max.z+.1)continue;
        rise=Math.max(0,min.y-eye.y-.16);
      }
      return rise;
    },
    update(ray,state,bodies) {
      root.visible=false;
      support=blocker=null;
      if(!ray||ray.direction.y>=0)return null;
      // Ground is at lift zero even when the Avatar stands on a platform.
      // A nearer side, actor or arch blocks the ray instead of leaking aim
      // onto the floor behind it. Let Exult validate the exact top we see.
      let distance=ray.origin.y/-ray.direction.y,lift=0;
      for(const list of [fixed,bodies])for(const {box,o} of list) {
        if(o.z>=state.skipLift||Math.abs(o.x-state.x)>11+o.w||Math.abs(o.y-state.y)>11+o.d)continue;
        if(!ray.intersectBox(box,hit))continue;
        const t=hit.distanceTo(ray.origin);
        if(t>=distance)continue;
        distance=t;
        lift=!o.actor&&o.h&&hit.y>=box.max.y-.00001?o.z+o.h:null;
        support=lift?o:null;
        blocker=o.actor?o:null;
      }
      if(lift===null||distance>16)return null;
      ray.at(distance,hit);
      const x=Math.round(hit.x+cx),y=Math.round(hit.z+cz);
      if(Math.max(Math.abs(x-state.x),Math.abs(y-state.y))>10)return null;
      // The renderer can run several times per engine sample. Don't repeat
      // pathfinding until either the snapped tile or the live state changes.
      if(checked===state&&destination.x===x&&destination.y===y&&destination.z===lift) {
        root.visible=true;
        return destination;
      }
      checked=state;
      destination=show(x,y,lift,check(x,y,lift));
      return destination;
    },
    dispose() {
      scene.remove(root);
      for(const [mesh,material] of originals)mesh.material=material;
      mark.material.dispose();
      for(const child of root.children) {
        if(child.userData.dispose)child.userData.dispose();
        else child.geometry.dispose();
      }
      for(const material of finishes)material.dispose();
    }
  };
}
