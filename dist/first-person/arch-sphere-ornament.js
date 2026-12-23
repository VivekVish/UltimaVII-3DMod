import * as T from './lib/three.module.min.js'

// The case, the floating mechanism and the prize use the same dark
// enamel, gilded metal and silvered pinheads. Everything is batched
// with the islands. These pieces don't create lights or pick targets.
const {sin,cos,PI}=Math
const half=PI/2,turn=2*PI
const bronze=0xa06b38,gold=0xf7c17a,enamel=0x151629,iron=0x3a4057
const edge=0x997245,pearl=0xffd693,ice=0x699fc8

// The mounting plates sit tangent to the shell at their own latitudes.
// The front pole points slightly west of south at the entrance egg.
export function escutcheon(b,x,y,z){
  const section=(a,arc,r,w,h,d,metal,tint)=>{
    const q=arc/7.98,u=Math.sin(q)*r
    // Rotate the tangent frame about the aperture. Each long axis
    // runs along a meridian and the narrow edge follows a parallel.
    const p=u*sin(a),v=u*cos(a),ax=sin(q)*sin(a),ay=sin(q)*cos(a)
    const yaw=Math.atan2(ax,cos(q)),pitch=-Math.asin(ay)
    const roll=Math.atan2(-sin(a),cos(a)*cos(q))
    b.block(metal,tint,p,v,r*cos(q),w,h,d,roll,pitch,yaw)
  }
  b.origin(x,y,z,-.063)
  for(let i=-1;i<=13;i++){
    const a=(i-6)*turn/24
    for(const arc of [1.96,3.78]){
      const size=arc>3?1.5:1
      section(a,arc,7.96,.291*size,.38,.103,'forged',iron)
      section(a,arc,8.02,.247*size,.336,.034,'brass',gold)
      section(a,arc,8.04,.181*size,.269,.021,'polished',enamel)
      const q=arc/7.98,r=8.064*sin(q),cx=r*sin(a),cy=r*cos(a),cz=8.064*cos(q)
      b.foliage('brass',gold,cx,cy,cz,.119*size,.18,.094,-a)
      b.foliage('flame',i%3?edge:ice,cx,cy,cz+.031,.074*size,.108,.069,-a)
    }
    // Brass ribs straddle a recessed channel of engraved iron.
    for(let j=0;j<3;j++){
      const arc=2.325+j*.545
      section(a,arc,7.976,.115,.58,.078,'forged',iron)
      for(const s of [-1,1])section(a+s*.017,arc,8.013,.018,.575,.027,'flame',0x674332)
    }
    section(a,2.87,8.028,.071,.193,.024,'brass',gold)
    section(a,2.87,8.041,.049,.157,.012,'flame',ice)
  }
}

// The seven paired platforms each have 776 at the north edge and
// 777 at the south edge. Inlay the same shapes that the lamps flash
// on the approach to both thresholds. These marks never show a route.
let diamond,circle
export function inlays(b){
  diamond??=new T.RingGeometry(.77,1,4)
  circle??=new T.RingGeometry(.77,1,40)
  for(const side of [-1,1]){
    const z=side*1.886
    b.tower('brass',gold,0,.513,z,.927,.014,.927,0,0,half/4)
    b.tower('polished',enamel,0,.521,z,.861,.009,.861,0,0,half/4)
    const relief=b.primitive(side<0?diamond:circle),r=side<0?.347:.299
    relief('flame',side<0?0xbb1d22:0x2155de,0,.532,z,r,r,1,0,-half)
    relief('flame',side<0?0xffc795:0xb9ebff,0,.535,z,r*.78,r*.78,1,0,-half)
  }
}

// Relief on the vertical faces of the silver platforms makes the
// floating islands visible edge-on against the dark half of the sky.
export function gunwale(b,goal){
  for(let i=0;i<8;i++){
    const a=turn*i/8,s=sin(a),c=cos(a)
    const strip=(f,t,r,y,w,h,u=0,angle=0)=>
      b.panel(f,t,r*s+c*u,y,r*c-s*u,w,h,1,angle,0,a)
    for(const [r,y,h,w] of [[2.827,.22,.028,2.24],[2.959,.408,.019,2.402]]){
      strip('brass',gold,r,y,w,h+.032)
      strip('flame',goal?pearl:ice,r+.008,y,w-.157,h)
    }
    for(let j=-1;j<=1;j++){
      strip('forged',iron,2.877,.301,.167,.167,j*.72,half/2)
      strip('brass',gold,2.897,.301,.117,.117,j*.72,half/2)
      strip('flame',goal?pearl:ice,2.91,.301,.056,.056,j*.72,half/2)
    }
  }
}

// One small spindle under each of the four signal lights. The ports
// leave the horizontal view across the chamber almost entirely clear.
export function spindle(b){
  for(const [h,w] of [[-.21,.59],[-.142,.79],[-.074,.954],[.266,.72],[.371,.481],[.485,.34]]){
    b.tower('brass',bronze,0,h,0,w,.126,w,0,0,half/4)
    b.tower('flame',edge,0,h+.047,0,w+.012,.018,w+.012,0,0,half/4)
  }
  for(let i=0;i<8;i++){
    const a=i*turn/8,s=sin(a),c=cos(a)
    b.foliage('brass',gold,s*.313,.408,c*.313,.17,.62,.19,0,.313,a)
    b.foliage('flame',ice,s*.355,.483,c*.355,.056,.192,.106,0,.313,a)
  }
}

// Fine flashes of reflected light on the two bulbs are visible even
// from across the void, where the nearest point light cannot reach.
function silveredGlass(){
  const glass=new T.LatheGeometry([[.032,0],[.046,.097],[.119,.244],[.37,.526],
    [.512,.79],[.553,.977],[.549,1.098],[.478,1.22],[.27,1.293],[0,1.31]]
    .map(([x,y])=>new T.Vector2(x,y)),32)
  const p=glass.attributes.position,tints=[]
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),a=Math.atan2(p.getX(i),p.getZ(i))
    const gleam=.11+(.26+.74*sin(3.7*y)**2)*(.27+.62*cos(4*a+.39*y)**12)
    const sand=Math.max(0,(.52-y)*1.63)
    tints.push(.028*gleam+.42*sand,.128*gleam+.244*sand,.53*gleam+.12*sand)
  }
  glass.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  glass.userData.bakedPaint=true
  return glass
}

let gilded,collar,bulb,caps
// A suspended hourglass at the axis of the four blinkers. Its entire
// silhouette stays inside the central void, below the flashing heads.
// Keep the bright sand much narrower than a signal when seen edge-on.
export function regulator(b){
  b.origin(599.5,2.35,1271.5)
  gilded??=new T.TorusGeometry(1,.011,4,54)
  collar??=new T.TorusGeometry(1,.011,4,24)
  bulb??=silveredGlass()
  caps??=new T.LatheGeometry([[0,1.157],[.562,1.157],[.701,1.228],[.701,1.27],[.621,1.28],
    [.672,1.33],[.72,1.341],[.72,1.401],[.575,1.442],[.341,1.484],[.18,1.572],[0,1.61]]
    .map(([x,y])=>new T.Vector2(x,y)),24)
  const hoop=b.primitive(gilded),band=b.primitive(collar)
  for(const side of [-1,1]){
    const tilt=side>0?0:PI
    b.primitive(bulb)('flame',0x294466,0,0,0,1,1,1,0,tilt)
    b.primitive(caps)('brass',gold,0,0,0,1,1,1,0,tilt)
    for(const [h,r] of [[1.197,.67],[1.318,.679],[1.385,.729],[1.459,.512]])
      band('flame',edge,0,side*h,0,r,r,1.1,0,half)
    for(const r of [2.72,2.97]){
      const pitch=half+side*.405
      hoop('brass',bronze,0,0,0,r,r,3.55,0,pitch,side*.32)
      hoop('flame',edge,0,0,0,r+.04,r+.04,.6,0,pitch,side*.32)
    }
    for(let i=0;i<56;i++){
      const a=(i+.5)*turn/56,pitch=half+side*.405,yaw=side*.32
      const s=2.85*sin(a),c=2.85*cos(a)
      const x=s*cos(yaw)+c*sin(pitch)*sin(yaw),y=c*cos(pitch),z=c*sin(pitch)*cos(yaw)-s*sin(yaw)
      b.block('brass',i%7?bronze:gold,x,y,z,i%7?.039:.113,.265,.055,-a,pitch,yaw)
      if(i%7===0)b.foliage('flame',pearl,x,y,z,.14,.164,.14)
    }
  }
  for(let i=0;i<8;i++){
    const a=turn*i/8,s=sin(a),c=cos(a)
    b.cylinder('brass',gold,.716*s,0,.716*c,.065,2.78,.065)
    b.cylinder('flame',edge,.736*s,0,.736*c,.031,1.81,.031)
    for(const side of [-1,1]){
      b.foliage('brass',bronze,.716*s,side*.993,.716*c,.159,.782,.159)
      b.foliage('flame',edge,.716*s,side*1.305,.716*c,.18,.193,.18)
      b.foliage('flame',ice,.323*s,side*.504,.323*c,.067,1.191,.04,0,.569*side,a)
    }
  }
  b.cylinder('flame',pearl,0,0,0,.109,.334,.109)
  for(const yaw of [.27,.27+half])for(const r of [1.85,1.967]){
    hoop('brass',gold,0,0,0,r,r,2.85,0,0,yaw)
    hoop('flame',edge,0,0,0,r+.026,r+.026,.81,0,0,yaw)
  }
  for(const s of [-1,1]){
    b.foliage('brass',gold,0,s*1.797,0,.244,.52,.244)
    b.foliage('flame',pearl,0,s*1.902,0,.185,.388,.185)
  }
}
