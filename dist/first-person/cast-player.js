import * as T from 'three';
import {castId,isCastSpirit} from './cast-identity.js';
import {useOriginalModel} from './model-selection.js';
import {acquireCast} from './cast-assets.js';
import {castSpirit} from './people-spirits.js';
import {supportsWear} from './avatar-outfit.js';
import {mouthOpening} from './people-speech.js';
import {fitTrent} from './trent.js';

const faceParts=new Set(['face','eyes','teeth','brows','lashes','beard','hair','headgear']);

// Watch the fitting on this rig, even for a cached file. A completion for
// a discarded rig or a previous distance level can only update its own fit.
function watchFit(ready){
  const fit={ready};
  ready.then(ok=>{fit.fitted=ok;},()=>{fit.fitted=false;});
  return fit;
}

// The cast reports its current fit without requesting distant assets.
// Creature rigs with a separate fitting pass expose a promise on demand.
export function modelAppearance(entry,framed,distance){
  const data=entry.model.userData;
  if(!data.monsterId)return data.castFit;
  if(!framed&&distance>21)entry.fit=undefined;
  else if(framed||distance<=16){
    const ready=data.monsterReady;
    if(ready&&entry.fit?.ready!==ready)entry.fit=watchFit(ready);
  }
  return entry.fit;
}

// Lift only the cloth lying over the pauldrons. Keep the neck and the
// circular brooch in place as the wearer puts on a breastplate.
function raisedMantle(source,height){
  const fit=source.clone(),p=fit.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const hem=T.MathUtils.smoothstep(.928-y/height,0,.146);
    const lift=hem*T.MathUtils.smoothstep(Math.abs(x)/height,.053,.13);
    p.setXYZ(i,x*(1-.08*lift),y+height*(.046*lift+.009*hem),z*(1+.055*hem));
  }
  return fit;
}

// Rowena's hanging cuffs and fingers touch the skirt in the fitted pose.
// The two share some hip weights, which stretch into ribbons when she
// raises her arms. Follow the seams of the separate pieces, including
// vertices split at UV boundaries, to free just the sleeves and hands.
function raisedSleeves(source){
  const g=source.clone(),{position:p,skinIndex:joints,skinWeight:weights}=g.attributes;
  const seams=new Map(),parent=new Uint32Array(p.count);
  function root(i){
    while(parent[i]!==i)i=parent[i]=parent[parent[i]];
    return i;
  }
  for(let i=0;i<p.count;i++){
    const key=p.getX(i)+','+p.getY(i)+','+p.getZ(i);
    parent[i]=seams.get(key)??i;
    seams.set(key,parent[i]);
  }
  const a=g.index.array;
  for(let i=0;i<a.length;i+=3){
    parent[root(a[i+1])]=root(a[i]);
    parent[root(a[i+2])]=root(a[i]);
  }
  const centre=new Uint8Array(p.count);
  for(let i=0;i<p.count;i++)if(Math.abs(p.getX(i))<.10||p.getY(i)<.6)centre[root(i)]=1;
  for(let i=0;i<p.count;i++){
    const upper=p.getX(i)<0?11:16;
    if(centre[root(i)]){
      for(let j=0;j<4;j++)if(joints.getComponent(i,j)===upper+1)joints.setComponent(i,j,2);
    }else if(p.getY(i)<1.1){
      const fore=1-T.MathUtils.smoothstep(p.getY(i),.93,1.1);
      joints.setXYZW(i,upper,upper+1,0,0);
      weights.setXYZW(i,1-fore,fore,0,0);
    }
  }
  return g;
}

// Preserve the actor object and all its joint, gameplay and inventory hooks.
// The wardrobe binds to the same animated bones, using the matrices from the
// studio pose. A camera or item can therefore follow the actor during a load.
export function dressCast(actor,obj,portrait){
  const id=castId(obj);
  // A castId on the live rig tells the camera to wait for a fitting.
  if(!id||useOriginalModel(id))return actor;
  actor.userData.castId=id;
  if(typeof createImageBitmap!=='function'||typeof DecompressionStream!=='function')return actor;
  const spirit=isCastSpirit(obj),skin=actor.children[0],bones=skin.skeleton.bones;
  if(bones.length!==(spirit?21:14))return actor;
  const data=actor.userData,{animate,dispose}=data;
  const wardrobe=new T.Group(),original=[];
  wardrobe.name='Fitted wardrobe';
  // Record just the original outfit. Later attachments are readied weapons,
  // armour, work tools and effects, and stay on their original tracks.
  // The private replay rig needs its free sleeves, gloves and mantle.
  // Replace only the head on that copy, leaving both wrists articulated.
  const replay=obj.finisher&&!spirit,mask=skin.layers.mask;
  const replace=replay?bones[2]:skin;
  replace.traverse(m=>{
    // The recruited ranger trades a welded bow for separate gloves and
    // a sash covering the opening across the middle of the tunic.
    if(id==='npc-010'&&obj.party&&(m.userData.tunic||m.parent===bones[5]||m.parent===bones[10]))return;
    if(m.isMesh&&m.material.blending!==T.AdditiveBlending)original.push([m,m.layers.mask]);
  });
  actor.add(wardrobe);
  const pieces=[],expression=[0,0,0,0,0,0,0];
  let lease,ready,rig,design,retired=false,active=false,hidden=false,last;
  const rest=new T.Matrix4();
  function show(enabled,hideOriginal=enabled){
    if(active===enabled&&hidden===hideOriginal)return;
    active=enabled;
    hidden=hideOriginal;
    wardrobe.visible=enabled;
    if(portrait)portrait.userData.fitted=enabled;
    for(const [m,mask] of original)m.layers.mask=hideOriginal?0:mask;
  }
  let hammer;
  function fit(file){
    design=file;
    rig=new T.Skeleton(bones,file.inverse);
    if(id==='npc-142')hammer=fitTrent(rig,wardrobe,skin);
    for(const {geometry,material,slot} of file.parts){
      if((obj.fallVariant!=null||replay)&&!spirit&&!faceParts.has(slot))continue;
      const surface=spirit?castSpirit(skin.material,slot,material.map):material;
      const mesh=new T.SkinnedMesh(geometry,surface);
      mesh.name='Cast '+slot;
      mesh.castShadow=mesh.receiveShadow=!spirit;
      mesh.bind(rig,rest);
      // Do not rescan skinned vertices every time a nearby actor first turns.
      mesh.boundingSphere=new T.Sphere(new T.Vector3(0,file.eye*.53,0),file.eye*.78+.78);
      wardrobe.add(mesh);
      pieces.push({mesh,slot,geometry});
    }
    show(true);
    update(...last);
  }
  function unfit(){
    show(false);
    for(const {mesh,raised} of pieces){
      mesh.removeFromParent();
      raised?.dispose();
      if(spirit)mesh.material.dispose();
    }
    pieces.length=0;
    if(hammer){hammer.dispose();wardrobe.clear();hammer=undefined;}
    rig?.dispose();
    rig=design=undefined;
  }
  function unload(){
    unfit();
    lease?.release();
    data.castFit=lease=ready=undefined;
  }
  function request(){
    if(retired)return Promise.resolve(false);
    if(ready)return ready;
    // Reuse a live party member's portrait from the first frame or keep
    // the base appearance for the entire replay if it is still loading.
    const ticket=lease=acquireCast(id,replay);
    ready=(async()=>{
      // Bind an already visible face before the first frame of the fall.
      // Even awaiting a resolved ticket briefly shows the base head.
      let file=ticket?.model;
      if(!file&&!replay)file=await ticket.ready;
      if(lease!==ticket||!file)return false;
      fit(file);
      return true;
    })().catch(err=>{
      // Keep the failed result until the actor leaves range. Retrying a
      // broken fit every frame would keep the camera waiting forever.
      if(lease===ticket)unfit();
      console.warn('Failed to fit '+id,err);
      return false;
    });
    data.castFit=watchFit(ready);
    return ready;
  }
  function update(time,walking,speaking=0,frame=0,framed,context){
    hammer?.update(context?.hammer,context?.delivery?.smith,context?.reunion);
    const o=context?.actor??obj;
    const helm=(o.party||context?.opening)&&supportsWear(o.outfit?.[0]??o.headgear,0);
    const cuirass=(o.party||context?.opening)&&supportsWear(o.outfit?.[9],9);
    // The combat and workshop rigs cut away fused props and replace arms
    // as tools are readied. Keep those exact cuts underneath the new face.
    const special=obj.fallVariant!=null||replay||skin.geometry.drawRange.count!==Infinity||
      (id==='npc-010'&&obj.party);
    skin.layers.mask=special&&!spirit?mask:0;
    const sleep=(frame&15)===13&&!walking;
    const cue=context?.delivery;
    if(portrait?.morphTargetInfluences){
      const src=portrait.morphTargetInfluences;
      for(let i=0;i<5;i++)expression[i]=src[i]||0;
    }else{
      expression[0]=cue?.jaw??cue?.mouth??(spirit?(.059-bones[4].position.y)/.017:mouthOpening(time,speaking));
      expression[1]=cue?.brow||0;
      expression[2]=sleep?1:Math.max(cue?.blink||0,
        spirit?(.138-bones[5].position.z)/.009:Math.max(0,1-14*Math.abs(time%4.2-1.3)));
      expression[3]=cue?.smile||0;
      expression[4]=(cue?.wink||0)*(1-expression[2]);
    }
    if(obj.fallVariant!=null)expression[2]=1;
    // Even a held grin or laugh must yield to lip contact. Blend it back
    // in on release, without suppressing the rest of the expression.
    const contact=cue?.contact??0;
    if(contact){
      const seal=Math.min(1,Math.abs(contact)*1.4);
      expression[0]+=(cue.jaw-expression[0])*seal;
      if(id==='npc-226')expression[3]*=1-seal;
    }
    // Dialogue amplitudes were authored for much smaller, stylized lips.
    // Keep the opening proportional to the shorter lower jaw of the children.
    expression[0]=T.MathUtils.clamp(expression[0],0,1)*(obj.shape===864?.30:.6);
    expression[5]=(cue?.spread??0)*(1-.55*Math.min(1,Math.abs(expression[3])));
    expression[6]=contact;
    if(cue?.smith){
      const p=cue.smith;
      expression[1]=T.MathUtils.clamp(expression[1]+.57*p.puzzled-.7*p.glare-.55*p.tense,-1,1);
      expression[2]=Math.max(expression[2],.77*p.sob,.36*p.slump,.24*p.pain);
      expression[3]=T.MathUtils.clamp(expression[3]+.35*p.soft-.63*p.pain-.4*p.tense,-1,1);
      if(p.whistle){
        expression[0]=.16*p.whistle;
        expression[5]=-.85*p.whistle;
      }
    }
    if(context?.reunion){
      const {squeeze,close}=context.reunion;
      expression[2]=Math.max(expression[2],squeeze);
      expression[3]+=.23*close*(1-Math.abs(expression[3]));
    }
    if(obj.shape===864)expression[3]*=.55;
    for(const piece of pieces){
      const {mesh,slot,geometry}=piece;
      if(slot==='headgear'||slot==='hair')mesh.visible=!helm;
      else if(slot==='locket')mesh.visible=!o.gaveLocket;
      else if(slot==='held')mesh.visible=!context?.battle&&!sleep;
      else if(slot==='cloak'){
        mesh.geometry=cuirass?(piece.raised??=raisedMantle(geometry,design.eye)):geometry;
      }
      else if(slot==='body'){
        mesh.visible=!special||spirit;
        if(id==='npc-144')mesh.geometry=context?.reunion?(piece.raised??=raisedSleeves(geometry)):geometry;
      }
      const morph=mesh.morphTargetInfluences;
      if(morph){
        const src=faceParts.has(slot)?expression:skin.morphTargetInfluences;
        for(let i=0;i<morph.length;i++)morph[i]=src?.[i]||0;
      }
    }
    if(!sleep&&obj.fallVariant==null)data.eyeHeight+=design.eye-design.origin;
  }
  // Never expose the original face while a portrait is being fitted.
  // The listener in a two-shot can be outside the player's normal radius.
  // The separate thresholds avoid repeated uploads at the survey boundary.
  last=[0,false,0,obj.frame??0,false,undefined];
  data.animate=(time,walking,speaking,frame,framed,context)=>{
    animate(time,walking,speaking,frame,framed,context);
    const portraitShot=framed||context?.reunion?.framed||context?.delivery?.shot!=null;
    const distance=portraitShot||context?.preview?0:context?.distance??0;
    if(distance>21){
      if(lease)unload();
      return;
    }
    if(!lease&&distance>16)return;
    last[0]=time;last[1]=walking;last[2]=speaking;last[3]=frame??obj.frame??0;
    last[4]=framed;last[5]=context;
    if(active)update(...last);
    else{
      show(false,!!portraitShot);
      if(!lease)request();
    }
  };
  Object.defineProperty(data,'castReady',{get:request});
  if(obj.fallVariant!=null)request();
  data.dispose=()=>{
    retired=true;
    unload();
    wardrobe.removeFromParent();
    dispose();
  };
  return actor;
}
