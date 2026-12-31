import * as T from 'three';
import {batchGeometry,construction} from './arch-geometry.js';
import {materials} from './arch-materials.js';
import {hearth,hearthFire} from './arch-hearth.js';
import {smithy} from './arch-smithy.js';
import {textileMachine} from './arch-textiles.js';
import {firelight,contactBurst} from './firelight.js';
import {castleWorkshop} from './castle-workshop.js';

// These shapes are live on the same clock as the actors. Keep their meshes
// independent of the surrounding walls, including while a worker moves
// between stations and the stock is in their inventory.
const moving=new Set([261,431,651,668,719,739,741,995]);
const stations=new Set([431,719,739,991]);
export const workshopPart=o=>!o.actor&&moving.has(o.shape);
const cx=o=>o.x-(o.w-1)*.5,cz=o=>o.y-(o.d-1)*.5;
const close=(o,state)=>Math.abs(o.x-state.x)<=18&&Math.abs(o.y-state.y)<=18;
const compression=o=>(o.frame&31)%3*.5;
const textileCycle=o=>o.shape===651?4:o.shape===261?16:0;
// A trough spans several tiles. Aim at the water just inside the rim
// nearest the worker. Also use this point when no worker pose is available.
export function waterContact(o,actor){
  const inset=(d,n)=>Math.max(.55,Math.min(n-.55,d));
  return {x:o.x+.5-inset(o.x+.5-actor.x,o.w),z:o.y+.5-inset(o.y+.5-actor.y,o.d)};
}

export function stationFor(actor,objects){
  if(actor.schedule!==13||actor.asleep)return;
  let station,score=Infinity;
  const angle=actor.facing*Math.PI/4;
  for(const o of objects){
    if(!stations.has(o.shape)||Math.abs(o.z-actor.z)>1)continue;
    const dx=cx(o)-actor.x,dz=cz(o)-actor.y;
    const distance=Math.hypot(Math.max(0,Math.abs(dx)-o.w*.5),Math.max(0,Math.abs(dz)-o.d*.5));
    if(distance>2.3)continue;
    const dot=(dx*Math.sin(angle)-dz*Math.cos(angle))/Math.max(.1,Math.hypot(dx,dz));
    if(dot<.26&&!(actor.tool===994&&o.shape===719&&distance<1))continue;
    const rank=distance+.6*(1-dot)-(o.shape===991&&actor.tool===623?2:0);
    if(rank<score){score=rank;station=o;}
  }
  return station;
}

function batches(o){
  const b=construction();
  b.origin(0,0,0);
  const w=Math.max(o.w,o.d),d=Math.min(o.w,o.d);
  if(!textileMachine(b,o)&&!hearth(b,o,w,o.h*.5,d))smithy(b,o,w,o.h*.5,d);
  return b.finish();
}
function geometryFor(o){
  const group=new T.Group();
  // The wheel turns a quarter revolution per native frame. Four short
  // arcs keep its spokes seated in the rim throughout that turn. The
  // loom already has 16 much smaller steps, one per stroke of the yarn.
  const offsets=o.shape===431?[1,2]:o.shape===651?[-.25,-.5,-.75,-1]:o.shape===261?[-1]:null;
  const stops=offsets?.map(offset=>batches({...o,frame:o.frame+offset}));
  for(const batch of batches(o)){
    const geometry=batchGeometry(batch);
    if(stops&&(o.shape===431||batch.finish!=='shadow')){
      // Keyed positions share the same topology, including the bellows
      // pleats. Keep them on the GPU between strokes.
      for(const [attribute,start] of [['position',0],['normal',3]]){
        geometry.morphAttributes[attribute]=stops.map(list=>{
          const buf=list.find(b=>b.finish===batch.finish).vertexData;
          const a=new Float32Array(buf.length/11*3);
          for(let i=0,k=start;i<a.length;i+=3,k+=11){
            a[i]=buf[k];a[i+1]=buf[k+1];a[i+2]=buf[k+2];
          }
          return new T.BufferAttribute(a,3);
        });
      }
    }
    const mesh=new T.Mesh(geometry,materials()[batch.finish]);
    mesh.castShadow=mesh.receiveShadow=!mesh.material.transparent&&!mesh.material.isMeshBasicMaterial;
    group.add(mesh);
  }
  return group;
}

export function createWorkshop(scene,compact=false){
  const cache=new Map(),live=new Map(),bursts=new Map();
  const ducts=new Set();
  const sound={fire:0,pan:0,event:null};
  let contact,revision,map;
  const group=new T.Group();
  group.name='Working hearths';
  scene.add(group);
  const castle=castleWorkshop(group,compact);
  function model(o){
    // Textile frames share the same local axes. The footprint rotates
    // the whole station, including the shuttle, when Exult sets bit 5.
    const frame=o.shape===431?o.frame-(o.frame&31)%3:textileCycle(o)?o.frame&31:o.frame;
    const airDuct=ducts.has(o.id);
    const key=(o.shape*256+frame)*2+Number(airDuct);
    if(!cache.has(key))cache.set(key,geometryFor({...o,frame,airDuct}));
    return cache.get(key).clone();
  }
  function remove(entry){
    group.remove(entry.root);
    // Work meshes share the fixed set of frame variants. Flames are
    // instance-specific since each hearth has a different heat and phase.
    entry.flame?.traverse(m=>{m.geometry?.dispose();m.material?.dispose();});
    live.delete(entry.o.id);
  }
  function add(o){
    const root=new T.Group(),fire=hearthFire(o),lamp=new T.Vector3();
    root.position.set(cx(o),o.z*.5,cz(o));
    root.rotation.y=o.d>o.w?-Math.PI/2:0;
    // The spinner sits at the narrow end. Cant the wheel slightly so
    // the distaff doesn't hide the turning spokes behind it.
    if(o.shape===651)root.rotation.y-=.24;
    const entry={o,root,fire,lamp,heat:fire?.heat??0,compression:compression(o),airDuct:ducts.has(o.id)};
    if(moving.has(o.shape)){
      entry.model=model(o);
      root.add(entry.model);
    }
    if(fire){
      entry.flame=firelight(fire,compact);
      root.add(entry.flame);
      lamp.set(fire.x,fire.y+.32,fire.z+Math.sign(fire.z)*.36)
        .applyQuaternion(root.quaternion).add(root.position);
    }
    group.add(root);
    live.set(o.id,entry);
    return entry;
  }
  function track(o,events){
    let entry=live.get(o.id);
    const before=entry?.o;
    if(before&&(o.shape!==before.shape||o.x!==before.x||o.y!==before.y||o.z!==before.z||
        o.w!==before.w||o.d!==before.d||
        entry.airDuct!==ducts.has(o.id))){
      remove(entry);entry=null;
    }
    if(!entry)return add(o);
    entry.o=o;
    if(o.frame===before.frame)return;
    if(events){
      let type;
      if(o.shape===431&&compression(o)>0&&compression(before)===0)type='pump';
      if(o.shape===668&&o.frame<before.frame&&o.z>0)type='strike';
      if(o.shape===719&&(o.frame&3)<(before.frame&3))type='steam';
      if(type)contact={type,o,before};
    }
    if(o.shape===431&&Math.floor((o.frame&31)/3)===Math.floor((before.frame&31)/3))return;
    // Ease only a step the engine has actually taken. A skipped frame,
    // survey, or script reset goes directly to its authoritative pose.
    const cycle=textileCycle(o);
    if(cycle)entry.remaining=events&&(o.frame-before.frame+cycle)%cycle===1?1:0;
    if(entry.model){
      entry.root.remove(entry.model);
      entry.model=model(o);
      entry.root.add(entry.model);
    }
    if(entry.fire)entry.fire=hearthFire(o);
  }
  function survey(state,structures){
    castle.survey(state,structures);
    if(revision!==state.revision||map!==state.map){
      for(const e of live.values())remove(e);
      for(const mesh of bursts.values())mesh.userData.age=Infinity;
      contact=null;
      revision=state.revision;map=state.map;
    }
    const seen=new Set();
    ducts.clear();
    for(const o of structures)if(o.shape===431&&structures.some(p=>
      p.shape===739&&o.x===p.x+3&&o.y===p.y-1&&o.z===p.z))ducts.add(o.id);
    for(const o of structures){
      if(!moving.has(o.shape)&&!hearthFire(o))continue;
      seen.add(o.id);
      // Near machinery gets authoritative updates below, including on
      // the exact frame that a new architecture survey is requested.
      if(!live.has(o.id)||!close(o,state)||!moving.has(o.shape))track(o,false);
    }
    for(const [id,e] of live)if(!seen.has(id))remove(e);
  }
  function sample(state){
    for(const o of state.objects)if(workshopPart(o))track(o,true);
    for(const [id,e] of live){
      if(moving.has(e.o.shape)&&close(e.o,state)&&!state.objects.some(o=>o.id===id))remove(e);
    }
  }
  function station(o,objects){
    const item=stationFor(o,objects);
    if(item?.shape===719&&contact?.type==='steam'&&contact.o.id===item.id&&o.tool===994){
      // The worker is posed between the water-level change and the burst.
      // Let the actual steel/water intersection override the tile estimate.
      const event=contact;
      return {...item,steamAt(p){event.surface=p.clone();}};
    }
    if(item?.shape!==431)return item;
    return {...item,compression:live.get(item.id)?.compression??compression(item)};
  }
  function hammer(point,talking){
    // The patrol already plays its own impact, except during a click wait.
    contact={type:'strike',point,talking};
  }
  function burstAt(type,p){
    if(!bursts.has(type)){
      const burst=contactBurst(type);
      bursts.set(type,burst);group.add(burst);
    }
    const burst=bursts.get(type);
    burst.position.copy(p);
    burst.userData.age=0;
    return burst;
  }
  // The cinematic draw comes after update. Start the sparks and clang
  // together on the contact frame, then let the workshop age them.
  function finalStrike(point){
    burstAt('strike',point).userData.update(0);
    sound.event={type:'hammer',pan:0,level:.84};
  }
  // The worker's grip needs this frame's handle position before posing.
  // Lighting and sound, on the other hand, need the final camera.
  function stroke(dt){
    for(const e of live.values())if(e.o.shape===431){
      const delta=compression(e.o)-e.compression;
      e.compression+=Math.sign(delta)*Math.min(Math.abs(delta),dt*3.74);
      const k=e.compression*2;
      for(const mesh of e.model.children){
        mesh.morphTargetInfluences[0]=1-Math.abs(k-1);
        mesh.morphTargetInfluences[1]=Math.max(0,k-1);
      }
    }else if(e.remaining>0){
      e.remaining=Math.max(0,e.remaining-dt/.2);
      for(const mesh of e.model.children){
        const weights=mesh.morphTargetInfluences;
        if(!weights)continue;
        const step=e.remaining*weights.length;
        for(let i=0;i<weights.length;i++)weights[i]=Math.max(0,1-Math.abs(step-i-1));
      }
    }
  }
  function update(camera,state,t,dt,lights){
    const eye=camera.position,right=camera.matrixWorld.elements;
    castle.update(eye,state,t,dt,lights);
    const pan=p=>Math.max(-1,Math.min(1,((p.x-eye.x)*right[0]+(p.z-eye.z)*right[2])/Math.max(1,p.distanceTo(eye))));
    sound.fire=0;sound.event=null;
    for(const e of live.values()){
      const {o,root,fire,lamp}=e;
      const d=root.position.distanceTo(eye);
      root.visible=o.z<state.skipLift&&d<state.radius+6;
      if(!root.visible||d>25||!fire)continue;
      e.heat+=(fire.heat-e.heat)*(1-Math.exp(-dt*4));
      e.flame.visible=e.heat>.008;
      if(!e.flame.visible)continue;
      const clock=t+(o.x*.72+o.y*.33)%13;
      e.flame.userData.update(clock,e.heat);
      lamp.firePower=(o.shape===739?16:5)*e.heat*(.93+.064*Math.sin(clock*11)+.04*Math.sin(clock*27));
      if(d<13)lights.push(lamp);
      const level=Math.sqrt(e.heat)*Math.max(0,1-d/10)**2;
      if(level>sound.fire){sound.fire=level;sound.pan=pan(lamp);}
    }
    if(contact){
      const {o,type,before,point,talking,surface}=contact;
      contact=null;
      const p=point??surface??new T.Vector3(cx(o),o.z*.5,cz(o));
      if(type==='steam'&&!surface){
        const worker=state.objects.find(a=>a.schedule===13&&stationFor(a,[o])===o);
        if(worker){
          const point=waterContact(o,worker);
          p.x=point.x;p.z=point.z;
        }
        p.y+=.22+.2*(before.frame&3);
      }
      if(type==='strike'&&!point)p.y+=.075;
      const level=Math.max(0,1-p.distanceTo(eye)/14)**2;
      if(level>0&&(point?p.y*2:o.z)<state.skipLift){
        if(!point||talking)sound.event={type:point?'hammer':type,pan:pan(p),level};
        if(type!=='pump')burstAt(type,p);
      }
    }
    for(const mesh of bursts.values())mesh.userData.update(dt);
  }
  return {survey,sample,station,stroke,hammer,finalStrike,update,sound};
}
