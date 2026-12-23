import {Group,MathUtils} from 'three'
import {createChristopher} from './christopher.js'
import {makeHuman} from './people-humans.js'
import {stableStains} from './stable-stains.js'

const {smoothstep}=MathUtils
const floor=.0065 // top of the zero-height plank deck

// The two 867 frames share the arrangement of the limbs. Use a private
// copy of that sculpt, with the wider spread and russet cloth of frame 3.
function pose(geometry,cloth) {
  const {position:p,color:c}=geometry.attributes
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const outward=smoothstep(Math.abs(x),.34,.98)
    const leg=z>0
    // Settle the back under the mantle without lifting the limbs.
    const under=smoothstep(-z,.153,.292)*(1-smoothstep(Math.abs(x),.216,.334))
    p.setXYZ(i,x*(1+outward*(leg?.121:.07)),Math.max(.003,y*(1-.13*under)-.014*(1-smoothstep(y,.03,.1))),
      z+outward*(leg?-.078:.031)+x*.041)
    if(!cloth)continue
    const r=c.getX(i),g=c.getY(i),b=c.getZ(i)
    // Retain the torn, darkened edges and pick out the woven cuff.
    const cuff=Math.hypot(x,z)
    if(!leg && cuff>1.135 && cuff<1.225) {
      const gold=cuff<1.16 || cuff>1.21
      if(gold)c.setXYZ(i,.47,.238,.074)
      else c.setXYZ(i,.022,.052,.054)
    } else if(b>g && b>r) c.setXYZ(i,b*.72,b*.241,b*.108)
    else c.setXYZ(i,r*.351,g*.086,b*.038)
  }
  geometry.computeVertexNormals()
}

function stain(c,i,w) {
  c.setXYZ(i,c.getX(i)*(1-.51*w)+w*.031,c.getY(i)*(1-.974*w),c.getZ(i)*(1-.9*w))
}

function sage() {
  const group=createChristopher()
  group.name='Alagner'
  const [skin,cloth,tissue,beard]=group.children
  for(const mesh of [skin,cloth,tissue])pose(mesh.geometry,mesh===cloth)
  // Share the existing decal atlas. Omit the yellow hay from the
  // stable so the wet edges lie directly on the workshop floorboards.
  if(typeof document!=='undefined') {
    const decal=stableStains([],[{shape:867,x:2,y:2,z:0}]).children[0]
    decal.material=decal.material.clone()
    decal.material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        `#include <map_fragment>
        float straw=smoothstep(.012,.03,diffuseColor.g);
        diffuseColor.a*=1.-straw*(1.-smoothstep(.72,.91,diffuseColor.a));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.071,.002,.004),straw);`)
    }
    group.add(decal)
  }
  // Take just the portrait and tailored outer layers. No rig or second
  // live character is retained by the static scene.
  const model=makeHuman('sage',246,0,{shape:318})
  if(!model)return group
  if(beard) {
    group.remove(beard)
    beard.geometry.dispose()
  }
  function copy(src) {
    const mesh=src.clone()
    mesh.geometry=src.geometry.clone()
    return mesh
  }
  const head=new Group()
  head.position.set(-.019,.181,-.793)
  head.rotation.set(-Math.PI/2,.505,.126)
  const hood=model.getObjectByName('Scholar hood')
  const portrait=hood.parent.children.find(m=>Array.isArray(m.material))
  const face=copy(portrait),cap=copy(hood)
  // Preserve the aged skin shader when releasing the disposable donor.
  face.material=portrait.material.map(m=>{
    const tint=m.clone()
    tint.onBeforeCompile=m.onBeforeCompile
    tint.customProgramCacheKey=m.customProgramCacheKey
    return tint
  })
  face.material[0].color.set(0xc6b9b3)
  face.morphTargetInfluences.fill(0)
  face.morphTargetInfluences[2]=1
  face.position.sub(hood.position)
  face.position.y-=.794
  cap.position.set(0,-.794,0)
  const {position:hoodP,color:hoodC}=cap.geometry.attributes
  for(let i=0;i<hoodP.count;i++){
    const x=hoodP.getX(i),y=hoodP.getY(i),z=hoodP.getZ(i)
    const base=smoothstep(.742-y+.014*Math.sin(x*134),.019,.131)
    stain(hoodC,i,Math.max(base,.81*smoothstep(-z,.091,.168)))
  }
  head.add(face,cap)
  group.add(head)

  // Spread the cape onto the boards, keeping depth at the breast so
  // the clasp and gold braid remain above the folds.
  for(const name of ['Shoulder cloth','Folded collar','Fastening']) {
    const layer=copy(model.getObjectByName(name))
    layer.position.set(0,0,0)
    const {position:p,color:c}=layer.geometry.attributes
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const side=smoothstep(Math.abs(x),.175,.371)
      const height=.135+z*(z<0?.448:.891)-side*(.012+.255*Math.max(0,z))
        +.065*smoothstep(y,.463,.582)*smoothstep(z,.054,.158)
      p.setXYZ(i,x*(1.015+.1*side)+y*.041,Math.max(.005,height-.018*(1-smoothstep(z,-.25,0))),.053-y*.875+x*.086)
      const edge=.024*Math.sin(x*67+z*51)+.011*Math.cos(y*147-x*76)
      if(name!=='Fastening')stain(c,i,Math.max(smoothstep(Math.abs(x)+edge,.238,.354),
        .82*smoothstep(y+edge,.581,.703),.78*smoothstep(-y+edge,-.339,-.226)))
    }
    layer.geometry.computeVertexNormals()
    group.add(layer)
  }
  model.userData.dispose()
  return group
}

let master
export function fallenScholar(x,z) {
  master??=sage()
  const group=master.clone()
  group.position.set(x,floor,z)
  // Scenery releases its geometries as it streams out. Keep materials
  // and the original pose to avoid rebuilding the face on each step.
  group.traverse(m=>{if(m.geometry)m.geometry=m.geometry.clone()})
  return group
}
