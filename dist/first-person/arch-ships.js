import * as T from './lib/three.module.min.js'
import {ferryPart} from './arch-ferry.js'

// Each mesh is relative to its own southeast-anchored Exult object. The
// barge, seats and passengers remain independent of these fixed timbers.
const parts=new Set([150,155,199,251,402,405,665,680,700,775,781,791,1017])
export const isShipPart=o=>!o.actor&&(parts.has(o.shape)||o.shape===888&&o.frame===1)
const half=Math.PI/2, sides=[-1,1]
const oak=0x93603c, tar=0x402922, wale=0x5e3626, teak=0xc08b55
const iron=0x413d40, bronze=0x997049, brass=0xc99c53, hemp=0x9b7752
const canvas=0xeee1c9, saffron=0xc29133, crimson=0x892f20

function span(b,finish,color,[x,y,z],[u,v,w],height,depth,rounded=false) {
  const dx=u-x,dy=v-y,dz=w-z
  const draw=rounded?b.beam:b.block
  draw(finish,color,(x+u)/2,(y+v)/2,(z+w)/2,Math.hypot(dx,dy,dz)+Math.min(depth*.28,.025),
    height,depth,Math.atan2(dy,Math.hypot(dx,dz)),0,Math.atan2(-dz,dx))
}
function rope(b,a,c,r=.029,tint=hemp) {
  span(b,'wood',tint,a,c,r,r)
}

// A quarter-turn toggles the reflection bit. The layout builder already
// turns every narrow, north-south footprint so its local X is the long side.
const outside=f=>(f&2?1:-1)*(f&32?-1:1)
const end=f=>f&2?1:-1
const corner=f=>[0,3].includes(f%4)?-1:1

function deck(b,f,strip) {
  const depth=strip?1:4, across=strip||!!(f&32)
  b.block('wood',tar,0,.071,0,4,.682,depth)
  const plank=(finish,tint,x,y,z,w,h,d)=>{
    if(across)b.block(finish,tint,z,y,x,d,h,w)
    else b.block(finish,tint,x,y,z,w,h,d)
  }
  for(let i=0;i<12;i++) {
    const z=(i-5.5)/3, width=strip?1:4
    const tone=[0xab794d,0x996944,0xb1835d,0xa37045,0xb57e52][(i+Math.floor(i/3))%5]
    const joint=strip||!b.near?width/2:((i*5)%7-3)*.382
    plank('wood',tone,(joint-width/2)/2,.456,z,joint+width/2-.009,.088,.326)
    if(joint<width/2) {
      plank('wood',tone,(joint+width/2)/2,.456,z,width/2-joint-.009,.088,.326)
      for(const s of sides)plank('iron',iron,joint+s*.085,.501,z,.029,.005,.03)
    }
  }
  if(strip) {
    const s=outside(f)
    for(const y of [.07,.324])b.block('wood',wale,0,y,s*.48,4,.128,.088)
  }
}

// The long rails curve inwards over the final section at each end. Carry
// their mouldings around the carved corners and across the transoms.
function hullBay(b,a,c,cap) {
  const run=(finish,color,y,h,d)=>span(b,finish,color,[a[0],y,a[1]],[c[0],y,c[1]],h,d)
  run('boards',wale,.052,.963,.535)
  run('wood',tar,.115,.093,.591)
  run('wood',oak,.413,.155,.568)
  run('wood',tar,.537,.104,.588)
  run('boards',oak,.84,.557,.194)
  run('wood',wale,1.069,.116,.263)
  run('wood',teak,cap,.112,.329)
  if(!b.near)return
  run('wood',crimson,.667,.109,.212)
  run('brass',bronze,1.098,.021,.271)
}
function stanchion(b,x,z,cap) {
  b.box('wood',wale,x,.933,z,.137,.97,.225)
  b.block('forged',iron,x,1.126,z,.151,.12,.243)
  b.block('brass',bronze,x,cap-.084,z,.155,.042,.244)
}
// The walkable four-tile deck ends half a tile inside the side rails.
// Fill that space underneath the gunwales, following the curve at the ends.
function margin(b,side,curve) {
  for(let i=0;i<8;i++) {
    const x=i*.5-1.75
    const width=.502+side*curve(x)
    b.block('wood',wale,x,.061,side*(width/2-.501),.5,.864,width)
  }
}
function rail(b,f) {
  const side=outside(f),tip=f&4?corner(f):0
  const curve=x=>side*(.17-.52*(tip*(x+2*tip)/4)**2)
  margin(b,side,curve)
  const count=tip?4:1
  for(let i=0;i<count;i++) {
    const x=4*i/count-2,u=x+4/count
    hullBay(b,[x,curve(x)],[u,curve(u)],1.44)
  }
  for(const x of [-1.941,-1,0,1,1.941])stanchion(b,x,curve(x),1.44)
  if(!b.near)return
  // The source rails carry a row of painted roundels on the outboard face.
  for(let i=-1;i<=1;i++) {
    const x=i*1.27+.31,z=curve(x)+side*.152
    const tint=[0x923827,0x366857,0xc5a560,0x475e87,0x773446][(i+f+1)%5]
    b.cylinder('brass',bronze,x,.866,z,.441,.069,.441,0,half)
    b.cylinder('wood',tint,x,.866,z+side*.036,.38,.063,.38,0,half)
    b.ball('brass',brass,x,.866,z+side*.078,.129,.129,.075)
  }
}
function transom(b,f) {
  const side=end(f)
  const p=x=>[x,side*(.199-.136*x*x)]
  margin(b,side,x=>p(x)[1])
  for(let i=-2;i<2;i++)hullBay(b,p(i),p(i+1),1.44)
  for(let i=-2;i<=2;i++)stanchion(b,...p(i),1.44)
  for(const t of sides) {
    b.beam('wood',wale,t*.85,.762,0,.148,.507,.667)
    b.beam('wood',teak,t*.85,1.39,0,.258,.118,.707)
  }
}
function quarter(b,f) {
  let x=f&2?-1:1,z=corner(f)
  if(f&32)[x,z]=[z,x]
  hullBay(b,[-.506*x,-.345*z],[-.35*x,-.51*z],1.44)
  b.box('wood',tar,-.382*x,.459,-.38*z,.353,.235,.345)
  b.tower('wood',wale,-.399*x,.202,-.399*z,.614,.715,.614)
  b.tower('wood',teak,-.399*x,1.438,-.399*z,.394,.118,.394)
}

function hatch(b) {
  b.block('iron',0x130f0d,0,.509,0,1.611,.014,1.636)
  for(const s of sides) {
    b.beam('wood',wale,.854*s,.542,0,.125,.084,1.824)
    b.beam('wood',oak,0,.542,.85*s,1.605,.084,.126)
    for(const t of sides)b.cylinder('brass',brass,.85*s,.581,.85*t,.047,.013,.047)
    b.block('forged',iron,.55*s,.567,-.808,.125,.039,.232)
  }
  for(let i=-5;i<=5;i++) {
    b.block('wood',oak,i*.141,.54,0,.047,.043,1.598)
    b.block('wood',teak,0,.533,i*.141,1.593,.048,.046)
  }
  b.ring('brass',brass,0,.581,.808,.215,.163,.137,0,half)
}

// Check the four tiles just beyond the outer edge. A pier can cover
// land or water. A jagged beach may meet only one side of the ramp.
export function plankGrade(o,objects,state) {
  const side=outside(o.frame),alongX=o.d>o.w
  const r=state?.radius
  let beach=false
  for(let lane=0;lane<4;lane++) {
    const x=alongX?o.x+(side>0?-o.w:1):o.x-lane
    const y=alongX?o.y-lane:o.y+(side>0?1:-o.d)
    if(objects.some(p=>(p.shape===367||p.shape===1014)&&p.z===1&&p.h===1&&
      p.w===4&&p.d===4&&x>p.x-p.w&&x<=p.x&&y>p.y-p.d&&y<=p.y))return 1
    if(state?.cells&&Math.abs(x-state.x)<=r&&Math.abs(y-state.y)<=r) {
      const cell=state.cells[(y-state.y+r)*(2*r+1)+x-state.x+r]
      if(cell<0x8000)beach=true
    }
  }
  return beach?-1:0
}

// Exult uses lift one for every tile of a lowered plank. Follow the
// rendered incline between those tile centres without changing collision.
const plankHeight=(grade,z)=>.5+grade*(z+1.5)/6
export function plankFooting(objects) {
  const ramps=objects.filter(o=>o.shape===150&&o.plankGrade)
  if(!ramps.length)return
  return p=>{
    if(p.z!==1||p.aboard||p.ship||p.wizardEye)return
    for(const o of ramps) {
      if(p.x<=o.x-o.w||p.x>o.x||p.y<=o.y-o.d||p.y>o.y)continue
      const z=o.d>o.w?o.x-1-p.x:p.y-o.y+1
      return plankHeight(o.plankGrade,outside(o.frame)*z)
    }
  }
}

function plank(b,f,raised,grade) {
  const s=outside(f)
  if(raised) {
    for(let i=0;i<4;i++)b.box('wood',i%2?oak:wale,0,.124+i*.246,s*.187,3.978,.238,.208)
    for(const x of [-1.858,-.853,.853,1.858]) {
      b.box('wood',wale,x,.479,s*.047,.139,.966,.092)
      b.block('forged',iron,x,.11,s*.021,.166,.225,.054)
      b.block('brass',brass,x,.117,s*-.014,.052,.052,.034)
    }
    b.beam('wood',teak,0,.954,s*.182,3.989,.089,.309)
    for(const x of [-.473,.473])b.ring('brass',bronze,x,.786,s*.049,.19,.208,.203)
  } else {
    const pt=(x,z,h=0)=>[x,plankHeight(grade,z)+h,s*z]
    for(let i=0;i<12;i++) {
      const x=(i-5.5)/3
      span(b,'wood',i%2?oak:0xa97950,pt(x,-1.49,-.061),pt(x,1.49,-.061),.12,.325)
    }
    for(const z of [-1.38,-.65,.08,.81,1.39]) {
      b.block('wood',wale,...pt(0,z,-.161),3.99,.116,.15)
      b.block('wood',teak,...pt(0,z,.012),3.912,.043,.085)
      for(const x of [-1.81,1.81])b.cylinder('iron',iron,...pt(x,z,.039),.055,.019,.055)
    }
  }
}

function mast(b) {
  b.shade(0,0,0,2.42,1.75)
  b.box('wood',tar,0,.116,0,1.235,.232,.842)
  b.tower('wood',oak,0,.309,0,.803,.327,.803)
  b.cylinder('wood',oak,0,3.514,0,.425,7.027,.425)
  for(const y of [.207,.453,.7,1.532,3.891,5.578,5.864,6.517,6.904])
    b.cylinder('forged',iron,0,y,0,y<.5?.844:.46,.093,y<.5?.844:.46)
  b.ball('brass',brass,0,7.069,0,.305,.287,.305)
  for(const s of sides) {
    b.box('wood',teak,s*.268,1.313,0,.256,.138,.182)
    b.cylinder('wood',wale,s*.391,1.316,0,.102,.582,.102,0,half)
    for(const t of sides) {
      // Fore and aft stays terminate at the inboard rail, outside the
      // boarding lane, seats, hatch and gangplank openings.
      rope(b,[0,6.726,0],[s*2.51,.895,t*7.47],.047,tar)
    }
  }
  if(b.near)for(let i=0;i<7;i++)b.cylinder('wood',hemp,0,.96+i*.049,0,.47,.043,.47)
}

function prow(b,f) {
  const aft=(f&28)===4,dir=end(f)*(aft?-1:1)
  const p=(y,z,x=0)=>[x,y,z*dir]
  if(aft) {
    // Rudder, pintles and the inward-facing tiller share the sternpost.
    b.beam('wood',wale,...p(-1.017,.581),.189,2.54,.248)
    b.beam('wood',oak,...p(-1.539,.776),.139,1.075,.598,0,-dir*.23)
    for(const y of [-1.169,-.696,-.177])b.block('forged',iron,...p(y,.339),.244,.127,.828)
    span(b,'wood',teak,p(.116,.63),p(.342,-.799),.135,.147,true)
    b.ball('brass',brass,...p(.342,-.797),.174,.176,.174)
    b.block('wood',tar,...p(-.095,.296),.328,.193,.569)
    return
  }
  // High carved animal head and red painted throat of the Trinsic prow.
  b.beam('wood',wale,...p(-.164,.347),.415,.349,.773)
  const path=[[.73,-.219],[.433,.078],[.274,.368],[.257,.759],[.404,1.095],[.681,1.294]]
  for(let i=1;i<path.length;i++) {
    const [z,y]=path[i-1],[u,v]=path[i]
    span(b,'wood',oak,p(y,z),p(v,u),.307,.396,true)
    for(const t of sides)span(b,'wood',crimson,p(y,z,t*.198),p(v,u,t*.198),.083,.022)
  }
  b.rock('wood',oak,...p(1.274,.729),.522,.456,.654)
  b.beam('wood',teak,...p(1.181,1.041),.381,.254,.607,0,dir*.314)
  b.beam('wood',wale,...p(1.042,1.061),.349,.116,.563,0,dir*.225)
  for(const s of sides) {
    b.cone('wood',wale,...p(1.519,.58,s*.122),.158,.377,.204,s*.239,-dir*.216)
    b.ball('brass',brass,...p(1.327,.853,s*.231),.057,.12,.114)
    b.ball('iron',tar,...p(1.335,.868,s*.26),.036,.069,.079)
  }
}

// Each sail is a pair of real objects. Measure outwards from their shared
// seam so both halves stay stitched together through every barge heading.
const sheets=new Map()
function sailPoint(side,wind,u,v) {
  const width=4.15-.849*v, puff=Math.sin(Math.PI*v)
  const fold=.052*Math.sin(8*Math.PI*u+.42*puff)+.018*Math.cos(21*Math.PI*u)
  return [side*(u*width-1),3.665-3.43*v+.125*v*u*u,
    wind*(.119+puff*(.989-.808*u*u+fold))]
}
function clothPatch(cols,rows,point) {
  const points=[],tex=[],indices=[]
  for(const face of sides) {
    const first=points.length/3
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++) {
      const u=i/cols,v=j/rows
      points.push(...point(u,v,face))
      tex.push(u,1-v)
      if(i===cols||j===rows)continue
      const k=first+j*(cols+1)+i,m=k+cols+1
      if(face===1)indices.push(k,k+1,m,k+1,m+1,m)
      else indices.push(k,m,k+1,k+1,m,m+1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
function cloth(b,side,wind) {
  const key=side+2*wind
  if(!sheets.has(key)) {
    const pieces=[]
    const surface=(u,v)=>sailPoint(side,wind,u,v)
    pieces.push([clothPatch(36,20,surface),canvas])
    // Sew the ankh into the cambered surface, including its lifter and
    // arms. The same cloth is visible from the other side of the deck.
    const applique=(w,h,uv,tint=saffron)=>{
      const patch=clothPatch(w,h,(i,j,face)=>{
        const p=surface(...uv(i,j))
        p[2]-=side*face*.018
        return p
      })
      pieces.push([patch,tint])
    }
    applique(2,10,(i,j)=>[i*.035,.525+j*.292])
    applique(8,2,(i,j)=>[i*.189,.462+j*.065])
    applique(2,18,(i,j)=>{
      const a=j*Math.PI
      return [(.082+.057*i)*Math.sin(a),.333-(.102+.059*i)*Math.cos(a)]
    })
    applique(36,1,(i,j)=>[i,.952+.016*j],crimson)
    applique(1,20,(i,j)=>[.972+.012*i,j],crimson)
    sheets.set(key,pieces)
  }
  for(const [g,tint] of sheets.get(key))b.primitive(g)('linen',tint,0,0,0,1,1,1)
}
function sails(b,f) {
  const side=end(f),wind=corner(f)*(f&32?1:-1)
  const p=(r,y,z=0)=>[side*(r-1),y,wind*z]
  const furled=!!(f&4)
  b.cylinder('wood',oak,...p(2.271,3.687),.144,4.542,.144,half)
  for(const r of [.232,4.217,4.416])b.cylinder('forged',iron,...p(r,3.687),.187,.084,.187,half)
  if(side===1) {
    b.beam('wood',wale,...p(0,3.701,-.53),.27,.247,1.093)
    b.cylinder('forged',iron,...p(0,3.701,-1),.531,.25,.531)
  }
  rope(b,p(0,4.671,-1),p(4.25,3.693),.044,tar)
  rope(b,p(4.394,3.693),p(2.57,-1.071,-4.21),.032)
  // Only the sail frames distinguish bow from stern after a half turn.
  // Lead both ratlines aft of the mast, clear of the billowing canvas.
  const shroud=(t,length)=>p(.18+2.45*t,3.78-4.87*t,-1.087-length*t)
  for(const length of [2.906,3.955])rope(b,shroud(0,length),shroud(1,length),.041,tar)
  if(b.near)for(let i=4;i<17;i++)rope(b,shroud(i/17,2.906),shroud(i/17,3.955),.024)
  if(furled) {
    b.cylinder('linen',canvas,...p(2.079,3.498,.061),.297,4.158,.323,half)
    for(let i=0;i<6;i++) {
      const r=(i+.5)*.683
      b.ball('linen',i%2?0xe7d2af:canvas,...p(r,3.389,.09),.789,.343,.367)
      b.cylinder('wood',hemp,...p(r+.304,3.531,.057),.481,.054,.451,half)
      if(b.near)rope(b,p(r-.191,3.674,.13),p(r+.074,3.238,.208),.028,tar)
    }
  } else {
    cloth(b,side,wind)
    for(let i=0;i<=8;i++)b.ring('wood',hemp,...p(i*.51,3.684,.046),.273,.346,.209,0,0,half)
    const foot=sailPoint(side,wind,1,1)
    rope(b,foot,p(2.527,-1.078,-4.218),.039)
    b.ball('brass',brass,...foot,.104,.098,.081)
    if(b.near)for(let i=0;i<8;i++) {
      rope(b,sailPoint(side,wind,1,i/8),sailPoint(side,wind,1,(i+1)/8),.045)
      rope(b,sailPoint(side,wind,i/8,1),sailPoint(side,wind,(i+1)/8,1),.047)
    }
  }
}

export function shipPart(b,o,ferry,objects,state) {
  if(o.actor)return false
  if(ferry?.parts.has(o)||o.shape===155||o.shape===402||o.shape===888&&o.frame===1){
    ferryPart(b,o,ferry?.guide)
    return true
  }
  if(!isShipPart(o))return false
  const f=o.frame
  switch(o.shape) {
    case 150:plank(b,f,false,o.plankGrade??(objects?plankGrade(o,objects,state):1));break
    case 199:mast(b);break
    case 251:sails(b,f);break
    case 405:hatch(b);break
    case 665:prow(b,f);break
    case 680:deck(b,f,true);break
    case 700:deck(b,f,false);break
    case 775:rail(b,f);break
    case 781:plank(b,f,true);break
    case 791:quarter(b,f);break
    case 1017:transom(b,f);break
  }
  return true
}
