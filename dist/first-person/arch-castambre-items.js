import * as T from './lib/three.module.min.js'
import {workshopBucket} from './arch-workshop.js'
import {circle,ritualStone,stoneHeart,heartRest} from './castambre.js'

const half=Math.PI/2, tau=2*Math.PI
const profile=(points,n=24)=>new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),n)
function tube(points,r) {
  return new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),points.length*3,r,7)
}

// A bucket has to read from above, including the empty one the player
// is about to fill. Leave the staves open down to a recessed wooden base.
const shell=profile([[0,0],[.228,0],[.268,.466],[.253,.466],[.214,.053],[0,.053]],16)
const bail=tube([[-.305,.37,0],[-.317,.419,0],[-.285,.512,0],[-.184,.587,0],
  [0,.604,0],[.184,.587,0],[.285,.512,0],[.317,.419,0],[.305,.37,0]],.011)
const hoop=profile([[.249,0],[.263,0],[.267,.007],[.27,.038],[.266,.045],[.25,.045]],16)
// A dark meniscus and a slight ripple break up the reflections even in
// shade. Bake the colour into the vertices so it also reaches item views.
function liquid(color) {
  const surface=profile([[.257,.012],[.248,.008],[.241,.003],[.213,0],[.163,.001],[.089,0],[0,.001]],32)
  const p=surface.attributes.position, colors=[]
  for(let i=0;i<p.count;i++){
    const a=tau*Math.floor(i/7)/32,f=[.28,.42,.64,.93,1,.92,.69][i%7]
    const k=Math.sin(a*4+i%7)*.09+Math.sin(a*2-i%7)*.07
    colors.push(...new T.Color(color).multiplyScalar(f+(i%7===6?0:k)).toArray())
    p.setY(i,p.getY(i)+(i%7===6?0:k*.008))
  }
  surface.computeVertexNormals()
  surface.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  surface.userData.bakedPaint=true
  return surface
}
const blood=liquid(0xa41420), water=liquid(0x78b8cb), wine=liquid(0x78287a)
function bucket(b,frame) {
  b.primitive(shell)('wood',0x724626,0,0,0,1,1,1)
  const stave=[0xb57d46,0x986437,0xb67d47,0xae733f,0xa2673a]
  for(let k=0;k<16;k++){
    const a=tau*k/16
    b.box('wood',stave[k%5],.255*Math.sin(a),.243,.255*Math.cos(a),
      .105,.469+.009*Math.cos(3*a),.045,0,.086,a)
  }
  for(const [y,scale] of [[.063,1.025],[.371,1.126]]) {
    b.primitive(hoop)('forged',0x675f59,0,y,0,scale,1,scale,0,0,Math.PI/16)
    if(b.near)for(let j=0;j<8;j++){
      const a=j*tau/8,r=.265*scale
      b.ball('brass',0xc69551,r*Math.sin(a),y+.021,r*Math.cos(a),.023,.023,.023)
    }
  }
  for(const s of [-1,1]){
    b.cylinder('brass',0xb38040,s*.297,.37,0,.074,.035,.074,half)
    b.cylinder('forged',0x6c6156,s*.315,.37,0,.039,.018,.039,half)
    b.cylinder('brass',0xbe8542,s*.092,.602,0,.061,.015,.061,half)
  }
  b.primitive(bail)('forged',0x757067,0,0,0,1,1,1)
  b.cylinder('wood',0x6c3921,0,.602,0,.054,.177,.054,half)
  if(!frame)return
  b.primitive(frame===1?water:frame===2?blood:wine)('polished',0xffffff,0,.413,0,1,1,1)
  if(frame===2 && b.near){
    for(const [a,h,w] of [[.39,.18,.023],[.43,.07,.012],[-1.18,.28,.016]]){
      const r=.298-.043*h
      b.ball('polished',0x71111b,r*Math.sin(a),.474-h/2,r*Math.cos(a),w,h,.014,0,.086,a)
      b.ball('polished',0x8f1820,.273*Math.sin(a),.476,.273*Math.cos(a),w*1.35,.013,.061,0,0,a)
    }
  }
}

// Forged, swept section of the miner's pick. Its tip and haft lie
// diagonally across the original 2 x 2 footprint.
const headOutline=new T.Shape()
headOutline.moveTo(-.356,.103)
headOutline.quadraticCurveTo(-.206,-.036,-.087,-.044)
headOutline.lineTo(.083,-.044)
headOutline.quadraticCurveTo(.201,-.029,.317,.05)
headOutline.lineTo(.298,.103)
headOutline.quadraticCurveTo(.163,.041,.073,.04)
headOutline.lineTo(-.091,.04)
headOutline.quadraticCurveTo(-.217,.043,-.356,.103)
const head=new T.ExtrudeGeometry(headOutline,{depth:.066,bevelThickness:.013,
  bevelSize:.01,bevelSegments:2,curveSegments:8}).rotateX(half).translate(0,.033,0)
const vertices=head.attributes.position
for(let i=0;i<vertices.count;i++){
  const x=vertices.getX(i)
  const thickness=x<0?Math.min(1,Math.max(.02,(x+.366)*3.8)):Math.min(1,(.363-x)*4)
  vertices.setY(i,vertices.getY(i)*thickness)
}
head.computeVertexNormals()
function pick(b) {
  const a=.56, x=Math.sin(a), z=Math.cos(a)
  function band(finish,color,t,r,h) {
    b.cylinder(finish,color,x*t,.072,z*t,r,h,r,0,half,a)
  }
  band('wood',0xa46a38,.05,.081,1.146)
  band('wood',0x754329,.606,.094,.043)
  band('iron',0x523023,.426,.091,.282)
  if(b.near)for(let k=0;k<12;k++)
    band('iron',k%3?0x76462c:0x643a27,.3+k*.023,.097,.021)
  for(const t of [.276,.577,-.354])band('brass',0xb48142,t,.097,.017)
  band('forged',0x665e55,-.426,.137,.117)
  b.primitive(head)('forged',0x9d9e99,-x*.431,.073,-z*.431,1,1,1,0,0,a)
  b.beam('forged',0x706e6a,-x*.431,.073,-z*.431,.163,.142,.113,0,0,a)
}

// This is the loose red stone in frame 10. Keep its asymmetric lobes
// and the raised veins part of the item, including in the inventory.
const heartStone=profile([[0,-.197],[.062,-.14],[.137,-.06],[.175,.022],
  [.166,.085],[.112,.147],[.019,.164],[0,.162]],13).toNonIndexed()
heartStone.computeVertexNormals()
const arch=tube([[-.102,.201,-.057],[-.074,.253,-.123],[.021,.253,-.14],[.048,.206,-.102]],.034)
function seam(points,r) {
  const geometry=tube(points,r),p=geometry.attributes.position
  const {path,tubularSegments,radialSegments}=geometry.parameters
  for(let i=0;i<=tubularSegments;i++){
    const t=i/tubularSegments, center=path.getPointAt(t)
    for(let k=0;k<=radialSegments;k++){
      const j=i*(radialSegments+1)+k
      const pt=new T.Vector3().fromBufferAttribute(p,j).lerp(center,t*t)
      p.setXYZ(j,pt.x,pt.y,pt.z)
    }
  }
  return geometry
}
const veins=[
  seam([[.076,.226,-.111],[.05,.265,-.066],[.024,.273,-.025],[.004,.279,0],[-.012,.268,.024],
    [-.021,.251,.054],[-.025,.235,.081],[-.025,.222,.101],[-.025,.192,.12],[-.026,.15,.141]],.008),
  seam([[-.012,.268,.024],[.021,.265,.024],[.051,.251,.028],[.076,.235,.041],[.095,.218,.054],[.102,.2,.058]],.005),
  seam([[-.021,.251,.054],[-.066,.257,.042],[-.095,.246,.036],[-.123,.23,.029],[-.141,.228,.019],[-.157,.22,.007]],.005),
  seam([[-.025,.229,.092],[.02,.229,.087],[.036,.225,.088],[.05,.218,.088],[.062,.21,.083]],.003)
]
function heart(b) {
  b.primitive(heartStone)('terfinStone',0xbf1324,.006,.132,.008,1,1,.833,0,-1.45,.39)
  b.ball('terfinStone',0xad1825,-.077,.161,-.038,.227,.229,.224)
  b.ball('terfinStone',0x821524,.085,.149,-.078,.192,.181,.207)
  b.primitive(arch)('polished',0xb5232b,0,0,0,1,1,1)
  for(const vein of veins)b.primitive(vein)('polished',0xd14338,0,0,0,1,1,1)
  for(const s of [-1,1]){
    b.cylinder('terfinStone',0x9c1b23,s*.054,.271,-.146,.042,.102,.042,-s*.51,-.35)
    b.ball('iron',0x470915,s*.077,.314,-.161,.032,.014,.031,-s*.51,-.35)
  }
}

const anchor=o=>circle.findIndex(([x,y])=>x===o.x&&y===o.y)

// Each stone is rough-hewn around a shallow worn cup. Share the curved
// profile of the cup with the liquid surface, but vary the natural edges.
const stones=circle.map(([,,seed])=>{
  const geo=profile([[.393,-.012],[.428,.085],[.397,.183],[.353,.249],
    [.292,.267],[.226,.28],[.19,.267],[.155,.228],[.085,.212],[0,.21]],24)
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(x,z)
    const f=Math.min(1,Math.max(0,(Math.hypot(x,z)-.195)*6))
    const cut=f*(.068*Math.sin(a*5+seed)+.053*Math.cos(a*3-seed)+.03*Math.sin(a*9+y*15))
    p.setXYZ(i,x*(1+cut),y+.019*f*Math.cos(6*a+seed+y*17),z*(1+cut-.13*f))
  }
  const result=geo.toNonIndexed()
  result.computeVertexNormals()
  return {rock:result,run:runoff(p)}
})
// Follow the actual facets down from the lip. The left and right edges
// interpolate from the seam onto the adjoining faces of that same rock.
function runoff(p) {
  const v=[],uv=[],indices=[]
  const sections=[.35,.24,.19,.26,.48,.57,.68]
  for(let j=0;j<sections.length;j++){
    const center=new T.Vector3().fromBufferAttribute(p,j)
    for(let k=-1;k<=1;k++){
      const end=new T.Vector3().fromBufferAttribute(p,(k<0?23:1)*10+j)
      const pt=center.clone().lerp(end,Math.abs(k)*sections[j])
      const h=k===0?.012:.006
      if(j===0)pt.y=.017
      if(j>=3)pt.y+=h
      if(j<=3)pt.z+=h
      v.push(...pt.toArray())
      uv.push(.5+k*.5,j/6)
      const i=j*3+k+1
      if(j && k>=0)indices.push(i-4,i-3,i,i-4,i,i-1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(v,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
const groove=profile([[.214,.276],[.205,.274],[.201,.273]],36)
const angular=i=>i*2.41
function stone(b,i) {
  b.shade(0,0,0,1.23,1.15)
  b.primitive(stones[i].rock)('terfinStone',0xe0daca,0,0,0,1,1,1,0,0,angular(i))
  if(!b.near)return
  b.primitive(groove)('iron',0x8c7962,0,0,0,1,1,1)
  for(let j=0;j<5;j++){
    const a=angular(i)+tau*(j+.5)/5
    b.rock('iron',0x89735e,.251*Math.sin(a),.275,.251*Math.cos(a),.025,.012,.048,0,.113,a)
  }
}
function gravel(b,o) {
  const seed=o.x*17+o.y*3
  b.shade(0,0,0,.74,.52)
  for(let j=0;j<7;j++){
    const a=seed+j*2.4,r=.125*Math.sqrt(j),w=.23-.022*j
    b.rock('plaster',j%2?0xac9167:0xc9ae82,r*Math.sin(a),w*.13,r*.68*Math.cos(a),
      w,w*.61,w*.8,.11,.25,a)
  }
}

// Only draw on the rock when the actual liquid and its host coexist.
// Native fire fields (895) take over from the stains during the ritual.
function spill(b,y,seed,x=0,z=0,size=1) {
  const a=angular(seed)
  b.puddle('iron',0x46110d,x,y+.018,z,.94*size,.72*size,1,a,-half)
  b.puddle('polished',0x86101a,x,y+.021,z,.83*size,.63*size,1,a,-half)
  if(b.near)for(let j=0;j<8;j++){
    const t=a+j*2.41,r=(.38+.072*Math.cos(5*t))*size,w=(.08-.007*j)*size
    b.ball('polished',0x75121b,x+r*Math.sin(t),y+.022,z+r*Math.cos(t),w,.012,w*1.73,0,0,t)
  }
}
function pour(b,i,frame) {
  const a=angular(i),r=.414
  b.primitive(blood)('polished',0xffffff,0,.263,0,.756,.65,.756)
  b.primitive(stones[i].run)('polished',0x84121a,0,0,0,1,1,1,0,0,a)
  spill(b,0,i*4+frame,r*Math.sin(a),r*Math.cos(a),.66)
}

export function ritualItem(b,o) {
  if(o.actor)return false
  if(o.shape===810)bucket(b,o.frame&31)
  else if(o.shape===624)pick(b)
  else if(stoneHeart(o))heart(b)
  else return false
  return true
}

export function ritualProp(b,o,lights,objects) {
  if(o.actor || workshopBucket(o))return false
  const rest=heartRest(o,objects)
  if(rest)b.origin(rest.x,rest.y,rest.z)
  if(ritualItem(b,o))return true
  if(ritualStone(o))stone(b,anchor(o))
  else if(o.shape===331 && o.z===0 && (o.frame===11||o.frame===12) &&
    o.x>=2481 && o.x<=2495 && o.y>=1730 && o.y<=1742)gravel(b,o)
  else if(o.shape===912 && o.frame<4) {
    const index=anchor(o)
    if(o.z===0 && index>=0 && objects.some(a=>a.x===o.x&&a.y===o.y&&ritualStone(a)))pour(b,index,o.frame)
    else if(o.z===1&&o.y===1563&&o.x>=2426&&o.x<=2428&&o.frame===2429-o.x)
      spill(b,-.5,o.frame)
    else return false
  } else return false
  return true
}
