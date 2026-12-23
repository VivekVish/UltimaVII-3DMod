// Northern tower stores in Castle Britannia. Props follow the native
// shape and lift, never a placement list. Removing an item leaves the
// floor and the other supplies exactly as they were.
import {CatmullRomCurve3,ExtrudeGeometry,LatheGeometry,Shape,ShapeGeometry,
  SphereGeometry,TubeGeometry,Vector2,Vector3} from './lib/three.module.min.js'

const {PI,sin,cos,sqrt}=Math,half=PI/2,sides=[-1,1]
const oak=0xa96a39,timber=0x784326,walnut=0x49291b,tan=0xc59457
const iron=0x363237,steel=0x847e74,gold=0xce9745,brass=0x98632e
const wine=0x892932,blue=0x22345c,flax=0xc7a071,ivory=0xebe2c7
const turn=(profile,count)=>new LatheGeometry(profile.map(([r,y])=>new Vector2(r,y)),count)

function crown(b,x,y,z,r){
  b.block('brass',gold,x,y,z,1.56*r,.427*r,.024)
  for(const s of [-1,0,1]){
    b.triangle('brass',gold,x+s*r*.494,y+.123*r,z+.014,r*.597,r*(s?.621:.841),1,-s*.231)
    b.ball('brass',gold,x+s*r*.641,y+(s?.745:.95)*r,z+.013,.197*r,.197*r,.034)
  }
  b.block('brass',gold,x,y-r*.327,z,r*1.686,.106*r,.023)
}

// Shape 258 is a horizontal cask with a tap, not an upright barrel.
// Face the head south at the bucket, leaving the entire tap in its
// three by four tile solid footprint.
let staves,hoop
function tun(b){
  const axis=1.297,n=26
  const curve=z=>.895+.185*cos(z*.937)
  if(!staves){
    const profile=Array.from({length:13},(_,i)=>{
      const z=(i-6)*.254
      return new Vector2(curve(z),z)
    })
    staves=Array.from({length:n},(_,i)=>new LatheGeometry(profile,2,i*2*PI/n,2*PI/n-.004))
    hoop=turn([[.476,-.5],[.494,-.5],[.5,-.426],[.5,.426],[.494,.5],[.476,.5]],36)
  }
  b.shade(0,0,0,3.756,5.494)
  b.cylinder('wood',walnut,0,axis,0,1.794,3.001,1.794,0,half)
  for(let i=0;i<n;i++)
    b.primitive(staves[i])('wood',[0xa96937,0xab6a38,0xd08b43,0xc4864b,0x996036][i%5],
      0,axis,0,1,1,1,0,half)
  for(const s of sides){
    // Timber trestle, sloped chocks and pinned feet.
    const z=.891*s
    b.box('wood',timber,0,.141,z,2.547,.272,.381)
    b.box('wood',walnut,1.104*s,.107,0,.327,.21,2.491)
    for(const t of sides){
      b.box('wood',oak,.758*t,.491,z,1.074,.314,.36,t*.789)
      b.block('forged',iron,1.137*t,.272,z,.155,.308,.439)
      b.tower('brass',gold,1.137*t,.258,z+.231,.059,.04,.059,0,half)
    }
    for(const h of [.592,1.422]){
      const d=2*curve(h)+.063
      b.primitive(hoop)('forged',steel,0,axis,h*s,d,.147,d,0,half)
      if(b.near)for(let i=0;i<12;i++){
        const a=i*PI/6
        b.ball('forged',iron,cos(a)*d/2,axis+sin(a)*d/2,h*s,.058,.058,.058)
      }
    }
    b.cylinder('wood',walnut,0,axis,s*1.505,1.818,.044,1.818,0,half)
    for(let j=-6;j<=6;j++){
      const x=j*.127
      b.block('wood',j%3?oak:0xbf824a,x,axis,1.531*s,.123,2*sqrt(.855**2-x*x),.024)
    }
    b.primitive(hoop)('wood',timber,0,axis,1.503*s,1.883,.133,1.883,0,half)
    b.primitive(hoop)('forged',steel,0,axis,1.557*s,1.778,.061,1.778,0,half)
  }
  // A branded head and brass spigot. The original keg alone is usable.
  b.cylinder('iron',walnut,0,axis+.169,1.544,.556,.016,.556,0,half)
  crown(b,0,axis+.116,1.563,.224)
  b.cylinder('brass',brass,0,.839,1.578,.297,.076,.297,0,half)
  b.cylinder('brass',gold,0,.839,1.732,.098,.336,.098,0,half)
  b.cylinder('brass',brass,0,.842,1.868,.114,.366,.114)
  b.cylinder('brass',gold,0,.697,1.868,.148,.051,.148)
  b.cylinder('iron',iron,0,.659,1.868,.069,.017,.069)
  b.tower('wood',walnut,0,1.061,1.868,.063,.36,.063,half)
  for(const s of sides)b.ball('brass',gold,.178*s,1.061,1.868,.089,.086,.086)
}

// Quartered black and silver, following the original kite shield frame.
// The enarmes support the shield face-up within its two-tile square.
let crest
function kite(b){
  if(!crest){
    const path=new Shape()
    path.moveTo(0,.548)
    path.lineTo(.283,.548)
    path.quadraticCurveTo(.379,.541,.387,.448)
    path.lineTo(.374,.077)
    path.quadraticCurveTo(.349,-.307,0,-.596)
    path.quadraticCurveTo(-.349,-.307,-.374,.077)
    path.lineTo(-.387,.448)
    path.quadraticCurveTo(-.379,.541,-.283,.548)
    path.closePath()
    const top=new Shape(),tip=new Shape()
    top.moveTo(0,.069)
    top.lineTo(0,.548)
    top.lineTo(-.283,.548)
    top.quadraticCurveTo(-.379,.541,-.387,.448)
    top.lineTo(-.374,.069)
    tip.moveTo(0,.069)
    tip.lineTo(.374,.069)
    tip.quadraticCurveTo(.349,-.307,0,-.596)
    crest=[new ExtrudeGeometry(path,{depth:.055,bevelSize:.009,bevelThickness:.009,bevelSegments:2}),
      new ShapeGeometry(path),new ShapeGeometry([top,tip])]
  }
  b.shade(0,0,0,1.371,1.821)
  for(const s of sides)b.ring('wood',walnut,0,.041,s*.232,.441,.083,.477)
  b.primitive(crest[0])('forged',steel,0,.051,0,1,1,1,0,-half)
  b.primitive(crest[1])('iron',0x26212a,0,.117,0,.904,.929,1,0,-half)
  b.primitive(crest[2])('iron',ivory,0,.12,0,.904,.929,1,0,-half)
  b.cylinder('forged',iron,0,.137,-.063,.182,.029,.182)
  b.ball('brass',steel,0,.158,-.063,.149,.093,.149)
  if(b.near)for(const s of sides)
    for(const [x,z] of [[.284,-.528],[.365,-.341],[.36,-.135],[.336,.078],[.258,.278],[.141,.45]])
      b.tower('brass',gold,s*x,.123,z,.03,.019,.03)
}

let scroll
function bedroll(b){
  b.shade(0,0,0,2.911,1.049)
  b.cylinder('linen',0x783221,0,.241,0,.437,1.806,.437,half)
  b.block('linen',0x8b4228,0,.124,.162,1.798,.051,.117,0,-.619)
  if(!scroll){
    const line=new CatmullRomCurve3(Array.from({length:63},(_,i)=>{
      const a=.305*i,r=.017+.00299*i
      return new Vector3(0,r*sin(a),r*cos(a))
    }))
    scroll=new TubeGeometry(line,82,.019,6,false)
  }
  for(const s of sides){
    b.primitive(scroll)('linen',0xb57144,s*.907,.241,0,1,1)
    b.cylinder('wood',walnut,.531*s,.24,0,.478,.094,.478,half)
    b.block('brass',gold,.533*s,.271,.227,.124,.113,.039)
    b.block('wood',walnut,.533*s,.27,.247,.072,.073,.012)
    b.block('brass',gold,.533*s,.242,.259,.013,.094,.01)
    b.block('wood',walnut,.494*s,.057,.283,.053,.054,.394,0,.204)
  }
  b.box('wood',walnut,0,.018,.46,1.037,.035,.052)
}

// Cinch the gathered cloth at the neck. The same bags sit on the floor
// and on top of the crate, with a different drawcord for each frame.
let bag
function pouch(b,frame){
  if(!bag){
    bag=turn([[0,0],[.177,0],[.231,.055],[.254,.159],[.222,.256],[.161,.305],
      [.087,.349],[.078,.373],[.116,.421],[.115,.448],[.066,.443],[0,.381]],32)
    const p=bag.attributes.position
    for(let i=0;i<p.count;i++){
      const a=i*PI/16,y=p.getY(i),pleat=.039*sin(4*a)+.098*cos(9*a)*y*3
      p.setXYZ(i,p.getX(i)*(1+pleat)+.042*y,p.getY(i)+(y>.41?.019*cos(7*a):0),p.getZ(i)*(1+pleat))
    }
    bag.computeVertexNormals()
  }
  b.primitive(bag)('linen',frame?0xae7444:0xa06336,0,0,0,1,1,.891)
  for(const y of [.348,.369])b.cylinder('straw',tan,.016,y,0,.203,.021,.186)
  b.ring('straw',tan,.074,.317,.114,.119,.074,.112,.635)
  b.block('straw',tan,.042,.25,.174,.026,.225,.026,.051,-.831)
  b.ball('polished',wine,.038,.188,.214,.066,.109,.044)
  b.shade(0,0,0,.883,.736)
}

let canvas
function grain(b){
  if(!canvas){
    canvas=new SphereGeometry(.5,28,18)
    const p=canvas.attributes.position
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)*2,t=p.getY(i)*2,v=p.getZ(i)*2
      const fold=1+.087*sin(11*u+7*v)+.041*cos(23*u-17*v)
      p.setXYZ(i,u,Math.max(0,.213+.239*t*fold),.489*v*fold)
    }
    canvas.computeVertexNormals()
  }
  b.primitive(canvas)('linen',flax,0,0,0,1,1)
  b.ball('linen',flax,1.094,.184,0,.316,.221,.372)
  b.cylinder('straw',walnut,.961,.193,0,.227,.131,.248,half)
  b.shade(0,0,0,3.482,1.991)
}

function crate(b){
  b.shade(0,0,0,2.894,1.613)
  b.block('boards',timber,0,.236,0,1.761,.461,.828)
  for(let j=-3;j<=3;j++)b.block('wood',j%2?oak:0x936234,.25*j,.465,0,.246,.069,.832)
  for(const s of sides){
    for(const y of [.059,.425])b.box('wood',oak,0,y,.433*s,1.769,.095,.088)
    b.block('forged',iron,s*.733,.241,0,.069,.476,.962)
    b.block('forged',iron,s*.733,.493,0,.069,.014,.895)
    b.block('linen',wine,0,.24,s*.425,.292,.258,.022)
    for(const y of [.067,.414])for(const t of sides)
      b.ball('forged',steel,t*.734,y,s*.485,.036,.036,.031)
  }
  crown(b,0,.222,.447,.118)
}

function gateLamp(b,lantern,lights){
  b.box('wood',walnut,0,1.249,.525,.582,2.498,.157)
  b.box('wood',timber,0,1.252,.614,.399,2.436,.137)
  for(const y of [.228,.391,1.45,2.108,2.342]){
    b.block('forged',iron,0,y,.631,.534,.089,.158)
    for(const s of sides)b.tower('brass',gold,s*.174,y,.713,.049,.031,.049,0,half)
  }
  b.block('wood',walnut,0,2.136,.896,.077,.082,.542)
  b.block('forged',iron,0,1.997,.802,.048,.052,.386,0,-.681)
  lantern(b,0,1.741,1.106)
  lights.push(b.point(0,1.741,1.106))
}

function plaque(b,signs){
  b.origin(886,2.5,1133.5,half)
  b.box('wood',timber,0,1.442,.481,1.737,1.026,.187)
  b.block('linen',blue,0,1.442,.585,1.61,.898,.035)
  for(const s of sides){
    b.block('brass',brass,.758*s,1.442,.606,.026,.824,.017)
    b.block('brass',brass,0,1.442+.396*s,.606,1.504,.025,.017)
    for(const t of sides)b.ball('brass',gold,.71*s,1.442+.352*t,.613,.055,.059,.029)
  }
  crown(b,0,1.596,.632,.198)
  const [cx,cy,cz]=b.point(0,1.281,.482)
  signs.push({text:'Royal Stores',cx,cy,cz,vertical:true,width:1.718,height:.351})
}

function standard(b){
  // House colours over the supply tally. The parchment strips are
  // fixed to the board and do not add any simulated books or loot.
  b.tower('wood',walnut,0,2.273,.648,.069,3.174,.069,half)
  b.block('linen',blue,0,1.486,.634,1.206,1.491,.053)
  b.triangle('linen',blue,0,.744,.658,1.206,.419,1,PI)
  crown(b,0,1.84,.697,.294)
  b.ring('brass',gold,0,1.479,.701,.286,.401,.099)
  b.block('brass',gold,0,1.081,.699,.057,.467,.024)
  b.block('brass',gold,0,1.312,.706,.441,.065,.021)
  for(const s of sides){
    b.block('forged',iron,s*1.384,2.276,.523,.104,.112,.356)
    b.ball('brass',gold,1.592*s,2.268,.652,.118,.118,.118)
    b.block('linen',gold,s*.551,1.495,.662,.031,1.427,.012)
    b.block('linen',gold,s*.275,.608,.667,.692,.032,.013,s*.614)
    b.block('linen',wine,s*.384,2.225,.686,.159,.172,.046)
    b.block('wood',walnut,s*1.202,1.337,.456,.901,1.134,.132)
    b.block('boards',timber,s*1.202,1.337,.532,.794,1.029,.029)
    if(!b.near)continue
    b.block('linen',flax,s*1.209,1.363,.555,.626,.843,.012)
    b.block('brass',brass,s*1.217,1.781,.57,.252,.086,.027)
    for(let i=0;i<12;i++){
      for(let col=0;col<3;col++){
        const w=.043+.032*cos(7.3*i+3*s+col)
        b.panel('iron',walnut,s*1.209-.226+.093*col+w/2,1.652-i*.052,.566,w,.011)
      }
      for(let j=0;j<2+(i%3);j++)
        b.panel('iron',walnut,s*1.209+.124+j*.035,1.652-i*.052,.568,.009,.036,1,-.119)
    }
    b.tower('polished',wine,s*1.209+.198,1.028,.566,.115,.016,.115,0,half)
  }
}

function pegRail(b){
  b.box('wood',timber,0,1.938,.491,3.748,.238,.148)
  b.box('wood',walnut,0,.72,.432,3.748,.129,.082)
  for(const s of sides)b.box('wood',walnut,s*1.527,1.301,.454,.118,1.607,.123)
  for(let i=-3;i<=3;i++){
    const x=.491*i
    b.tower('wood',oak,x,1.941,.649,.063,.247,.063,0,half)
    b.tower('forged',iron,x,1.932,.758,.084,.038,.084,0,half)
    if(i===-2||i===2)for(let j=0;j<(b.near?4:2);j++){
      b.ring('straw',i<0?tan:flax,x+.015*j,1.438+j*.016,.599+j*.036,
        .663-.05*j,1.116-.047*j,.229,.133*cos(i*4+j))
    }
  }
}

// Keep a continuous stone cap over the walls, with shallow beams below
// and a few caged lights above the supplies. Leave the upper deck flat.
function joists(b,x,y,lights){
  b.block('masonry',0xb5a790,0,.244,0,4,.5,4)
  b.block('wood',walnut,0,-.048,0,4,.114,.223)
  for(const s of sides){
    b.block('wood',timber,1.838*s,-.038,0,.198,.126,4)
    b.block('forged',iron,1.838*s,-.049,0,.14,.148,.278)
    if(b.near)b.tower('brass',brass,s*1.838,-.123,0,.062,.026,.062)
  }
  if(x===887&&y===1127||x===891&&y===1123||x===883&&y===1131){
    b.tower('forged',iron,0,-.139,0,.435,.071,.435)
    b.tower('flame',0xffc875,0,-.274,0,.297,.213,.297)
    b.tower('forged',iron,0,-.389,0,.358,.066,.358)
    for(const v of [-.362,-.182])b.tower('brass',brass,0,v,0,.381,.026,.381)
    for(let i=0;i<8;i++){
      const a=i*PI/4
      b.block('forged',iron,.16*sin(a),-.274,.16*cos(a),.024,.201,.024)
      if(i%2===0)b.panel('aura',0xffffff,.126*sin(a),-.274,.126*cos(a),.897,.897,1,0,0,a)
    }
    lights.push(b.point(0,-.302,0))
  }
}

function groundCloth(b){
  // Low woven edging under the loose issue kit. The top of this cloth
  // is below the contact shadows and the raised edges of the spellbook.
  b.origin(886.352,2.5,1127.43)
  b.block('linen',0x454753,0,.002,0,4.42,.005,3.615)
  for(const s of sides){
    b.block('linen',wine,s*2.061,.005,0,.118,.003,3.516)
    b.block('linen',wine,0,.005,s*1.672,4.018,.003,.118)
    b.block('linen',tan,0,.007,s*1.675,4.137,.003,.024)
    b.block('linen',tan,s*2.061,.007,0,.024,.003,3.411)
    if(b.near)for(let i=-15;i<=15;i++){
      b.block('straw',flax,s*2.234,.005,i*.112,.088,.007,.024)
      if(i%2===0)b.block('linen',tan,i*.121,.007,s*1.671,.051,.004,.051,0,0,PI/4)
    }
  }
}

export function royalStore(b,o,lights,signs,lantern){
  const {x,y,z,shape:s,frame:f}=o
  if(x<880||x>895||y<1120||y>1135)return false
  if(z===10&&s===1014&&o.w===4&&o.d===4){
    joists(b,x,y,lights)
    return true
  }
  if(z===0&&(s===192||s===352||s===191)&&o.h===5&&o.w===4&&o.d===4){
    // The usual fortress caps overlap. Face them in flush flagstones
    // to avoid flickering seams beneath the equipment.
    b.block('masonry',0xb6afa0,0,2.492,0,4,.021,4)
    if(x===887&&y===1127){
      groundCloth(b)
      b.origin(885.5,0,1125.5)
    }
    return false
  }
  if(z<5||z>7)return false
  if(z===5&&s===879&&y===1132&&(x===886||x===891))gateLamp(b,lantern,lights)
  if(z===5&&s===910&&x===886&&y===1134){
    plaque(b,signs)
    b.origin(886,2.5,1133.5,-half)
  }
  if(z===5&&s===869&&x===894&&y===1120)standard(b)
  if(z===5&&s===871&&x===880&&(y===1124||y===1134)){
    b.origin(x,2.5,y-1.5,half)
    pegRail(b)
    b.origin(x,2.5,y-1.5,-half)
  }
  if(s===258&&x===884&&y===1125&&z===5&&o.w===3&&o.d===4){
    b.origin(883,2.5,1123.5)
    tun(b)
  }else if(s===583&&f===0&&o.w===3)bedroll(b)
  else if(s===609&&f===0&&o.w===2&&o.d===2){
    b.origin(x-.5,z*.5,y-.5,-.243)
    kite(b)
  }else if(s===802&&(f===0||f===1))pouch(b,f)
  else if(s===677&&o.w===3&&o.d===2)grain(b)
  else if(s===804&&o.w===2&&o.d===1&&o.h===1)crate(b)
  else return false
  return true
}
