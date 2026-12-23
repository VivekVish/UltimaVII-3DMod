// Alagner's strongroom. All fittings are fixed to the map's existing
// stonework, timbers and machines. Leave the furniture and every object on
// it to the normal renderer so there is no duplicate after G or R.
import {RingGeometry,Shape,ShapeGeometry} from './lib/three.module.min.js'

const sides=[-1,1], half=Math.PI/2, eighth=half/2
const walnut=0x573325, oak=0x946044, ebony=0x35232b, iron=0x38343a
const gold=0xe3b562, brass=0xb48246, bronze=0x795137, blue=0x163752
const dial=new RingGeometry(.469,.5,36)
const arch=new RingGeometry(.455,.5,16,1,0,Math.PI)
const compass=new Shape()
for(let i=0;i<16;i++){
  const a=i*eighth/2, r=i%2?.105:i%4?.31:.5
  const x=Math.cos(a)*r,y=Math.sin(a)*r
  if(i)compass.lineTo(x,y)
  else compass.moveTo(x,y)
}
const rose=new ShapeGeometry(compass)

// A caged oil lamp on a stepped brass bracket. The light is offset from
// the reflector so it washes across the wall as well as down the post.
function lantern(b,lights,x,y,z){
  b.block('forged',iron,x,y,z-.16,.16,.595,.107)
  b.block('brass',bronze,x,y-.21,z,.061,.056,.37)
  b.block('brass',brass,x,y-.26,z,.042,.046,.242,0,-.47)
  const centre=z+.13
  b.tower('flame',0xffb758,x,y,centre,.237,.33,.237,0,0,eighth/2)
  b.cone('forged',bronze,x,y+.239,centre,.381,.125,.381)
  for(const s of sides){
    b.tower('forged',iron,x,y+s*.175,centre,.32,.061,.32)
    b.tower('brass',brass,x,y+s*.142,centre,.292,.014,.292)
  }
  if(b.near){
    b.ball('brass',gold,x,y+.316,centre,.06,.073,.06)
    for(let i=0;i<8;i++){
      const a=(i+.5)*eighth
      b.block('brass',bronze,x+.122*Math.cos(a),y,centre+.122*Math.sin(a),.015,.3,.015)
    }
    b.panel('aura',0xffe9be,x,y,centre+.15,1.62,1.62)
  }
  lights.push(b.point(x,y,centre+.306))
}

// The two 919 shelves still supply the support planes at lifts 8 and 10.
// This is the case behind them, anchored to the 365 in the back wall.
function apothecary(b,lights){
  const x=1
  b.block('wood',ebony,x,1.24,.483,5.63,2.48,.125)
  b.block('wood',walnut,x,.335,.795,5.4,.67,.728)
  b.block('wood',oak,x,.077,.82,5.66,.15,.87)
  b.block('wood',ebony,x,.142,.828,5.655,.043,.873)
  b.block('wood',walnut,x,2.464,.69,5.694,.073,.57)
  b.block('brass',gold,x,2.431,.966,5.557,.019,.026)
  for(const s of sides){
    const end=x+s*2.652
    b.box('wood',oak,end,1.342,.75,.291,2.2,.68)
    b.block('wood',walnut,end,1.282,1.087,.216,2.285,.063)
    for(const h of [.234,.69,1.974,2.367]){
      b.block('wood',ebony,end,h,.783,.332,.092,.749)
      b.block('brass',brass,end,h+.039,.786,.341,.019,.751)
    }
    lantern(b,lights,end,1.517,1.285)
  }
  if(!b.near)return
  const curve=b.primitive(arch), star=b.primitive(rose)
  for(let i=-2;i<=2;i++){
    const cx=x+i
    // Low raised panels under the real shelf brackets.
    b.block('wood',ebony,cx,.397,1.167,.955,.424,.039)
    b.block('wood',oak,cx,.397,1.186,.874,.347,.03)
    b.block('wood',walnut,cx,.397,1.203,.812,.284,.018)
    star('brass',brass,cx,.397,1.216,.199,.199)
    for(const h of [1,2]){
      const hTop=h===2?2.427:1.623
      b.block('polished',blue,cx,(h+hTop)/2,.545,.932,hTop-h,.016)
      curve('brass',brass,cx,h+.056,.557,.839,.805)
      curve('brass',gold,cx,h+.056,.561,.74,.736)
      for(const s of sides){
        b.block('wood',ebony,cx+s*.466,(h+hTop)/2,.573,.061,hTop-h,.062)
        b.block('brass',gold,cx+s*.466,h+.057,.603,.083,.054,.013)
        for(const t of [0,1]){
          star('brass',t?gold:brass,cx+s*(.246+.094*t),h+.231-.077*t,.559,.057,.083)
        }
      }
    }
  }
  b.shade(x,.003,1.014,6.62,1.737)
}

// Project the carved rail only over the face of the floor joists. In
// particular keep the full width of the open door and chair landing clear.
function gallery(b,o,lights){
  if(o.shape===879&&o.z===6){
    const inner=o.x===2197||o.x===2202
    b.block('wood',walnut,0,1.227,.548,.678,2.445,.11)
    b.block('polished',blue,0,1.233,.611,.481,2.137,.037)
    for(const s of sides){
      b.block('brass',brass,s*.234,1.233,.637,.021,2.12,.016)
      b.block('wood',oak,s*.316,1.216,.62,.09,2.136,.1)
    }
    for(const h of [.1,2.341]){
      b.block('wood',ebony,0,h,.551,.81,.148,.36)
      b.block('brass',brass,0,h,.739,.787,.035,.023)
    }
    if(inner)lantern(b,lights,0,1.346,.821)
    if(b.near){
      for(const y of (inner?[.51,2.03]:[.51,1.315,2.03])){
        b.primitive(dial)('brass',brass,0,y,.638,.355,.355)
        b.primitive(rose)('brass',gold,0,y,.641,.406,.436)
      }
    }
  }
  if(o.shape===899&&o.z===6){
    b.block('wood',walnut,0,.536,.436,4,.816,.205)
    for(let i=-2;i<=2;i++){
      b.panel('tapestry',0x548591,i*.796,.518,.553,.796,.598)
    }
    for(const s of sides){
      b.block('wood',oak,0,.521+s*.349,.545,4,.098,.147)
      b.block('brass',brass,0,.521+s*.296,.615,3.991,.026,.023)
    }
    if(b.near){
      b.primitive(rose)('brass',gold,0,.521,.561,.484,.484)
      b.primitive(dial)('brass',gold,0,.521,.563,.412,.412)
      for(const s of sides)for(const t of sides){
        b.block('brass',brass,s*(1.194+.398*t),.521,.56,.094,.094,.014,eighth)
      }
    }
  }
  if(o.shape!==497||o.z!==0)return
  for(const side of sides){
    // Knee braces are under the raised deck, well above normal eye level.
    if((side<0&&o.x===2192)||(side>0&&o.x===2207))continue
    b.block('wood',oak,.795*side,2.133,0,.189,1.108,.419,-side*eighth)
    b.block('wood',walnut,.72*side,2.214,0,.236,.808,.343,-side*eighth)
  }
  b.block('wood',oak,0,2.407,0,1.184,.19,1.014)
  b.block('brass',bronze,0,2.304,0,1.117,.051,1.025)
  if(!b.near)return
  b.block('wood',oak,0,1.395,.49,.403,1.685,.048)
  b.block('wood',walnut,0,1.395,.517,.338,1.679,.025)
  for(const h of [.694,2.091])b.primitive(rose)('brass',brass,0,h,.532,.244,.244)
}

// Keep 1.9 units of headroom above the raised landings. Only the two
// western pads abut a low eave. The others need a spindle up to the
// recessed ceiling half a unit higher, even when the rafters are distant.
function skylens(b,lights,o){
  if(o.y!==1957){
    b.tower('forged',iron,0,2.749,.236,.302,.524,.302)
    for(const y of [2.553,2.944])b.tower('brass',bronze,0,y,.236,.381,.101,.381)
    for(const s of sides)b.block('brass',brass,s*.376,2.654,.236,.721,.052,.082,-s*.532)
  }
  const layers=[
    ['wood',walnut,2.465,3.092,.084],['forged',iron,2.437,2.992,.036],
    ['brass',brass,2.426,2.822,.02],['polished',blue,2.424,2.716,.022],
    ['brass',brass,2.415,1.229,.016],['flame',0x438bef,2.413,1.072,.018]
  ]
  for(const [mat,c,y,d,h] of layers)b.tower(mat,c,0,y,0,d,h,d,0,0,eighth/2)
  if(b.near){
    b.primitive(dial)('brass',gold,0,2.411,0,2.345,2.345,1,0,half)
    b.primitive(rose)('brass',bronze,0,2.402,0,1.438,1.438,1,0,half)
    for(let i=0;i<8;i++){
      const a=i*eighth,x=Math.sin(a),z=Math.cos(a)
      b.block('brass',brass,x*.888,2.412,z*.888,.053,.014,.681,0,0,a)
      b.block('brass',gold,x*.886,2.41,z*.886,.166,.014,.166,0,0,a+eighth)
      b.block('flame',0x4d9aff,x*.886,2.406,z*.886,.093,.01,.093,0,0,a+eighth)
    }
  }
  lights.push([...b.point(0,1.877,0),5.3])
}

// The control room's west and east feeds disappear into the masonry at
// the two landing circles. The real switch projects through the hub.
function control(b,lights){
  b.block('wood',ebony,0,-.249,-.592,1.424,1.555,.139)
  b.block('forged',iron,0,-.241,-.526,1.346,1.492,.048)
  b.tower('brass',bronze,0,.19,-.495,1.25,.035,1.25,0,half)
  b.cylinder('polished',blue,0,.19,-.478,1.127,.018,1.127,0,half)
  for(const s of sides){
    const span=s<0?3.877:2.885
    b.block('wood',walnut,s*(span*.5+.66),-.22,-.535,span,.324,.155)
    for(const h of [-.328,-.11]){
      b.block('brass',bronze,s*(span*.5+.66),h,-.447,span,.063,.065)
      b.block('brass',gold,s*(span*.5+.66),h+.01,-.413,span,.012,.014)
    }
    b.block('brass',bronze,s*.661,-.217,-.442,.122,1.465,.228)
    b.block('brass',gold,s*.664,-.217,-.324,.031,1.436,.013)
    lantern(b,lights,s*1.389,-.1,-.236)
  }
  if(!b.near)return
  b.primitive(dial)('brass',gold,0,.19,-.465,.977,.977)
  b.primitive(rose)('brass',gold,0,-.653,-.497,.457,.523)
  for(let i=0;i<20;i++){
    const a=(i-10)*.202
    b.block('brass',i%4?brass:gold,.42*Math.sin(a),.19-.42*Math.cos(a),-.464,.021,i%4?.056:.103,.014,a)
  }
}

// A sealed clockwork chase runs down to the pumps. It belongs on the
// stationary wall behind each lever, never on its moving wall section.
function winding(b,lights,x,depth){
  const z=depth+.05
  b.block('wood',walnut,x,1.214,z,.9,2.428,.141)
  b.block('forged',iron,x,1.176,z+.072,.808,2.324,.058)
  for(const s of sides){
    b.block('brass',bronze,x+s*.321,1.152,z+.102,.104,2.304,.095)
    b.block('brass',brass,x+s*.323,1.155,z+.153,.037,2.309,.027)
    for(const h of [.165,.608,1.459,2.264])
      b.block('brass',brass,x+s*.321,h,z+.117,.148,.081,.127)
  }
  lantern(b,lights,x,1.854,z+.29)
  if(!b.near)return
  // All three wheels have the same pitch, with each tooth lined up to
  // the space between the teeth of its neighbour.
  let cx=x,h=1.138,a=-1.38
  for(const [teeth,count] of [[20,0],[10,3],[12,0]]){
    const r=teeth*.012,d=2*r-.036
    b.cylinder('brass',brass,cx,h,z+.141,d,.071,d,0,half)
    b.cylinder('forged',iron,cx,h,z+.176,d*.834,.016,d*.834,0,half)
    for(let i=0;i<teeth;i++){
      const t=a+i*2*Math.PI/teeth
      b.block('brass',bronze,cx+(r-.011)*Math.cos(t),h+(r-.011)*Math.sin(t),z+.137,.054,.029,.062,t)
    }
    for(let i=0;i<3;i++)b.block('brass',brass,cx,h,z+.181+i*.001,d*.861,d*.063,.018,a+i*Math.PI/3)
    b.tower('brass',gold,cx,h,z+.204,d*.272,.052,d*.272,0,half)
    b.tower('forged',iron,cx,h,z+.225,d*.15,.033,d*.15,0,half)
    a+=count*2*Math.PI/teeth
    const next=teeth===20?10:12
    const span=r+next*.012
    cx+=span*Math.cos(a)
    h+=span*Math.sin(a)
    a+=Math.PI+Math.PI/next
  }
}

// The 152 is still a wall to the eye. A hairline of cold light outlining
// the passage gives the illusion away without showing what lies beyond.
function illusion(b){
  for(const side of sides){
    b.block('stone',0x82776c,side*1.845,1.239,0,.291,2.478,1.025)
    b.block('brass',bronze,side*1.737,1.182,0,.075,2.363,1.063)
    b.block('flame',0x38589c,side*1.687,1.165,0,.011,2.325,1.017)
    for(const t of sides){
      b.block('brass',bronze,t*.821,2.096,side*.504,1.71,.075,.056)
    }
    b.primitive(dial)('brass',brass,0,1.492,side*.466,.843,.843,1,0,0,side<0?Math.PI:0)
    b.primitive(rose)('brass',gold,0,1.492,side*.469,.861,1.15,1,0,0,side<0?Math.PI:0)
    b.block('flame',0x5382cb,0,1.492,side*.48,.117,.117,.034,eighth)
  }
}

export function storeRoom(b,o,lights,cover){
  const {x,y,z,shape:s}=o
  if(x<2176||x>2223||y<1936||y>1983)return
  if(s===365&&x===2199&&y===1936&&z===6)apothecary(b,lights)
  else if(y===1944&&x>=2192&&x<=2207)gallery(b,o,lights)
  else if(s===233&&z===0&&o.frame===1&&cover.has((y-1)*4096+x-1))skylens(b,lights,o)
  else if(s===788&&x===2183&&y===1954&&z===3&&!(o.frame&2))control(b,lights)
  else if(s===344&&x===2210&&y===1967&&z===0)winding(b,lights,-.397,.446)
  else if(s===425&&x===2198&&y===1967&&z===0)winding(b,lights,0,.536)
  else if(s===152&&x===2199&&y===1958&&z===0&&o.frame===1&&!o.solid)illusion(b)
}
