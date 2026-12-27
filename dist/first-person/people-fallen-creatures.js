import {Quaternion,Vector3} from 'three'

// Directions in the plane of the floor, measured outwards from the feet.
// Each row describes a pair of arms and legs, mirrored for the other side.
// The elbow and knee bend independently of the shoulder and hip.
const poses=[
  // An arm flung above the ear, the opposite knee drawn up.
  [[1.67,2.81,.13,.06],[.27,.78,.81,-.35]],
  // Face down with a bent arm beside the head and one trailing hand.
  [[1.02,2.65,.76,-.36],[.09,.37,.04,.17]],
  // A crooked elbow and one leg thrown wide on a twisted back.
  [[.73,-.39,.95,.06],[1.36,1.92,.11,-.08]]
]

// The rigs differ in size, joint offsets and limb length. Solve the pitch
// needed to reach a given height, then swing the link parallel to the floor.
function lay(link,end,spread,twist,drop){
  const {x,y,z}=end.position
  const offset=z*Math.cos(twist)-x*Math.sin(twist)
  const pitch=Math.atan2(offset,-y)+Math.asin(Math.max(-1,Math.min(1,drop/Math.hypot(offset,y))))
  link.rotation.set(pitch,twist,spread,'ZXY')
}

export function fallenCreature(variant,root,spine,head,limbs,depth,{winged,bulky}={}){
  const leading=variant%2?1:-1,style=variant>>1
  // Wings fold over the back, so always put a winged chest face down.
  const up=winged||style===1?-1:1
  // Drops are fractions of the torso depth. Leave room for a golem's
  // massive fists and heels, and for the toes when lying face down.
  const elbow=bulky?.38:.49,wrist=bulky?.45:.58
  const ankle=(up<0?.51:.63)-(bulky?.07:0)
  root.position.set(0,depth,0)
  root.rotation.set(-up*Math.PI*.5,0,0)
  spine.rotation.set(0,leading*(style===2?.18:-.07),leading*(style===2?.22:-.09))
  if(head)head.rotation.set(-.05,leading*(up<0?1.15:style===0?.88:-.63),-.13*leading)
  const inverse=new Quaternion(),point=new Vector3()
  for(const limb of limbs){
    const {k,foot,hand}=limb
    const arm=limb.arm??limb.upper??limb.shoulder,fore=limb.fore??limb.elbow
    const thigh=limb.thigh??limb.hip,shin=limb.shin??limb.knee
    const [reach,bend,spread,fold]=poses[style][k===leading?0:1]
    const shoulder=spine.position.z+point.copy(arm.position).applyQuaternion(spine.quaternion).z
    const twist=k*Math.sign(bend-reach)
    // A golem's long reach needs a tighter fold inside the body footprint.
    lay(arm,fore,k*reach*(bulky?.78:1),twist*1.21,shoulder+up*depth*elbow)
    lay(fore,hand,k*bend*(bulky?1.12:1),twist*.98,up*depth*(wrist-elbow))
    // Convert both directions back to parent space. The hand hangs loose.
    fore.quaternion.premultiply(inverse.copy(arm.quaternion).invert())
    arm.quaternion.premultiply(inverse.copy(spine.quaternion).invert())
    hand.rotation.set(-.04*up,k*.21,k*(k===leading?.14:-.04))

    shin.position.x=foot.position.x=0
    const knee=up>0&&spread>.5?-.29:bulky?.34:.42
    const turn=k*(spread>.5?1.26:.47)
    lay(thigh,shin,k*spread,turn,up*depth*knee)
    lay(shin,foot,k*fold,turn,up*depth*(ankle-knee))
    foot.rotation.set(-.19,k*(up<0?1.43:1.03),k*fold,'ZXY')
    foot.quaternion.premultiply(inverse.copy(shin.quaternion).invert())
    shin.quaternion.premultiply(inverse.copy(thigh.quaternion).invert())
  }
}
