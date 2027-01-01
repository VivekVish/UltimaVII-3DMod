import * as T from 'three'

// Only rigs with two exposed sockets. In particular, the cyclops shares
// a combat family with the troll and the gazer's outer stalks are not eyes.
const paired=new Set([533,861,528,952,354,519,
  446,448,452,454,456,459,461,463,469,490,881,929,989,247,259,462,464,488])
export const hasEyes=o=>paired.has(o.shape)&&o.npc!==198&&!(o.shape===519&&o.npc===141&&o.liberated)

const v=(...args)=>new T.Vector3(...args)
const sides=[-1,1]

// All measurements are relative to the neck joint. The fitted eyes use
// separate left/right meshes. Read their front surfaces in bind space,
// independent of facial expressions and the current stage transform.
function sockets(model,rig){
  const {head,skin}=rig
  const eyes=model.getObjectByName('Cast eyes')??model.getObjectByName('Monster eyes')??
    model.getObjectByName('Monster sparks')
  const portrait=head.children.find(m=>m.userData.detailedSpeech!=null)
  const source=(eyes??portrait??skin).geometry
  if(rig.sockets?.source===source)return rig.sockets
  const boxes=[new T.Box3(),new T.Box3()],point=v()
  const include=p=>boxes[+(p.x>0)].expandByPoint(p)
  if(eyes){
    for(const mesh of eyes.parent.children){
      if(mesh.name!==eyes.name)continue
      const {skeleton,geometry}=mesh
      const local=skeleton.boneInverses[skeleton.bones.indexOf(head)].clone().multiply(mesh.bindMatrix)
      const {position}=geometry.attributes
      for(let i=0;i<position.count;i++)include(point.fromBufferAttribute(position,i).applyMatrix4(local))
    }
  }else if(portrait){
    // Scanned portraits have no eye mesh. Their blink morph bounds the
    // moving lids. Include the front of the face only, ignoring the hair.
    const blink=source.morphAttributes.position[2],p=source.attributes.position
    portrait.updateMatrix()
    for(let i=0;i<p.count;i++)if(Math.abs(blink.getY(i))>.003)
      include(point.fromBufferAttribute(p,i).applyMatrix4(portrait.matrix))
  }
  const pair={source}
  for(const [i,side] of sides.entries()){
    const box=boxes[i]
    if(!box.isEmpty()){
      const center=box.getCenter(v())
      // A blink spans the brow-side fold as well as the recessed lid.
      center.z=eyes?box.max.z:center.z+.003
      pair[side]=center
    }else{
      // Procedural faces and the detailed one-piece skull. Re-evaluate
      // when a late fitting changes the geometry, even after a skip.
      const kind=model.userData.monsterId
      pair[side]=source.name==='Monster skeleton'?v(side*.050,.140,.114):
        kind==='skeleton'||kind==='ferryman'?v(side*.057,.138,.16):
        kind==='lich'?v(side*.057,.15,.155):
        kind==='horance'?v(side*.048,.175,.174):
        rig.root.userData.trollWear?v(side*.069,.124,.233):v(side*.063,.169,.159)
    }
  }
  return rig.sockets=pair
}

// The head faces stage -X. Its local +X eye is on the +Z shooter's side.
// Use the individual shooter's frame so the flight and hit share one point.
export function eyeTarget(stage,{model,rig},side){
  const eye=sockets(model,rig)[side]
  return stage.worldToLocal(rig.head.localToWorld(eye.clone()))
}

function socketOffset(shaft){
  const g=shaft.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  // Both quiver props point down local -Z. Sink the last 75 mm beyond
  // the socket, preserving the incoming angle and parent scale exactly.
  const d=-g.boundingBox.min.z-.075
  return v().setFromMatrixColumn(shaft.matrix,2).multiplyScalar(d)
}

function seat(shaft,eye){
  shaft.matrix.setPosition(socketOffset(shaft).add(eye))
  shaft.matrixWorldNeedsUpdate=true
}

export function pinEye({model,rig},side,bolt){
  const {head}=rig
  if(bolt.parent===head)return
  head.updateWorldMatrix(true,false)
  bolt.updateWorldMatrix(true,false)
  bolt.matrixAutoUpdate=false
  bolt.matrix.copy(head.matrixWorld).invert().multiply(bolt.matrixWorld)
  bolt.userData.eyeSide=side
  seat(bolt,sockets(model,rig)[side])
  head.add(bolt)
}

// Two small, ragged punctures, with a raised edge around the shaft.
// Bare skulls chip rather than bleed.
function rim(bone){
  const positions=[],colors=[],indices=[]
  const tones=bone?[0x090807,0x160f09,0x9a8868,0x30291f]:[0x100103,0x370306,0xb2151d,0x750811]
  for(let i=0;i<=24;i++){
    const a=Math.PI*i/12,k=1+.14*Math.sin(9*a)+.11*Math.cos(5*a)
    const drip=bone?0:Math.max(0,-Math.sin(a))**28
    for(const [j,r] of [0,.52,.77,1].entries()){
      const n=positions.length/3
      positions.push(r*k*Math.cos(a),r*(.78*k*Math.sin(a)-drip*.89),[.16,.28,.45,.06][j])
      colors.push(...new T.Color(tones[j]).toArray())
      if(i&&j)indices.push(n-5,n-4,n,n-5,n,n-1)
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}

export function eyeWounds(model,rig,shot){
  const bone=shot.family==='skeleton'
  const g=rim(bone),material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const marks=sides.map(side=>{
    const mesh=new T.Mesh(g,material)
    mesh.name='Eye puncture'
    mesh.visible=false
    mesh.rotation.z=side*.29
    rig.head.add(mesh)
    return mesh
  })
  const size=shot.family==='troll'?.036:bone?.031:.021
  let last
  function update(age){
    if(age<0)return
    const pair=sockets(model,rig)
    for(const [i,m] of marks.entries()){
      m.visible=true
      m.position.copy(pair[sides[i]])
      m.scale.setScalar(size*T.MathUtils.smoothstep(age,0,.075))
    }
    if(last===pair)return
    last=pair
    for(const shaft of rig.head.children){
      if(!shaft.userData.eyeSide&&shaft.name!=='Embedded missile')continue
      // A reloaded shaft only has a matrix. Use the point at the face,
      // since an angled arrow can cross the midline before the nock.
      const side=shaft.userData.eyeSide??Math.sign(shaft.matrix.elements[12]-socketOffset(shaft).x)
      if(side)seat(shaft,pair[side])
    }
  }
  update.dispose=()=>{
    for(const m of marks)m.removeFromParent()
    g.dispose()
    material.dispose()
  }
  return update
}
