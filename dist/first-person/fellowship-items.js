import * as T from './lib/three.module.min.js'
import {batchGeometry,construction} from './arch-geometry.js'

const sides=[-1,1], half=Math.PI/2
const walnut=0x8f4927, shadow=0x391d1a, edge=0xbc7040
const gilt=0xf7cf78, bronze=0x97602c, gold=0xd69a44
const silver=0xe5eaff, steel=0x9396bb
const triangle=new T.CylinderGeometry(.5,.5,1,3)
const link=new T.TorusGeometry(.398,.102,5,10)

// 031e changes the sealed box into 031f. The second sprite still has
// its lid and mouldings, but loses the entire scarlet band and seal.
function dispatchBox(b,sealed){
  const {beam,block,cylinder}=b
  beam('wood',shadow,0,.101,0,.436,.166,.302)
  beam('wood',walnut,0,.097,0,.443,.129,.308)
  beam('wood',edge,0,.025,0,.464,.033,.328)
  beam('wood',walnut,0,.203,0,.465,.048,.33)
  beam('wood',edge,0,.235,0,.451,.025,.316)
  beam('wood',walnut,0,.249,0,.401,.017,.271)
  block('brass',bronze,0,.164,0,.449,.008,.315)
  block('brass',gold,0,.189,0,.466,.005,.331)
  for(const k of sides){
    for(const s of sides){
      const x=k*.191,z=s*.128
      beam('brass',bronze,x,.011,z,.046,.022,.042)
      if(!b.near)continue
      block('brass',bronze,k*.208,.107,s*.144,.03,.108,.023)
      block('brass',gold,k*.195,.106,s*.157,.054,.105,.006)
      block('brass',gold,k*.223,.106,s*.127,.006,.105,.054)
      for(const y of [.071,.141]){
        cylinder('brass',gilt,k*.202,y,s*.16,.012,.005,.012,0,half)
        cylinder('brass',gilt,k*.227,y,s*.133,.012,.005,.012,half)
      }
      block('brass',gold,x*.827,.26,z*.733,.031,.005,.031,0,0,half/2)
    }
    if(!b.near)continue
    // Brass stringing, inset front panels and the rear hinge knuckles.
    block('brass',gold,0,.258,k*.115,.357,.004,.004)
    block('brass',gold,k*.178,.258,0,.004,.004,.23)
    block('wood',shadow,k*.101,.102,.156,.122,.084,.005)
    beam('wood',0xa76032,k*.101,.103,.159,.112,.072,.009)
    block('brass',bronze,k*.144,.174,-.161,.046,.077,.011)
    cylinder('brass',gold,k*.144,.174,-.171,.026,.067,.026,half)
  }
  beam('brass',bronze,0,.158,.164,.05,.079,.017)
  cylinder('brass',gold,0,.162,.175,.015,.064,.015,half)
  cylinder('brass',gilt,0,.135,.175,.016,.01,.016,0,half)
  if(!sealed)return
  // A continuous fold all around the lid, including the underside.
  for(const [x,w,color] of [[0,.09,0x97162a],[-.036,.004,0xffad56],[.036,.004,0xffad56]]){
    const lift=x?.005:0,mat=x?'brass':'linen'
    block(mat,color,x,.262+lift,0,w,.009,.351)
    block(mat,color,x,.01-lift,0,w,.009,.351)
    for(const k of sides)block(mat,color,x,.136,k*(.174+lift),w,.26,.01)
  }
  cylinder('polished',0x711521,0,.17,.184,.116,.019,.116,0,half)
  cylinder('polished',0xd13126,0,.17,.195,.103,.009,.103,0,half)
  b.ring('brass',gold,0,.17,.201,.093,.093,.041)
  b.primitive(triangle)('brass',gilt,0,.172,.203,.067,.009,.067,0,half)
}

// The inverted silver device is also sewn on the Retreat's standards.
// Share its three facets and gold edging with the worn pendant.
function facet(angle){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([0,.263,0,0,.117,.72,.624,.117,-.36],3))
  g.setAttribute('uv',new T.Float32BufferAttribute([.5,.5,.5,1,1,0],2))
  g.setIndex([0,1,2])
  g.computeVertexNormals()
  return g.rotateY(angle)
}
export const pendantParts=[
  [bronze,new T.CylinderGeometry(1,.93,.12,3).translate(0,-.06,0)],
  [gilt,new T.CylinderGeometry(.9,1,.07,3).translate(0,.035,0)],
  [0x444264,new T.CylinderGeometry(.83,.87,.03,3).translate(0,.085,0)],
  [silver,new T.CylinderGeometry(.72,.78,.02,3).translate(0,.11,0)],
  [0xbbc3ed,facet(0)],[silver,facet(Math.PI*2/3)],[steel,facet(-Math.PI*2/3)]
]

function medallion(b){
  const ring=b.primitive(link)
  // Alternate the angle of each link so they interlock at the sides.
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16
    ring('brass',i%2?steel:silver,.094*Math.sin(a),.014,-.078+.118*Math.cos(a),
      .034,.022,.035,0,i%2?.33:half,Math.atan2(.118*Math.sin(a),.094*Math.cos(a)))
  }
  b.ring('brass',silver,0,.018,.054,.038,.046,.053,0,half)
  b.cylinder('brass',gold,0,.016,.067,.021,.046,.021,half)
  for(const [color,geometry] of pendantParts)b.primitive(geometry)('brass',color,0,.014,.124,.115,.115,.115)
}

export function fellowshipItem(b,shape,frame){
  if(shape===798||shape===799)dispatchBox(b,shape===798)
  else if(shape===955&&frame===1)medallion(b)
  else return false
  return true
}

const hands=new Map()
export function heldFellowshipItem(shape,frame,materials){
  if(!hands.has(shape)){
    const b=construction(),group=new T.Group()
    b.origin(0,0,0)
    fellowshipItem(b,shape,frame)
    for(const batch of b.finish()){
      const mesh=new T.Mesh(batchGeometry(batch),materials[batch.finish])
      if(shape===955)mesh.position.z=.196
      mesh.receiveShadow=mesh.castShadow=true
      group.add(mesh)
    }
    group.scale.setScalar(shape===955?.71:.73)
    group.name=shape===955?'Readied medallion':'Readied box'
    group.userData={shape,frame}
    hands.set(shape,group)
  }
  return hands.get(shape).clone()
}
