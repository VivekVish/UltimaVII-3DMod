// Blender exports use metres, +Y up, +Z towards the viewer. The header
// describes views into an aligned payload. No decoder, canvas or GPU needed.
import * as T from 'three';
import {supportsWear,travelGear} from './avatar-outfit.js';
import {companionHands} from './people-gear.js';
import {portraitId} from './avatar-portraits.js';

const forms=new Map();
const heads=new Map(),pending=new Map();
let lastRequested;
const {smoothstep,clamp}=T.MathUtils;
const materials={
  353:[0x697a89,.63], 574:[0x633b29,.1], 575:[0x808991,.68], 576:[0x9aaab6,.78], 686:[0x4068ad,.65],
  579:[0x7d4729,.12], 580:[0x99acb9,.75], 835:[0x325f9f,.69],
  585:[0x9b6741,.08], 588:[0x686c41,.13],
  570:[0x707e8c,.58], 571:[0x939ea6,.68], 573:[0xabbac7,.76], 666:[0x527da7,.68], 836:[0xb87a42,.67]
};

function readGeometry(data){
  const size=new DataView(data).getUint32(0,true),start=4+size;
  const file=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,size)));
  if(file.version!==1||!file.parts?.length)throw Error('Unknown wardrobe format');
  const maps=(file.maps||[]).map(({width,height,offset})=>{
    const tex=new T.DataTexture(new Uint8Array(data,start+offset,width*height*4),width,height);
    tex.colorSpace=T.SRGBColorSpace;
    tex.generateMipmaps=true;
    tex.minFilter=T.LinearMipmapLinearFilter;
    tex.magFilter=T.LinearFilter;
    tex.anisotropy=4;
    tex.needsUpdate=true;
    return tex;
  });
  const parts=file.parts.map(part=>{
    const {count,indices}=part;
    const geometry=new T.BufferGeometry();
    for(const [key,width] of [['position',3],['normal',3],['color',3],['uv',2]]){
      if(part[key]==null)continue;
      const Format=key==='color'?Uint8Array:Float32Array;
      const view=new Format(data,start+part[key],width*count);
      geometry.setAttribute(key,new T.BufferAttribute(view,width,key==='color'));
    }
    geometry.setIndex(new T.BufferAttribute(new Uint32Array(data,start+part.index,indices),1));
    if(!geometry.attributes.position||!geometry.attributes.normal||!count||!indices)throw Error('Empty '+part.name);
    return {...part,geometry,texture:maps[part.map]};
  });
  return {parts,skin:file.skin,portrait:file.portrait,sex:file.sex,users:0};
}

async function load(name){
  const url=new URL('./atelier/'+name+'.bin',import.meta.url);
  const response=await fetch(url);
  if(!response.ok)throw Error('Missing '+name);
  return readGeometry(await response.arrayBuffer());
}

// Load before the first character-selection draw, which is event driven.
// An incomplete install can still use the original scout for either sex.
if(typeof window!=='undefined'&&typeof createImageBitmap==='function'){
  await Promise.all(['male','female'].map(async sex=>{
    try{
      const [body,head]=await Promise.all([load(sex+'-body'),load(sex+'-head')]);
      forms.set(sex,{body:body.parts,head});
    }catch(error){console.warn('Using scout for '+sex+' Avatar',error);}
  }));
}

// Share the wardrobe and retain a few recent faces for quick preview swaps.
// Keep a live model's buffers pinned until the scene or inventory releases it.
function trimHeads(){
  for(const [key,head] of heads){
    if(heads.size<=3)break;
    if(head.users||key===lastRequested)continue;
    heads.delete(key);
    for(const {geometry,texture} of head.parts){
      geometry.dispose();
      texture?.dispose();
    }
  }
}
export async function loadPortrait(value,female){
  const id=portraitId(value),sex=female?'female':'male';
  if(id==='classic')return forms.has(sex);
  const key=id+'-'+sex;
  lastRequested=key;
  if(heads.has(key)){
    const entry=heads.get(key);
    heads.delete(key);
    heads.set(key,entry);
    return true;
  }
  if(!pending.has(key)){
    pending.set(key,load('portraits/'+key).then(head=>{
      if(head.portrait!==id||head.sex!==sex||!Number.isInteger(head.skin)||
        !['face','eyes','hair','brows'].every(slot=>head.parts.some(p=>p.slot===slot)))
        throw Error('Invalid portrait '+key);
      heads.set(key,head);
      trimHeads();
      return true;
    }).catch(error=>{
      console.warn('Using classic Avatar for '+key,error);
      return false;
    }).finally(()=>pending.delete(key)));
  }
  return pending.get(key);
}

// Keep the UV density of the links independent of the chest shape.
const links=new Map();
function mailTexture(scale){
  if(links.has(scale))return links.get(scale);
  const n=128,bytes=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i/n,v=j/n;
    let light=.29;
    for(let y=-1;y<=2;y++)for(let x=-1;x<=1;x++){
      const dx=u-x-(y&1)*.5,dy=v-y*.5;
      const d=scale?Math.hypot(dx*1.74,(dy+.42)*1.52):Math.hypot(dx*2.15,dy*2.75);
      if(scale&&dy<-.15)continue;
      const rim=1-smoothstep(Math.abs(d-1),.025,.21);
      light=Math.max(light,rim*(.76-.48*dy)+.14);
    }
    const at=(n*j+i)*4;
    bytes.fill(Math.min(255,255*light),at,at+3);bytes[at+3]=255;
  }
  const tex=new T.DataTexture(bytes,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;
  links.set(scale,tex);
  return tex;
}

function stitchLeg(g,side,slot,skin){
  const {thigh,shin,foot,k}=side;
  const p=g.attributes.position,ix=new Uint16Array(p.count*4),weight=new Float32Array(p.count*4);
  const kneel=new Float32Array(p.count*3),seat=new Float32Array(p.count*3);
  const dip=.863-.595/skin.scale.y;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const boot=slot==='boots';
    const joint=boot?foot.pivot.y:shin.pivot.y;
    const t=smoothstep(y,joint-.066,joint+.076);
    ix[i*4]=(boot?shin:thigh).index;ix[i*4+1]=(boot?foot:shin).index;
    weight[i*4]=t;weight[i*4+1]=1-t;
    const u=clamp((-.05-y)/.795,0,1),fold=smoothstep(-y,.029,.46)*(1-smoothstep(-y,.52,.95));
    kneel[i*3]=x*.095*u;
    kneel[i*3+1]=.385*u;
    kneel[i*3+2]=u*(k>0?.14:-.12)+fold*.09*smoothstep(z,-.17,.065);
    const a=clamp((-.087-y)/.41745,0,1),bend=.7*a+.3*smoothstep(a,0,1),round=Math.sin(Math.PI*a);
    seat[i*3+1]=dip*bend+(.041+.53*z)*round;
    seat[i*3+2]=.435*bend/skin.scale.z-.57*z*round;
  }
  g.setAttribute('skinIndex',new T.BufferAttribute(ix,4));
  g.setAttribute('skinWeight',new T.BufferAttribute(weight,4));
  g.morphTargetsRelative=true;
  g.morphAttributes.position=[new T.BufferAttribute(kneel,3),new T.BufferAttribute(seat,3)];
}

function stitchSleeve(g,side,trunk){
  const p=g.attributes.position,ix=new Uint16Array(p.count*4),weight=new Float32Array(p.count*4);
  for(let i=0;i<p.count;i++){
    const y=p.getY(i);
    const elbow=1-smoothstep(y,side.fore.pivot.y-.078,side.fore.pivot.y+.047);
    const shoulder=smoothstep(y,.39,.5);
    ix[4*i]=side.fore.index;ix[4*i+1]=side.upper.index;ix[4*i+2]=trunk.index;
    weight[4*i]=elbow;weight[4*i+1]=1-elbow-shoulder;weight[4*i+2]=shoulder;
  }
  g.setAttribute('skinIndex',new T.BufferAttribute(ix,4));
  g.setAttribute('skinWeight',new T.BufferAttribute(weight,4));
}

// The glove export has six rings per digit, ordered from the fingertip.
// Curl the four fingers around the same local Z-axis as the weapon hilt.
function gripTarget(g,{k,fore}){
  const p=g.attributes.position;
  const hand=new T.Vector3(k*.408,-.104,.031).sub(fore.pivot);
  const closed=new Float32Array(p.array);
  function ring(start,n,a,b,z){
    let x0=0,z0=0;
    for(let i=start;i<start+n;i++){x0+=p.getX(i)/n;z0+=p.getZ(i)/n;}
    const r=Math.hypot(a,b);
    for(let i=start;i<start+n;i++){
      const dx=p.getX(i)-x0;
      closed[3*i]=hand.x+k*a*.001+dx*a/r;
      closed[3*i+1]=hand.y+b*.001+dx*k*b/r;
      closed[3*i+2]=hand.z+z*.001+p.getZ(i)-z0;
    }
  }
  for(let digit=0;digit<4;digit++){
    const path=[[-21,16],[-25,11],[-27,-3],[-14,-25],[14,-25],[30,-3]];
    path.forEach(([x,y],j)=>ring(digit*66+j*11,11,x,y,32-21*digit));
  }
  for(let i=264;i<477;i++)
    closed[3*i]+=k*.026*(1-smoothstep(p.getY(i)+fore.pivot.y,-.095,-.012));
  const thumb=[[-24,8,17],[-26,11,20],[-20,20,32],[-8,31,40],[10,37,31],[26,53,15]];
  thumb.forEach(([x,y,z],j)=>ring(477+j*12,12,x,y,z));
  g.morphAttributes.position=[new T.BufferAttribute(closed,3)];
}

// Use the existing leg solver, palm sockets, seated and kneeling channels.
// Hands in the Blender rest pose are closer to the hips than the scout's.
function bindBody(part,rig,skin,female){
  const {slot,name}=part;
  const g=part.geometry.clone(),p=g.attributes.position;
  const side=rig.sides[name.endsWith('-L')?0:1];
  const wide=skin.scale.x/skin.scale.y,deep=skin.scale.z/skin.scale.y;
  const arm=slot==='gloves'||slot==='cuffs'||slot==='mail';
  const leg=slot==='legs'||slot==='boots';
  const sleeve=slot==='mail'||slot==='cuffs';
  const parent=sleeve||leg?skin:arm?side.fore:rig.trunk;
  const uv=slot==='torso'||slot==='legs'?new Float32Array(p.count*2):null;
  for(let i=0;i<p.count;i++){
    let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    if(uv){
      uv[i*2]=Math.atan2(x-(leg?side.k*.128:0),z)*(leg?4:8);
      uv[i*2+1]=y*51;
    }
    if(arm){
      const w=1-smoothstep(y,.885,1.32);
      x+=w*side.k*(.409*wide-(female?.275:.295));
      z+=w*(.031*deep-(female?.063:.069)-side.k*.014);
      const elbow=Math.exp(-(((y-1.122)/.134)**2));
      y+=.078*elbow;
      x+=side.k*(female?0:-.018)*elbow;
    }
    p.setXYZ(i,x,y-.95,z);
  }
  if(uv)g.setAttribute('uv',new T.BufferAttribute(uv,2));
  g.scale(1/wide,1,1/deep);
  if(leg)stitchLeg(g,side,slot,skin);
  else if(sleeve)stitchSleeve(g,side,rig.trunk);
  else g.translate(-parent.pivot.x,-parent.pivot.y,-parent.pivot.z);
  if(slot==='gloves')gripTarget(g,side);
  return {g,parent,leg,sleeve};
}

// Fitted gear uses the same shape numbers and saved frames as Exult.
// Keep the base layer beneath removable plates, cuffs and boot trims.
function dress(mesh,part,shape,magicBoot,skinTone){
  const {slot,name}=part,trim=name.includes('-trim');
  mesh.userData.shape=shape;
  const m=mesh.material;
  if(slot==='hair'){mesh.visible=!shape;return;}
  if(slot==='torso')mesh.visible=!!shape;
  else if(slot==='mail'&&trim)mesh.visible=!!shape;
  else if(slot==='cuffs'&&trim)mesh.visible=!!shape;
  else if(slot==='boots'&&trim)mesh.visible=!!shape;
  const mail=shape===570||shape===571||shape===575;
  const map=mail&&!trim&&(slot==='torso'||slot==='legs')?mailTexture(shape===570):null;
  const finish=slot==='boots'&&magicBoot?[0x325281,.36]:
    slot==='boots'&&!shape?[0x473127,.03]:
    slot==='gloves'&&!shape?[skinTone??0xd09a77,0]:
    slot==='cuffs'&&!shape?[0x352e30,.025]:materials[shape];
  const dyed=finish&&!trim&&slot!=='mail';
  const colors=!dyed&&!!mesh.geometry.attributes.color;
  if(colors!==m.vertexColors||map!==m.map){
    m.vertexColors=colors;m.map=map;m.needsUpdate=true;
  }
  m.color.setHex(dyed?finish[0]:0xffffff);
  m.metalness=dyed?finish[1]:(part.metalness??0);
  m.roughness=dyed?(finish[1]>.5?.35:.72):(part.roughness??.7);
}

export function wearAtelier(model,female,portrait){
  const sex=female?'female':'male',form=forms.get(sex);
  const id=portraitId(portrait);
  model.userData.portrait=id;
  const rig=model.userData.rig;
  if(!form||!rig)return;
  const selected=heads.get(id+'-'+sex)??form.head;
  selected.users++;
  const parts=[...form.body,...selected.parts];
  const {root,trunk,head,sides}=rig,skin=root.parent;
  // Retain the solver's bind pose and skeleton. The old scout is never drawn.
  skin.layers.disableAll();
  skin.castShadow=false;
  root.traverse(o=>{if(o.isMesh)o.visible=false;});
  model.userData.atelier=sex;
  const face=new T.Group();
  face.name='Atelier head';
  face.position.set(0,-.95-head.position.y-trunk.pivot.y,-head.position.z/head.scale.z);
  face.scale.set(skin.scale.y/skin.scale.x/head.scale.x,1,skin.scale.y/skin.scale.z/head.scale.z);
  head.add(face);
  const helm=new T.Group();
  helm.scale.set(.82,.84,.84);
  helm.pivot=new T.Vector3(0,.78-1.73/.84,0);
  face.add(helm);
  const extras=travelGear({trunk,sides,root,head:helm,helmetFit:{body:'farmer',eyes:.78,depth:0,noseGuard:[.164,.169,.168]},
    atelier:{female},seatDip:.863-.595/skin.scale.y});
  const meshes=[],fitting=[],legs=[],cloth=[],hands=[];
  let ankh;
  for(const part of parts){
    const {slot,name,texture}=part;
    const portrait=['face','eyes','hair','brows'].includes(slot);
    const {g,parent,leg,sleeve}=portrait?{g:part.geometry,parent:face}:bindBody(part,rig,skin,female);
    const m=new T.MeshStandardMaterial({vertexColors:!!g.attributes.color,
      map:texture??null,roughness:part.roughness??.7,metalness:part.metalness??0,
      side:!portrait||slot==='hair'||slot==='brows'?T.DoubleSide:T.FrontSide});
    // Dark fibres otherwise pick up a solid blue stripe from the studio rim light.
    if(selected.portrait&&slot==='hair')m.roughness=Math.max(m.roughness,.86);
    const mesh=leg||sleeve?new T.SkinnedMesh(g,m):new T.Mesh(g,m);
    mesh.name='Atelier '+name;
    mesh.userData.atelierSlot=slot;
    mesh.castShadow=mesh.receiveShadow=true;
    if(leg||sleeve){
      mesh.bind(skin.skeleton,new T.Matrix4());
      mesh.boundingSphere=skin.boundingSphere.clone();
      if(leg)legs.push(mesh);
    }
    parent.add(mesh);meshes.push({mesh,portrait});
    if(['hair','torso','mail','legs','boots','gloves','cuffs'].includes(slot))fitting.push({mesh,part});
    if(slot==='cape')cloth.push(mesh);
    if(slot==='ankh')ankh=mesh;
    if(slot==='gloves')hands[name.endsWith('-L')?0:1]=mesh;
  }
  const other=Array(17).fill(0);
  let prev=[],swing=0,lift=0,shorten=1;
  function fit(slots=[],frames=[]){
    const worn=i=>supportsWear(slots[i],i,frames[i])?slots[i]:0;
    const helmet=worn(0),bag=worn(1),glove=worn(16)||worn(4),torso=worn(9);
    const pants=worn(5),feet=worn(6),magicBoot=feet===587&&(frames[6]&31)===1;
    other[0]=helmet;other[1]=bag;other[10]=worn(10);
    other[9]=[573,666,836].includes(torso)?torso:0;
    other[5]=[353,576,686].includes(pants)?pants:0;
    extras.fit(other,frames);
    if(prev[0]===helmet&&prev[1]===glove&&prev[2]===torso&&prev[3]===pants&&prev[4]===feet&&prev[5]===magicBoot)return;
    prev=[helmet,glove,torso,pants,feet,magicBoot];
    ankh.position.z=torso?0:-.016;
    const shapes={hair:helmet,torso,mail:torso,legs:pants,boots:feet,cuffs:glove,gloves:glove};
    for(const {mesh,part} of fitting)dress(mesh,part,shapes[part.slot],magicBoot,selected.skin);
  }
  const gear={fit,pose:extras.pose,dispose(){
    extras.dispose();
    for(const {mesh,portrait} of meshes){
      mesh.removeFromParent();
      if(!portrait)mesh.geometry.dispose();
      mesh.material.dispose();
    }
    face.removeFromParent();
    selected.users--;
    trimHeads();
  }};
  function pose(time,dt,speed,air,seated,pinned,turn,stride,long){
    const [kneel,sit]=skin.morphTargetInfluences;
    for(const mesh of legs){
      mesh.morphTargetInfluences[0]=kneel;
      mesh.morphTargetInfluences[1]=sit;
    }
    const alpha=1-Math.exp(-10*dt);
    // Back gear pins the cloth against the torso, even on the first
    // frame after stowing it. The train can still sway with the stride.
    const limit=pinned?.06:.75;
    lift=Math.min(limit,lift+(clamp(speed*.105+(air?.4:0),0,limit)-lift)*alpha);
    swing+=(clamp(stride*.11+turn*.18,-.29,.29)-swing)*alpha;
    shorten+=((seated?.61:long?1.13:1)-shorten)*alpha;
    // Rotate the pleated train about its yoke rather than the stomach.
    for(const panel of cloth){
      panel.scale.y=shorten;
      panel.rotation.set(lift*.57+Math.sin(time*3.8)*lift*.045,0,swing);
      panel.position.set(.51*shorten*Math.sin(swing),.51*(1-shorten*Math.cos(swing)),-.51*shorten*Math.sin(panel.rotation.x));
    }
  }
  function grasp(actor,preview=false){
    const {weapon,shield,offhand,ranged}=preview?companionHands(actor,true):actor;
    hands[0].morphTargetInfluences[0]=weapon?1:0;
    hands[1].morphTargetInfluences[0]=shield||offhand||ranged?1:0;
  }
  return {gear,grasp,cloak:{pose,dispose(){}}};
}
