import * as THREE from 'three'
import { materials } from './arch-materials.js'
import {construction,batchGeometry} from './arch-geometry.js'
import { createPerson } from './people.js'
import { alligatorHide } from './people-alligator.js'
import { fallenSlime } from './people-slime.js'
import { fallenStone } from './people-guardian.js'
import { fallenDragon } from './people-dragon.js'
import { fallenHydra } from './people-hydra.js'
import { fallenGolem } from './people-golem.js'
import { hide } from './people-hide.js'
import { animalRemains, humanRemains, creatureYaw, dragonYaw } from './arch-remains.js'
import {isGargoyle} from './people-gargoyles.js'
import {workshopVictim} from './arch-workshop.js'
import {fallenScholar} from './arch-alagner.js'
import {isMillVictim} from './stable-layout.js'
import {millVictim} from './arch-sawmill-victims.js'

// In 06F8 the last two frames of the collapsing skeleton become
// 892/14 or 892/22. Both show a skull surrounded by scattered bones.
function scatteredBones(){
  const b=construction(),bone=0xc7b89c,ivory=0xe2d4b9,shade=0x917d63,hollow=0x241c18
  const ball=(color,...p)=>b.ball('iron',color,...p)
  b.origin(.03,0,.04,.26)
  ball(bone,0,.156,-.026,.249,.254,.302)
  ball(ivory,0,.124,.038,.23,.165,.185)
  ball(bone,0,.078,.098,.135,.09,.109)
  for(const s of [-1,1]){
    ball(shade,s*.052,.137,.112,.089,.098,.064)
    ball(hollow,s*.052,.137,.121,.077,.077,.053)
    ball(ivory,s*.051,.18,.109,.107,.026,.052,.11*s)
    ball(bone,s*.086,.101,.089,.065,.047,.061,.5*s)
    ball(hollow,s*.011,.093,.144,.016,.04,.017,.29*s)
    ball(bone,s*.062,.055,.04,.024,.038,.15,0,-.52)
  }
  ball(bone,0,.024,.111,.14,.037,.066)
  for(let i=-4;i<=4;i++){
    const z=.148-.0015*i*i
    b.block('iron',ivory,i*.014,.055,z,.012,.016,.018)
    if(i!==2)b.block('iron',ivory,i*.013,.04,z-.01,.011,.013,.016)
  }
  // The paired ends of each long bone rest on the same plane.
  for(const [x,z,length,yaw] of [[-.58,.15,.48,-.73],[.44,.42,.44,.98],
      [.55,-.26,.38,-.33],[-.11,-.63,.4,.33],[-.27,.56,.28,.23],
      [.59,.21,.22,1.1],[-.49,-.31,.21,-1.21]]){
    const r=length*.048
    b.origin(x,.012+r*1.54,z,yaw)
    b.cylinder('iron',bone,0,0,0,r*1.81,length,r*1.81,Math.PI/2)
    for(const s of [-1,1]){
      ball(bone,s*length*.45,0,0,r*4.3,r*2.4,r*2.4)
      for(const t of [-1,1])ball(t===1?bone:ivory,s*length*.5,0,t*r,r*3.2,r*3.08,r*2.86)
    }
  }
  const rib=b.primitive(new THREE.TorusGeometry(.146,.012,6,16,2.44))
  for(const [x,z,yaw] of [[-.31,-.14,2.84],[-.24,-.11,3.07],[.31,-.32,.38],[.12,.37,4.81]]){
    b.origin(x,.025,z,yaw)
    rib('iron',bone,0,0,0,1,1,1,0,Math.PI/2)
  }
  return batchGeometry(b.finish()[0])
}

// Destard 507/5 shows articulated remains in an ochre tunic and scarlet
// sash. Bake the dungeon skeleton in a resting pose with empty sockets.
function destardSkeleton(){
  const actor=createPerson({id:3,shape:528,frame:13,hp:0})
  const skin=actor.children[0],root=skin.skeleton.bones[0]
  const [back,leftHip,rightHip]=root.children
  const [head,leftArm,rightArm]=back.children
  head.rotation.y=-.573
  leftArm.rotation.set(.243,0,-.812)
  leftArm.children[0].rotation.set(.09,0,-1.443)
  rightArm.rotation.set(.198,0,1.078)
  rightArm.children[0].rotation.set(-.126,0,-1.849)
  for(const [hip,turn,bend] of [[leftHip,-.403,.19],[rightHip,.033,.282]]){
    hip.rotation.set(-bend,0,turn)
    const knee=hip.children[0]
    knee.rotation.set(2*bend+.153,0,.496)
    knee.children[0].rotation.set(-bend,.817,0)
  }
  actor.updateMatrixWorld(true)
  const g=skin.geometry,{position:p,color}=g.attributes,v=new THREE.Vector3()
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i)
    if(v.y>1.727&&v.z>.149&&Math.abs(v.x)<.075)color.setXYZ(i,.009,.006,.004)
    skin.applyBoneTransform(i,v).applyMatrix4(skin.matrixWorld)
    p.setXYZ(i,v.x,Math.max(.013,v.y),v.z)
  }
  g.computeVertexNormals()
  g.userData.bakedPaint=true
  const b=construction(),half=Math.PI/2
  b.primitive(g)('iron',0xffffff,0,0,0,1,1,1)
  actor.userData.dispose()
  // Profile rows run from the ragged hem to the neckline. Flatten the
  // underside against the cave floor, leaving the raised ribs intact.
  function cloth(c,rows,torn=false){
    const mesh=new THREE.LatheGeometry(rows.map(([z,r])=>new THREE.Vector2(r,-z)),32)
    const pos=mesh.attributes.position
    for(let i=0;i<pos.count;i++){
      const a=2*Math.PI*Math.floor(i/rows.length)/32
      const fold=1+.035*Math.sin(9*a+.4)+.026*Math.cos(13*a)
      const hem=torn&&!(i%rows.length)?.047*Math.sin(11*a):0
      pos.setXYZ(i,pos.getX(i)*fold,pos.getY(i)+hem,Math.max(-.132,pos.getZ(i)*.78*fold))
    }
    mesh.computeVertexNormals()
    b.primitive(mesh)('iron',c,0,.15,0,1,1,1,0,-half)
  }
  cloth(0xa57539,[[.205,.197],[.119,.211],[.012,.192],[-.088,.164],
    [-.196,.199],[-.339,.229],[-.463,.221],[-.538,.178],[-.584,.082]],true)
  cloth(0x991e22,[[-.016,.193],[-.038,.195],[-.077,.19],[-.101,.184]])
  cloth(0x5b3623,[[-.519,.197],[-.551,.174],[-.591,.083]])
  b.block('iron',0xd49a4f,.032,.301,-.054,.076,.015,.062,0,0,.083)
  b.block('iron',0x603826,.032,.311,-.054,.053,.012,.04,0,0,.083)
  for(let i=0;i<4;i++){
    for(const s of [-1,1])b.block('iron',0x5c381f,s*.026,.322-.003*i,-.368-.032*i,.076,.021,.012,0,0,s*.476)
  }
  return batchGeometry(b.finish()[0])
}

// Vertical scale after posing. Airborne and soft-bodied creatures settle
// down, while the alligator and dragon are already posed on the ground.
const proneHeight={
  381:.579,491:.52,492:1,494:.41,499:.39,504:1,505:.55,517:.41,524:.28,
  529:.12,661:.58,706:.41,1015:1
}

// Frame 13 initializes the resting pose, including closed eyes. Keep the
// whole figure still so the portrait, hair, clothing and props stay fitted.
// These models belong to the scenery, never to the live actor list.
function restingFigure(o,shape,x,z){
  const npc=o.liveNpc??-1
  const model=createPerson({npc,shape,id:npc>0?npc:o.fallenActor??shape,
    x:o.x,y:o.y,actor:1,frame:13,hp:0})
  model.rotation.y=creatureYaw(o)
  model.updateMatrixWorld(true)
  // The tailor removes faces by trimming the index. Unreferenced vertices
  // and hidden equipment must not lift the figure above the floor.
  const box=new THREE.Box3(),p=new THREE.Vector3()
  model.traverseVisible(mesh=>{
    if(!mesh.isMesh)return
    const {index,attributes:{position}}=mesh.geometry
    const seen=index&&new Uint8Array(position.count)
    for(let i=0;i<(index?.count??position.count);i++){
      const j=index?index.getX(i):i
      if(seen){
        if(seen[j])continue
        seen[j]=1
      }
      box.expandByPoint(mesh.getVertexPosition(j,p).applyMatrix4(mesh.matrixWorld))
    }
  })
  const center=box.getCenter(p)
  model.position.set(x-center.x,o.z*.5+.012-box.min.y,z-center.z)
  return model
}

// Bake generic creature poses once per appearance.
const poses = new Map()
export function fallenBody(o, x, z, variant) {
  if(variant==='destard'){
    if(!poses.has(variant))poses.set(variant,destardSkeleton())
    const subject=new THREE.Mesh(poses.get(variant).clone(),materials().iron)
    subject.name='Destard skeleton'
    subject.castShadow=subject.receiveShadow=true
    subject.position.set(x,o.z*.5,z)
    subject.rotation.y=1.368
    return subject
  }
  if(workshopVictim(o))return fallenScholar(x,z)
  if(isMillVictim(o))return millVictim(o.frame,x,z)
  const frame=o.frame&31
  if(o.shape===892&&(frame===14||frame===22)){
    if(!poses.has('bones'))poses.set('bones',scatteredBones())
    const subject=new THREE.Mesh(poses.get('bones').clone(),materials().iron)
    subject.name='Scattered bones'
    subject.castShadow=subject.receiveShadow=true
    subject.position.set(x,o.z*.5,z)
    subject.rotation.y=(frame===14?1.28:-.48)+(o.frame&32?Math.PI/2:0)
    return subject
  }
  // Inamo has a dedicated scene in the stable. Once moved, use the
  // same grounded gargoyle pose as other bodies of his kind.
  const animal=animalRemains(o)?.[0]??(o.shape===414&&frame===26?274:null)
  // Named creatures can have their own rig or share a body sprite with
  // another species. Keep the dedicated death poses for ordinary monsters.
  const source=o.liveShape??(o.body&&humanRemains(o))
  if(source&&(source!==animal||isGargoyle({npc:o.liveNpc,shape:source})||
      [375,382,477,478,479,784].includes(source)))return restingFigure(o,source,x,z)
  const shape=animal||319
  if (!poses.has(shape)) {
    // Slime frames encode neighbouring colonies. Use an isolated pool.
    const actor = createPerson(animal?{shape,id:shape,npc:-1,hp:0,remains:true,frame:shape===529?0:13}:
      {shape,npc:-1,human:1,remains:true,frame:13})
    actor.updateMatrixWorld(true)
    const skin = actor.children[0]
    const geometry = skin.geometry.clone()
    if(skin.material===hide)geometry.setAttribute('coatPosition',geometry.attributes.position.clone())
    const positions = geometry.attributes.position, p = new THREE.Vector3()
    for (let i=0;i<positions.count;i++) {
      p.fromBufferAttribute(positions,i)
      if(skin.isSkinnedMesh)skin.applyBoneTransform(i,p)
      p.applyMatrix4(skin.matrixWorld)
      positions.setXYZ(i,p.x,p.y,p.z)
    }
    geometry.deleteAttribute('skinIndex')
    geometry.deleteAttribute('skinWeight')
    if(animal){
      // Birds and spiders fold their limbs in their own rigs at zero HP.
      if([509,525,530].includes(shape))geometry.rotateZ(Math.PI*.49)
      if(shape===524)geometry.rotateX(Math.PI/2)
      if(shape===525)geometry.scale(.62,.62,.62)
      const height=proneHeight[shape]??.85
      geometry.scale(1,height,1)
      geometry.computeBoundingBox()
      const {min,max}=geometry.boundingBox
      geometry.translate(-(min.x+max.x)/2,-min.y,-(min.z+max.z)/2)
      // The prone reptiles' feet and tails are already fitted to the floor.
      const floor=shape===504||shape===381||shape===1015||shape===492 ? 0 : (max.y-min.y)*.105
      for(let i=0;i<positions.count;i++){
        let y=Math.max(floor,positions.getY(i))
        if(shape===504){
          // The party can step across the back at one native lift.
          // Preserve the round section of the tail, snout and paws
          // near the floor, easing the high shoulder into that limit.
          const x=Math.abs(positions.getX(i)),z=Math.abs(positions.getZ(i))
          const edge=THREE.MathUtils.smoothstep(Math.max(x,z-.93),.32,1.02)
          const t=y/(max.y-min.y),s=.71-.31*edge
          y=.495*t/(s+(1-s)*t)
        }
        positions.setY(i,y)
      }
    }
    geometry.computeVertexNormals()
    geometry.computeBoundingBox()
    geometry.translate(0,.012-geometry.boundingBox.min.y,0)
    geometry.computeBoundingSphere()
    poses.set(shape,geometry)
    actor.userData.dispose()
  }
  const finish=poses.get(shape).hasAttribute('coatPosition')?hide:
    animal===492?alligatorHide:animal===529?fallenSlime:
    animal===753?fallenStone():animal===504?fallenDragon():animal===381?fallenHydra():animal===1015?fallenGolem():materials().iron
  const subject = new THREE.Mesh(poses.get(shape).clone(),finish)
  subject.castShadow = subject.receiveShadow = true
  subject.position.set(x,variant==='shrine'?0:o.z*.5,z)
  if(animal===504)subject.rotation.y=dragonYaw(o)
  else if(animal===381)subject.rotation.y=o.frame&32 ? 1.15 : .42
  else subject.rotation.y=animal ? creatureYaw(o) : o.shape===867 ? 1.1 : -.6
  return subject
}
