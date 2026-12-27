// Handheld and wearable props share the world's batched geometry and finishes.
// Local floor is Y=0. The straps, buckles and fronts of clothing face +Z.
import {CylinderGeometry,LatheGeometry,TorusGeometry,Vector2} from './lib/three.module.min.js'
import {alagnerNotebook,amuletStone,bettingMarker,foldedNote,goldLocket,honorFlag,shipPlans,stoneChips,wispWhistle} from './relics.js'
import {drawBettingMarker,drawHonorFlag} from './jhelom-items.js'
import {drawFoldedNote} from './folded-note.js'
import {goldAmulet} from './portable-amulet.js'
import {locket} from './portable-locket.js'
import {mineOre} from './mine-ore.js'
import {drawStoneChips} from './stone-chips.js'
import {drawPlans} from './ship-plans.js'
import {offering} from './arch-offerings.js'
import {ritualItem} from './arch-castambre-items.js'
import {hawkGeometry} from './arms-art.js'
import {clothMap,sextant} from './arch-navigation.js'
import {fellowshipItem} from './fellowship-items.js'
import {cutHoneycomb} from './arch-honeycomb.js'
import {silverleafContract} from './forest-items.js'
import {handLantern,lantern} from './portable-lantern.js'
import {hourglass} from './hourglass.js'

const sides = [-1, 1]
const half = Math.PI / 2
const hide = 0x9c5027, russet = 0x803b1f, calf = 0xc5783c, welt = 0x522518
const recess = 0x25171a, cord = 0xe1b474, gilt = 0xffcd62, bronze = 0xb57129
const steel = 0xc4d4d8

function buckle(b,x,y,z,w) {
  const h = w*.68, t = w*.113
  for (const s of sides) {
    b.block('brass',gilt,x+s*(w-t)/2,y,z,t,h,t)
    b.block('brass',s>0?0xffe094:bronze,x,y+s*h/2,z,w,t,t)
  }
  b.block('brass',gilt,x,y+h*.2,z+t*.65,t*.7,h*.8,t)
}

function rivet(b,x,y,z,d=.018) {
  b.ball('brass',gilt,x,y,z,d,d,d*.64)
}

function stitches(b,x,y,z,w,n) {
  const step = w/n
  for (let i=0;i<n;i++)
    b.block('iron',cord,x-w/2+step*(i+.5),y,z,step*.52,.003,.003,.09)
}

function backpack(b) {
  const {beam, block, cylinder, ring} = b
  // The deep body and gusseted outer pocket have separate piping and flaps.
  beam('iron',russet,0,.276,0,.47,.55,.302)
  beam('iron',hide,0,.286,.02,.489,.5,.3)
  beam('iron',welt,0,.054,.013,.486,.09,.319)
  beam('iron',welt,0,.187,.178,.406,.26,.099)
  beam('iron',calf,0,.193,.186,.394,.249,.094)
  beam('iron',russet,0,.267,.226,.399,.094,.035)
  beam('iron',welt,0,.396,.166,.491,.216,.097)
  beam('iron',calf,0,.416,.171,.489,.223,.1)
  beam('iron',hide,0,.535,.052,.47,.076,.307)
  ring('iron',welt,0,.578,-.082,.245,.187,.45)
  for (const s of sides) {
    const x = s*.141
    // Shoulder loops, side pouches, and the front cinch straps.
    ring('iron',welt,x,.27,-.155,.259,.495,.48,0,0,half)
    beam('iron',russet,s*.257,.198,-.005,.123,.253,.213)
    beam('iron',calf,s*.269,.306,-.006,.12,.086,.222)
    beam('iron',welt,s*.275,.263,.106,.04,.122,.013)
    rivet(b,s*.275,.246,.113)
    beam('iron',welt,x,.317,.236,.055,.437,.038)
    beam('iron',russet,x,.242,.259,.043,.169,.012)
    buckle(b,x,.302,.268,.081)
    for (let j=0;j<3;j++) block('iron',recess,x,.25-j*.029,.267,.006,.007,.003)
    rivet(b,x,.184,.27,.013)
    block('iron',welt,x,.525,.19,.054,.039,.131,0,-.32)
  }
  stitches(b,0,.325,.223,.208,11)
  stitches(b,0,.093,.234,.198,10)
  // Rolled wool blanket. The end grain shows concentric rolls instead of
  // a flat cap, with raised leather belts holding the bundle in place.
  cylinder('iron',0x436b68,0,.619,.054,.184,.654,.184,half)
  for (const s of sides) {
    for (let i=0;i<4;i++) {
      const d = .167-.039*i
      cylinder('iron',i%2?0x24433f:0x76a097,s*(.329+i*.002),.619,.054,d,.005,d,half)
    }
    cylinder('iron',0x94aca0,s*.286,.619,.054,.186,.013,.186,half)
    cylinder('iron',welt,s*.141,.619,.054,.196,.054,.196,half)
    buckle(b,s*.141,.63,.155,.072)
  }
}

function armour(b) {
  const {cylinder, ball, ring, cask} = b
  cask('iron',russet,0,.036,0,.454,.438,.269)
  // Overlapping plackart courses taper into the belt.
  for (let i=0;i<3;i++) {
    const w=.474-i*.022, d=.301-i*.016
    cylinder('iron',welt,0,.025+i*.063,0,w,.026,d)
    cylinder('iron',i%2?russet:hide,0,.062+i*.063,0,w-.004,.065,d-.004)
    for (const s of sides) rivet(b,s*w*.328,.044+i*.063,d*.374,.015)
  }
  cylinder('iron',welt,0,.219,0,.471,.073,.295)
  cylinder('iron',recess,0,.249,0,.472,.009,.299)
  buckle(b,0,.219,.156,.105)
  ball('iron',hide,0,.417,.005,.563,.421,.336)
  cylinder('iron',russet,0,.598,-.009,.268,.055,.223)
  cylinder('iron',recess,0,.626,-.009,.244,.007,.2)
  ring('iron',calf,0,.629,-.009,.278,.227,.125,0,half)
  for (const s of sides) {
    // Curved, lapped shoulders with dark binding and small brass studs.
    for (let i=0;i<3;i++) {
      const x=s*(.306-i*.026), y=.433+i*.066
      ball('iron',welt,x,y,0,.171+i*.036,.153,.273,s*.47)
      ball('iron',i===2?calf:hide,x,y+.018,0,.174+i*.035,.152,.273,s*.47)
      rivet(b,x,y+.012,.134,.019)
    }
    b.beam('iron',welt,s*.141,.537,.122,.055,.19,.027,s*-.52,-.39)
    buckle(b,s*.135,.526,.144,.067)
    for (let i=0;i<4;i++) {
      const y=.331+i*.047, z=.172-.026*((y-.417)/.094)**2
      rivet(b,s*.043,y,z,.014)
      b.block('iron',cord,0,y,z,.084,.005,.006,s*.37)
    }
  }
}

function leggings(b) {
  const {cask,cylinder,beam,ball} = b
  cask('iron',hide,0,.596,0,.457,.277,.272)
  cylinder('iron',welt,0,.839,0,.437,.072,.264)
  cylinder('iron',recess,0,.877,0,.38,.005,.216)
  buckle(b,0,.843,.138,.092)
  for (const s of sides) {
    const x=s*.123
    cask('iron',russet,x,.008,0,.162,.4,.16)
    cylinder('iron',welt,x,.053,0,.164,.078,.164)
    cylinder('iron',calf,x,.093,0,.166,.012,.166)
    cask('iron',hide,x,.364,0,.212,.404,.242)
    // Knee patches, lateral seams and the narrow ties at the calf.
    cylinder('iron',welt,x,.316,0,.17,.043,.176)
    ball('iron',welt,x,.38,.075,.169,.21,.095)
    ball('iron',calf,x,.383,.088,.159,.193,.087)
    beam('iron',russet,x+s*.061,.575,.089,.022,.281,.015)
    for (const a of sides) rivet(b,x+a*.049,.366,.121,.013)
    for (let i=0;i<6;i++) b.block('iron',cord,x+s*.06,.515+i*.026,.101,.004,.015,.004)
    buckle(b,x,.318,.092,.049)
    beam('iron',calf,s*.12,.842,.109,.033,.084,.023,0,0,s*.35)
  }
}

function boots(b) {
  const {beam,ball,cask,cylinder,ring} = b
  for (const s of sides) {
    const x=s*.098, z=s*.041-.066
    beam('iron',recess,x,.023,z-.028,.143,.046,.163)
    beam('iron',welt,x,.041,z+.069,.156,.035,.299)
    ball('iron',recess,x,.045,z+.171,.164,.039,.165)
    ball('iron',hide,x,.083,z+.14,.164,.104,.232)
    ball('iron',russet,x,.124,z+.036,.157,.189,.203)
    cask('iron',hide,x,.089,z,.173,.296,.19)
    cylinder('iron',welt,x,.151,z+.006,.178,.046,.208)
    buckle(b,x,.154,z+.112,.059)
    cylinder('iron',welt,x,.327,z,.192,.029,.212)
    cylinder('iron',calf,x,.366,z,.201,.065,.218)
    cylinder('iron',recess,x,.399,z,.178,.003,.196)
    ring('iron',hide,x,.402,z,.207,.225,.075,0,half)
    for (let i=0;i<3;i++) {
      const y=.205+i*.035
      b.block('iron',welt,x,y,z+.095,.084,.009,.01,.31)
      for (const side of sides) rivet(b,x+side*.042,y+side*.013,z+.087,.012)
    }
  }
}

// A shaft lies across the floor in the XZ plane. The grip and head have
// different radii, so the long axis rises very slightly towards the head.
function torch(b) {
  const a=.55, slope=.054
  function section(t,d,h,color,material='iron',twist=0) {
    b.cylinder(material,color,t*Math.cos(a),.0495+t*slope,-t*Math.sin(a),
      d,h,d,-half+slope+twist,0,a)
  }
  section(-.066,.047,.676,0xb46d34,'wood')
  section(-.397,.052,.026,welt)
  section(-.383,.056,.012,bronze,'brass')
  section(-.187,.056,.19,russet)
  for(let i=0;i<10;i++) section(-.27+i*.018,.059,.012,i%2?welt:hide,'iron',.11)
  for(const t of [-.289,-.085]) section(t,.064,.017,bronze,'brass')
  section(.181,.066,.107,0x463636)
  section(.165,.071,.012,gilt,'brass')
  section(.291,.112,.206,0x2e2220)
  for(let i=0;i<8;i++) {
    const d=.098+.006*Math.min(i,6)
    section(.209+i*.024,d,.032,[0x826044,0xb48250,0x9a7042,0x976437,
      0xb7834d,0x7c502e,0x583826,0x372525][i],'iron',i%2?.06:-.08)
  }
  for(const t of [.221,.306]) section(t,t>.25?.13:.122,.017,welt)
  section(.399,.113,.023,0x261c1b)
}

function lockpicks(b,count) {
  const n=Math.min(4,Math.max(1,count))
  const x=-.136, z=.052
  b.ring('brass',gilt,x,.022,z,.088,.088,.05,0,half)
  for(let i=0;i<n;i++) {
    const a=.4+(i-(n-1)/2)*.365
    const y=.016+i*.004
    const dx=Math.cos(a), dz=-Math.sin(a)
    function rod(t,w,h,color,material='brass') {
      b.cylinder(material,color,x+t*dx,y,z+t*dz,w,h,w,-half,0,a)
    }
    rod(.104,.024,.109,0x642f21,'iron')
    for(const t of [.056,.071,.143,.158]) rod(t,.026,.007,gilt)
    rod(.221,.012,.122,steel)
    const end=i%2?.034:.023, angle=a+(i%2?-1:1)*.81
    b.cylinder('brass',steel,x+.278*dx+end*Math.cos(angle)/2,y,
      z+.278*dz-end*Math.sin(angle)/2,.012,end,.012,-half,0,angle)
    b.ring('brass',bronze,x+.044*dx,y,z+.044*dz,.03,.03,.032,0,0,a)
  }
}

// The same eight-point rose is struck into the coinage, the pendant and
// the map. Raised points catch light even when the face is foreshortened.
function rose(b,x,y,z,r,color,shade) {
  for(let j=0;j<8;j++) {
    const axis=j*Math.PI/4
    b.triangle('brass',j%2?shade:color,x,y+(j%2?0:.0006),z,
      r*.52,r*(j%2?.67:1),1,0,-half,axis)
  }
  b.ball('brass',color,x,y+.001,z,r*.48,r*.16,r*.48)
}

function medallion(b) {
  // Oval links alternate between flat and edge-on around the loop.
  const z=.082
  for(let i=0;i<24;i++) {
    const a=i*Math.PI/12
    b.ring('brass',i%2?gilt:0xe6a14b,.086*Math.sin(a),.014,-.04+.119*Math.cos(a),
      .046,.023,.036,0,i%2?.38:half,a)
  }
  b.ring('brass',gilt,0,.023,.093,.033,.046,.04,0,half)
  b.cylinder('brass',bronze,0,.012,z+.07,.171,.024,.171)
  b.cylinder('polished',0x143c4b,0,.024,z+.07,.145,.009,.145)
  b.ring('brass',gilt,0,.027,z+.07,.177,.177,.079,0,half)
  rose(b,0,.03,z+.07,.069,0xffda7a,0xd69737)
  b.ring('brass',gilt,0,.036,z+.07,.046,.046,.052,0,half)
  b.rock('polished',0xb32c27,0,.039,z+.07,.037,.025,.037)
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6
    b.ball('brass',0xffebac,.074*Math.sin(a),.034,z+.07+.074*Math.cos(a),.009,.007,.009)
  }
}

function coins(b,count) {
  // Cap the visible stacks, never the actual number of coins held.
  const n=Math.min(Math.max(1,count),21)
  const stacks=n<3?1:n<6?2:n<13?3:4
  const centers=[[0,0],[-.089,.015],[.078,.04],[.02,-.088]]
  for(let i=0;i<stacks;i++) {
    const [cx,cz]=centers[i]
    const height=Math.ceil((n-i)/stacks)
    let x,z
    for(let k=0;k<height;k++) {
      x=cx+.0025*Math.sin(k*3+i)
      z=cz+.0025*Math.cos(k*4+i)
      b.cylinder('brass',k%2?0xf9b339:0xdb8b24,x,.006+k*.012,z,.079,.012,.079)
      b.cylinder('brass',0xffdf75,x,.010+k*.012,z,.08,.003,.08)
    }
    const y=height*.012
    b.ring('brass',gilt,x,y,z,.077,.077,.029,0,half)
    rose(b,x,y+.0005,z,.028,0xffeb9d,0xf6c25a)
  }
}

function volume(b,frame,arcane=false) {
  const color=arcane?0x352353:[0x8f3923,0x623020,0x2f5145,0x38496e,0x81272a][frame%5]
  const {block,beam,cylinder}=b
  // Recessed page block, curved spine and slightly overhanging boards.
  block('plaster',0xefce93,.009,.067,0,.382,.092,.515)
  const spine=arcane?.071:.068
  cylinder('iron',color,-.183,spine,0,.115,.556,.137,0,half)
  for(const s of sides)beam('iron',color,0,.067+s*.056,0,.437,.021,.562)
  if(!b.near)return
  // Raised bands, edge gilding and corner guards.
  for(const s of sides) {
    for(const z of [.15,.213])cylinder('brass',bronze,-.183,spine,s*z,.119,.015,.141,0,half)
    block('brass',gilt,.018,.136,s*.233,.328,.003,.006)
    block('brass',gilt,.018+s*.16,.136,0,.006,.003,.467)
    for(const t of sides) {
      block('brass',bronze,s*.211,.125,t*.244,.017,.025,.077)
      block('brass',gilt,s*.185,.125,t*.275,.069,.025,.015)
      b.ball('brass',gilt,s*.16,.137,t*.216,.023,.009,.023)
    }
  }
  for(let i=0;i<5;i++){
    const y=.031+i*.017
    block('iron',0xae7c44,.2,y,0,.002,.002,.509)
    block('iron',0xae7c44,.009,y,.258,.382,.002,.002)
  }
  if(arcane) {
    // A lapis panel inset in violet leather, edged in gold tooling.
    beam('polished',0x19345e,.018,.135,0,.282,.004,.422)
    for(const s of sides) {
      block('brass',bronze,.018,.138,s*.212,.287,.004,.005)
      block('brass',bronze,.018+s*.143,.138,0,.005,.004,.429)
      for(const t of sides) {
        block('brass',gilt,.018+s*.112,.14,t*.181,.087,.005,.012,0,0,s*t*Math.PI/4)
        b.ball('brass',gilt,.018+s*.119,.141,t*.187,.021,.011,.021)
      }
      // Folded brass clasps span the fore edge of the pages.
      beam('brass',bronze,.226,.071,s*.139,.021,.14,.044)
      beam('brass',gilt,.202,.14,s*.139,.066,.014,.032)
      b.ball('brass',gilt,.167,.145,s*.139,.034,.021,.034)
      b.ball('polished',0xc92f43,.167,.154,s*.139,.019,.013,.019)
      block('iron',s>0?0xb12535:0x247987,.02+s*.055,.073,.295,.032,.006,.084+s*.026)
      block('brass',gilt,.02+s*.055,.077,.33+s*.013,.033,.003,.007)
    }
    b.ring('brass',gilt,.018,.142,0,.221,.221,.035,0,half)
    b.ring('brass',bronze,.018,.143,0,.182,.182,.023,0,half)
    rose(b,.018,.146,0,.135,0xffeebb,gilt)
    for(let i=0;i<8;i++) {
      const a=(i+.5)*half/2
      b.ball('polished',0x83edff,.018+.085*Math.sin(a),.15,.085*Math.cos(a),.018,.011,.018)
    }
    b.ring('brass',gilt,.018,.151,0,.085,.085,.066,0,half)
    b.rock('polished',0x31acc3,.018,.16,0,.071,.044,.071)
    return
  }
  b.ring('brass',bronze,.018,.137,0,.187,.187,.021,0,half)
  rose(b,.018,.139,0,.132,gilt,bronze)
  b.ball('polished',0x7b1410,.018,.145,0,.033,.014,.033)
  block('iron',0xae2820,.08,.081,.289,.038,.005,.065)
}

// Botanical pieces lie on the surface, with a little lift at the tips.
// Frame numbers follow the reagent bits of the Black Gate spellbook.
const leafBlade=new LatheGeometry([[0,-.5],[.343,-.342],[.5,-.08],[.423,.17],[0,.5]]
  .map(([r,h])=>new Vector2(r,h)),6)
const rootTip=new LatheGeometry([[0,-.5],[.436,-.42],[.5,-.28],[.403,-.14],[.335,.02],
  [.254,.13],[.164,.285],[0,.5]].map(([r,h])=>new Vector2(r,h)),8)
const rootPoints=rootTip.attributes.position
for(let i=0;i<rootPoints.count;i++) {
  const t=rootPoints.getY(i)
  rootPoints.setX(i,rootPoints.getX(i)+.108*Math.sin(10*t))
}
rootTip.computeVertexNormals()

function sprig(b,x,y,z,angle,length,width,tint) {
  const u=Math.sin(angle),v=-Math.cos(angle)
  const cx=x+u*length*.5,cz=z+v*length*.5
  b.primitive(leafBlade)('iron',tint,cx,y,cz,width,length,width*.217,0,-half+.13,-angle)
  if(b.near)b.cone('iron',0xc1ba62,cx,y+width*.104,cz,.005,length*.83,.005,0,-half+.13,-angle)
}

function pearl(b) {
  // The dark bead is cradled in the pale fluted half of an oyster shell.
  b.ball('iron',0x927373,0,.03,0,.214,.06,.211)
  for(let i=-4;i<=4;i++) {
    const a=i*.344,x=Math.sin(a)*.061,z=Math.cos(a)*.061-.034
    b.ball('polished',i%2?0xceb5ca:0xeadad4,x,.047,z,.067,.048,.2,0,-.2,a)
  }
  b.ball('polished',0x152337,0,.122,.006,.153,.153,.153)
  if(b.near) {
    b.ball('polished',0xc8f6ff,-.018,.187,.041,.034,.013,.019,0,.49)
    b.ball('polished',0x93bbd8,.009,.188,.044,.011,.01,.012)
  }
}

function bloodMoss(b) {
  // Low, branching crimson cushions with much finer spore stalks.
  for(let i=0;i<11;i++) {
    const a=i*2.4,r=.029*Math.sqrt(i)
    const x=Math.sin(a)*r,z=Math.cos(a)*r,h=.128-r*.68
    b.ball('iron',i%2?0x852633:0x631e2c,x,h*.5,z,.104,h,.095,0,0,a)
    if(!b.near)continue
    for(let j=0;j<4;j++) {
      const t=a+j*half
      b.primitive(leafBlade)('iron',[0xb61e38,0xe74835,0xe52e37,0xa41924][j],
        x+.024*Math.sin(t),h,z+.024*Math.cos(t),.033,.081,.029,0,.64,t)
    }
    if(i%2) {
      b.cylinder('iron',0xe86842,x,h+.027,z,.006,.086,.006)
      b.ball('polished',0xff9b50,x,h+.07,z,.019,.03,.019,.47)
    }
  }
}

function nightshade(b) {
  for(const s of sides) {
    sprig(b,0,.032,.077,s*.95,.21,.102,s<0?0x528546:0x366135)
    sprig(b,0,.03,.065,s*.42,.239,.116,s<0?0x355829:0x78a052)
  }
  b.cylinder('iron',0x758445,0,.014,.076,.013,.175,.013,0,half+.08)
  for(const [x,z] of [[.027,.078],[-.064,.031],[-.036,.108],[.077,.029]]) {
    b.ball('polished',0x332046,x,.069,z,.084,.088,.084)
    if(b.near)for(let i=0;i<3;i++)b.foliage('iron',0x759a4d,x,.112,z,.014,.009,.045,0,0,i*1.04)
  }
  for(let i=0;i<5;i++) {
    const a=i*Math.PI*.4
    b.ball('iron',i%2?0x85519e:0xab6fcd,.035+Math.sin(a)*.045,.081,
      -.063+Math.cos(a)*.045,.059,.035,.114,0,-.26,a)
  }
  b.cone('iron',0xffc046,.035,.113,-.063,.045,.072,.045)
}

function root(b,mandrake) {
  const bark=mandrake?0xb86f33:0xe0a45d,skin=mandrake?0xd9954c:0xffcf8e
  // Mandrake has a leafy crown and a thick fork. Ginseng bears red
  // berries over a slender, more finely divided, ivory root.
  for(let i=-2;i<=2;i++)sprig(b,0,.039,-.043,i*.63,mandrake?.207:.145,
    mandrake?.115:.061,i%2?0x43814d:0x85a633)
  const w=mandrake?.139:.084
  b.ball('iron',bark,0,.057,.01,w,.114,.171)
  b.ball('iron',skin,0,.07,-.036,w*.84,.099,.096)
  for(const s of sides) {
    for(const branch of [true,false]) {
      const angle=s*(branch?1.05:mandrake?.34:.2)+.062
      const l=(branch?.112:mandrake?.177:s===1?.23:.131)*(s===1?1.08:.9)
      const x=s*w*.29+l*.43*Math.sin(angle),z=(branch?0:.04)+l*.43*Math.cos(angle)
      b.primitive(rootTip)('iron',branch?bark:skin,x,.052,z,w*(branch?.415:.67),l,w*.51,0,half+.17,angle)
      if(b.near)for(let i=0;i<3;i++) {
        const a=angle+i*.46*s-.34*s
        const reach=mandrake?.026:.045
        b.primitive(rootTip)('iron',bark,x+reach*Math.sin(a),.037,z+reach*Math.cos(a),
          .016,reach*2.63,.014,0,half+.23,a)
      }
    }
  }
  if(!mandrake)for(let i=0;i<6;i++) {
    const a=i*2.4,r=Math.sqrt(i)*.019
    b.ball('polished',i%2?0xe53021:0xb6191c,r*Math.sin(a),.102-r,-.109+r*Math.cos(a),.048,.05,.048)
  }
}

function garlic(b) {
  b.ball('iron',0xce9a7e,0,.034,0,.136,.067,.139)
  b.cone('iron',0xd8b988,0,.153,0,.085,.187,.085,-.13)
  for(let i=0;i<9;i++) {
    const a=i*4*half/9,x=Math.sin(a),z=Math.cos(a)
    b.ball('iron',i%2?0xf3d7c7:0xffefd2,x*.055,.076,z*.055,.069,.141,.083,0,-.36,a)
    if(b.near)b.cone('iron',0xe2b4a5,x*.033,.138,z*.033,.041,.126,.034,0,-.46,a)
  }
  for(let i=-2;i<=2;i++)b.cone('iron',i%2?0x709048:0xabc268,.015,.221,0,
    .018,.12,.022,i*.26)
}

const filament=new TorusGeometry(.478,.022,5,18)
function spiderSilk(b) {
  // A glistening skein wound onto a narrow spindle, with crossed
  // outer wraps and a loose end curling back onto the table.
  b.cylinder('wood',russet,0,.086,0,.057,.344,.057,0,half)
  b.ball('polished',0xc1dce7,0,.088,0,.161,.159,.291)
  for(const s of sides) {
    b.cylinder('brass',bronze,0,.086,s*.149,.089,.022,.089,0,half)
    b.ball('brass',gilt,0,.086,s*.171,.056,.057,.048)
    if(b.near)for(let i=0;i<6;i++) {
      const d=.168-i*i*.0023
      b.ring('polished',i%2?0xf1f7ff:0x98b9d2,0,.088,s*(.008+i*.02),d,d,.071,0,0,s*.23)
    }
    b.ring('polished',0xfffcf3,0,.088,s*.017,.176,.174,.048,0,0,s*.46)
  }
  b.primitive(filament)('polished',0xdbe4fa,.098,.006,.051,.147,.124,.166,0,half)
}

function sulphurousAsh(b) {
  b.cylinder('iron',0x7b442d,0,.035,0,.186,.07,.186)
  b.ring('iron',0xbc6d45,0,.069,0,.232,.232,.16,0,half)
  b.ball('iron',0xe7af16,0,.073,0,.192,.129,.19)
  if(b.near)for(let i=0;i<19;i++) {
    const r=.019*Math.sqrt(i),a=i*2.4
    b.rock('iron',[0xffdf3d,0xf4b621,0xffed71][i%3],r*Math.sin(a),.145-r*r*6,
      r*Math.cos(a),.028,.028,.024,a,.36)
  }
}

const reagents=[pearl,bloodMoss,nightshade,b=>root(b,true),garlic,b=>root(b,false),spiderSilk,sulphurousAsh]

// A counting frame lies flat on the counter. Keep the beads grouped,
// so even the small inventory preview reads as rows with gaps.
function abacus(b) {
  const {block,cylinder,ball}=b
  for(const s of sides) {
    block('iron',welt,0,.048,s*.206,.62,.083,.046)
    block('iron',russet,s*.292,.048,0,.046,.083,.404)
    block('iron',calf,0,.088,s*.206,.60,.008,.017)
    for(const t of sides) {
      block('brass',bronze,s*.284,.093,t*.202,.062,.011,.053)
      cylinder('brass',gilt,s*.285,.102,t*.202,.021,.01,.021)
    }
  }
  for(let row=0;row<5;row++) {
    const z=(row-2)*.075, split=[2,5,3,1,4][row]
    cylinder('brass',gilt,0,.047,z,.014,.55,.014,half)
    for(let i=0;i<7;i++) {
      const x=(i<split?-.239:-.115)+i*.059
      ball('polished',i<split?0xb02d17:0xf4c67b,x,.048,z,.054,.067,.067)
    }
  }
  b.shade(0,0,0,.91,.64)
}

// The fixed blue lens appears only on the restored viewer. Both frames
// have the same enamel case, eyecup, hinged stand and brass sight.
function orreryViewer(b,restored) {
  const violet=0x753582, mauve=0xae60b3, black=0x281731
  b.ball('polished',violet,0,.188,0,.35,.345,.354)
  b.ring('brass',bronze,0,.187,0,.397,.397,.145,0,half)
  for(const k of sides){
    b.cylinder('brass',bronze,k*.192,.183,0,.083,.094,.083,half)
    b.ball('brass',gilt,k*.237,.183,0,.032,.065,.065)
    b.beam('brass',bronze,k*.223,.109,0,.029,.197,.048)
    b.beam('brass',gilt,k*.222,.019,0,.07,.032,.173)
    for(const [z,r,d,c] of [[.11,.122,.046,violet],[.133,.119,.02,mauve],[.152,.091,.028,black],[.174,.102,.019,bronze]])
      b.cylinder(c===bronze?'brass':'polished',c,0,.188,k*z,r*2,d,r*2,0,half)
    b.ring('brass',gilt,0,.188,k*.186,.218,.218,.103)
    b.ball('polished',k>0&&restored?0x405dde:black,0,.188,k*.183,.168,.168,.047)
    if(b.near)for(let i=0;i<12;i++){
      const t=i*Math.PI/6
      b.ball('brass',gilt,Math.cos(t)*.108,.188+Math.sin(t)*.108,k*.181,.013,.013,.012)
    }
  }
  if(restored){
    b.ball('caseGlass',0x8fddff,0,.188,.193,.169,.169,.051)
    b.ball('flame',0xb8e7ff,-.026,.225,.212,.043,.023,.011,.54)
  }
  b.shade(0,0,0,.71,.56)
}

let bronzeHawk
function hawk(b) {
  if(!bronzeHawk){
    bronzeHawk=hawkGeometry().rotateX(half).rotateY(Math.PI).center()
    bronzeHawk.userData.bakedPaint=true
    bronzeHawk.computeBoundingBox()
    bronzeHawk.translate(0,-bronzeHawk.boundingBox.min.y,0)
  }
  b.primitive(bronzeHawk)('brass',0xffffff,0,.004,0,1.75,1.75,1.75)
  b.shade(0,0,0,1.02,.56)
}

function moonOrb(b) {
  b.ball('polished',0x631129,0,.163,0,.305,.305,.305)
  for(const t of [-1,1]){
    b.ring('brass',gilt,0,.164,0,.348,.348,.12,t*.62,half)
    b.ball('brass',bronze,0,.163+t*.15,0,.097,.043,.097)
    b.ball('flame',0xf54038,0,.163+t*.17,0,.044,.023,.044)
  }
  b.ring('brass',bronze,0,.163,0,.341,.341,.178,0,half)
  for(let j=0;j<8;j++){
    const t=j*Math.PI/4
    b.rock('flame',0xff694b,.156*Math.sin(t),.163,.156*Math.cos(t),.038,.045,.038)
  }
  b.shade(0,0,0,.52,.46)
}

// Taylor's gift has a deep green glaze and a brass bee on the front.
function abbeyCharm(b) {
  b.shade(0,0,0,.56,.53)
  b.ball('polished',0x287758,0,.19,0,.409,.386,.409)
  for(const y of [.037,.343])b.ring('brass',bronze,0,y,0,.257,.257,.067,0,half)
  b.ring('brass',0xd29449,0,.19,0,.411,.411,.054,0,half)
  b.cylinder('brass',bronze,0,.367,0,.129,.072,.129)
  b.ring('brass',gilt,0,.429,0,.119,.128,.085)
  b.ball('polished',0x10382f,0,.2,.192,.175,.183,.048)
  b.ball('brass',gilt,0,.191,.222,.039,.082,.014)
  for(const side of sides)
    b.ball('brass',gilt,.037*side,.216,.22,.031,.068,.015,0,0,-.87*side)
}

// Trellek works a hollow fallen branch. Turn the windway, rim and
// inside of the bell from one profile, then bind it with plant fibre.
const branchProfile = [
  [0,-.218],[.024,-.218],[.027,-.247],[.037,-.247],[.044,-.235],
  [.049,-.2],[.062,-.176],[.066,-.152],[.061,-.135],[.06,.15],
  [.066,.176],[.061,.199],[.067,.237],[.062,.245],[.045,.245],
  [.04,.238],[.04,.164],[0,.161],
].map(([r,y])=>new Vector2(r,y))
const branch = new LatheGeometry(branchProfile.slice(0,14),24)
const cutEnd = new LatheGeometry(branchProfile.slice(13,15),24)
const bore = new LatheGeometry(branchProfile.slice(14),24)
const lash = new CylinderGeometry(.5,.5,1,24)
function whistle(b) {
  const {cylinder,ball,block}=b, y=.068, wrap=b.primitive(lash)
  b.shade(0,0,0,.73,.27)
  b.primitive(branch)('iron',0xb35f21,0,y,0,1,1,1,-half)
  b.primitive(cutEnd)('iron',0xf5b66b,0,y,0,1,1,1,-half)
  b.primitive(bore)('iron',0x371d12,0,y,0,1,1,1,-half)
  cylinder('iron',recess,-.222,y,0,.05,.006,.05,half)
  // Cut window, bevel and two small finger holes.
  block('iron',recess,-.096,.125,0,.063,.008,.044)
  block('iron',cord,-.063,.129,0,.028,.007,.045,.25)
  for(const x of [.034,.107]){
    cylinder('iron',0xf4af55,x,.123,0,.045,.011,.045)
    cylinder('iron',recess,x,.128,0,.032,.003,.032)
  }
  if(!b.near)return
  for(const s of sides) {
    for(let i=0;i<8;i++) {
      const a=i*.175-.21
      ball('iron',i%3===1?0x934617:0xcc8031,.055*Math.cos(5*i),y+.059*Math.sin(a),s*.059*Math.cos(a),
        .19+.069*Math.sin(3*i+2),.005,.004)
    }
    for(let i=0;i<4;i++) {
      const x=s*(.152+.012*i)
      wrap('iron',i%2?0xf0c077:0x996331,x,y,0,.136,.012,.136,half)
    }
    wrap('iron',0x702d0c,s*.136,y,0,.123,.006,.123,half)
  }
  // Small cord loop and a pair of long leaves knotted to the binding.
  b.ring('iron',cord,-.145,.033,-.121,.178,.202,.071,0,half-.24)
  for(const s of sides){
    ball('iron',s>0?0x66883d:0x94aa44,-.077+s*.027,.014,-.188+s*.022,.158,.022,.061,0,0,s*.34)
    block('iron',0xd8bd6a,-.082+s*.027,.025,-.188+s*.022,.11,.002,.003,0,0,s*.34)
  }
  ball('iron',cord,-.157,.032,-.185,.055,.049,.048)
}

// The original volume stands upright (frame 20) on the upper shelf.
// Keep it below one lift, with the tooled cover facing into the room.
function notebook(b) {
  const {beam,block,cylinder,ball}=b
  const leather=0x7c1620, oxblood=0x47101a, page=0xf0ce94
  b.shade(0,0,0,.62,.3)
  beam('iron',page,.006,.24,0,.33,.45,.104)
  for(const s of sides)beam('iron',leather,0,.24,s*.06,.362,.48,.02)
  cylinder('iron',oxblood,-.16,.24,0,.119,.48,.15)
  for(const y of [.054,.091,.381,.418])cylinder('brass',bronze,-.16,y,0,.126,.014,.156)
  // A folded clasp catches the fore edge. The silk marker turns down
  // over the head of the book on the opposite side.
  beam('brass',bronze,.19,.233,0,.019,.055,.154)
  beam('brass',gilt,.159,.233,.078,.079,.042,.012)
  ball('brass',bronze,.133,.233,.086,.028,.028,.012)
  block('iron',0x225764,-.063,.478,.031,.046,.009,.101)
  block('iron',0x307b83,-.063,.422,.076,.046,.113,.008)
  if(!b.near)return
  b.triangle('iron',0x225764,-.063,.366,.08,.046,.023,1,Math.PI)
  block('brass',gilt,-.063,.384,.081,.046,.006,.002)
  for(let j=-2;j<=2;j++){
    block('iron',0xbd8f56,.172,.24,j*.019,.003,.447,.002)
    block('iron',0xbd8f56,.035,.466,j*.019,.267,.002,.002)
  }
  for(const s of sides){
    block('iron',0xa33b31,.022+s*.143,.24,.071,.004,.439,.002)
    block('iron',0xa33b31,.022,.24+s*.218,.071,.285,.004,.002)
    block('iron',0x21565b,-.063+s*.019,.422,.081,.004,.113,.002)
    block('brass',gilt,.022+s*.131,.24,.071,.004,.41,.003)
    block('brass',gilt,.022,.24+s*.205,.071,.262,.004,.003)
    for(const t of sides){
      const x=.022+s*.108,y=.24+t*.18
      block('brass',bronze,x,y,.073,.066,.008,.004,-s*t*.785)
      ball('brass',gilt,x+s*.01,y+t*.012,.076,.018,.018,.009)
    }
  }
  // Embossed inset, serif initial and a pair of divider ornaments.
  beam('iron',oxblood,.021,.242,.072,.178,.213,.007)
  for(const s of sides){
    block('brass',gilt,.021,.242+s*.107,.077,.179,.006,.005)
    block('brass',bronze,.021+s*.089,.242,.077,.006,.214,.005)
    block('brass',gilt,.021,.242+s*.144,.076,.031,.031,.006,half/2)
    block('brass',gilt,.021+s*.03,.242,.079,.019,.151,.009,s*.4)
    block('brass',gilt,.021+s*.056,.175,.079,.048,.012,.009)
  }
  block('brass',gilt,.021,.311,.079,.022,.012,.009)
  block('brass',gilt,.021,.224,.079,.083,.013,.009)
}

// Green selvedges and a pressed leaf in wax distinguish the agreement
// from ordinary papers both on the ground and at small inventory sizes.
function contract(b){
  const green=0x214e39,paper=0xe9ce93,ink=0x543615
  b.block('plaster',paper,0,.032,0,.54,.024,.652)
  for(const s of sides){
    b.cylinder('plaster',0xeecc87,0,.069,s*.311,.115,.605,.115,half)
    b.cylinder('wood',0x855024,0,.069,s*.311,.071,.642,.071,half)
    b.block('plaster',green,s*.241,.046,0,.027,.005,.51)
    for(const t of sides){
      b.cylinder('brass',bronze,s*.32,.069,t*.311,.092,.032,.092,half)
      b.cylinder('brass',gilt,s*.339,.069,t*.311,.058,.014,.058,half)
    }
    b.block('plaster',green,.103+s*.052,.051,.195,.061,.009,.152,0,0,-s*.26)
  }
  for(let i=0;i<6;i++){
    const w=i===5?.212:.35+.03*Math.sin(i*2)
    b.block('iron',ink,w/2-.185,.049,i*.039-.177,w,.006,.012)
  }
  b.tower('polished',0x164b39,.107,.067,.124,.174,.035,.174)
  b.cylinder('brass',bronze,.107,.085,.124,.143,.009,.143)
  b.cylinder('polished',0x24604a,.107,.091,.124,.123,.006,.123)
  b.ball('brass',gilt,.107,.096,.124,.051,.008,.087,0,0,-.53)
  b.block('brass',gilt,.088,.097,.154,.007,.006,.057,0,0,-.53)
}

export function portable(b,o,placed=false) {
  if(handLantern(o)){lantern(b,o);return true}
  if(ritualItem(b,o)||fellowshipItem(b,o.shape,o.frame))return true
  const count = o.quantity || 1
  switch(o.shape) {
    case 286:
      if(!honorFlag(o))return false
      drawHonorFlag(b,placed)
      break
    case 555: hawk(b); break
    case 569: armour(b); break
    case 574: leggings(b); break
    case 587: boots(b); break
    case 801: backpack(b); break
    case 595: torch(b); break
    case 701:
      torch(b)
      b.fire('flame',0xff8628,.271,.117,-.166,1.33,1.19,1.33,0,0,.55)
      b.ball('flame',0xffdf71,.271,.153,-.166,.102,.136,.102)
      break
    case 627: lockpicks(b,count); break
    case 642:
      if(alagnerNotebook(o))notebook(b)
      else volume(b,o.frame||0)
      break
    case 693:
      if(!wispWhistle(o))return false
      whistle(b)
      break
    case 761: volume(b,0,true); break
    case 769: abbeyCharm(b); break
    case 770: orreryViewer(b,(o.frame&31)===1); break
    case 772: cutHoneycomb(b); break
    case 785: moonOrb(b); break
    case 797:
      if(shipPlans(o))drawPlans(b)
      else if(foldedNote(o))drawFoldedNote(b)
      else if(silverleafContract(o))contract(b)
      else return false
      break
    case 815:
      if(!stoneChips(o))return false
      drawStoneChips(b,o.frame)
      break
    case 839: hourglass(b,(o.frame&31)===1); break
    case 915: case 916: mineOre(b,o); break
    case 921:
      if(!bettingMarker(o))return false
      drawBettingMarker(b,o.frame)
      break
    case 842: {
      const draw=reagents[o.frame&31]
      if(!draw)return false
      draw(b)
      break
    }
    case 675:
      if((o.frame&31)!==11&&!/abacus/i.test(o.name))return false
      abacus(b)
      break
    case 955: {
      const stone=amuletStone(o)
      if(stone)goldAmulet(b,stone[1])
      else if(goldLocket(o.shape,o.frame))locket(b)
      else medallion(b)
      break
    }
    case 178: clothMap(b); break
    case 650: sextant(b); break
    case 644: coins(b,count); break
    default: return offering(b,o)
  }
  return true
}
