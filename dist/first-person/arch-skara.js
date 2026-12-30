// Skara Brae objects use the same construction for the world and the pack.
// Rendering follows the shape frame, including intermediate alchemy states.
import {CatmullRomCurve3, LatheGeometry, TubeGeometry, Vector2, Vector3} from './lib/three.module.min.js'
import {rowenaRing} from './relics.js'
import {bottlePort} from './alchemy.js'

const half=Math.PI/2, sides=[-1,1]
const gilt=0xffda84, brass=0xc28a39, bronze=0x804427, iron=0x444354, steel=0x999ead
const midnight=0x14274a, enamel=0x25557d, glow=0x369dfc
const turn=(rows,n=24)=>new LatheGeometry(rows.map(([r,y])=>new Vector2(r,y)),n)
const tube=(points,r,segments=16)=>new TubeGeometry(
  new CatmullRomCurve3(points.map(p=>new Vector3(...p))),segments,r,7,false)

const tint=[0x505cc5,0xf3b719,0xc00f2d,0x359619,0xf6740e,0x9b3d93,0xd5e4e7,0x1a1b24,0xa5340d]
const profile=[[0,0],[.071,0],[.093,.016],[.12,.062],[.133,.12],[.128,.174],
  [.109,.218],[.065,.261],[.043,.299],[.04,.358],[.049,.38],[.042,.404],[0,.404]]
const bottle=turn(profile)
const vial=turn([[0,0],[.068,0],[.107,.02],[.107,.222],[.084,.269],
  [.041,.302],[.041,.38],[.052,.392],[.046,.404],[0,.404]])
const contents=[null,...[.062,.115,.174,.223,.269].map(y=>turn([[0,.02],[.078,.02],
  [.101,.033],[.101,Math.min(y,.217)],[y>.25?.077:.101,y],[0,y]]))]

function potion(b,f,isVial,port) {
  const hue=isVial?0x1872c3:tint[f]??tint[0]
  b.shade(0,0,0,.49,.49)
  if(isVial) {
    b.primitive(vial)('caseGlass',0xa9e0fd,0,0,0,1,1,1)
    if(contents[f])b.primitive(contents[f])('polished',hue,0,0,0,1,1,1)
  } else b.primitive(bottle)('polished',hue,0,0,0,1,1,1)
  b.cylinder('brass',bronze,0,.011,0,isVial?.205:.191,.022,isVial?.205:.191)
  b.cylinder('brass',brass,0,.388,0,.111,.043,.111)
  if(port<0)b.cylinder('wood',0xbc7941,0,.44,0,.077,.065,.077)
  else {
    b.cylinder('iron',0x080e15,0,.412,0,.079,.005,.079)
    if(port!==3) {
      // A thin draw tube extends from each suction fitting into its
      // uncorked bottle. The fourth mouth stays clear to receive drops.
      b.cylinder('brass',brass,0,.455,0,.037,.089,.037)
      b.cylinder('brass',bronze,0,.429,0,.065,.024,.065)
    }
  }
  if(!b.near)return
  for(const y of [.025,.369,.407]) {
    const d=y<.1?.212:.117
    b.cylinder('brass',gilt,0,y,0,d,.009,d)
  }
  b.cylinder('iron',0x582815,0,.314,0,.095,.064,.095)
  for(let j=0;j<4;j++)b.ring('brass',j===1?gilt:brass,0,.293+.015*j,0,.11,.11,.087,0,half)
  if(port<0){
    b.cylinder('brass',brass,0,.474,0,.079,.012,.079)
    b.cylinder('polished',isVial&&!f?0x8ebbbb:hue,0,.481,0,.061,.009,.061)
  }
  // Engraved gilt ribs on the measuring flask. Liquid remains visible
  // between them while the apparatus fills it in five steps.
  if(isVial) {
    for(let i=0;i<6;i++) {
      const a=i*Math.PI/3,x=.106*Math.sin(a),z=.106*Math.cos(a)
      b.block('brass',brass,x,.133,z,.011,.216,.008,0,0,a)
      b.foliage('brass',gilt,x,.072,z,.037,.093,.013,0,0,a)
    }
    b.ring('brass',gilt,0,.224,0,.222,.222,.084,0,half)
    b.ring('polished',0xb7e9f5,0,.237,0,.207,.207,.071,0,half)
  } else {
    b.ring('brass',brass,0,.131,0,.273,.273,.095,0,half)
    for(const s of sides) {
      b.block('brass',gilt,0,.133,s*.132,.079,.079,.015,.785)
      b.block('iron',midnight,0,.133,s*.143,.058,.058,.009,.785)
      b.rock('polished',hue,0,.133,s*.15,.04,.04,.028)
    }
  }
  for(const s of sides)b.ball('polished',0xc6edf4,-.066,isVial?.184:.186,
    s*(isVial?.085:.105),.012,.067,.012,.16,isVial?0:-s*.38)
}

const band=turn([[.124,.002],[.155,.002],[.164,.014],[.164,.063],[.155,.074],
  [.124,.074],[.119,.065],[.119,.01],[.124,.002]],32)

export function weddingRing(b,rowena,held=false) {
  if(!held)b.shade(0,0,0,.53,.53)
  b.primitive(band)('brass',brass,0,0,0,1,1,1)
  for(const y of [.012,.064])b.ring('brass',gilt,0,y,0,.336,.336,.14,0,half)
  if(!rowena)return
  for(const s of sides) {
    b.ring('brass',gilt,s*.062,.079,-.124,.096,.079,.172,0,half,s*.42)
    b.rock('polished',enamel,s*.062,.086,-.124,.056,.052,.05)
  }
  b.tower('brass',gilt,0,.082,-.15,.113,.041,.114)
  b.rock('polished',0xd9f4ff,0,.112,-.15,.106,.071,.106)
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6
    b.block('brass',gilt,.164*Math.sin(a),.038,.164*Math.cos(a),.023,.023,.008,.785,0,a)
  }
}

export function musicBox(b,open,rig) {
  const walnut=0x682f1d, edge=0x401f16
  if(!rig)b.shade(0,0,0,1.05,.73)
  b.beam('wood',walnut,0,.126,0,.556,.194,.348)
  b.beam('wood',edge,0,.048,0,.588,.046,.375)
  for(const y of [.067,.21])b.block('brass',brass,0,y,0,.574,.018,.357)
  b.beam('brass',brass,0,.154,.179,.087,.087,.01,.785)
  b.cylinder('brass',gilt,0,.154,.191,.036,.019,.036,0,half)
  for(const s of sides)for(const t of sides) {
    b.ball('brass',brass,s*.226,.023,t*.134,.074,.046,.067)
    b.block('brass',brass,s*.264,.133,t*.164,.039,.133,.031)
    b.ball('brass',gilt,s*.265,.131,t*.181,.019,.021,.008)
  }
  // Silver winding key, spindle and figure-eight bow.
  const key=rig?.key??b
  key.cylinder('brass',steel,.322,.133,0,.023,.1,.023,half)
  for(const s of sides)key.ring('brass',0xc9c9cc,.376,.133,s*.043,.084,.1,.17,0,0,half)
  b.cylinder('brass',steel,0,.224,-.173,.029,.449,.029,half)
  if(open) {
    b.block('iron',midnight,0,.224,0,.505,.008,.315)
    const drum=rig?.drum??b
    drum.cylinder('brass',brass,0,.277,-.065,.092,.401,.092,half)
    for(const s of sides)b.tower('brass',gilt,s*.202,.277,-.065,.103,.018,.103,half)
    for(let i=0;i<13;i++) {
      const x=.027*(i-6)
      b.block('brass',i%3?steel:gilt,x,.247,.064,.018,.01,.142,0,.187)
      drum.block('brass',gilt,x,.321,-.083+(i*7%4)*.013,.012,.013,.011)
      if(rig)for(let j=1;j<8;j++){
        const a=(j+(i*3+j*5)%4*.23)*Math.PI/4
        drum.block('brass',gilt,x,.277+.047*Math.cos(a),-.065+.047*Math.sin(a),.011,.013,.011,0,a)
      }
    }
    b.block('brass',brass,0,.242,.117,.43,.025,.027)
  }
  // Hinge the lid about its back edge. The enamel and inlay travel with it.
  if(rig)b=rig.lid
  const a=open&&!rig?2.29:0
  const lid=(draw,m,c,x,y,z,w,h,d,yaw=0)=>draw(m,c,x,.226+y*Math.cos(a)+z*Math.sin(a),
    -.173+z*Math.cos(a)-y*Math.sin(a),w,h,d,0,-a,yaw)
  lid(b.beam,'wood',walnut,0,.031,.173,.568,.062,.354)
  lid(b.block,'brass',gilt,0,.062,.173,.502,.011,.293)
  lid(b.block,'iron',midnight,0,.069,.173,.481,.009,.272)
  if(open) {
    lid(b.block,'brass',brass,0,-.003,.173,.505,.014,.302)
    lid(b.block,'iron',enamel,0,-.011,.173,.478,.009,.274)
  }
  // Interlocking gold rings repeat the motif of Rowena's setting.
  for(const y of open?[.077,-.018]:[.077]) {
    for(const s of sides) {
      b.ring('brass',gilt,s*.042,.226+y*Math.cos(a)+.173*Math.sin(a),
        -.173+.173*Math.cos(a)-y*Math.sin(a),.157,.157,.145,0,half-a)
      lid(b.foliage,'brass',brass,s*.17,y,.173,.1,.015,.084)
    }
  }
}

const barShapes=[
  [[-.82,-.8],[-.69,-.2],[-.38,.29],[.24,.68],[.82,.81]],
  [[-.28,-.83],[-.49,-.46],[-.37,.21],[.35,.75]],
  [[-.84,.5],[.28,-.59],[.78,-.12]],
  [[-.76,-.8],[.18,-.53],[.58,-.11],[.83,.76]],
  [[-.81,-.17],[-.45,-.52],[.36,-.34],[.75,.36]],
  [[.21,-.81],[-.49,.27],[-.14,.81]],
  [[-.81,-.48],[.32,.53],[.78,.11]],
  [[-.8,.8],[.13,.53],[.66,-.08],[.82,-.82]]
].map(path=>tube(path.map(([x,z],i)=>[x,.091+.037*(i%2),z]),.083))
function bentIron(b,f) {
  const bar=barShapes[f&7]
  b.shade(0,0,0,2,1.86)
  b.primitive(bar)('forged',0x746e6d,0,0,0,1,1,1)
  for(const t of [0,.12,.83,1]) {
    const p=bar.parameters.path.getPointAt(t),d=bar.parameters.path.getTangentAt(t)
    b.tower('forged',t===0||t===1?0xb5aaa3:0x684335,p.x,p.y,p.z,.181,.068,.181,half,0,Math.atan2(-d.z,d.x))
  }
}

// The cage has a broad shoulder, a taper at the foot and open space
// underneath for the sleeping figure. Trent welds in the missing ribs.
const skeleton=[[-2.84,.48],[-2.34,.65],[-1.52,.915],[-.7,.91],[.12,.8],
  [.94,.71],[1.76,.635],[2.34,.603],[2.84,.56]]
export const openCageRibs=skeleton.filter((_,i)=>![3,4,5,7].includes(i))
const arch=[[0,0,.98],[0,.51,.98],[0,.88,.59],[0,.95,0],[0,.88,-.59],[0,.51,-.98],[0,0,-.98]]
const rib=tube(arch,.056,22)
// A luminous wire follows the outer face of the iron. Keep both the
// hammered surface and the silhouette of the ribs when the spell takes.
const inlay=tube(arch.map(([x,y,z])=>[x,y+.049*Math.min(1,y),z*1.052]),.013,22)
const rails=[-1,-.57,0,.57,1].map(t=>tube(skeleton.map(([x,z])=>[x,Math.abs(t)===1?.468:t?.872:.947,z*t]),.044,18))
const sills=sides.map(t=>tube(skeleton.map(([x,z])=>[x,.068,z*t]),.051,16))
function soulCage(b,f) {
  const powered=f===0, incomplete=f===2, trim=powered?glow:steel
  b.shade(0,0,0,7.12,2.53)
  for(const sill of sills)b.primitive(sill)('forged',iron,0,0,0,1,1,1)
  for(let i=0;i<skeleton.length;i++) {
    if(incomplete&&!openCageRibs.includes(skeleton[i]))continue
    const [x,w]=skeleton[i]
    b.primitive(rib)('forged',powered?0x526780:0xa29e9d,x,.013,0,1,.974,w)
    if(powered)b.primitive(inlay)('flame',0x49bddd,x,.013,0,1,.974,w)
    if(b.near)for(const s of sides) {
      b.tower('forged',iron,x,.075,s*w,.159,.14,.151)
      b.tower('brass',brass,x,.138,s*w,.155,.027,.155)
      b.ball('brass',brass,x,.462,s*w,.157,.157,.138)
      if(powered)b.rock('flame',0xa2efff,x,.462,s*(w+.062),.064,.077,.029)
    }
    if(i===0||i===skeleton.length-1) {
      b.beam('forged',iron,x,.059,0,.094,.117,w*2)
      b.beam('brass',brass,x,.121,0,.084,.018,w*2)
      for(const t of [-.61,-.21,.21,.61])b.cylinder('forged',iron,x,.449,t*w,.074,.884,.074)
    }
  }
  if(incomplete)return
  for(const rail of rails)b.primitive(rail)('forged',powered?0x6293b1:iron,0,0,0,1,1,1)
  // Faceplates and riveted clasps along the central crosspiece.
  for(const s of sides) {
    b.beam('forged',iron,-.7,.454,s*.909,.387,.381,.077,.785)
    b.ring('brass',brass,-.7,.454,s*.961,.28,.28,.24)
    b.rock(powered?'flame':'brass',powered?0x92ffff:brass,-.7,.454,s*.967,.181,.212,.062)
  }
  b.tower('brass',brass,-.7,.941,0,.537,.06,.537)
  b.tower('iron',midnight,-.7,.976,0,.431,.012,.431)
  b.ring(powered?'flame':'brass',powered?0x66e7ff:brass,-.7,.982,0,.344,.344,.128,0,half)
  b.block(powered?'flame':'brass',trim,-.7,.986,0,.14,.021,.14,0,0,.785)
}

// Short, uneven strands curl up through a layer of dark glass. Leave
// the shaft exposed as soon as the last soul has been released.
const wisps=[0,1,2,3,4].map(j=>tube(Array.from({length:15},(_,i)=>{
  const t=i/14,a=3.1*t+j*1.27,r=1.31-t*(.55+.136*j)+.078*Math.sin(a*5)
  return [Math.sin(a)*r,.494+.37*t+.043*Math.sin(a*4),Math.cos(a)*r]
}),.014+.005*j,34))
function wellOfSouls(b,active) {
  b.shade(0,0,0,6.08,6.08)
  b.cylinder('iron',0x10111e,0,.25,0,3.81,.49,3.81)
  for(let row=0;row<3;row++)for(let j=0;j<15;j++) {
    const a=(j+.51*row)*Math.PI*2/15,x=Math.sin(a),z=Math.cos(a)
    const k=(j*7+row*11)%13, r=1.84+.006*k
    b.rock('stone',[0x8d817d,0x736b63,0x918781,0x665c5c][k%4],x*r,.254+row*.238,z*r,
      1.06,.479,.971+.009*k,.051*(k%5-2),0,a)
    if(k%3===0&&row<2)b.rock('plaster',0x4b5734,x*2.26,.231+row*.324,z*2.26,.47,.26,.27,0,.1,a)
  }
  if(!active)return
  b.ball('polished',0x12244b,0,.449,0,3.11,.337,3.11)
  b.ball('caseGlass',0x259bcd,0,.515,0,3.03,.533,3.03)
  for(let i=0;i<wisps.length;i++) {
    b.primitive(wisps[i])('flame',i%2?0x137acb:0x2564af,0,0,0,1,1,1)
    const p=wisps[i].parameters.path.getPoint(1)
    b.ball('flame',0x79c5fd,p.x,p.y,p.z,.099,.104,.099)
    b.ball('caseGlass',glow,p.x,p.y,p.z,.212,.168,.212)
  }
  if(b.near)for(let i=0;i<28;i++) {
    const r=.25+(i*17%23)*.045
    b.foliage('flame',i%2?0x95e5ff:glow,Math.sin(13*i)*r,.707+.014*(i*7%16),
      Math.cos(13*i)*r,.026,.043+i%4*.017,.026)
  }
}

function burner(b,lit) {
  b.shade(0,0,0,1.29,1.29)
  b.tower('forged',iron,0,.055,0,.756,.11,.756)
  b.cylinder('brass',brass,0,.122,0,.648,.053,.648)
  b.cylinder('forged',iron,0,.222,0,.52,.184,.52)
  b.cylinder('brass',bronze,0,.306,0,.612,.038,.612)
  for(let i=0;i<10;i++) {
    const a=i*Math.PI/5,x=Math.sin(a),z=Math.cos(a)
    b.block(lit?'flame':'iron',lit?0xff6208:0x19151c,.255*x,.213,.255*z,.086,.107,.016,0,0,a)
    b.rock('forged',0x453a35,.176*x,.321,.176*z,.172,.148,.179)
    if(lit&&i%2)b.fire('flame',i%3?0xff5800:0xffb026,.13*x,.338,.13*z,1.33,1.75,1.28)
  }
  b.cylinder('brass',gilt,0,.207,.329,.084,.164,.084,0,half)
  b.ring('brass',brass,0,.203,.423,.202,.202,.29)
  b.block('brass',gilt,0,.203,.418,.03,.161,.031,.47)
  if(lit)b.fire('flame',0xffb51d,0,.342,0,2.1,2.83,2.1)
  else b.rock('forged',iron,0,.342,0,.213,.166,.211)
}

// The device is raised two lifts. With its long axis pointing south,
// the spouts line up with the exact four tiles checked by script 0x133.
// They overhang the metalwork but leave the floor and burner accessible.
const ports=[[-.5,3],[1.5,2],[2.5,0],[-2.5,-2]]
const pipes=ports.map(([x,z],i)=>{
  const height=i===3?.32:.102
  return tube([[-.5,height,0],[-.5+(x+.5)*.56,height+.035,z*.52+(i===2?.36:0)],
    [x-.131*(x+.5),height,z*.89],[x,-.032,z],[x,-.301,z]],.055,22)
})
const coil=tube(Array.from({length:41},(_,i)=>{
  const t=i/40,a=t*4*Math.PI,r=.7-t*.52
  return [-.5+Math.sin(a)*r,.315+t*.086,Math.cos(a)*r]
}),.044,74)
function still(b,f) {
  for(const s of sides)for(const t of sides) {
    const x=-.5+s*.582,z=t*.58
    b.cylinder('forged',iron,x,-.44,z,.094,1.015,.094)
    b.tower('brass',brass,x,-.947,z,.237,.106,.237)
    b.tower('brass',brass,x,-.241,z,.14,.092,.14)
  }
  b.cylinder('forged',iron,-.5,-.036,0,1.623,.189,1.623)
  b.cylinder('brass',bronze,-.5,.116,0,1.566,.236,1.566)
  b.cylinder('brass',brass,-.5,.263,0,1.69,.077,1.69)
  b.cylinder('polished',f?0x277da9:midnight,-.5,.298,0,1.544,.016,1.544)
  b.primitive(coil)('brass',gilt,0,0,0,1,1,1)
  for(let i=0;i<ports.length;i++) {
    const [x,z]=ports[i],out=i===3
    b.primitive(pipes[i])('brass',out?gilt:brass,0,0,0,1,1,1)
    const path=pipes[i].parameters.path
    for(const t of [.35,.39,.7,.73]) {
      const p=path.getPointAt(t),d=path.getTangentAt(t)
      b.tower('brass',t===.35||t===.7?bronze:gilt,p.x,p.y,p.z,.167,.07,.167,half,0,Math.atan2(-d.z,d.x))
    }
    b.cylinder('brass',bronze,x,-.297,z,.187,.076,.187)
    b.cylinder('brass',gilt,x,-.337,z,.226,.041,.226)
    b.cylinder('iron',midnight,x,-.36,z,.137,.013,.137)
    if(!out) {
      b.cylinder('brass',brass,x,-.431,z,.037,.136,.037)
      b.cylinder('brass',bronze,x,-.402,z,.065,.024,.065)
    }
    b.tower('forged',iron,x,-.981,z,.631,.037,.631)
    b.ring('brass',out?0xaaccee:gilt,x,-.961,z,.54,.54,.164,0,half)
    b.ring('brass',brass,x,-.963,z,.364,.364,.119,0,half)
  }
}

export function skaraProp(b,item) {
  const f=item.frame&31
  switch(item.shape) {
    case 177: still(b,f); break
    case 264: bentIron(b,f); break
    case 295: weddingRing(b,rowenaRing(item)); break
    case 307: burner(b,f===1); break
    case 340: potion(b,f,false,bottlePort(item)); break
    case 747: soulCage(b,f); break
    case 748: wellOfSouls(b,f===1); break
    case 752: musicBox(b,f===1); break
    case 754: potion(b,f,true,bottlePort(item)); break
    default: return false
  }
  return true
}
