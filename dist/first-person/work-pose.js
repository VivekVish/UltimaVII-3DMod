import * as T from 'three';

const {clamp,smoothstep,lerp}=T.MathUtils;
const vec=(...p)=>new T.Vector3(...p);

// In forearm bind space. The fitted sleeves share the locomotion skeleton,
// but their actual elbows, cuffs and palms are at different offsets.
const patterns={
  innkeeper:{elbow:[.166,0,-.131],palm:[.252,-.423,-.031],cuff:.322,apron:true},
  woman:{elbow:[.018,0,-.053],palm:[.094,-.257,.009],cuff:.188},
  monk:{elbow:[-.024,0,.008],palm:[.018,-.362,.041],cuff:.305},
  farmer:{elbow:[.012,0,-.091],palm:[.119,-.332,.012],cuff:.26},
  warrior:{elbow:[0,0,0],palm:[.014,-.31,.088]}
};

// At rest the inside of the sleeve touches the chest. Keep the apron
// anchored under the mantle when the elbows swing up past the belt.
function anchorApron(point,side){
  const outside=smoothstep(side*point.x,.078,.21);
  return lerp(1,outside,smoothstep(point.y,-.12,.06));
}

// The wardrobe's geometry and bind matrices are shared between actors.
// Give only the working copy two new pivots per hand. The distal weights
// close the fingers around small handles while leaving the thumb opposed.
function fitHands(mesh,arms,{cuff,apron}){
  const {geometry:source,skeleton:rig}=mesh,geometry=source.clone();
  const {position,skinIndex,skinWeight}=geometry.attributes;
  const bones=rig.bones.slice(),inverse=rig.boneInverses.slice();
  const point=vec();
  function joint(index,offset){
    const bone=new T.Bone();
    bone.position.copy(offset);
    bones[index].add(bone);
    bones.push(bone);
    inverse.push(new T.Matrix4().makeTranslation(-offset.x,-offset.y,-offset.z).multiply(inverse[index]));
    return bone;
  }
  for(const arm of arms){
    const {index,palm}=arm,w=bones.length;
    arm.wrist=joint(index,palm);
    arm.fingers=joint(w,vec(0,-.018,0));
    for(let i=0;i<position.count;i++){
      let upper=0,fore=0;
      for(let j=0;j<4;j++){
        const bone=skinIndex.getComponent(i,j);
        if(bone===index)fore+=skinWeight.getComponent(i,j);
        if(bone===index-1)upper+=skinWeight.getComponent(i,j);
      }
      if(!upper&&!fore)continue;
      point.fromBufferAttribute(position,i).applyMatrix4(inverse[index]);
      if(apron){
        const armWeight=anchorApron(point,arm.k);
        if(armWeight<1){
          skinIndex.setXYZW(i,1,index-1,index,0);
          skinWeight.setXYZW(i,1-(upper+fore)*armWeight,upper*armWeight,fore*armWeight,0);
        }
      }
      if(fore<.35)continue;
      // Seated and crouching morphs move the original hanging hands out
      // of the skirt. The IK now carries them clear of it independently.
      const rest=1-smoothstep(-point.y,0,cuff);
      for(const morph of geometry.morphAttributes.position??[])
        morph.setXYZ(i,rest*morph.getX(i),rest*morph.getY(i),rest*morph.getZ(i));
      const turn=smoothstep(-point.y,cuff,-palm.y);
      if(turn<=0)continue;
      const flex=smoothstep(palm.y-point.y,0,.042);
      skinIndex.setXYZW(i,index,w,w+1,0);
      skinWeight.setXYZW(i,1-turn,turn*(1-flex),turn*flex,0);
    }
  }
  const skeleton=new T.Skeleton(bones,inverse);
  mesh.geometry=geometry;
  mesh.skeleton=skeleton;
  return {mesh,dispose(){
    mesh.geometry=source;
    mesh.skeleton=rig;
    for(const arm of arms){
      arm.wrist.removeFromParent();
      arm.wrist=arm.fingers=null;
    }
    geometry.dispose();
    skeleton.dispose();
  }};
}

function sleeve(bones,k,pattern){
  const index=k<0?5:10,fore=bones[index],upper=bones[index-1];
  const shoulder=upper.position.clone(),hinge=fore.position.clone();
  const mirror=([x,y,z])=>vec(x*k,y,z);
  const offset=mirror(pattern.elbow),palm=mirror(pattern.palm);
  const humerus=hinge.clone().add(offset),radius=palm.clone().sub(offset);
  const a=humerus.length(),b=radius.length();
  humerus.normalize();
  radius.normalize();
  return {k,fore,upper,index,palm,a,b,shoulder,goal:vec(),weight:0,
    set(hand,weight){
      this.hand=hand;
      this.weight=hand?weight*(hand.weight??1):0;
    },
    solve(trunk,brace){
      const w=this.weight;
      if(!w)return;
      const axis=trunk.worldToLocal(this.goal.copy(this.hand)).sub(shoulder);
      const reach=axis.length();
      if(reach<1e-5)return;
      axis.divideScalar(reach);
      // Let the clavicle follow the hand for the last few centimetres.
      const slide=clamp(reach-a-b+.026,0,.085);
      upper.position.addScaledVector(axis,slide*w);
      const d=clamp(reach-slide,Math.abs(a-b)+.001,a+b-.001);
      // A cook working over a solid surface flares the elbows to
      // keep the sleeve clear while the heel of the hand presses down.
      const pole=vec(k*.89,-1+brace*.95,-.48);
      const elbow=pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      const span=(a*a-b*b+d*d)/(2*d);
      elbow.multiplyScalar(Math.sqrt(Math.max(0,a*a-span*span))).addScaledVector(axis,span);
      const lower=axis.multiplyScalar(d).sub(elbow).normalize();
      const lift=new T.Quaternion().setFromUnitVectors(humerus,elbow.normalize());
      const flex=new T.Quaternion().setFromUnitVectors(radius,lower);
      if(this.wrist){
        const {grip=0,press=0,roll=0,pitch=0,yaw=0}=this.hand;
        // Guide the palm in the actor's frame even as the shoulders turn.
        // Split pronation across forearm and wrist, preserving elbow length.
        const aim=new T.Quaternion().setFromEuler(new T.Euler(pitch-Math.PI/2,yaw,0,'YXZ'));
        aim.multiply(new T.Quaternion().setFromAxisAngle(vec(0,1,0),-k*press*Math.PI/2-roll));
        aim.premultiply(trunk.parent.quaternion.clone().multiply(trunk.quaternion).invert());
        const align=new T.Quaternion().setFromUnitVectors(radius.clone().applyQuaternion(aim),lower);
        flex.slerp(align.multiply(aim),.51);
        aim.premultiply(flex.clone().invert());
        this.wrist.quaternion.slerp(aim,w*Math.min(.62+.38*press,1.57/aim.angleTo(this.wrist.quaternion)));
        this.fingers.rotation.z=w*k*(.28*press-.85*grip);
      }
      upper.quaternion.slerp(lift,w);
      fore.quaternion.slerp(flex.premultiply(lift.invert()),w);
      // Rotate around the centre of the real sleeve. The inherited pivot
      // can be well inside the apron, particularly on the publican.
      fore.position.copy(hinge).add(offset).sub(vec().copy(offset).applyQuaternion(fore.quaternion));
    },
    reset(){
      this.wrist?.quaternion.identity();
      if(this.fingers)this.fingers.rotation.z=0;
      upper.position.copy(shoulder);
      fore.position.copy(hinge);
      upper.rotation.y=fore.rotation.y=0;
    }
  };
}

function worker(model,pattern){
  const data=model.userData,skin=model.children[0],bones=skin.skeleton.bones;
  const [root,trunk,head]=bones,waist=trunk.position.z;
  const arms=[sleeve(bones,-1,pattern),sleeve(bones,1,pattern)];
  const centre=vec(),target=vec();
  let hands;

  function pose(p){
    const weight=p.weight??1;
    arms[0].set(p.right,weight);
    arms[1].set(p.left,weight);
    centre.set(0,0,0);
    let low=0,total=0;
    for(const arm of arms){
      if(!arm.weight)continue;
      centre.addScaledVector(target.copy(arm.hand),arm.weight);
      total+=arm.weight;
      const point=skin.worldToLocal(target);
      low=Math.max(low,arm.weight*smoothstep(.13-point.y,0,.85));
    }
    if(total)centre.divideScalar(total);
    const seated=p.seated||skin.morphTargetInfluences[1]>.4;
    const bend=seated||p.walking?0:low;
    const crouch=skin.morphTargetInfluences[0];
    const dip=.385*(1-crouch)*bend;
    skin.morphTargetInfluences[0]+=(1-crouch)*bend;
    const mesh=model.getObjectByName('Cast body');
    if(hands&&hands.mesh!==mesh){hands.dispose();hands=null;}
    if(mesh&&pattern.cuff)hands??=fitHands(mesh,arms,pattern);
    if(mesh?.morphTargetInfluences)mesh.morphTargetInfluences[0]=skin.morphTargetInfluences[0];
    root.position.y-=dip;
    const reach=Math.min(weight,total);
    const side=total?clamp(skin.worldToLocal(target.copy(centre)).x,-.42,.42):0;
    trunk.position.z=waist+bend*.07;
    trunk.rotation.y+=weight*(p.twist??0)+side*.29*reach;
    trunk.rotation.z-=side*.22*reach;
    const limit=.62*reach+.31*bend+.50*smoothstep(bend,.63,1);
    trunk.rotation.x+=(p.lean??0)*weight+(p.walking?.02:seated?.13:.11)*reach+.61*bend;
    // Find a shared torso angle for both targets, leaving a little bend
    // at the elbow. A pot carried on the walk keeps the captured gait.
    if(!p.walking){
      for(let i=0;i<6;i++){
        let over=0;
        for(const arm of arms)if(arm.weight){
          const dist=trunk.worldToLocal(target.copy(arm.hand)).distanceTo(arm.shoulder);
          over=Math.max(over,(dist-arm.a-arm.b+.021)*arm.weight);
        }
        const step=Math.min(over*1.85,.25,limit-trunk.rotation.x);
        if(step<.002)break;
        trunk.rotation.x+=step;
      }
    }
    if(p.look||total){
      const at=trunk.worldToLocal(target.copy(p.look||centre)).sub(head.position);
      const pitch=Math.atan2(-at.y,Math.hypot(at.z,at.x));
      const yaw=Math.atan2(at.x,Math.max(.16,at.z));
      head.rotation.x=lerp(head.rotation.x,clamp(.68*pitch,-.63,.66),weight);
      head.rotation.y=lerp(head.rotation.y,clamp(.61*yaw,-.68,.68),weight);
    }
    data.eyeHeight-=skin.scale.y*(dip+head.position.y*(1-Math.cos(trunk.rotation.x)));
    for(const arm of arms)arm.solve(trunk,p.brace??0);
  }
  function reset(next){
    if(!next&&hands){hands.dispose();hands=null;}
    trunk.position.z=waist;
    for(const arm of arms)arm.reset();
  }
  return {pose,reset,dispose:reset};
}

// Call after the actor's ordinary motion. Palm centres and gaze are in
// world space. The next animate() restores any extra joint offsets.
export function workPose(model,pose){
  const data=model.userData,pattern=patterns[data.workBody];
  if(!pattern||!pose||pose.weight===0)return;
  data.worker??=worker(model,pattern);
  data.worker.pose(pose);
}
