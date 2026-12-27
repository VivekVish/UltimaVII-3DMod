// The firepit, cooking ranges and their separate flues occupy different
// native footprints. X follows the long side just as it does in arch-layout.
import * as T from './lib/three.module.min.js'
import {campfire} from './arch-campfire.js'

const {cos,sin,sqrt,PI}=Math
const half=PI/2,tau=2*PI,sides=[-1,1]
const carbon=0x211d20,black=0x363238,iron=0x595053,edge=0x8c7a6c,brass=0xb98746
const ash=[0x2b2726,0x312b2b,0x59504d,0x443933,0x252329,0x3c3b3b]
const glow=[0x751006,0xb52207,0xd53909,0xf45a10,0xff8917,0xffbe39]
const heatSteps=[.14,.46,.74,1]
const front=o=>(o.shape===664?-1:1)*(o.frame&32?-1:1)

// Position of the fuel in local coordinates. The two banks of pit frames
// have identical light levels in Exult's shape_info. The second has a
// decorated base. A cold cookstove has a black grille, not an open flame.
export function hearthFire(o){
  switch(o.shape){
    case 739:return {x:0,y:.89,z:0,width:1.74,depth:1.74,height:.86,heat:heatSteps[o.frame&3]}
    case 825:return {x:0,y:.158,z:0,width:.75,depth:.36,height:.84,heat:(o.frame&31)?1:0}
    case 831:return {x:0,y:.548,z:-.326,width:2.82,depth:.123,height:.421,heat:.62}
    case 664:case 872:return {x:0,y:.302,z:.842*front(o),width:.925,depth:.19,height:.46,heat:(o.frame&1) ? .75 : 0}
    case 442:return {x:0,y:.216,z:.162,width:.56,depth:.4,height:.58,heat:.67}
    default:return null
  }
}

// Each course uses a different bond. Cut the stones into tapered wedges
// with a short chamfer on every edge. Reuse each cut around the full ring.
function cut(count,inner,outer,rise,bevel) {
  const a=PI/count
  const point=(r,s)=>[s*(r*sin(a)-bevel-.006),-r*cos(a)]
  const profile=new T.Shape()
  profile.moveTo(...point(inner+bevel,-1))
  profile.lineTo(...point(inner+bevel,1))
  profile.lineTo(...point(outer-bevel,1))
  profile.lineTo(...point(outer-bevel,-1))
  profile.closePath()
  const stone=new T.ExtrudeGeometry(profile,{depth:rise-2*bevel,
    bevelSize:bevel,bevelThickness:bevel,bevelSegments:1}).translate(0,0,bevel).rotateX(-half)
  // All wedges have the same pivot. Change the grain individually so
  // distinctive pits in the surface do not repeat around the circle.
  return [0,1,2,3,4].map(index=>{
    const shape=stone.clone(),uv=shape.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)+index*.553,uv.getY(i)+index*.847)
    return shape
  })
}
const toe=cut(14,1.54,1.945,.298,.022)
const bed=cut(16,1.56,1.865,.352,.02)
const lip=cut(18,1.062,1.95,.29,.031)
// Run the grain along and around the folded lip of the strap.
const ironHoop=new T.LatheGeometry([[1.692,-.051],[1.889,-.051],[1.905,-.035],
  [1.905,.035],[1.889,.051],[1.692,.051]].map(([r,y])=>new T.Vector2(r,y)),36)
const grain=ironHoop.attributes.uv
for(let i=0;i<grain.count;i++)grain.setXY(i,grain.getX(i)*11.96,grain.getY(i)*.47+.67)
const coping=[0xb29a83,0x9f8d7f,0xb09f8b,0xa68e78,0xb5a18a,0x918372,0x9e8776]
const rough=[0x958576,0x85715d,0x987962,0x8d7761,0x796654]

function pit(b,o,fire) {
  b.shade(0,0,0,5.47,5.47)
  const ornate=!!(o.frame&4)
  const collar=ornate?'brass':'forged',band=ornate?brass:iron
  const course=(shape,n,y,a,colors)=>{
    const stones=shape.map(b.primitive)
    for(let i=0;i<n;i++){
      const tilt=y>.1 ? .005*sin(i*5.8) : 0
      const stone=stones[i%stones.length]
      stone('plaster',colors[i%colors.length],0,y,0,1,1,1+.006*sin(i*7.61),tilt,tilt*.66,a+i*tau/n)
    }
  }
  // The inner drum fills the mortar joints but leaves the coal bowl open.
  b.cylinder('stone',b.near?0x53463b:0x927d69,0,.403,0,3.588,.806,3.588)
  if(b.near){
    course(toe,14,.007,.08,rough)
    course(bed,16,.318,-.06,rough)
  }
  const hoop=b.primitive(ironHoop)
  hoop(collar,band,0,.321,0,1,1,1)
  hoop(collar,band,0,.666,0,1,1,1,0,0,.62)
  if(b.near){
    for(let i=0;i<12;i++){
      const a=(i+.5)*tau/12
      // Rivets sit on the two rolled iron hoops.
      b.tower('iron',edge,1.9*sin(a),.665,1.9*cos(a),.065,.043,.065,0,half,a)
      b.tower('iron',iron,1.9*sin(a),.321,1.9*cos(a),.052,.042,.052,0,half,a)
      if(ornate){
        const x=sin(a),z=cos(a)
        b.beam('brass',brass,1.864*x,.496,1.864*z,.178,.178,.026,PI/4,0,a)
      }
    }
  }
  course(lip,18,.697,.09,coping)
  if(b.near)for(let i=0;i<32;i++){
    const a=i*2.39996,r=1.108+.268*sin(i*2.04)**4
    b.rock('plaster',ash[i%ash.length],r*sin(a),.986,r*cos(a),
      .016+.041*cos(i*5.62)**2,.021,.024,0,0,a*3)
  }
  b.cylinder('forged',black,0,.806,0,2.178,.066,2.178)
  b.cylinder('iron',carbon,0,.835,0,2.054,.029,2.054)
  // A shallow mound of cinders. The same pieces stay in place as the
  // bellows blow. Heat spreads out from the center under the ash crust.
  const total=b.near?91:21
  for(let i=0;i<total;i++){
    const a=i*2.399963,r=.978*sqrt(i/total),x=r*sin(a),z=r*cos(a)
    const h=.858+.022*cos(i*7.5)+.036*(1-r*r),d=(b.near?.244:.493)*(1+.224*sin(i*4.1))
    const hot=fire.heat*(1.15-.65*r*r)-.15*sin(i*13.6)
    if(hot>.032)b.rock('flame',glow[Math.min(5,Math.floor(hot*4.55))],x,h-.012,z,
      d,.134,d*.87,.072,.11*cos(a*.35),a)
    if(hot<.95||i%3)b.rock('plaster',ash[i%ash.length],x,h+.014,z,
      d*(1.01-.17*hot),.117,d*(.86-.15*hot),.078,.112,a)
  }
}

function flue(b){
  // A separate 3 × 1 wall is sometimes raised onto the back of the range.
  // The hotplate needs to remain a flat support for the kitchen objects.
  b.block('stone',0x867364,0,.977,0,2.916,1.954,.864)
  for(const s of sides)for(let i=0;i<5;i++){
    const w=i%2?.312:.467
    b.box('plaster',coping[i],s*(1.476-w*.5),.192+.372*i,0,w,.364,.94)
  }
  b.box('masonry',0xa8937b,0,1.916,0,2.998,.166,.998)
  b.block('forged',black,0,1.787,0,2.988,.051,.955)
  if(!b.near)return
  for(const s of sides){
    b.cylinder('iron',carbon,s*.98,1.998,0,.534,.004,.534)
    b.ring('iron',iron,s*.98,1.991,0,.64,.64,.09,0,half)
  }
}

function grate(b,fire,width,height,z,side){
  const y=fire.y+height*.5
  b.block('iron',0x191316,0,y,z-.19*side,width,height,.058)
  for(const s of sides){
    b.beam('forged',iron,s*(width*.5+.046),y,z,.096,height+.19,.11)
    b.beam('forged',iron,0,y+s*(height*.5+.046),z,width+.072,.095,.114)
    b.block('stone',0x615042,s*(width*.5+.133),y,z-.173*side,.264,height,.322)
    if(b.near)b.tower('brass',brass,s*(width*.5+.045),y,z+.057*side,.042,.037,.042,0,half)
  }
  for(let i=-3;i<=3;i++)b.block('forged',black,i*width/7,y,z,.029,height,.067)
  b.block('iron',iron,0,y-height*.24,z+.027*side,width,.035,.052)
  if(!fire.heat)return
  for(let i=0;i<13;i++)b.rock('flame',glow[i%glow.length],(i-6)*width/14,
    fire.y+.034*sin(i*1.91),fire.z,width*.158,.125,.14,0,i*.31,i)
}

function range(b,o,fire){
  const s=front(o)
  b.shade(0,0,0,4.24,3.31)
  b.block('stone',0x8c7461,0,.454,-.137*s,2.87,.908,1.64)
  b.box('plaster',0xa28c76,0,.118,0,2.986,.236,1.994)
  b.block('masonry',0x674838,0,.772,0,2.928,.234,1.928)
  for(const t of sides)for(let i=0;i<2;i++){
    b.box('plaster',coping[i+3],t*1.036,.349+.245*i,.842*s,.867,.238,.25)
  }
  grate(b,fire,1.037,.37,.917*s,s)
  b.beam('forged',black,0,.922,0,2.993,.114,1.987)
  b.block('forged',iron,0,.975,0,2.835,.031,1.827)
  for(const x of [-.91,0,.91]){
    const diameter=x?.763:.663
    b.cylinder('iron',0x302d30,x,.986,s*.073,diameter,.021,diameter)
    if(b.near){
      for(const k of [.5,.79,1])b.ring('iron',iron,x,.993,s*.073,
        diameter*k,diameter*k,.074,0,half)
      b.block('iron',0x1c1717,x,.997,s*.073,.102,.005,.031)
    }
  }
  if(!b.near)return
  for(const t of sides){
    b.cylinder('iron',iron,t*.615,.803,s*.927,.073,.132,.073,0,half)
    b.tower('brass',brass,t*.58,.803,s*.955,.085,.068,.085,half)
  }
  b.cylinder('forged',iron,0,.803,s*.955,.057,1.21,.057,half)
}

export function hearth(b,o){
  const fire=hearthFire(o)
  switch(o.shape){
    case 825:return campfire(b,o)
    case 739:pit(b,o,fire);break
    case 712:case 986:flue(b);break
    case 664:case 872:range(b,o,fire);break
    case 442:
      b.box('stone',0x8e7768,0,.748,-.17,.985,1.496,.639)
      b.box('stone',0x997961,0,.089,0,.996,.178,.984)
      b.box('masonry',0x745043,0,1.142,0,.971,.705,.857)
      b.beam('plaster',0xb79878,0,.966,0,.997,.164,.999)
      grate(b,fire,.455,.578,.377,1)
      break
    default:return false
  }
  return true
}
