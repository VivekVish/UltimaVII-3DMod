// The cast's fitted heads have been sculpted into the bind space of the
// creature they belong to. No second pose controller or animation clock.
import * as T from 'three';
import {acquireCast} from './cast-assets.js';
import {useOriginalModel} from './model-selection.js';
import {mouthOpening} from './people-speech.js';

// Dialogue can cut to a speaker beyond the normal survey distance.
export function monsterDistance(framed,context){
  return framed||context?.preview||context?.delivery||context?.reunion?0:context?.distance??0;
}

function monsterLook({shape,npc}) {
  switch(shape){
    case 380: return npc===107?'iskander':'cyclops';
    case 501: return 'cyclops';
    case 861: return npc===111?'gharl':'hill-troll';
    case 533: return 'troll';
    case 354: return 'lich';
    case 519: return npc===141?'horance':'lich';
    case 952: return 'ferryman';
    case 1015: return 'golem';
  }
}

// Keep the original index available for distant views. All panels in
// these rigs have their own vertices, including accessories on the head.
function selectPanels(g,first,last,ornaments){
  const src=g.index.array,idx=g.attributes.skinIndex;
  const keep=[];
  for(let i=0;i<src.length;i+=3){
    const v=src[i],joint=idx.getX(v);
    if(joint<first||joint>last||ornaments?.some(([a,b])=>v>=a&&v<b))
      keep.push(v,src[i+1],src[i+2]);
  }
  return new T.BufferAttribute(new src.constructor(keep),1);
}

function spectralMask(geometry){
  // Reuse the cowl's translucent material and the original dissolve, light
  // and attack uniforms. Tuck the nape inside the opaque folds of the hood.
  const g=new T.BufferGeometry(),p=geometry.attributes.position;
  const weave=new Float32Array(p.count*4);
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i),y=p.getY(i);
    const fade=T.MathUtils.smoothstep(z,-.005,.09)
      *T.MathUtils.smoothstep(y,-.17,-.11);
    weave.set([.52+.59*fade,.977*fade,0,2],4*i);
  }
  g.setAttribute('weave',new T.BufferAttribute(weave,4));
  g.setAttribute('position',p.clone());
  g.setAttribute('normal',geometry.attributes.normal.clone());
  g.setIndex(geometry.index.clone());
  return g;
}

export function fitMonster(model,obj,look=monsterLook(obj),ornaments){
  if(!look||obj.remains||useOriginalModel(look))return model;
  if(typeof createImageBitmap!=='function'||typeof DecompressionStream!=='function')return model;
  const ghost=look==='ghost',gargoyle=look.startsWith('gargoyle')||look==='forskis';
  const whole=['cyclops','iskander','hill-troll','lich','horance','ferryman'].includes(look);
  const skin=ghost?model.children[0].userData.cowl:model.children[0];
  const wear=look==='troll'&&skin.skeleton.bones[0].userData.trollWear;
  const old=skin.geometry,mask=skin.layers.mask;
  const data=model.userData,{animate,dispose}=data,meshes=[];
  let partial,ready,lease,body,sparks,retired=false;
  const last=[0,false,0,obj.frame,false,undefined];
  data.monsterId=look;

  function pose(time,walking,speech=0,frame=obj.frame,framed,ctx){
    const actor=ctx?.actor??obj,fallen=actor.fallVariant!=null||actor.hp<=0||ctx?.defeated;
    if(sparks){
      // The skeleton rig animates the jaw directly, with no face morphs.
      sparks.visible=!fallen&&!actor.asleep&&(walking||(frame&15)!==13);
      return;
    }
    const cue=ctx?.delivery,attack=ctx?.battle?.thrust||0;
    const cycle=(time+.61*Math.abs(actor.id??0))%4.17;
    const blink=fallen||((frame&15)===13&&!walking)?1:
      Math.max(cue?.blink||0,1-Math.min(1,Math.abs(cycle-.55)*12));
    const jaw=cue?.jaw??cue?.mouth??mouthOpening(time,speech);
    const snarl=(look==='troll'?.12:0)+attack*.64+.34*(ctx?.battle?.flinch||0);
    const values=[fallen?.22:Math.min(1,jaw*.72+snarl),cue?.brow||0,blink,cue?.smile||0,
      (cue?.wink||0)*(1-blink),cue?.spread||0,cue?.contact||0];
    for(const m of meshes){
      const morph=m.morphTargetInfluences;
      if(morph)for(let j=0;j<morph.length;j++)morph[j]=values[j];
    }
  }
  function release(){
    for(const m of meshes){
      m.removeFromParent();
      if(ghost||m.userData.settled)m.geometry.dispose();
    }
    meshes.length=0;
    skin.layers.mask=mask;
    skin.geometry=old;
    lease?.release();
    body?.release();
    lease=body=ready=sparks=undefined;
  }
  function fit(file,bodyFile){
    if(ghost){
      partial??=old.clone();
      partial.setDrawRange(0,skin.userData.hoodCount);
      const face=new T.Mesh(spectralMask(file.parts[0].geometry),skin.material);
      face.name='Monster face';
      skin.add(face);
      meshes.push(face);
    }else{
      if(!whole&&!partial){
        // The gargoyle face rig includes two gaze, two lid and two brow
        // controls after its jaw. The other heads use only two or three.
        const [first,last]=gargoyle?[4,11]:look==='gharl'?[3,5]:[2,3];
        partial=old.clone();
        if(bodyFile)partial.setIndex(selectPanels(old,0,15,wear));
        else partial.setIndex(selectPanels(old,first,last,ornaments));
      }
      for(const {slot,geometry,material} of file.parts.concat(bodyFile?.parts??[])){
        const settled=skin.userData.settle?.(geometry)??geometry;
        const m=new T.SkinnedMesh(settled,material);
        m.userData.settled=settled!==geometry;
        if(slot==='sparks'){
          sparks=m;
          material.emissive.setHex(look==='lich'?0xff5016:0x65d8ed);
        }else if(look==='ferryman'&&slot!=='robe')m.material=skin.material;
        m.name='Monster '+slot;
        m.bind(skin.skeleton,skin.bindMatrix);
        m.boundingSphere=skin.boundingSphere.clone();
        m.castShadow=m.receiveShadow=true;
        skin.add(m);
        meshes.push(m);
      }
    }
    if(whole)skin.layers.mask=0;
    else skin.geometry=partial;
    pose(...last);
    last[5]=undefined;
  }
  function request(){
    if(retired)return Promise.resolve(false);
    if(ready)return ready;
    const ticket=lease=acquireCast('monster-'+look);
    if(wear)body=acquireCast('monster-troll-body');
    ready=Promise.all([ticket.ready,body?.ready]).then(([file,bodyFile])=>{
      if(lease!==ticket||!file)return false;
      if(body&&!bodyFile)return false;
      fit(file,bodyFile);
      return true;
    }).catch(err=>{
      if(lease===ticket)release();
      console.warn('Failed to fit '+look,err);
      return false;
    });
    return ready;
  }
  data.animate=(time,walking,speech,frame,framed,ctx)=>{
    animate(time,walking,speech,frame,framed,ctx);
    const range=monsterDistance(framed,ctx);
    if(range>21){
      if(lease)release();
      return;
    }
    if(range>16&&!lease)return;
    if(meshes.length)pose(time,walking,speech,frame,framed,ctx);
    else{
      last[0]=time;last[1]=walking;last[2]=speech;
      last[3]=frame;last[4]=framed;last[5]=ctx;
      if(!lease)request();
    }
  };
  Object.defineProperty(data,'monsterReady',{get:request});
  data.dispose=()=>{
    retired=true;
    release();
    partial?.dispose();
    dispose();
  };
  if(obj.fallVariant!=null)request();
  return model;
}
