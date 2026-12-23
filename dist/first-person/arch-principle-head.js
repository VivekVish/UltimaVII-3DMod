import * as T from 'three'
import {principleStatue} from './arch-principles.js'
import {materials} from './arch-materials.js'
import {staticPortrait} from './people-humans.js'

// A shallow relief keeps the eyes and nose visible below the circlet or
// helm even if the optional actor meshes could not be loaded.
function stoneMask(){
  const geometry=new T.SphereGeometry(1,64,48)
  const p=geometry.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const jaw=T.MathUtils.smoothstep(-y,.18,.9)
    const bump=(u,v,w,h)=>Math.exp(-(((Math.abs(x)-u)/w)**2+((y-v)/h)**2))
    const relief=.095*bump(.37,.18,.27,.09)-.11*bump(.37,.04,.21,.12)
      +.068*bump(.37,.032,.16,.045)+.059*bump(.49,-.19,.24,.15)
      +.155*bump(0,-.033,.087,.28)+.145*bump(0,-.21,.127,.085)
      +.082*bump(0,-.45,.25,.19)-.042*bump(0,-.479,.22,.027)
    p.setXYZ(i,x*(.5-.126*jaw),y*.692,z*.58+.285*jaw+(z>0?relief:0))
  }
  geometry.computeVertexNormals()
  return new T.Mesh(geometry)
}

// Use copies of the already loaded heads. Their painted skin, skin shader,
// expression rig and facial textures never enter the stone material.
export function addPrincipleHead(group,o) {
  const figure=principleStatue(o)
  if(!figure)return
  const {size,head,name,yaw}=figure
  const model=staticPortrait(head)??stoneMask()
  model.material.dispose()
  model.material=materials().terfinStone
  const {geometry}=model,{position:p,uv,normal}=geometry.attributes
  const colors=new T.BufferAttribute(new Float32Array(p.count*3),3)
  const marble=new T.Color(0xf3e8d8)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const shade=.92+.08*normal.getY(i)
    const collar=T.MathUtils.smoothstep(-y,.31,.82)*T.MathUtils.smoothstep(-z,-.26,.09)
    const beard=head==='beard'?T.MathUtils.smoothstep(-y,.28,.71)*T.MathUtils.smoothstep(z,.15,.47):0
    p.setXYZ(i,x*(1-.59*collar+.19*beard),y-.164*beard,z*(1-.59*collar+.08*beard))
    colors.setXYZ(i,marble.r*shade,marble.g*shade,marble.b*shade)
    uv.setXY(i,.35*uv.getX(i),.35*uv.getY(i))
  }
  geometry.setAttribute('color',colors)
  model.scale.setScalar(size)
  model.rotation.set(.1,yaw,0,'YXZ')
  model.position.set(o.x+.023*Math.sin(yaw),o.z*.5+1.248,o.y+.023*Math.cos(yaw))
  model.name=name+' · carved portrait'
  model.castShadow=model.receiveShadow=true
  group.add(model)
}
