// Only the small moving parts are separate draws. Reuse the same workshop
// finishes and woven fibre as the surrounding furniture.
import * as T from 'three';
import {batchGeometry,construction} from './arch-geometry.js';
import {materials} from './arch-materials.js';
import {locks} from './arch-carded-wool.js';
import {heldItem} from './arms-art.js';

const half=Math.PI/2;
function part(build){
  const group=new T.Group(),b=construction();
  build(b);
  for(const batch of b.finish()){
    const mesh=new T.Mesh(batchGeometry(batch),materials()[batch.finish]);
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  }
  return group;
}

// Both blades cross at the brass pivot. Their handles ride behind the
// palm while the sharpened tip slides along the fabric.
export function dressShears(){
  const pair=new T.Group();
  for(const side of [-1,1]){
    const halfBlade=part(b=>{
      const x=.007*side;
      b.ring('brass',0xc68a39,x,.034*side,-.112,.133,.077,.081,0,0,half);
      b.block('polished',0x8e9594,x,.013*side,-.034,.013,.022,.087,0,.38*side);
      b.cone('polished',0xb5bdc3,x,0,.11,.019,.238,.048,0,half);
      b.cone('polished',0xf2ecd8,x,-.018*side,.11,.009,.23,.011,0,half-.15*side);
      b.cylinder('brass',0xf0c477,x,0,0,.039,.023,.039,half);
    });
    halfBlade.position.z=.111;
    pair.add(halfBlade);
  }
  return pair;
}

export function skein(){
  return part(b=>{
    b.primitive(locks)('linen',0xfff0cc,.014,.021,0,.152,.139,.23);
    b.primitive(locks)('linen',0xfff7df,-.027,.029,.09,.072,.078,.172);
  });
}

export function yarn(){
  return part(b=>b.tower('linen',0xffedc9,0,0,0,.014,1,.014));
}

export function ladle(){
  return part(b=>{
    b.cylinder('wood',0xb0753e,0,-.164,0,.036,.662,.036);
    for(const y of [.146,.093,-.39,-.477])
      b.cylinder('brass',0xf2b358,0,y,0,.045,.026,.045);
    b.ball('wood',0x865431,0,.175,0,.065,.062,.065);
    b.ball('brass',0xc7944d,0,-.514,.046,.112,.047,.154);
  });
}

// The broken crescents skim the painted liquid, disappearing where
// the existing small surface waves rise above the glint.
export function ripples(){
  const group=new T.Group();
  for(const arc of [1.61,1.26]){
    const material=new T.MeshStandardMaterial({color:0xc8f4ff,roughness:.18,
      transparent:true,depthWrite:false});
    material.userData.workOwned=true;
    const g=new T.TorusGeometry(1,.042,5,32,Math.PI*arc).rotateX(-half);
    group.add(new T.Mesh(g,material));
  }
  return group;
}

export function scythe(){
  const group=new T.Group(),tool=heldItem(618);
  tool.material.userData.workOwned=true;
  tool.castShadow=tool.receiveShadow=true;
  group.add(tool);
  return group;
}
