import {Bone,Matrix4,Vector3,Quaternion,Euler,MathUtils} from 'three';
import {openCageRibs} from './arch-skara.js';
import {createTrentHand} from './trent-hand.js';

const {smoothstep,clamp}=MathUtils;
const {hypot,atan2}=Math;

// Contact in Trent's ground frame, at the bottom of the iron head.
const strike=new Vector3(-.46,.93,1.12);
const reach=hypot(strike.x,strike.z);

// The path eggs stop him on whole tiles. Plant his feet within reach of
// an intact rib of the open cage, keeping Exult's route and inventory.
export function cageStation(o,objects){
  if(o.shape!==317||o.npc!==142||o.schedule!==29||o.hp<=0||o.asleep||o.hostile)return;
  const cage=objects.find(c=>c.shape===747&&c.frame===2&&c.z===o.z);
  if(!cage)return;
  const x=cage.x-(cage.w-1)/2,z=cage.y-(cage.d-1)/2;
  // At either end he can reach across the front of the rib. Working
  // on the far shoulder also keeps his back clear of the west wall.
  const end=Math.abs(o.y-z)>openCageRibs.at(-1)[0]&&Math.abs(o.x-x)<1;
  let best=Infinity,station;
  for(const [along,width] of openCageRibs){
    const side=end?width*.59:clamp(o.x-x,-width*.59,width*.59);
    const point=new Vector3(x+side,cage.z*.5+strike.y,z+along);
    const dx=point.x-(end?x:o.x),dz=point.z-o.y,d=hypot(dx,dz);
    const gap=Math.abs(d-reach);
    if(gap>=best||d>12||d<.4)continue;
    best=gap;
    station={point,near:gap<1.4,yaw:atan2(dx,dz)-atan2(strike.x,strike.z),
      x:point.x-reach*dx/d,z:point.z-reach*dz/d};
  }
  return station;
}

// Patrol_schedule raises the hammer three 200 ms ticks before effect
// 45. The ghost substitutes frame 7 for 4 and 3 for 15. Waiting for the
// latter would put the blow a whole tick behind the clang. Include
// the mixer's ~50 ms lead time in the travel to impact.
export function hammerStroke(){
  const travel=.65,period=2.4;
  let raised=false,remaining=Infinity,age=Infinity,repeat=Infinity,lift=0;
  return (frame,dt,talking,acting)=>{
    const up=(frame&15)===7||(frame&15)===4;
    if(up&&!raised)remaining=travel;
    else if(!talking)remaining-=dt;
    // A late survey may catch only the end of the raised pose.
    if(!up&&raised&&Number.isFinite(remaining))remaining=0;
    raised=up;
    age+=dt;
    // Click waits suspend the patrol. Continue the same swing and pace
    // through speech, page changes and reply menus, then yield to Exult.
    if(talking){
      if(repeat===Infinity)repeat=Number.isFinite(remaining)?remaining:Math.max(1,period-age);
      if(acting?.pause)repeat=.95;
      else repeat-=dt*(1+.28*(acting?.renew||0));
    }else repeat=Infinity;
    const until=talking?repeat:remaining;
    const hit=until<=1e-6;
    if(hit){
      age=0;
      if(talking)repeat+=period;
      else remaining=Infinity;
    }
    // Closing the dialogue may resume the patrol at a different point
    // in its swing. Ease back into it without delaying the next impact.
    const height=smoothstep(travel-until,0,.42)*(1-smoothstep(travel-until,.44,travel));
    lift=hit?0:lift+clamp(height-lift,-8*dt,6*dt);
    const drive=hit?1:Math.max(1-smoothstep(until,0,.2),1-smoothstep(age,.075,.54));
    return {lift,drive,hit};
  };
}

// The fitted smith carries a single sledge with both gloves wrapped
// around the haft. Move those as one piece. Solve back from each wrist
// to the short sleeve so the handle stays rigid throughout the stroke.
export function fitTrent(rig,wardrobe,skin){
  const [root,,trunk]=rig.bones;
  const torso=new Matrix4();
  // Only the fitted body uses these five spare slots. Leave the source
  // rig and the inverse matrices shared by cached models untouched.
  rig.boneInverses=rig.boneInverses.slice();
  function joint(index){
    const b=rig.bones[index]=new Bone();
    b.matrixAutoUpdate=false;
    rig.boneInverses[index]=new Matrix4();
    wardrobe.add(b);
    return b;
  }
  const hammer=joint(1),rotation=new Quaternion(),angles=new Euler();
  hammer.name='Trent hammer';
  const arms=[
    {upper:joint(11),fore:joint(12),shoulder:new Vector3(-.32,1.49,-.07),
      elbow:new Vector3(-.431,1.103,-.086),wrist:new Vector3(-.42,1.092,.25)},
    {upper:joint(16),fore:joint(17),shoulder:new Vector3(.32,1.49,-.07),
      elbow:new Vector3(.438,1.142,-.064),wrist:new Vector3(.422,.855,.065)}
  ];
  const base=new Vector3(),bend=new Vector3(),tip=new Vector3(),axis=new Vector3();
  const a=new Vector3(),b=new Vector3(),offset=new Vector3();
  const face=new Vector3(-.684,.836,.429);
  function align(bone,from,to,start,end){
    a.subVectors(to,from).normalize();
    b.subVectors(end,start).normalize();
    bone.matrix.makeRotationFromQuaternion(rotation.setFromUnitVectors(a,b));
    offset.copy(from).applyMatrix4(bone.matrix);
    bone.matrix.setPosition(offset.subVectors(start,offset));
  }
  const palm=new Matrix4(),outside=new Matrix4(),head=new Matrix4(),eyes=new Vector3();
  let hand;
  function update(work,acting,reunion){
    skin.updateMatrix();root.updateMatrix();trunk.updateMatrix();
    torso.copy(skin.matrix).multiply(root.matrix).multiply(trunk.matrix);
    if(acting){
      rig.bones[3].updateMatrix();
      head.copy(torso).multiply(rig.bones[3].matrix).multiply(rig.boneInverses[3]);
      acting.eyes=eyes.set(0,1.915,.093).applyMatrix4(head);
    }
    torso.multiply(rig.boneInverses[2]);
    const free=reunion?1:acting?Math.max(acting.palm,acting.fist,acting.hold):0;
    if(free<=.035)hand?.update(null);
    if(!work&&free<=.035){
      hammer.matrix.copy(torso);
      if(acting?.grip)hammer.matrix.elements[13]+=.045*acting.grip;
      for(const arm of arms){arm.upper.matrix.copy(torso);arm.fore.matrix.copy(hammer.matrix);}
      return;
    }
    const {lift=0,drive=0}=work??{};
    const rest=1-drive;
    const grip=(acting?.grip||0)*rest,lower=(acting?.rest||0)*rest;
    if(!reunion){
      hammer.matrix.makeRotationFromEuler(angles.set(.11-.31*rest-.83*lift+.15*lower,
        .56-.49*rest+.11*lift-.35*free,.16-.1*rest-.19*lift-.38*free+.12*grip,'YXZ'));
      offset.copy(face).applyMatrix4(hammer.matrix);
      const arc=.76*lift*(1-lift);
      hammer.matrix.setPosition(strike.x-offset.x-.23*rest-.02*lift-.08*lower,
        strike.y-offset.y+.10*rest+1.06*lift-.16*lower+.1*grip+(work?.rise??0),
        strike.z-offset.z-.52*rest+.06*lift+arc-.12*lower);
    }
    for(const {upper,fore,shoulder,elbow,wrist} of arms){
      base.copy(shoulder).applyMatrix4(torso);
      tip.copy(wrist).applyMatrix4(hammer.matrix);
      if(reunion&&wrist.x<0){
        // Reach around the near sleeve, below her arm, and curl the
        // fingers toward her back. The hammer has no part in this pose.
        const c=reunion.close;
        tip.set(-.47+.41*c,1.12-.06*c,.36+.10*c);
        angles.set(.1,1.52+1.08*c,1.53,'YXZ');
        outside.makeRotationFromEuler(angles).setPosition(tip);
      }else if(wrist.x>0&&free>.035){
        hand??=createTrentHand(wardrobe,wardrobe.getObjectByName('Cast body'));
        let open,item;
        if(reunion){
          const c=reunion.close;
          tip.set(.49-.17*c,1.33+.13*c,.41+.13*c);
          angles.set(2.65+.25*c,.74-.44*c,.46*c,'YXZ');
          open=.9-.16*c;
        }else if(acting.hold>Math.max(acting.fist,acting.palm)){
          // Extend an empty palm, then draw the keepsake up to his eyes.
          const {reach,slump}=acting;
          tip.lerp(offset.set(.135+.23*reach,1.43-.21*reach-.23*slump,.49+.16*reach+.1*slump),free);
          angles.set(-1.07-.35*reach,.52-.61*reach,Math.PI*.92,'YXZ');
          item=acting.item;
          open=item==='bar'?.45:.74;
        }else{
          const {palm:stop,fist}=acting;
          tip.lerp(offset.set(.54-.2*fist,1.51-.11*fist,.44+.1*stop),free);
          angles.set(.07-.69*fist,.49-.74*fist,.14+.45*fist,'YXZ');
          open=Math.max(stop,acting.unclench*.84);
        }
        palm.makeRotationFromEuler(angles).setPosition(tip);
        hand.update(palm,open,item,reunion?outside:null);
      }
      axis.subVectors(tip,base);
      const d=axis.length(),u=shoulder.distanceTo(elbow),v=elbow.distanceTo(wrist);
      axis.normalize();
      const along=clamp((u*u-v*v+d*d)/(2*d),0,u);
      bend.set(Math.sign(shoulder.x)*.55,-1,-.55);
      bend.addScaledVector(axis,-bend.dot(axis)).setLength(Math.sqrt(Math.max(0,u*u-along*along)));
      bend.add(base).addScaledVector(axis,along);
      align(upper,shoulder,elbow,base,bend);
      align(fore,wrist,elbow,tip,bend);
    }
  }
  // A last blow can catch him anywhere on his patrol. For just this draw,
  // line up the same two-handed grip with the brass boss of the closed cage.
  // Leave the live voice, eyelids and jaw running under the performance.
  const model=wardrobe.parent,headBone=rig.bones[3];
  model.userData.finishCage=(point,work)=>{
    const {lift,drive,look,nod,settle,breath}=work;
    const pose=[model,root,trunk,headBone].map(b=>[b,b.position.clone(),b.quaternion.clone()]);
    const joints=[hammer,...arms.flatMap(a=>[a.upper,a.fore])].map(b=>[b,b.matrix.clone()]);
    function restore(){
      for(const [b,p,q] of pose){b.position.copy(p);b.quaternion.copy(q);}
      for(const [b,m] of joints)b.matrix.copy(m);
      model.updateMatrixWorld(true);
    }
    try{
      model.position.set(point.x+reach,0,point.z);
      model.rotation.set(0,-Math.PI/2-atan2(strike.x,strike.z),0);
      root.position.set(0,.884,0);
      trunk.rotation.set(.17-.21*lift+.24*drive-.15*look+breath,.08-.13*lift+.15*drive+.12*look,0);
      headBone.rotation.set(.32+.11*lift-.13*drive-.33*look+.085*nod,
        -.29-.1*drive+.47*look,-.055*look+.04*settle);
      update({...work,rise:(point.y-strike.y)*drive-.17*settle});
      model.updateMatrixWorld(true);
      return restore;
    }catch(error){restore();throw error;}
  };
  function dispose(){delete model.userData.finishCage;hand?.dispose();}
  return {update,dispose};
}
