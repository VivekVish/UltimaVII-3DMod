import * as T from './lib/three.module.min.js'

// The original two single-tile figures are carved in the round. Keep
// their shoulders and garments inside the same square as the plinth.
const half=Math.PI/2,turn=half*4,sides=[-1,1]
const {sin,cos,abs,atan2,hypot}=Math
const marble='terfinStone',pale=0xeae3d5,stone=0xb7b4af,grey=0x888893
const recess=0x595760,slate=0x35394b,brass=0xcd9b52

// Carve the eyes, brow, cheekbones, nose, lips and chin into a continuous
// face. Darker veins in the recessed parts keep the relief legible at dusk.
let face
function portrait(){
  if(face)return face
  face=new T.SphereGeometry(1,72,48)
  const p=face.attributes.position,rgb=[],ivory=new T.Color(pale)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),u=abs(x)
    const taper=T.MathUtils.smoothstep(-y,.29,.91)
    const bump=(cx,cy,w,h)=>Math.exp(-(((u-cx)/w)**2+((y-cy)/h)**2))
    const eye=bump(.357,-.047,.236,.1),brow=bump(.381,.081+.15*u,.35,.105)
    const lips=bump(0,-.563,.267,.024),cheek=bump(.497,-.238,.24,.211)
    const nostril=bump(.124,-.358,.051,.037)
    const relief=.139*brow-.113*eye+.153*bump(.359,-.067,.195,.061)
      +.108*cheek+.22*bump(0,-.113,.115,.349)+.204*bump(0,-.302,.138,.103)
      +.129*bump(.122,-.319,.089,.069)-.063*nostril
      +.08*bump(.096,-.527,.152,.053)+.096*bump(0,-.612,.197,.061)
      -.06*lips+.16*bump(0,-.78,.277,.116)
    const front=T.MathUtils.smoothstep(z,.1,.52)
    const tint=.93+front*(.062*cheek-.35*lips-.46*eye-.46*nostril+.06*brow)
    rgb.push(ivory.r*tint,ivory.g*tint,ivory.b*tint)
    p.setXYZ(i,.139*x*(1-.27*taper),.18*y,.155*z+.066*taper+.116*front*relief)
  }
  face.computeVertexNormals()
  face.userData.bakedPaint=true
  face.userData.paintedUV=true
  face.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  return face
}

// Ring widths and depths are independent. The mantle opens at the front
// and billows behind the figure, leaving the front of the lighter robe free.
const cache=new Map()
function cloth(key,rows,near,mantle=false){
  const id=key+Number(near)
  if(cache.has(id))return cache.get(id)
  const n=near?64:24,xyz=[],uv=[],tri=[]
  for(const [j,[y,w,d,fold,back=0,open=0]] of rows.entries()){
    for(let i=0;i<=n;i++){
      const t=i/n,a=open+t*(turn-2*open),rib=12*a+.24*sin(3*a+2*y)-1.61*y
      const r=fold*(sin(rib)+.34*sin(2*rib+.37)+.22*cos(7*a-y))
      const dy=mantle?.076*Math.max(0,cos(a))*sin(Math.PI*j/(rows.length-1)):0
      xyz.push(sin(a)*(w+r),y+dy+fold*.166*cos(rib),cos(a)*(d+r)-back)
      uv.push(t,.58*y)
      const k=j*(n+1)+i
      if(j&&i)tri.push(k-n-2,k-n-1,k-1,k-1,k-n-1,k)
    }
  }
  const shape=new T.BufferGeometry()
  shape.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  shape.setIndex(tri)
  shape.computeVertexNormals()
  cache.set(id,shape)
  return shape
}

const robe=[
  [.362,.267,.219,.021],[.397,.284,.22,.023],[.543,.262,.201,.025],
  [.862,.219,.174,.023],[1.108,.191,.142,.019],[1.159,.184,.136,.003],
  [1.247,.183,.135,.002],[1.292,.209,.153,.015],[1.46,.232,.164,.015],
  [1.59,.272,.165,.014],[1.686,.224,.135,.01],[1.721,.103,.084,.006]
]
const cape=[
  [.31,.383,.292,.023,.111,1.119],[.359,.389,.299,.024,.108,1.08],
  [.635,.359,.27,.022,.105,1.048],[1.19,.32,.218,.018,.075,1.02],
  [1.45,.321,.195,.012,.021,.87],[1.575,.294,.189,.014,0,.322],
  [1.657,.283,.19,.014],[1.713,.187,.145,.013],[1.758,.099,.09,.008]
]

function head(b,royal){
  b.cylinder(marble,stone,0,1.793,0,.195,.206,.178)
  if(b.near)b.primitive(portrait())(marble,pale,0,1.947,.028,1,1,1,0,.063)
  else b.ball(marble,pale,0,1.947,.048,.27,.354,.31)
  b.ball(marble,grey,0,1.957,-.081,.324,.426,.242)
  for(const s of sides){
    b.ball(marble,stone,s*.134,1.913,.022,.036,.083,.044)
    if(b.near){
      for(let j=0;j<8;j++){
        const a=s*(.71+.307*j),h=1.893+.052*cos(j*.7)
        b.ball(marble,j%2?stone:grey,.144*sin(a),h,.161*cos(a)-.038,
          .068,.342+.067*cos(j*2),.079,-.067*s*cos(j*2),.116,a)
      }
      if(royal)for(let j=0;j<6;j++){
        const a=s*(.094+j*.195)
        b.ball(marble,j%2?stone:0xd0cec8,.109*sin(a),1.78+.054*(1-cos(a)),.149*cos(a)+.033,
          .047,.149+.043*cos(a),.046,a*.318,-.36)
      }
    }
  }
  if(!royal){
    b.ball(marble,grey,0,2.074,-.028,.334,.215,.372)
    b.ring(marble,pale,0,2.034,.004,.366,.399,.211,0,half)
    return
  }
  b.cylinder(marble,stone,0,2.09,.008,.343,.122,.335)
  for(const y of [2.042,2.143])b.ring('brass',brass,0,y,.008,.375,.375,.095,0,half)
  for(let j=0;j<10;j++){
    const a=j*turn/10,u=sin(a),v=cos(a),h=j%2?.11:.162
    b.spire(marble,pale,.137*u,2.118+h*.5,.137*v+.008,.129,h,.102,0,0,a)
    b.rock('polished',j%2?0x734153:0x395386,.17*u,2.093,.17*v+.008,.058,.064,.024,0,0,a)
  }
}

// A short forearm tapers from the flared cuff to a clenched or open palm.
function between(shape,tint,start,end,w,d=w){
  const [x,y,z]=start,u=end[0]-x,v=end[1]-y,k=end[2]-z
  shape(marble,tint,x+u*.5,y+v*.5,z+k*.5,w,hypot(u,v,k),d,
    atan2(-u,hypot(v,k)),atan2(k,v))
}

function gesture(b,s,royal){
  const raised=(s<0)===royal
  const shoulder=[s*.228,1.618,0],elbow=[s*.349,raised?1.52:1.248,.147]
  const hand=[s*.37,raised?1.765:1.13,.307]
  between(b.cylinder,stone,shoulder,elbow,.187)
  b.ball(marble,stone,...shoulder,.202,.183,.224)
  b.ball(marble,stone,...elbow,.186,.181,.191)
  between(b.cylinder,stone,elbow,hand,.129)
  const cuff=hand.map((v,i)=>v*.65+elbow[i]*.35)
  b.ball(marble,grey,...cuff,.151,.146,.151)
  b.ball(marble,pale,...hand,.099,.163,.099)
  if(b.near){
    const [x,y,z]=hand
    for(let j=0;j<4;j++)b.ball(marble,pale,x,y+.041-j*.026,z+.042,.073,.029,.039)
    b.ball(marble,pale,x-.029*s,y+.037,z+.044,.038,.075,.039,s*.36,-.116)
  }
  if(!raised)return
  const shaft=s*.37
  if(royal){
    b.cylinder(marble,pale,shaft,1.317,.321,.052,1.998,.052)
    for(const y of [1.604,1.871,2.249])b.tower('brass',brass,shaft,y,.321,.084,.055,.084)
    b.ball(marble,pale,shaft,2.347,.321,.145,.151,.145)
    b.ring('brass',brass,shaft,2.347,.321,.172,.172,.091,0,half)
    b.rock(marble,pale,shaft,2.445,.321,.057,.097,.057)
  }else{
    b.cylinder(marble,pale,shaft,1.929,.322,.041,.717,.042)
    b.ring('brass',brass,shaft,2.307,.322,.223,.257,.22)
    b.block('brass',brass,shaft,2.155,.322,.238,.044,.045)
  }
}

export function museumSculpture(b,royal){
  b.shade(0,0,0,1.64,1.61)
  b.beam(marble,slate,0,.068,0,.995,.136,.98)
  b.block('brass',brass,0,.146,0,.951,.032,.941)
  b.tower(marble,stone,0,.201,0,.942,.083,.945)
  b.tower(marble,slate,0,.272,0,.873,.062,.872)
  for(const s of sides)b.ball(marble,stone,.153*s,.344,.083,.157,.131,.303,0,0,s*.134)
  b.primitive(cloth('robe',robe,b.near))(marble,pale,0,0,0,1,1,1)
  b.primitive(cloth('cape',cape,b.near,true))(marble,royal?stone:grey,0,0,0,1,1,1)
  b.cylinder(marble,grey,0,1.205,0,.395,.081,.31)
  b.beam('brass',brass,0,1.205,.161,.125,.084,.025)
  b.ball('brass',brass,0,1.593,.206,.122,.118,.029)
  b.rock('polished',royal?0x364996:0x7e4658,0,1.593,.224,.082,.083,.039)
  for(const s of sides)gesture(b,s,royal)
  head(b,royal)
}
