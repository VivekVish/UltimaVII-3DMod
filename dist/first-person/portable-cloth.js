// Loose clothing and household items. Keep the palace's potted palm,
// the prison cloak and the stage tailor's rolled seams when picked up.
import {CatmullRomCurve3,LatheGeometry,PlaneGeometry,TubeGeometry,Vector2,Vector3} from './lib/three.module.min.js'
import {cloak} from './arch-prison.js'
import {palm} from './arch-terfin.js'
import {cloth,fold} from './stage-costume.js'

const {PI,cos,sin}=Math,half=PI/2,sides=[-1,1]
const ecru=0xffebc9,ochre=0xd49a54,brass=0xe8ae52,ink=0x301f24,walnut=0x613125
const madder=0xaa323b,blue=0x266782,flax=0xd8bd90,umber=0x955332
const turn=profile=>new LatheGeometry(profile.map(([r,y])=>new Vector2(r,y)),20)

function stitch(b,tint,r,n,sample){
  const points=Array.from({length:n+1},(_,i)=>new Vector3(...sample(i/n)))
  const line=new TubeGeometry(new CatmullRomCurve3(points),n,r,5)
  b.primitive(line)('linen',tint,0,0,0,1,1)
}
function sew(b,tint,sample){
  b.primitive(fold(sample,b.near?16:6,b.near?16:6))('linen',tint,0,0,0,1,1)
}

function pants(b,f,tint){
  const dye=tint??[0x416c58,0x416c58,0x546581,0x974632,0x546581,0x974632][f]
  const long=f>=1&&f<=3
  function hip(u,v,inside){
    return cloth(u*(.254+.033*sin(v*PI)),.111+.014*cos(11*u+v*3),
      -.558+.319*v+.013*cos(6*u),.008,u,v,inside)
  }
  for(const s of sides){
    function leg(u,v,inside){
      const pleat=sin(8*u+v*3)+.56*sin(23*v+3*u)
      return cloth(s*(.132+.082*v)+u*(.147-.066*v)+.012*sin(7*v),
        .082+.018*pleat-.021*v,-.363+v*(long?.981:.857)+.01*sin(5*u)*v,.006,u,v,inside)
    }
    sew(b,dye,leg)
    if(b.near){
      stitch(b,flax,.005,18,t=>leg(s*.942,.115+t*.785))
      for(const v of [.914,.942])stitch(b,ochre,.007,16,t=>leg(1.92*t-.96,v))
    }
  }
  sew(b,dye,hip)
  sew(b,walnut,(u,v,inside)=>{
    const [x,y,z]=hip(u,.1+v*.24)
    return cloth(x,y+.022,z,y-.017,u,v,inside)
  })
  for(const s of sides){
    b.block('brass',brass,s*.043,.155,-.478,.013,.016,.079)
    b.block('brass',brass,0,.155,-.478+s*.035,.09,.016,.012)
    b.beam('linen',dye,s*.163,.143,-.494,.034,.028,.119)
  }
  b.block('brass',brass,.021,.164,-.478,.061,.012,.01)
  b.shade(0,0,0,.97,1.57)
}

let pail
function diaper(b,f){
  if(f===2){
    pail??=turn([[0,0],[.187,0],[.222,.026],[.257,.369],[.263,.39],[.234,.39],[.196,.056],[0,.056]])
    b.primitive(pail)('wood',0xad734b,0,0,0,1,1)
    for(const [y,d] of [[.056,.478],[.322,.539]])b.cylinder('iron',0x49444a,0,y,0,d,.032,d)
    b.cylinder('wood',0x472a22,0,.341,0,.471,.009,.471)
    b.ring('iron',0x605859,0,.287,0,.62,.36,.161)
    for(const s of sides)b.ball('brass',brass,s*.262,.313,0,.048,.055,.055)
    b.shade(0,0,0,.802,.799)
    return
  }
  const shade=f===1?0xb9a379:ecru
  sew(b,shade,(u,v,inside)=>cloth((.225-.136*v)*u,.066+.014*sin(9*u+v*3),
    -.142+.305*v-.016*cos(5*u),.005,u,v,inside))
  for(const s of sides){
    sew(b,f===1?0x937349:flax,(u,v,inside)=>cloth(
      s*(.112-.079*v)+u*(.103-.037*v),.093+.012*sin(7*u+4*v),
      -.139+.163*v+s*.045*u,.021,u,v,inside))
    b.ball('brass',brass,.105*s,.105,-.073,.035,.019,.035)
  }
  b.ring('brass',brass,0,.111,-.039,.117,.043,.05,0,half,.13)
  b.block('brass',brass,0,.113,-.035,.093,.007,.008,0,0,.13)
  b.shade(0,0,0,.66,.5)
}

// Stuffed dragon and bear. Sew the buttons, pads and contrasting
// scarf onto the plush so they also show when the toy is turned over.
function toy(b,f){
  const dragon=f===0,fur=dragon?0x488467:0xbf7842,pad=dragon?0xffcb73:0xf4c786
  const plush=(...args)=>b.ball('linen',...args)
  b.shade(0,0,0,1.07,.941)
  plush(fur,0,.26,0,.445,.485,.387)
  plush(pad,0,.264,.14,.305,.334,.16)
  plush(fur,0,.587,.012,.443,.391,.381)
  plush(pad,0,.543,.177,dragon?.305:.216,.158,dragon?.216:.151)
  for(const s of sides){
    plush(fur,s*.236,.281,.051,.134,.286,.161,s*.55)
    plush(fur,s*.162,.115,.155,.192,.231,.25,s*.22)
    plush(pad,s*.17,.108,.248,.126,.142,.073)
    if(dragon){
      b.cone('linen',pad,s*.142,.756,-.028,.088,.192,.097,-s*.379)
      plush(fur,s*.247,.428,-.127,.168,.43,.096,-s*.829)
      plush(pad,s*.27,.461,-.089,.124,.313,.053,-s*.829)
      b.ball('iron',ink,s*.058,.564,.275,.029,.022,.017)
    }else{
      plush(fur,s*.157,.719,0,.19,.19,.099)
      plush(pad,s*.157,.719,.046,.125,.125,.03)
    }
    b.ball('polished',ink,s*.094,.631,.181,.051,.051,.032)
    if(b.near)b.ball('iron',ecru,s*.094-.006,.638,.196,.012,.012,.007)
  }
  if(!dragon)b.ball('linen',ink,0,.574,.248,.086,.05,.031)
  b.cylinder('linen',madder,0,.435,0,.343,.074,.31)
  b.beam('linen',madder,-.089,.37,.198,.083,.209,.047,-.45)
  if(b.near){
    stitch(b,walnut,.005,12,t=>[.147*(t-.5),.51-.01*sin(PI*t),(dragon?.274:.242)-.028*(2*t-1)**2])
    for(let i=0;i<6;i++)b.block('linen',umber,.154*i/5-.077,.22+.006*sin(i),.219,.015,.006,.005)
  }
}

// Follow the original kite animation frames. The spool stays on its
// tile while the bowed sail climbs, banks and tugs its knotted ribbon.
function kite(b,f){
  const lift=Math.min(1,Math.max(0,(f-1)/5)),bank=.24*sin(f*1.5)*lift
  const pitch=1.13*lift,x0=.124*sin(f*.96)*lift,y0=.042+2.52*lift
  const point=(x,y,z)=>{
    const u=x*cos(bank)-y*sin(bank),v=x*sin(bank)+y*cos(bank)
    return [x0+u,y0+v*cos(pitch)-z*sin(pitch),-.075+z*cos(pitch)+v*sin(pitch)]
  }
  const spool=[-.279,.051,.21]
  b.cylinder('wood',umber,...spool,.085,.158,.085,half)
  b.cylinder('linen',flax,...spool,.097,.084,.097,half)
  const cord=(a,c,r,tint)=>{
    const [x,y,z]=a,[X,Y,Z]=c,dx=X-x,dy=Y-y,dz=Z-z
    b.tower('linen',tint,(x+X)/2,(y+Y)/2,(z+Z)/2,r,Math.hypot(dx,dy,dz),r,
      -Math.atan2(Math.hypot(dx,dz),dy),0,Math.atan2(-dz,dx))
  }
  const centre=point(0,.069,-.082)
  cord(spool,point(0,0,-.082),.009,ecru)
  for(const s of sides)for(const d of sides){
    const zEnd=d===1?.35:-.357
    const wing=point(s*.308,0,-.082),tip=point(0,.015,zEnd)
    const panel=(u,v,inside)=>{
      const t=d*s>0?v:1-v,w=(u+1)/2
      return point(s*.308*w*(1-t),(.069-.048*w)*(1-t)+.015*t-(inside?.009:0),-.082+(zEnd+.082)*t)
    }
    sew(b,s===d?madder:0xe6a641,panel)
    cord(wing,tip,.014,blue)
    if(d===1)cord(wing,centre,.016,ecru)
    if(s===1)cord(tip,centre,.016,ecru)
  }
  let last=point(0,.015,.35)
  for(let i=1;i<=4;i++){
    const next=point(.066*sin(i*1.41+bank*4),.008,.35+i*(.044+.089*lift*lift))
    cord(last,next,.008,walnut)
    if(i%2===0)for(const s of sides)b.cone('linen',i===2?madder:blue,
      next[0]+s*.038,next[1],next[2],.053,.077,.053,s*half)
    last=next
  }
  b.shade(0,0,0,.97,.946)
}

let pot,leaf
function plant(b,f){
  if(!f)return palm(b)
  pot??=turn([[0,0],[.124,0],[.139,.014],[.201,.25],[.223,.25],[.223,.302],
    [.178,.302],[.175,.228],[0,.228]])
  b.primitive(pot)('plaster',f===2||f===5?0x507781:0xb45939,0,0,0,1,1)
  b.cylinder('iron',0x412820,0,.262,0,.357,.029,.357)
  b.cylinder('brass',ochre,0,.231,0,.414,.016,.414)
  b.shade(0,0,0,.72,.72)
  if(!leaf){
    leaf=new PlaneGeometry(1,1,4,8)
    const p=leaf.attributes.position
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i)+.5
      p.setXYZ(i,-u*sin(v*PI)**.79,.81*sin(v*2.39)-.21*Math.abs(u)*v,v)
    }
    leaf.computeVertexNormals()
  }
  for(let i=0;i<(b.near?15:8);i++){
    const skew=f*1.93+i*2.411,h=.22+(i+f)%6*.055
    b.primitive(leaf)('iron',[0x72913b,0x3e8045,0x2a5635][(i+f)%3],
      0,.266,0,f===1?.163:.115,h,.478-.29*h,0,-.27,skew)
  }
  if(f===1||f===3)return
  const hue=[0,0,0xedc957,0,0,0xc6384c,0x9464ac,0xffedd0][f]
  for(let i=0;i<4;i++){
    const a=i*2.4+f,x=.129*cos(a),z=.129*sin(a),h=.734+.11*sin(3*a)
    b.tower('iron',0x498247,x,(h+.269)/2,z,.021,h-.269,.021)
    for(let j=0;j<5;j++){
      const t=2*j*PI/5
      b.ball('linen',hue,x+.053*cos(t),h,z+.053*sin(t),.096,.079,.077,0,0,-t)
    }
    b.ball('linen',ochre,x,h+.033,z,.064,.06,.064)
  }
}

const patterns=new Map([[285,[3,cloak]],[738,[6,pants]],[742,[2,toy]],
  [822,[3,diaper]],[329,[16,kite]],[999,[8,plant]]])

// Turning a ship toggles the reflection bit on loose items on deck.
export function clothModel({shape,frame=0}){
  const f=frame&31
  return Number.isInteger(frame)&&frame>=0&&frame<64&&f<patterns.get(shape)?.[0]&&!(shape===999&&f===4)
}
export function clothProp(b,o){
  if(!clothModel(o))return false
  patterns.get(o.shape)[1](b,o.frame&31,o.dye)
  return true
}
