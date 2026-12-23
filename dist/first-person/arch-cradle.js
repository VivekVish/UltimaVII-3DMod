import {BufferGeometry,CatmullRomCurve3,Color,Float32BufferAttribute,TubeGeometry,Vector3} from './lib/three.module.min.js'

// 730 has two poses in gold and one in red. The occupied cradle is
// its own shape, with the same five rocking frames as the empty one.
export const swaddled=o=>o.shape===730&&!o.actor&&[0,1,2].includes(o.frame)
export const cradle=o=>(o.shape===992||o.shape===987)&&!o.actor&&[0,1,2,3,4].includes(o.frame)

const {PI,sin,cos,sqrt,abs,exp}=Math
const sides=[-1,1],half=PI/2
const cream=0xffefd7,flax=0xddc5ac,blue=0x34566b,honey=0xd39c55
const walnut=0x5c3525,oak=0x986039,gilt=0xe1af60
const bell=x=>exp(-x*x)

// Bake the shading into vertices so the world worker and the inspection
// view share the same folds, blushing cheeks and quilting.
function patch(rows,cols,sample){
  const xyz=[],rgb=[],uv=[],ix=[],paint=new Color()
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const [x,y,z,color,light=1,u=i/cols,v=j/rows]=sample(j,i)
    xyz.push(x,y,z)
    paint.set(color).multiplyScalar(light)
    rgb.push(paint.r,paint.g,paint.b)
    uv.push(u,v)
    if(i<cols&&j<rows){
      const t=j*(cols+1)+i,next=t+cols+1
      ix.push(t,t+1,next,t+1,next+1,next)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setAttribute('color',new Float32BufferAttribute(rgb,3))
  g.userData.bakedPaint=g.userData.paintedUV=true
  g.setIndex(ix)
  g.computeVertexNormals()
  return g
}

// Rings run from the crown towards the feet.
function shell(rows,cols,sample){
  return patch(rows,cols,(j,i)=>{
    const a=(i/cols-.5)*2*PI
    return sample(j/rows,sin(a),cos(a),j,a)
  })
}

// A plump cheek either side of a shallow bridge, the eyelids and
// lips following the same curved skin rather than a separate decal.
function features(x,z,c){
  const cheek=bell((abs(z)-.044)/.024)*bell((x-.032)/.024)
  const nose=.015*bell((x-.025)/.012)*bell(z/.012)+.006*bell(x/.024)*bell(z/.009)
  const eye=bell((abs(z)-.034)/.019)*bell((x-.004)/.013)
  const mouth=bell((x-.051)/.005)*bell(z/.015)
  const y=.111+.096*c+Math.max(0,c)*(.012*cheek+nose-.005*eye+.006*mouth)
  return [y,c>0?.6*cheek+.22*eye+.83*mouth:0]
}

function head(){
  const skin=new Color(0xe7ad8b),rose=new Color(0xd57866),tint=new Color()
  const mesh=shell(46,56,(t,s,c)=>{
    const q=t*2-1,r=sqrt(1-q*q),x=q*.099,z=.09*r*s
    const [y,blush]=features(x,z,r*c)
    return [x-.203,y,z,tint.copy(skin).lerp(rose,blush),.8+.2*c]
  })
  function curve(color,radius,path){
    const points=Array.from({length:9},(_,i)=>{
      const [x,z]=path((i-4)/4)
      const [y]=features(x,z,sqrt(1-(x/.099)**2-(z/.09)**2))
      return new Vector3(x-.203,y+.00036,z)
    })
    return [new TubeGeometry(new CatmullRomCurve3(points),10,radius,6),color]
  }
  const details=[]
  for(const s of sides){
    details.push(curve(0x713a2e,.0015,t=>[.006-.005*t*t,.034*s+.016*t]))
    details.push(curve(0x975339,.0009,t=>[-.012+.004*t*t,.034*s+.014*t]))
  }
  details.push(curve(0x963b33,.0017,t=>[.052-.003*t*t,.012*t]))
  return {mesh,details}
}

function cap(red){
  const dye=red?0xab2432:0xe9aa41,light=red?0xda4342:0xffd776
  const rows=[[-.115,0,dye],[-.11,.48,dye],[-.079,.82,dye],[-.052,.917,dye],
    [-.052,.96,light],[-.043,1.0,dye],[-.036,1.02,light],[-.033,1.02,honey],
    [-.031,.94,dye],[-.038,.83,dye]]
  return shell(rows.length-1,48,(_,s,c,j,a)=>{
    const [x,r,color]=rows[j]
    const thread=.003*sin(12*a)*r*(j<4?1:.26)
    return [x-.203+.013*r*(1-c),.11+(.097*r+thread)*c,.095*r*s,color,.8+.2*c]
  })
}

function wrap(){
  // The two overlapping turns of the shawl have contrasting woven edges.
  // Each row gives the axial position, bias, radius and thread colour.
  const rows=[
    [-.191,0,0,flax],[-.166,0,.66,flax],[-.124,0,.81,cream],
    [-.103,.021,.932,cream],[-.079,.051,1.03,flax],[-.067,.051,1.07,blue],
    [-.062,.051,1.09,blue],[-.058,.051,1.09,honey],[-.054,.051,1.1,cream],
    [-.037,.044,1.06,cream],[-.019,.027,1.03,flax],
    [.032,-.021,1.015,flax],[.041,-.025,1.089,cream],[.049,-.026,1.09,cream],
    [.061,-.026,1.055,cream],[.079,-.023,1.039,cream],[.093,-.028,1,flax],
    [.129,-.056,1.034,cream],[.157,-.063,1.005,cream],[.166,-.063,.98,flax],
    [.174,-.063,1.038,blue],[.183,-.063,1.049,blue],[.187,-.062,1.04,honey],
    [.194,-.058,1.027,cream],[.215,-.051,.977,cream],[.252,-.031,.905,flax],
    [.271,-.025,.935,cream],[.298,-.014,.78,cream],[.328,0,.45,flax],[.34,0,0,flax]
  ]
  return shell(rows.length-1,42,(_,s,c,j,a)=>{
    const [base,bias,r,color]=rows[j],x=base+bias*s
    const wrinkle=sin(6*a+21*x)+.46*cos(11*a-9*x)
    const h=r*(.098+.004*wrinkle)
    return [x,Math.max(0,.094+h*c),s*r*(.131+.005*wrinkle),color,
      .78+.2*c+.045*wrinkle]
  })
}

let face,shawl,quilt
const caps=[]
function child(b,red){
  b.shade(0,-.017,0,1.06,.47)
  if(!b.near){
    b.ball('linen',cream,.081,.0985,0,.494,.197,.269)
    b.ball('iron',0xe7ad8b,-.203,.111,0,.197,.191,.18)
    b.ball('linen',red?0xab2432:0xe9aa41,-.268,.11,0,.101,.195,.193)
    return
  }
  b.primitive(shawl??=wrap())('linen',0xffffff,0,0,0,1,1)
  b.primitive(caps[+red]??=cap(red))('linen',0xffffff,0,0,0,1,1)
  face??=head()
  b.primitive(face.mesh)('iron',0xffffff,0,0,0,1,1)
  for(const [mesh,tint] of face.details)b.primitive(mesh)('iron',tint,0,0,0,1,1)
  for(const s of sides)b.ball('iron',0xd99073,-.191,.109,s*.089,.041,.03,.022)
}

function rocker(b,x){
  // Bent runner under the fixed uprights.
  const n=b.near?12:6
  for(let i=-n/2;i<n/2;i++){
    const z=(i+.5)*1.85/n,slope=.428*z
    b.block('wood',oak,x,.0605+.214*(z*z+(.925/n)**2),z,.121,.12,
      Math.hypot(1,slope)*1.85/n+.018,0,-Math.atan(slope))
  }
  for(const s of sides){
    b.box('wood',walnut,x,.385,s*.547,.114,.476,.111)
    b.box('wood',honey,x,.419,s*.547,.125,.051,.121)
  }
  b.box('wood',walnut,x,.601,0,.14,.16,1.325)
}

function quilting(){
  return patch(48,32,(i,j)=>{
    const x=(i-24)*.053,z=(j-16)*.053
    // The crossed seams pull down from the native top of the mattress.
    const seam=(i+j)%4===0||(i-j)%4===0
    const border=Math.min(i,48-i,j,32-j)
    const dye=border===0?blue:border===1?honey:border===2?blue:0x7496a0
    const dip=seam?.009:border===0?.013:0
    return [x,1-dip,z,dye,seam?.77:1,x,z]
  })
}

function cot(b,o,yaw){
  const angle=[0,.034,.068,-.034,-.068][o.frame]
  b.shade(0,0,0,3.48,2.62)
  for(const s of sides)rocker(b,s*.912)
  b.box('wood',oak,0,.297,0,1.87,.102,.11)
  // Keep the top at exactly two lifts in the resting frame. A loose
  // 730:2 is a real, separate object placed on one of the six tiles.
  b.origin(...b.point(0,.61*(1-cos(angle)),-.61*sin(angle)),yaw,angle)
  b.box('wood',walnut,0,.722,0,2.58,.198,1.74)
  b.beam('linen',blue,0,b.near?.879:.895,0,2.58,.21,1.733)
  if(b.near)b.primitive(quilt??=quilting())('linen',0xffffff,0,0,0,1,1)
  for(const side of sides){
    const z=side*.899,x=side*1.323
    b.box('wood',oak,0,.86,z,2.64,.286,.085)
    b.block('wood',honey,0,.753,z,2.65,.029,.104)
    b.box('wood',walnut,0,1.155,z,2.64,.076,.094)
    b.box('wood',oak,x,.953,0,.089,.498,1.844)
    b.box('wood',walnut,x,1.196,0,.126,.074,1.865)
    if(!b.near)continue
    b.block('linen',blue,0,.902,z,2.62,.128,.091)
    for(let i=-6;i<=6;i++){
      b.tower('wood',oak,i*.198,1.06,z,.045,.165,.045)
      b.block('brass',gilt,i*.198,.903,z,.042,.042,.096,PI/4)
    }
    for(const s of sides){
      b.block('brass',gilt,0,.902+s*.051,z,2.64,.009,.095)
      b.box('wood',oak,x,1.074,s*.884,.139,.354,.139)
      b.ball('wood',honey,x,1.286,s*.884,.125,.14,.125)
      b.cylinder('brass',gilt,x,1.241,s*.884,.137,.025,.137)
    }
  }
  if(o.shape===987){
    b.origin(...b.point(-.12,1,0),yaw,angle)
    child(b,false)
  }
}

export function nurseryProp(b,o,objects){
  // The pack builds facing +Z even if the world cradle runs north.
  if(cradle(o))cot(b,o,objects&&o.d>o.w?-half:0)
  else if(swaddled(o)){
    if(o.frame===1)b.origin(...b.point(0,0,0),-half)
    child(b,o.frame===2)
  }else return false
  return true
}
