import * as T from 'three';
import {construction,batchGeometry} from './arch-geometry.js';
import {fallVariant} from './arch-remains.js';
import {fallenBounds} from './people-stance.js';

const half=Math.PI/2;
// Local +Z is the chest. Roll the pelvis and the rib cage separately.
// Each pair is in anatomical order (right, left), before the fall.
// Arms: reach, spread, elbow bend, sweep. Legs: lift, splay, knee, toe turn.
const poses=[
  {pitch:-half,roll:.10,twist:-.13,bend:.08,look:-.87,
    arms:[[.15,1.03,-.06,.48],[.13,.28,.16,-.37]],
    legs:[[.10,.02,.27,.51],[.52,.46,.94,1.02]]},
  {pitch:half,roll:-.09,twist:.12,bend:-.11,look:1.19,
    arms:[[-.32,.28,.29,-.16],[-.41,1.29,.19,1.06]],
    legs:[[.33,.51,.32,1.22],[.18,-.14,.16,.88]]},
  {pitch:-half,roll:1.23,twist:-.37,bend:-.17,look:-.49,
    arms:[[-1.35,-.28,-.42,-.69],[-1.13,.18,.39,.05]],
    legs:[[1.01,-.12,1.48,.16],[.36,-.08,.75,.32]]},
  {pitch:-half,roll:-.29,twist:.21,bend:-.14,look:.74,
    arms:[[.08,.46,.03,-.21],[.35,1.21,-.04,.86]],
    legs:[[.57,.39,1.06,1.06],[.08,-.13,.18,.58]]},
  {pitch:half,roll:.27,twist:-.19,bend:.17,look:-1.12,
    arms:[[-.29,1.14,.22,.59],[-.45,.53,.2,-.42]],
    legs:[[.09,-.06,.14,.76],[.56,.62,.67,1.29]]},
  {pitch:-half,roll:-1.34,twist:.33,bend:.22,look:.52,
    arms:[[-1.22,.26,.36,.05],[-1.01,-.15,-.36,-.62]],
    legs:[[.18,-.08,.38,.23],[1.15,-.12,1.52,.25]]}
];

// Keep the direction of a limb in the floor plane, pitching it until
// the next joint touches down. Clamp the reach to the actual bone length.
function lower(bone,end,height){
  const up=new T.Vector3(0,1,0);
  const parent=bone.parent;
  const inverse=parent.getWorldQuaternion(new T.Quaternion()).invert();
  const point=bone.getWorldPosition(new T.Vector3());
  const length=parent.getWorldScale(new T.Vector3()).y;
  const link=end.clone().applyQuaternion(bone.quaternion);
  const target=T.MathUtils.clamp((height-point.y)/(length*link.length()),-.94,.94);
  link.normalize();
  up.applyQuaternion(inverse);
  const angle=Math.asin(target)-Math.asin(T.MathUtils.clamp(link.dot(up),-1,1));
  bone.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(link.cross(up).normalize(),angle));
}

export function poseHuman({root,trunk,head,cape,sides,body,robe,rigid,winged},variant){
  const p=poses[variant];
  const roll=winged?0:rigid||robe?p.roll*.36:p.roll;
  root.rotation.set(winged?half:p.pitch,roll,0);
  trunk.rotation.set(.008,winged?0:p.twist,p.bend*(rigid?.46:1));
  head.rotation.set(-.04,p.look*(rigid?.73:1),-.09*Math.sign(p.look));
  // The standing cloak flares out behind the boots. Let it drape over
  // the backs of the legs instead of pointing up when lying face down.
  if(cape&&p.pitch>0)cape.rotation.x=body==='warrior'?-.295:-.12;
  const skin=root.parent,scale=skin.scale.y;
  skin.userData.fallJoints={trunk,head,sides};
  const depth=body==='smith'?.335:body==='warrior'?.256:body==='innkeeper'||body==='merchant'?.29:
    body==='king'||body==='monk'?.209:.166;
  skin.position.y=(depth+.055*Math.abs(Math.sin(roll))-root.position.y)*scale;
  for(const {k,upper,fore,thigh,shin,foot} of sides){
    const i=k>0?1:0;
    const [reach,spread,bend,sweep]=p.arms[i];
    const [lift,splay,knee,toe]=p.legs[i];
    // The liche's hem hangs from the pelvis. Keep both shins inside it.
    const freedom=body==='lich'?.09:robe||rigid?.46:1;
    const arm=body==='innkeeper'?.38:body==='monk'?.46:robe?.68:1;
    upper.rotation.set(reach*arm,0,k*spread*arm,'ZXY');
    fore.rotation.set(bend*arm,k*.22,k*sweep*arm,'ZXY');
    thigh.rotation.set(-lift*freedom,k*toe*(body==='lich'?.08:.31),k*splay*freedom,'ZXY');
    shin.rotation.set(knee*freedom,0,-k*knee*.34*freedom);
    foot.rotation.set(-.16,k*toe*.69,k*.07);
    if(body==='innkeeper'){
      // The folded cuffs share a seam with the apron on this coat.
      upper.rotation.x*=.35;
      fore.rotation.y=0;
    }else if(!rigid||body==='smith'){
      const top=roll*k<-.6;
      lower(upper,fore.position,(top?.36:.105)*scale);
      const palm=body==='smith'?new T.Vector3(0,-.414,0):
        new T.Vector3(k*.041,-.34,body==='farmer'?.09:.066);
      lower(fore,palm,(top?.21:.058)*scale);
    }
    if(!robe)lower(shin,foot.position,(roll*k<-.65?.15:.087)*scale);
  }
}

// A cape, bent cuff or boot can otherwise prop up the entire figure.
// Ease just the underside into the floor, in the posed frame. Transform
// the correction back through the blended joints so the garment keeps
// its rig, original normals, dye coordinates and smoothly weighted seams.
export function settleHuman(skin,extra,locks){
  skin.updateMatrixWorld(true);
  const point=new T.Vector3(),delta=new T.Vector3();
  const cushion=.052*skin.scale.y;
  const surface=y=>Math.max(0,y+cushion)**2/(4*cushion);
  // Mantles, hair, helmet rims and gloved hands have their own meshes.
  // Keep shared resources like hair cards private before bending them.
  if(extra)skin.traverseVisible(mesh=>{
    if(!mesh.isMesh||mesh===skin)return;
    const basis=new T.Matrix3().setFromMatrix4(mesh.matrixWorld).invert();
    let p=mesh.geometry.attributes.position,shared=mesh.parent===locks;
    for(let i=0;i<p.count;i++){
      mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
      if(point.y>=cushion)continue;
      if(shared){
        mesh.geometry=mesh.geometry.clone();
        p=mesh.geometry.attributes.position;
        extra.push(mesh);
        shared=false;
      }
      delta.set(0,surface(point.y)-point.y,0).applyMatrix3(basis);
      point.fromBufferAttribute(p,i).add(delta);
      p.setXYZ(i,point.x,point.y,point.z);
    }
  });
  // Capture the final pose now. A fitted outfit may arrive mid-fall, or
  // after the entire model has moved into a rotated inventory preview.
  const joints=skin.skeleton.bones.map((bone,i)=>new T.Matrix4()
    .multiplyMatrices(bone.matrixWorld,skin.skeleton.boneInverses[i]).multiply(skin.bindMatrix));
  const blend=new T.Matrix4(),basis=new T.Matrix3();
  function settle(geometry){
    const shared=geometry!==skin.geometry;
    let {position,skinIndex,skinWeight}=geometry.attributes;
    let result=geometry;
    for(let i=0;i<position.count;i++){
      if(!shared){
        skin.getVertexPosition(i,point).applyMatrix4(skin.matrixWorld);
        if(point.y>=cushion)continue;
      }
      blend.elements.fill(0);
      for(let j=0;j<4;j++){
        const weight=skinWeight.getComponent(i,j);
        if(!weight)continue;
        const transform=joints[skinIndex.getComponent(i,j)].elements;
        for(let k=0;k<16;k++)blend.elements[k]+=weight*transform[k];
      }
      if(shared){
        point.fromBufferAttribute(position,i).applyMatrix4(blend);
        if(point.y>=cushion)continue;
        // Fitted meshes share their source with standing creatures.
        if(result===geometry){
          result=geometry.clone();
          position=result.attributes.position;
        }
      }
      delta.set(0,surface(point.y)-point.y,0).applyMatrix3(basis.setFromMatrix4(blend).invert());
      point.fromBufferAttribute(position,i).add(delta);
      position.setXYZ(i,point.x,point.y,point.z);
    }
    return result;
  }
  settle(skin.geometry);
  return settle;
}

// The guard scan has a clenched fist fused to the pole. Give the fallen
// guard two free sleeves and lay a separate ash shaft and steel leaf flat.
// This is part of the costume, with no additional loot or collision.
const steel=new T.MeshStandardMaterial({vertexColors:true,roughness:.58});
// Landing point and bearing relative to the weapon hand. Leave room
// for the extended arm or knee on that side of each pose.
const landings=[
  [-.91,.14,.42],[-.72,-.15,-.21],[-.85,-.02,-.25],
  [-.71,.22,.19],[-.94,.11,.35],[-.88,-.11,-.24]
];
let spear;
export function droppedSpear(variant){
  if(!spear){
    const b=construction();
    const band=(c,y,w,h)=>b.cylinder('iron',c,0,y,0,w,h,w);
    band(0x73462c,-.124,.038,1.76);
    band(0x423836,-.98,.043,.062);
    band(0x494546,.742,.046,.15);
    for(const y of [.676,.699,.796])band(0xb29462,y,.048,.011);
    for(let j=0;j<10;j++)band(j%2?0x553321:0x442b1f,.126+.021*j,.043,.022);
    const blade=new T.LatheGeometry([[.019,.806],[.062,.834],[.042,.934],[.001,1.07]]
      .map(([r,y])=>new T.Vector2(r,y)),8);
    b.primitive(blade)('iron',0x8b949e,0,0,0,1,1,.31);
    spear=batchGeometry(b.finish()[0]);
    spear.rotateX(-half);
  }
  const weapon=new T.Mesh(spear.clone(),steel);
  weapon.name='Dropped spear';
  weapon.castShadow=weapon.receiveShadow=true;
  const [x,z,yaw]=landings[variant];
  weapon.position.set(x,.025,z);
  weapon.rotation.y=yaw;
  return weapon;
}

// A knockout can end in recovery or turn into a searchable body between
// frames. Fit the unarmed model lazily, then let the same short fall finish
// on either side of that transfer. Saved scenery starts fully settled.
export function humanFalls(model,obj,create){
  if(obj.fallVariant!=null||obj.remains)return model;
  const data=model.userData,{animate,dispose}=data;
  const standing=model.children.slice(),live=standing[0];
  let body,box,previous;
  function release(){
    if(!body)return;
    body.removeFromParent();
    body.userData.dispose();
    model.add(...standing);
    body=data.falling=undefined;
  }
  data.dispose=()=>{release();dispose();};
  data.collapse=variant=>{
    if(!body){
      body=create({...obj,frame:13,hp:0,fallVariant:variant});
      const skin=body.children[0],bones=skin.skeleton.bones;
      const {trunk,head,sides}=skin.userData.fallJoints;
      box=fallenBounds(body);
      const floor=box.min.y;
      body.position.y=.012-floor;
      box.translate(body.position);
      model.remove(...standing);
      model.add(body);
      const start=live.skeleton.bones.map(b=>b.quaternion.clone());
      const end=bones.map(b=>b.quaternion.clone());
      const y=skin.position.y,stand=live.position.y+(live.skeleton.bones[0].position.y-bones[0].position.y)*skin.scale.y;
      const spear=body.getObjectByName('Dropped spear'),rest=spear?.position.clone();
      if(spear){
        // The armed scan already has a bent elbow. Match that grip on
        // the free sleeve before blending it out to the resting angle.
        const elbow=sides.find(s=>s.k<0).fore;
        start[bones.indexOf(elbow)].multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-1.13));
      }
      const backward=variant===0||variant===3;
      let age=0;
      data.falling=dt=>{
        age+=dt;
        const ease=(a,b)=>T.MathUtils.smoothstep(age,a,b);
        const drop=ease(.035,.51),buckle=Math.sin(Math.PI*ease(0,.44));
        for(let i=0;i<bones.length;i++){
          const bone=bones[i],t=bone===head?ease(.14,.63):bone===bones[0]?drop:ease(.04,.59);
          bone.quaternion.slerpQuaternions(start[i],end[i],t);
        }
        for(const {thigh,shin} of sides){
          thigh.rotation.x-=.52*buckle;
          shin.rotation.x+=1.04*buckle;
        }
        trunk.rotation.x+=.32*buckle;
        // On a backward fall the heels stay planted longer. A forward
        // tumble needs clearance for the boot toes as the knees fold.
        const dip=backward?.075*ease(.08,.19)*buckle:-.03*Math.sin(Math.PI*ease(.24,.48));
        skin.position.y=y+(stand-y)*Math.cos(half*drop)-dip*skin.scale.y;
        // As weight shifts off the heels, the next contact can be a knee,
        // boot or sleeve. Fit the figure independently of the loose spear.
        if(age>0&&age<.63){
          body.updateWorldMatrix(true,false);
          const low=fallenBounds(skin,body,29).min.y;
          if(Number.isFinite(low))
            skin.position.y+=(floor+.006-low)*ease(0,.07)*(1-ease(.55,.63));
        }
        if(spear){
          const t=ease(0,.43),pitch=half*(1-t)+.052*Math.sin(Math.PI*ease(.43,.58));
          spear.rotation.set(pitch,spear.rotation.y,0,'YXZ');
          spear.scale.z=.92+.08*t;
          spear.position.set(-.28,1,.305).lerp(rest,t);
          spear.position.y=rest.y+1.011*spear.scale.z*Math.sin(pitch);
        }
        data.eyeHeight=(1.65-1.42*drop)*skin.scale.y;
        if(age>=.63)data.falling=undefined;
      };
    }
    model.updateMatrixWorld(true);
    return box.clone().applyMatrix4(model.matrixWorld);
  };
  data.animate=(time,walking,speech,frame,framed,context)=>{
    const actor=context?.actor??obj;
    // A knockout in bed keeps the resting pose and its pillow alignment.
    if(!context?.inBed&&(actor.downed||actor.hp<=0&&((frame??actor.frame)&15)===13)){
      if(!body)data.collapse(fallVariant(actor));
      data.falling?.(previous==null||context?.reduceMotion?1:Math.max(0,time-previous));
    }else{
      release();
      animate(time,walking,speech,frame,framed,context);
    }
    previous=time;
  };
  if(obj.downed||obj.hp<=0&&(obj.frame&15)===13)data.animate(0,false,0,obj.frame);
  return model;
}
