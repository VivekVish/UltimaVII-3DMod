// A clothier's shop. The original game moves the heddles, wheel and yarn
// through individual shape frames and creates the finished goods separately.
import * as T from './lib/three.module.min.js'
import {boundFleece,locks,fabric} from './arch-carded-wool.js'

const half=Math.PI/2, tau=2*Math.PI, sides=[-1,1]
const walnut=0x744127,oak=0xb47843,edge=0xd59e65,bronze=0xc49654,iron=0x563e2d
const flax=0xe4c089,fleece=0xfff3d9,madder=0x92342b

// Connect a pair of points with a length of timber, crank or taut thread.
function bar(draw,finish,tint,x,y,z,X,Y,Z,r) {
  const dx=X-x,dy=Y-y,dz=Z-z
  draw(finish,tint,(x+X)/2,(y+Y)/2,(z+Z)/2,r,Math.hypot(dx,dy,dz),r,
    -Math.atan2(Math.hypot(dx,dz),dy),0,Math.atan2(-dz,dx))
}

const turn=(rings,n)=>new T.LatheGeometry(rings.map(([r,y])=>new T.Vector2(r,y)),n)
// A stepped inner lip, two bevelled flanges and a shallow groove to seat
// the drive band. The posts mount in square feet with a turned waist.
const rim=turn([[.535,-.036],[.545,-.058],[.587,-.058],[.603,-.045],
  [.608,-.018],[.597,0],[.608,.018],[.603,.045],[.587,.058],[.545,.058],
  [.535,.036],[.535,-.036]],40)
const inlay=new T.TorusGeometry(.574,.006,4,36)
const ribbon=new T.TorusGeometry(.125,.008,5,20)
const post=turn([[.073,.218],[.068,.334],[.053,.35],[.059,.383],[.033,.412],
  [.031,.595],[.056,.717],[.042,.744],[.067,.773],[.059,.826],[.061,.883]],8)
const spoke=turn([
  [.036,0],[.037,.043],[.021,.059],[.018,.102],[.025,.132],
  [.014,.168],[.012,.333],[.019,.374],[.013,.396],[.026,.424],[.026,.462]
],6)

function spinningWheel(b,frame) {
  // The live model also samples fractional crank angles within a step.
  const x=-.47,y=.884,z=-.054,tip=.982,angle=(frame%4)*half
  b.shade(0,0,0,3.16,1.27)
  b.box('wood',walnut,0,.194,0,2.45,.115,.438)
  for(const s of sides) {
    b.box('wood',oak,s*.886,.071,0,.164,.142,.816)
    if(b.near){
      b.primitive(post)('wood',oak,x,0,z+s*.149,1,1,1)
      b.primitive(post)('wood',oak,tip,0,z+s*.141,.79,1,.86)
    }else{
      b.box('wood',oak,x,.551,z+s*.149,.108,.765,.083)
      b.box('wood',oak,tip,.567,z+s*.141,.094,.739,.075)
    }
    b.cylinder('wood',walnut,x,y,z+s*.149,.16,.095,.161,0,half)
    b.tower('wood',oak,tip,y,z+s*.141,.135,.086,.135,0,half)
  }
  // The axle and spindle run across the table. The belt lies between
  // the uprights, on the outside tangents of the two pulleys.
  b.cylinder('brass',bronze,x,y,z,.052,.52,.052,0,half)
  b.cylinder('wood',oak,x,y,z,.188,.202,.188,0,half)
  b.cylinder('wood',walnut,tip,y,z,.179,.086,.179,0,half)
  b.cylinder('brass',bronze,tip,y,z,.032,.52,.032,0,half)
  const nx=(.604-.09)/(tip-x),ny=Math.sqrt(1-nx*nx)
  for(const s of sides)
    bar(b.block,'linen',flax,x+.604*nx,y+s*.604*ny,z,tip+.09*nx,y+s*.09*ny,z,.014)
  const turned=b.near?b.primitive(spoke):null
  for(let i=0;i<9;i++) {
    const a=angle+i*tau/9,c=Math.cos(a),s=Math.sin(a)
    if(turned) turned('wood',oak,x+c*.085,y+s*.085,z,1,1,1,a-half)
    else bar(b.block,'wood',oak,x,y,z,x+.551*c,y+.551*s,z,.036)
  }
  if(b.near) b.primitive(rim)('wood',oak,x,y,z,1,1,1,0,half)
  else b.ring('wood',walnut,x,y,z,1.21,1.21,.5)
  b.box('wood',oak,1.254,.215,0,.216,.122,.166)
  b.cylinder('wood',walnut,1.289,.845,0,.049,1.267,.049)
  const roving=b.near?b.primitive(locks):b.ball
  roving('linen',fleece,1.289,1.227,0,.231,.413,.237)
  if(!b.near) return
  // Distaff and winding bobbin, with a visible strand of unspun fibre.
  for(const s of sides){
    b.primitive(ribbon)('linen',madder,1.289,1.239+s*.02,0,1,1,1.54,0,half+s*.17)
    bar(b.block,'linen',madder,1.29,1.239,.125,1.295+s*.045,1.089+s*.028,.124,.018)
  }
  b.cylinder('brass',bronze,1.289,.283,0,.103,.085,.103)
  bar(b.block,'linen',fleece,1.216,1.123,.056,tip,y,.217,.014)
  b.cylinder('linen',fleece,tip,y,.201,.11,.126,.11,0,half)
  b.cylinder('brass',bronze,tip,y,.291,.051,.044,.051,0,half)
  for(const side of sides) {
    b.cylinder('wood',edge,tip,y,.201+side*.071,.168,.018,.168,0,half)
    b.primitive(inlay)('wood',edge,x,y,z+side*.058,1,1,1)
    for(const [xx,depth] of [[x,.149],[tip,.141]]){
      b.tower('brass',bronze,xx,.359,z+side*depth,.129,.025,.129)
      b.tower('wood',walnut,xx,.745,z+side*depth,.115,.016,.115)
    }
    b.cylinder('brass',bronze,x,y,z+side*.198,.094,.022,.094,0,half)
    b.box('wood',edge,0,.226,side*.221,2.43,.025,.014)
  }
  // Nine spokes and four crank phases let each frame show a different
  // silhouette, including the motion of the pivoted footboard.
  const dx=x+.131*Math.cos(angle),dy=y+.131*Math.sin(angle)
  const toe=.168+.066*Math.sin(angle)
  bar(b.box,'forged',iron,x,y,.218,dx,dy,.218,.042)
  bar(b.box,'wood',oak,dx,dy,.312,x+.05,toe,.312,.044)
  b.cylinder('brass',bronze,dx,dy,.271,.059,.159,.059,0,half)
  b.tower('forged',iron,dx,dy,.354,.039,.017,.039,0,half)
  b.box('wood',oak,.282,(toe+.174)/2,.366,1.516,.047,.223,Math.atan2(.174-toe,1.4))
  for(let i=0;i<9;i++){
    const t=.33+i*.075
    b.block('wood',walnut,-.476+1.516*t,toe+(.174-toe)*t+.024,.366,.022,.008,.19)
  }
  b.cylinder('forged',iron,1,.174,.238,.038,.287,.038,0,half)
}

// The cloth passes over the breast beam and curls under the take-up
// roller. Stripes continue all the way around the bend. The uneven
// relief along each selvedge comes from slightly different warp tension.
function wovenApron(){
  const rows=[[-.79,.983,1],[-.957,.974,.91],[-1.154,.984,1],[-1.27,.983,.98],
    [-1.305,.974,.94],[-1.337,.944,.87],[-1.362,.817,.89],[-1.372,.657,.83],
    [-1.346,.571,.62],[-1.276,.52,.47],[-1.184,.514,.38]]
  const warp=[0,.146,.155,.167,.176,.32,.432,.538,.648,.723,.735,.75,.761,.802,.818,.891,.946,
    .96,.968,.977,1,1.012,1.03,1.042,1.052,1.092,1.124,1.14,1.156,1.169,1.196,
    1.209,1.228,1.258,1.266,1.306,1.323,1.336]
  const across=[...warp.slice(1).reverse().map(x=>-x),...warp]
  const {point,quad,ready}=fabric(),n=across.length
  for(const [j,[z,y,shade]] of rows.entries())for(const [i,x] of across.entries()){
    const a=Math.abs(x),h=.008*Math.sin(x*14+z*4)+.004*Math.sin(x*47-z*3)
    const gold=a>=.802&&a<=.818||a>=1.03&&a<=1.042||a>=1.14&&a<=1.156
    const dye=gold?0xffd589:a>=.977&&a<=1.196?madder:
      a>=.946&&a<=.96||a>=1.228&&a<=1.258||a>=1.323?0x522432:
      a>=.735&&a<=.75||a>=.155&&a<=.167?0xefbe7c:0xdb9440
    const k=point(x,y+(j<5?h:0),z-(j>4?h:0),.89*x,.89*(z+y),dye,
      shade*(.97+.084*Math.sin(57*x)))
    if(i&&j)quad(k-n-1,k-n,k-1,k)
  }
  return ready()
}
const apron=wovenApron()
const yarn=new T.CylinderGeometry(.54,.54,1,3,1,true)

function loom(b,frame) {
  // The long dimension crosses the loom. Local -Z is the open side,
  // facing into the room in the Moonglow, Paws and Britain workshops.
  const phase=(frame&15)*tau/16,slide=.162*Math.sin(phase),lift=.106*Math.cos(phase)
  b.shade(0,0,0,4.79,3.46)
  for(const s of sides) {
    const x=1.707*s
    b.box('wood',walnut,x,.096,0,.226,.192,2.882)
    b.box('wood',oak,x,.777,.081,.171,1.428,.217)
    b.box('wood',oak,x,.778,0,.164,.148,2.623)
    for(const t of sides) {
      b.box('wood',oak,x,.506,t*1.219,.159,.981,.176)
      b.block('wood',walnut,x,.432,t*.668,.108,1.21,.106,0,t*1.086)
      if(b.near) {
        b.cylinder('brass',bronze,x+s*.095,.91,t*1.219,.139,.039,.139,half)
        b.block('forged',iron,x,.236,t*1.219,.169,.071,.187)
        b.block('wood',edge,x,.979,t*1.219,.176,.05,.203)
      }
    }
    b.box('wood',oak,0,.91,s*1.219,3.771,.122,.13)
    b.box('wood',walnut,0,.225,s*1.219,3.411,.122,.115)
    b.cylinder('wood',walnut,0,.657,s*1.219,.176,3.728,.176,half)
    b.cylinder('linen',s<0?0xc57f37:flax,0,.657,s*1.219,.254,2.697,.254,half)
  }
  b.box('wood',oak,0,1.394,.081,3.802,.151,.161)
  // Two interleaved sets of warp yarns part in opposite directions.
  // The beater and shuttle advance with the original sixteen-step weave.
  const count=b.near?72:22,thickness=b.near?.016:.037
  const draw=b.near?b.primitive(yarn):b.block
  for(let i=0;i<count;i++) {
    const x=2.654*((i+.5)/count-.5),s=i%2?1:-1
    const accent=Math.abs(x)>.97&&Math.abs(x)<1.204
    const color=accent?madder:i%3===1?flax:0xe4a552
    bar(draw,'linen',color,x,.98,1.219,x,.98+s*lift,.081,thickness)
    bar(draw,'linen',color,x,.98+s*lift,.081,x,.98,-.792,thickness)
    if(b.near) draw('linen',fleece,x,.979+s*lift,.081+s*.031,.007,.353,.009)
  }
  for(const s of sides) {
    b.box('wood',walnut,0,.979+s*.188+lift,.112,2.892,.047,.037)
    b.box('wood',walnut,0,.979+s*.188-lift,.05,2.892,.047,.037)
    b.box('wood',oak,0,.964+s*.144,slide-.51,3.077,.058,.073)
    b.block('wood',walnut,s*1.479,.98,slide-.51,.083,.356,.071)
    bar(b.block,'wood',oak,s*1.479,1.123,slide-.51,s*1.479,1.388,.081,.059)
  }
  if(b.near)b.primitive(apron)('linen',flax,0,0,0,1,1,1)
  else{
    b.box('linen',0xd79645,0,.971,-1.017,2.672,.023,.477)
    b.box('linen',0xd79645,0,.825,-1.314,2.672,.307,.029,0,.279)
  }
  for(const s of sides) {
    if(!b.near){
      b.block('linen',madder,s*1.087,.987,-1.017,.224,.012,.477)
      b.block('linen',madder,s*1.087,.823,-1.331,.224,.308,.014,0,.279)
    }
    b.cylinder('linen',madder,s*1.087,.657,-1.219,.261,.224,.261,half)
  }
  if(!b.near) return
  for(const s of sides) {
    const x=s*1.399
    b.cylinder('brass',bronze,s*1.479,1.111,slide-.557,.052,.032,.052,0,half)
    for(const t of sides) {
      b.block('linen',flax,x,1.281+t*lift/2,.081+t*.031,.018,.247-t*lift,.018)
      b.cylinder('linen',flax,s*1.087+t*.067,.657,-1.219,.266,.022,.266,half)
    }
    b.box('wood',oak,s*.331,.163-lift*s*.34,-.28,.181,.078,2.217,0,.042+s*lift*.26)
    bar(b.block,'linen',flax,s*.331,.141,-.137,x,.791+s*lift,.081,.019)
    b.cylinder('wood',edge,s*1.845,.657,-1.219,.361,.109,.361,half)
    for(let i=0;i<3;i++)
      b.tower('wood',oak,s*1.845,.657,-1.219,.043,.54,.043,0,i*Math.PI/3)
    b.cylinder('brass',bronze,s*1.923,.657,-1.219,.088,.047,.088,half)
  }
  const shuttle=1.043*Math.cos(phase)
  b.ball('wood',edge,shuttle,1.019,-.764,.539,.073,.124)
  b.cylinder('linen',madder,shuttle,1.051,-.764,.055,.238,.055,half)
}

// The open bale rests on its discarded canvas.
function canvas() {
  const g=new T.SphereGeometry(.5,28,18),p=g.attributes.position
  for(let i=0;i<p.count;i++) {
    const x=2*p.getX(i),y=2*p.getY(i),z=2*p.getZ(i)
    const radius=.5/(x**6+y**6+z**6)**(1/6)
    const wrinkle=Math.sin(14*x+9*y)*Math.cos(9*z+13*y)
    const pinch=Math.exp(-165*(Math.abs(2*x*radius)-.677)**2)
    const scale=radius*(1+.024*wrinkle-.086*pinch)
    p.setXYZ(i,x*radius,y*scale,z*scale)
  }
  g.computeVertexNormals()
  return g
}
const sack=canvas()

function wool(b,frame) {
  const open=frame===2,angle=frame===1?half:0
  const length=frame===1?.601:1.229
  b.shade(0,0,0,angle?1.26:2.13,1.21)
  if(!b.near) {
    b.ball('linen',fleece,0,.241,0,angle?.794:1.628,.479,.768)
    if(!open) b.ball('linen',0xc0955a,0,.245,0,length,.49,.823,0,0,angle)
    return
  }
  if(open) {
    b.primitive(sack)('linen',0xb79054,0,.076,0,1.66,.14,.836)
    b.primitive(locks)('linen',fleece,-.064,.286,-.064,1.099,.355,.672)
    for(const s of sides)
      b.primitive(locks)('linen',0xf6e7cf,.308*s,.224,.135,.635,.227,.461,0,.17,.4*s)
    for(let i=0;i<11;i++)
      b.ball('linen',i%2?fleece:0xeed9b8,.662*Math.cos(tau*i/11),
        .194+.045*Math.cos(i*3),.266*Math.sin(tau*i/11),.269,.184,.241,.15*i)
    return
  }
  boundFleece(b,length,angle)
}

const dyes=[0x293677,0x647445,0x9f2033,0xb62032,0x344689,0x203d9e,0xbd3443,0xb8732f,0x407136,0xcdab2d]
export const clothDye=frame=>dyes[frame&31]??flax
// The checks and paired selvedges are part of the fabric, so there is
// no gap between the hem and its backing even on a tight fold.
const mirror=xs=>[...xs.slice(1).reverse().map(x=>-x),...xs]
const selvedge=[.35,.359,.38,.389,.423,.43,.449,.457,.481,.495,.5]
const checked=mirror([0,.051,.058,.075,.084,.136,.201,.257,.264,.28,.287,...selvedge])
const striped=mirror([0,.072,.145,.23,.292,...selvedge])
const weft=mirror([0,.107,.116,.135,.143,.215,.293,.339,.346,.365,.373,.477,.495,.5])
const pressed=mirror([0,.12,.28,.446,.484,.5])
const folded=[]
function fabricPiece(frame){
  const {point,quad,ready}=fabric()
  const loose=frame>=5,base=clothDye(frame)
  const plaid=frame===0||frame===4
  const accent=plaid||frame===7?0xecc565:frame===9?0xa64f24:0xf1d9b3
  function layer(xs,zs,level,top){
    const n=xs.length,m=zs.length
    for(const s of [1,-1])for(const [j,z] of zs.entries())for(const [i,x] of xs.entries()){
      const a=Math.abs(x),b=Math.abs(z)
      const lengthwise=a>=.43&&a<=.449||a>=.359&&a<=.38
        ||frame===4&&(a>=.264&&a<=.28||a>=.058&&a<=.075)
      const across=plaid&&(b>=.346&&b<=.365||frame===4&&b>=.116&&b<=.135)
      const dye=top&&(across||lengthwise)?(across&&lengthwise?0xfde1a4:accent):base
      const ripple=.62*Math.cos(14*x+6*z)+.38*Math.sin(23*x-2*z)
      const turn=Math.max(a,b)
      const roll=turn===.5?.35:turn>=.49?.79:turn>=.475?.946:1
      const shade=((top?1.05:.58)+.069*ripple)*(s<0?.47:1)*(turn===.5?.74:1)
      const lift=top?(loose?.027:.009)*ripple:.001
      const height=(loose?.02:.028)*roll
      const y=level+lift+s*height
      const X=x+.014*Math.sin(5*z+level*14)
      const Z=z+(loose?.031:.014)*Math.sin(13*x+z)
      const k=point(X,y,Z,.89*x,.94*z,dye,shade)
      if(i&&j){
        if(s>0)quad(k-n-1,k-1,k-n,k)
        else quad(k-n-1,k-n,k-1,k)
      }
      if(s>0)continue
      const t=k-n*m
      if(j&&i===0)quad(t-n,k-n,t,k)
      if(j&&i===n-1)quad(t-n,t,k-n,k)
      if(i&&j===0)quad(t-1,t,k-1,k)
      if(i&&j===m-1)quad(t-1,k-1,t,k)
    }
  }
  if(!loose)layer(pressed,pressed,.027,false)
  layer(pressed,pressed,loose?.019:.078,false)
  layer(frame===4?checked:striped,plaid?weft:pressed,loose?.064:.13,true)
  return ready()
}

function cloth(b,frame) {
  const tint=clothDye(frame)
  b.shade(0,0,0,1.027,1.05)
  const loose=frame>=5,w=loose?.462:.578,d=loose?.529:.803
  if(!b.near) {
    b.block('linen',tint,0,.083,0,w,.166,d)
    return
  }
  const yaw=loose?.62*Math.sin(frame):0
  const piece=folded[frame]??=fabricPiece(frame)
  b.primitive(piece)('linen',tint,0,0,0,w,1,d,0,0,yaw)
}

export function textileMachine(b,o) {
  if(o.shape===261) loom(b,o.frame)
  else if(o.shape===651) spinningWheel(b,o.frame)
  else return false
  return true
}

export function textileGoods(b,o) {
  if(o.shape===653) wool(b,o.frame&31)
  else if(o.shape===851) cloth(b,o.frame&31)
  else return false
  return true
}
