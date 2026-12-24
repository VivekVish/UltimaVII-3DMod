import * as T from 'three';
import {batchGeometry,construction} from './arch-geometry.js';
import {materials} from './arch-materials.js';
import {fadeMaterial} from './scenery-fade.js';
import {span} from './bridge-control.js';

const half=Math.PI/2;
const oak=0x936644,heart=0x613c2a,iron=0x544d43,steel=0x877e71,brass=0xc89954;
const sides=[-1,1];
export const bridgePart=o=>!o.actor&&(span(o)||o.shape===950);
// Usecode moves the anchor seven tiles toward the castle as the bridge
// rises. The hinge stays put, even when the engine replaces the handle.
const key=o=>[span(o)?'deck':'winch',o.x,o.y-(o.shape===870?7:0),o.z].join('/');

// Each half turns on the underside of the centre joint. Eight tiles of
// oak fold into the original one-tile deep, seven-lift high closed gate.
export function bridgePose(inner,outer,phase){
  const angle=phase*half,c=Math.cos(angle),s=Math.sin(angle);
  inner.rotation.x=-angle;
  inner.position.set(0,-.5*s,-.5*c);
  outer.rotation.x=angle;
  outer.position.set(0,3.5*s,3.5*c);
}

function panel(b){
  const {block,box,cylinder}=b;
  const boards=[0x99734f,0xa67850,0x825737,0x91664b,0x926545,0xa87751,0x895e43];
  block('wood',heart,0,.243,2,3.99,.205,3.997);
  for(let i=0;i<12;i++){
    const z=(i+.5)/3;
    box('wood',boards[i%7],0,.396,z,3.989,.172,.323);
    for(const x of [-1.67,-.87,.87,1.67])
      cylinder('forged',steel,x,.483,z,.055,.012,.055);
  }
  for(const s of sides){
    const x=s*1.83;
    block('wood',oak,s*.83,.102,2,.349,.183,3.998);
    block('wood',heart,x,.149,2,.298,.285,3.998);
    block('forged',iron,s*1.986,.261,2,.021,.39,3.993);
    block('forged',iron,x,.485,2,.169,.026,3.985);
    block('boards',oak,0,.068,2,.258,.105,4.75,0,0,s*.63);
    for(const z of [.114,1.19,2.81,3.886]){
      box('forged',steel,s*1.743,.488,z,.48,.029,.148);
      for(const p of [1.586,1.84])b.tower('brass',brass,s*p,.509,z,.068,.023,.068);
    }
    for(const z of [.18,3.82]){
      cylinder('forged',iron,x,.164,z,.307,.327,.307,half);
      cylinder('brass',brass,s*1.983,.164,z,.145,.025,.145,half);
    }
    for(const x of [.38,1.35])block('forged',iron,s*x,.485,.36,.173,.022,.714);
  }
  for(const z of [.079,3.921])block('forged',iron,0,.373,z,3.967,.19,.156);
}

function frame(b){
  const {box,block,cylinder}=b;
  b.shade(0,0,0,3.81,2.83);
  for(const s of sides){
    const x=s*.99;
    box('wood',heart,x,.098,0,.314,.195,1.74);
    for(const t of sides){
      block('wood',oak,x,.402,t*.283,.206,.826,.212,0,-t*.766);
      box('forged',iron,x,.104,t*.723,.334,.217,.158);
      cylinder('brass',brass,x,.23,t*.723,.064,.056,.064);
    }
    box('wood',oak,x,.44,0,.257,.66,.323);
    cylinder('forged',iron,x,.649,0,.442,.344,.442,half);
    cylinder('brass',brass,x+s*.176,.649,0,.318,.043,.318,half);
    block('forged',iron,.523*s,.036,-.337,.278,.07,.263);
    cylinder('wood',0xae9159,.523*s,.323,-.337,.085,.578,.085);
  }
  box('wood',oak,0,.115,.39,2.045,.138,.14);
}

function drum(b){
  const {cylinder,tower,block,ring}=b;
  cylinder('forged',iron,0,0,0,.185,2.81,.185,half);
  cylinder('wood',heart,0,0,0,.59,1.659,.59,half);
  for(let i=-6;i<=6;i++)ring('wood',i%2?0xb59b69:0xac895b,i*.096,0,0,.739,.739,.67,0,0,half);
  for(const s of sides){
    cylinder('wood',oak,s*.752,0,0,.928,.173,.928,half);
    for(const t of sides)cylinder('forged',steel,s*.752+t*.075,0,0,.967,.047,.967,half);
    tower('brass',brass,s*1.309,0,0,.201,.324,.201,half);
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,y=Math.cos(a),z=Math.sin(a);
    block('forged',iron,-.745,.502*y,.502*z,.158,.092,.123,0,a);
    tower('brass',brass,.847,.375*y,.375*z,.065,.04,.065,half);
    if(i%2===0)block('wood',oak,1.261,.255*y,.255*z,.085,.512,.081,0,a);
  }
  ring('forged',iron,1.261,0,0,1.08,1.08,.798,0,0,half);
  cylinder('brass',brass,1.261,0,0,.224,.236,.224,half);
  cylinder('wood',heart,1.379,.487,0,.087,.211,.087,half);
  tower('brass',brass,1.454,.487,0,.113,.048,.113,half);
}

function model(draw){
  const b=construction(),group=new T.Group();
  b.origin(0,0,0);
  draw(b);
  for(const batch of b.finish()){
    const part=new T.Mesh(batchGeometry(batch),fadeMaterial(materials()[batch.finish]));
    part.castShadow=part.receiveShadow=!part.material.transparent;
    group.add(part);
  }
  return group;
}

export function drawbridges(scene){
  const entries=new Map();
  function add(o){
    const raised=o.shape===515;
    if(span(o)){
      const group=new T.Group(),inner=model(panel),outer=inner.clone();
      group.name='Folding drawbridge';
      group.position.set(o.x-1.5,o.z*.5,o.y-(raised?0:7));
      group.add(inner,outer);
      scene.add(group);
      return {group,inner,outer,phase:+raised};
    }
    const group=model(frame),axle=model(drum);
    group.name='Winch';
    group.position.set(o.x-.5,o.z*.5,o.y-1);
    group.rotation.y=-half;
    group.add(axle);
    axle.position.y=.649;
    scene.add(group);
    return {group,axle,phase:0,turn:0,frame:o.frame};
  }
  function survey(objects,immediate=false){
    const kept=new Set();
    for(const o of objects)if(bridgePart(o)){
      const id=key(o);
      kept.add(id);
      const entry=entries.get(id)??add(o);
      entry.shape=o.shape;
      if(immediate&&span(o))entry.phase=+(o.shape===515);
      if(span(o))bridgePose(entry.inner,entry.outer,entry.phase);
      entries.set(id,entry);
    }
    for(const [id,entry] of entries)if(!kept.has(id)){
      scene.remove(entry.group);
      const geometries=new Set();
      entry.group.traverse(m=>{if(m.geometry)geometries.add(m.geometry);});
      for(const g of geometries)g.dispose();
      entries.delete(id);
    }
  }
  function changed(objects){
    if(!entries.size)return false;
    for(const o of objects)if(span(o)){
      const prior=entries.get(key(o));
      if(prior&&prior.shape!==o.shape)return true;
    }
    return false;
  }
  function animate(objects,dt,instant){
    if(!entries.size)return;
    for(const o of objects)if(bridgePart(o)){
      const entry=entries.get(key(o));
      if(!entry)continue;
      if(entry.axle){
        if(entry.frame!==o.frame){
          entry.turn+=(o.frame+3-entry.frame)%3*Math.PI*2/3;
          entry.frame=o.frame;
        }
        entry.phase=instant?entry.turn:Math.min(entry.turn,entry.phase+dt*11);
        entry.axle.rotation.x=entry.phase;
      }else{
        // Each shape has a transitional frame, followed by a swap of
        // both shape and anchor. A blocked winch never advances either.
        const goal=o.shape===515 ? (o.frame ? .66 : 1) : (o.frame ? .34 : 0);
        entry.phase=instant?goal:T.MathUtils.clamp(goal,entry.phase-dt*1.66,entry.phase+dt*1.66);
        bridgePose(entry.inner,entry.outer,entry.phase);
      }
    }
  }
  return {survey,changed,animate};
}
