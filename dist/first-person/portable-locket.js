import * as T from './lib/three.module.min.js'
import {batchGeometry,construction} from './arch-geometry.js'

// 955/2 has a grey loop and a heart-shaped pendant. Both Katrina and
// Robin call the heirloom gold (0409 and 0486).
const gold=0xe4a143,gilt=0xffdb85,light=0xffefbd,bronze=0x965320
const link=new T.TorusGeometry(.405,.095,6,12)
const pin=new T.SphereGeometry(.5,6,4)
const heartZ=.137
const v=(x,z)=>new T.Vector2(x,z)
const mirror=right=>right.concat(right.slice(1,-1).reverse().map(p=>v(-p.x,p.y)))

function outline(count){
  const top=v(0,-.047),side=v(.099,-.039),tip=v(0,.102)
  const right=new T.CubicBezierCurve(top,v(.036,-.111),v(.099,-.088),side).getPoints(count)
  const edge=new T.CubicBezierCurve(side,v(.099,.012),v(.045,.045),tip)
  right.push(...edge.getPoints(count).slice(1))
  return mirror(right)
}

// Sweep the same outline over the domed lid, chased rim, narrow joint
// between the two halves and the plain back. Close both centre fans.
function housing(contour,profile){
  const position=[],paint=[],index=[]
  const n=contour.length
  for(const [scale,y,metal] of profile){
    const base=position.length/3
    const tint=new T.Color(metal)
    for(const {x,y:z} of contour){
      position.push(x*scale,y,z*scale)
      paint.push(tint.r,tint.g,tint.b)
    }
    if(base)for(let i=0;i<n;i++){
      const a=base+i,b=base+(i+1)%n
      index.push(a-n,b-n,a,a,b-n,b)
    }
  }
  const front=position.length/3,back=front+1
  position.push(0,.048,0,0,.001,0)
  paint.push(...new T.Color(light).toArray(),...new T.Color(gold).toArray())
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    index.push(front,j,i,back,front-n+i,front-n+j)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('color',new T.Float32BufferAttribute(paint,3))
  g.setIndex(index)
  g.computeVertexNormals()
  g.userData.bakedPaint=true
  return g
}

const heart=outline(12)
const casework=housing(heart,[
  [.3,.047,light],[.59,.042,gilt],[.66,.039,gold],[.685,.036,bronze],
  [.715,.041,light],[.745,.041,gilt],[.763,.036,bronze],[.85,.035,gold],
  [.88,.036,bronze],[.903,.04,gilt],[.94,.04,light],[.982,.036,gold],
  [1,.03,gold],[1,.023,bronze],[.966,.021,0x482719],[.966,.019,0x482719],
  [1,.017,gilt],[1,.012,gold],[.968,.007,bronze],[.91,.004,gilt],
  [.862,.004,bronze],[.82,.005,gold],[.51,.002,gilt]
])
const distant=housing(outline(4),[[.8,.036,gilt],[1,.022,gold],[.92,.004,bronze]])

// The worn chain follows the shirt or armour. Place its clasp just
// above the cleft of the same case, with the lid facing out.
export function wornLocket(y,z){
  return casework.clone().scale(.5,.5,.5).rotateX(Math.PI/2).translate(0,y,z)
}

// The same 28 links lie open around the case on a table and draw
// together under its weight when suspended from the hand.
const open=mirror(Array.from({length:15},(_,i)=>{
  const a=i*Math.PI/14,z=Math.cos(a)
  return v(.1*Math.sin(a)*(1-.22*z),-.087+.128*z)
}))
const grip=.285
const hanging=mirror(new T.CubicBezierCurve(v(0,.041),v(.034,.041),v(.088,-grip),v(0,-grip)).getSpacedPoints(14))

export function locket(b,chain=open){
  const half=Math.PI/2
  if(chain===open)b.shade(0,-.021,heartZ,.31,.3)
  b.primitive(b.near?casework:distant)('brass',gold,0,0,heartZ,1,1)
  if(!b.near){
    b.ring('brass',0xbcc1c8,0,.012,-.08,.219,.311,.054,0,half)
    return
  }
  const loop=b.primitive(link),stud=b.primitive(pin)
  const n=chain.length
  for(let i=0;i<n;i++){
    const p=chain[i],a=chain[(i+n-1)%n],c=chain[(i+1)%n]
    loop('brass',i%2?0xc5ced7:0x89929c,p.x,.012,p.y,
      .016+.39*(p.distanceTo(a)+p.distanceTo(c)),.022,.028,0,i%2?half:.22,Math.atan2(a.y-c.y,c.x-a.x))
  }
  loop('brass',gilt,0,.017,.053,.037,.044,.039,0,half)
  b.cylinder('brass',gold,0,.018,.081,.021,.037,.021,0,half)
  b.cylinder('brass',light,0,.018,.077,.026,.006,.026,0,half)
  // Milgrain around the lid and a three-part hinge on the shoulder.
  for(const {x,y:z} of heart)stud('brass',light,.82*x,.036,heartZ+.82*z,.007,.006,.007)
  b.cylinder('brass',bronze,-.098,.021,.098,.011,.04,.011,0,half)
  for(let i=-1;i<=1;i++)b.cylinder('brass',i?gilt:gold,-.098,.021,.098+i*.013,.015,.011,.015,0,half)
  stud('brass',gilt,.099,.021,.098,.012,.011,.026)
}

let held
export function heldLocket(materials){
  if(!held){
    const b=construction()
    b.origin(0,0,0)
    locket(b,hanging)
    held=new T.Group()
    held.name='Readied locket'
    held.userData={shape:955,frame:2}
    for(const batch of b.finish()){
      const mesh=new T.Mesh(batchGeometry(batch),materials[batch.finish])
      mesh.position.z=grip
      mesh.receiveShadow=mesh.castShadow=true
      held.add(mesh)
    }
    held.scale.setScalar(.71)
  }
  return held.clone()
}
