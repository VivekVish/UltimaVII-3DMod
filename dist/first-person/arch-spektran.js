// Spektran's double-height court. Every ornament is attached to an
// existing chair, cabinet, floor or rail. The four sliding gates and
// access to the upper gallery retain their native clearances.
import * as T from './lib/three.module.min.js'
import {brokenColumn,palace,stairFace,tapestryArch} from './arch-spektran-palace.js'

const half=Math.PI/2,sides=[-1,1]
const heart=0x69362b,ebony=0x352228,teak=0x984e2a
const gold=0xf1bd5f,bronze=0xbb7930,ivory=0xffe0ac
const violet=0x712362,plum=0x411d40,lapis=0x21435b,teal=0x306464,onyx=0x25212e
const sandstone=0xc8af93,cream=0xe9cfab
const contour=(points,n=12)=>new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),n)

let finial,baluster
function carvedTip(b,x,y,z,size) {
  finial??=contour([[0,0],[.281,0],[.299,.133],[.137,.189],[.141,.312],
    [.309,.429],[.319,.544],[.244,.645],[.084,.804],[0,1]])
  b.primitive(finial)('brass',gold,x,y,z,size,size,size)
}

function rosette(b,x,y,z,r) {
  b.block('brass',bronze,x,y,z,r*.739,r*.739,.039,half/2)
  b.block('brass',gold,x,y,z,r*.735,r*.735,.042)
  b.foliage('polished',teal,x,y,z+.024,r*.749,.057,r*.749,0,half)
  b.foliage('brass',gold,x,y,z+.051,r*.319,.047,r*.319,0,half)
}

function throne(b,o) {
  // Shape 873 frame 18 is the gold-edged purple seat. It is movable,
  // so the carving, armrests and cushion follow its live tile.
  b.origin(o.x,o.z*.5,o.y)
  b.shade(0,0,0,1.472,1.563)
  b.box('wood',heart,0,.382,0,.901,.129,.898)
  b.beam('linen',violet,0,.466,.012,.849,.144,.824)
  b.block('brass',bronze,0,.381,0,.911,.031,.913)
  b.box('wood',heart,0,1.033,-.399,.837,1.381,.142)
  b.beam('linen',plum,0,1.044,-.311,.722,1.075,.154)
  b.panel('courtSilk',0xffffff,0,1.079,-.231,.627,.927,1)
  // Carved ogee crest with an inset eight-pointed flower.
  for(const [colour,d,y,z] of [[heart,.667,1.645,-.394],[bronze,.567,1.647,-.353],
    [ebony,.491,1.647,-.316]]){
    b.block(colour===bronze?'brass':'wood',colour,0,y,z,d,d,.116,half/2)
  }
  rosette(b,0,1.709,-.232,.388)
  for(const s of sides){
    const x=s*.397
    b.box('wood',ebony,x,.545,-.394,.114,1.089,.143)
    b.cylinder('wood',teak,x,1.213,-.394,.104,1.079,.104)
    b.box('wood',heart,x,.808,.009,.127,.094,.806)
    b.beam('linen',violet,x,.871,.018,.133,.073,.657)
    b.cylinder('wood',ebony,x,.401,.375,.108,.802,.108)
    carvedTip(b,x,1.673,-.394,.254)
    if(!b.near)continue
    for(const z of [-.394,.375]){
      b.ball('wood',teak,x,.164,z,.156,.173,.153)
      for(const y of [.056,.29,.691])
        b.cylinder('brass',gold,x,y,z,.142,.036,.142)
    }
    b.cylinder('brass',gold,x,.65,.365,.082,.359,.082)
    b.cylinder('brass',bronze,x,.64,-.059,.043,.389,.043)
    for(const y of [.903,1.396,1.563,1.657])
      b.cylinder('brass',gold,x,y,-.394,.138,.043,.138)
    b.block('brass',gold,s*.337,1.047,-.229,.024,1.008,.021)
    b.block('brass',gold,0,1.071+s*.472,-.212,.709,.028,.027)
    b.ring('brass',gold,x,.776,.415,.12,.135,.116)
  }
}

// A single coffer with a fitted top and three inset gilt drawer pulls.
// The lid meets lift two exactly so a placed object has solid support.
function nightstand(b) {
  b.shade(0,0,0,1.48,1.478)
  b.box('wood',heart,0,.495,0,.848,.856,.85)
  b.box('wood',teak,0,.952,0,.986,.096,.989)
  b.box('wood',ebony,0,.091,0,.971,.126,.958)
  for(const y of [.143,.878])b.block('brass',bronze,0,y,0,.953,.039,.935)
  for(const s of sides){
    b.box('wood',ebony,s*.418,.51,0,.069,.799,.919)
    b.block('brass',bronze,s*.421,.51,.461,.017,.76,.019)
    b.block('wood',teak,s*.456,.514,0,.014,.434,.434,0,half/2)
    b.block('brass',bronze,s*.465,.514,0,.017,.295,.295,0,half/2)
    b.block('wood',ebony,s*.476,.514,0,.015,.226,.226,0,half/2)
    b.box('wood',heart,s*.39,.035,s*.388,.127,.07,.132)
    b.box('wood',heart,s*.39,.035,-s*.388,.127,.07,.132)
  }
  for(const y of [.278,.509,.742]){
    b.box('wood',teak,0,y,.433,.731,.211,.072)
    b.block('wood',heart,0,y,.472,.657,.149,.019)
    b.block('brass',gold,0,y,.485,.112,.112,.017,half/2)
    b.ring('brass',gold,0,y-.032,.492,.101,.124,.084)
    if(b.near)for(const s of sides)b.ball('brass',gold,s*.279,y,.481,.041,.044,.016)
  }
}

function carpet(b) {
  // The source floor has a 6-tile black field between two 1-tile gold
  // selvedges. It narrows at the north gate and stops four tiles shy of
  // the entrance. Tile 18:27 shares its stock material with grey paving.
  b.origin(1831.5,0,2559)
  for(const s of sides){
    b.panel('courtRug',0xffffff,0,.017,s*4,8,8,1,0,-half)
    b.panel('linen',onyx,0,.016,s*8.245,8,.514,1,0,-half)
    for(const offset of [7.965,8.041,8.377,8.464]){
      b.panel('linen',offset>8.4?ivory:gold,0,.019,s*offset,7.953,.052,1,0,-half)
    }
    if(!b.near)continue
    for(let j=0;j<32;j++){
      const x=(j-15.5)*.244
      b.panel('linen',bronze,x,.022,s*8.203,.169,.169,1,0,-half,half/2)
      b.panel('linen',gold,x,.024,s*8.203,.108,.108,1,0,-half)
    }
  }
  b.panel('linen',onyx,0,.019,-8.508,4,1.02,1,0,-half)
  for(const s of sides){
    b.panel('linen',bronze,s*1.813,.021,-8.489,.381,1.033,1,0,-half)
    b.panel('linen',ivory,s*1.568,.021,-8.489,.051,1.032,1,0,-half)
    if(b.near)for(let j=0;j<86;j++){
      b.panel('linen',j%2?bronze:gold,(j-42.5)*.092,.011,8.554,.058,.14+.057*Math.cos(j*2.6),1,0,-half)
    }
  }
}

function galleryRail(b,post) {
  if(post){
    b.box('plaster',sandstone,0,.498,0,.285,.997,.283)
    b.box('plaster',cream,0,.903,0,.376,.104,.373)
    b.tower('brass',bronze,0,.979,0,.269,.059,.269)
    carvedTip(b,0,.971,0,.239)
    return
  }
  b.block('plaster',sandstone,0,.069,0,4.873,.138,.236)
  b.box('plaster',cream,0,.893,0,4.881,.158,.255)
  b.block('brass',bronze,0,.825,0,4.877,.034,.266)
  if(!b.near)return b.block('forged',onyx,0,.469,0,4.62,.697,.047)
  baluster??=contour([[.107,0],[.107,.068],[.07,.09],[.032,.194],[.029,.398],[.061,.5],
    [.029,.611],[.032,.811],[.07,.92],[.107,.946],[.107,1]],8)
  for(let i=-6;i<=6;i++){
    const x=i*.365
    b.primitive(baluster)('plaster',i%2?cream:sandstone,x,.136,0,.885,.691,.885)
    b.block('brass',bronze,x,.484,0,.091,.091,.101,half/2)
  }
}

// Stone balustrade and carved fascia across the upper floor, anchored
// above the two stair flights. No pier or rail crosses the treads.
function balcony(b) {
  b.origin(1831.5,0,2555)
  b.box('plaster',sandstone,0,2.742,.489,8.974,.461,.263)
  b.block('polished',lapis,0,2.738,.638,8.923,.339,.065)
  for(const y of [2.536,2.942])b.box('brass',bronze,0,y,.631,8.944,.066,.123)
  if(!b.near)return
  for(let i=-10;i<=10;i++){
    const x=i*.418
    rosette(b,x,2.744,.675,.233)
    b.triangle('brass',bronze,x,2.513,.63,.197,.126,1,Math.PI)
    b.ball('brass',gold,x,2.409,.621,.047,.069,.043)
  }
}

let fringe,roofCloth,cord
const radius=3.08,hem=3.236
const step=Math.PI/4,edge=2*radius*Math.sin(step/2),inset=radius*Math.cos(step/2)

// One scallop along each edge of the suspended canopy. Its lining and
// brocade use the same folds, so the gilt hem stays attached at any angle.
function valance() {
  const g=new T.PlaneGeometry(1,1,48,6)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),t=.5-p.getY(i),arc=Math.cos(Math.PI*x)
    p.setXYZ(i,x,-t*(.326+.344*arc+.058*Math.cos(x*10*Math.PI)),
      t*(.084*arc+.055*Math.sin(x*38)))
  }
  g.computeVertexNormals()
  return g
}

function tassel(b,x,y,z,size){
  cord??=contour([[0,-1],[.19,-.999],[.116,-.611],[.138,-.532],
    [.084,-.467],[.145,-.37],[.148,-.29],[.071,-.212],[.053,0],[0,0]],8)
  b.primitive(cord)('linen',gold,x,y,z,size,size,size)
}

function hangingLamp(b,x,z,lights) {
  const y=2.612
  b.cylinder('brass',bronze,x,(y+5.52)/2,z,.026,5.52-y,.026)
  for(const h of [3.398,3.663,5.366]){
    b.ball('brass',gold,x,h,z,.098,.155,.098)
    b.cylinder('brass',bronze,x,h,z,.143,.039,.143)
  }
  b.cone('brass',bronze,x,y+.402,z,.613,.34,.613)
  b.cone('brass',bronze,x,y-.351,z,.532,.238,.532,Math.PI)
  b.tower('glass',0xffbf6f,x,y,z,.381,.483,.381)
  for(const t of sides){
    b.tower('brass',gold,x,y+t*.222,z,.559,.054,.559)
    b.panel('aura',0xffffff,x,y,z+t*.196,1.684,1.684,1,0,0,t<0?Math.PI:0)
  }
  for(let i=0;i<8;i++){
    const a=step*i
    b.block('brass',bronze,x+.193*Math.sin(a),y,z+.193*Math.cos(a),.024,.434,.04,0,0,a)
  }
  tassel(b,x,y-.456,z,.179)
  lights.push(b.point(x,y,z))
}

function canopy(b,lights) {
  b.origin(1832,0,2562)
  b.shade(0,.004,0,6.52,6.73)
  if(!roofCloth){
    roofCloth=new T.LatheGeometry([[radius,hem],[radius-.155,hem+.089],
      [2.322,hem+.251],[1.681,hem+.425],[.893,hem+.738],[.354,hem+1.057],[.115,hem+1.317],
      [0,hem+1.344]].map(p=>new T.Vector2(...p)),8,step*.5)
    // Project the medallion from directly below. A lathe's default UVs
    // would wind the rosette into a point at the crown.
    const {position,uv}=roofCloth.attributes
    for(let i=0;i<position.count;i++)uv.setXY(i,.5+position.getX(i)/(2*radius),.5+position.getZ(i)/(2*radius))
  }
  b.primitive(roofCloth)('courtSilk',0xffffff,0,0,0,1,1,1)
  b.cylinder('brass',bronze,0,4.961,0,.07,1.033,.07)
  carvedTip(b,0,4.476,0,.502)
  b.tower('wood',ebony,0,5.401,0,.731,.123,.731)
  b.tower('brass',bronze,0,5.318,0,.505,.077,.505)
  if(!b.near)return
  fringe??=valance()
  const curtain=b.primitive(fringe)
  for(let i=0;i<8;i++){
    const a=i*step,x=inset*Math.sin(a),z=inset*Math.cos(a)
    b.block('wood',ebony,x,hem,z,edge+.068,.136,.122,0,0,a)
    b.block('brass',gold,x,hem+.018,z,edge+.075,.049,.143,0,0,a)
    curtain('courtSilk',0xffffff,x,hem-.046,z,edge,1,1,0,0,a)
    const r=a+step*.5,s=Math.sin(r),c=Math.cos(r)
    b.cylinder('brass',bronze,radius*s,4.372,radius*c,.034,2.312,.034)
    b.ball('brass',gold,radius*s,hem,radius*c,.191,.19,.191)
    b.ball('brass',bronze,radius*s,5.364,radius*c,.257,.155,.257)
    tassel(b,radius*s,hem-.083,radius*c,.643)
    for(const t of [-.357,0,.357]){
      const arc=Math.cos(Math.PI*t),r=inset+.084*arc+.055*Math.sin(t*38)
      const h=hem-.355-.344*arc-.058*Math.cos(t*10*Math.PI)
      tassel(b,r*Math.sin(a)+edge*t*Math.cos(a),h,r*Math.cos(a)-edge*t*Math.sin(a),.218)
    }
  }
  for(const s of sides)hangingLamp(b,s*3.489,-.677,lights)
}

function riser(b,o) {
  const y=o.h*.5-.25
  stairFace(b,o)
  // Only face the vertical part of each existing step, below the nosing.
  b.block('polished',teal,0,y,.5,2.867,.328,.011)
  for(const s of sides)b.block('brass',bronze,0,y+s*.132,.507,2.824,.021,.004)
  if(b.near)for(let i=-4;i<=4;i++){
    const x=i*.302
    b.block('polished',lapis,x,y,.509,.175,.175,.008,half/2)
    b.block('brass',gold,x,y,.515,.081,.081,.006,half/2)
  }
}

function wallBay(b,o) {
  const west=o.x===1823
  b.origin(o.x,0,o.y-1.5,west?half:-half)
  b.block('plaster',sandstone,0,1.243,.387,3.995,2.485,.125)
  b.box('plaster',cream,0,.179,.426,4,.339,.366)
  b.box('plaster',cream,0,2.376,.459,4,.246,.332)
  b.block('polished',lapis,0,.479,.484,3.937,.263,.132)
  b.panel('courtSilk',0xffffff,0,1.399,.49,1.459,1.473,1)
  if(b.near)tapestryArch(b)
  for(const h of [.349,.606,2.277])b.block('brass',bronze,0,h,.547,4,.036,.033)
  for(const s of sides){
    b.block('wood',ebony,s*.786,1.399,.468,.111,1.521,.166)
    b.block('brass',gold,s*.786,1.399,.557,.027,1.501,.02)
    b.box('plaster',cream,s*1.647,1.391,.493,.264,1.851,.254)
    b.block('brass',bronze,s*1.647,1.393,.628,.042,1.619,.018)
    if(!b.near)continue
    for(const y of [.774,2.058])b.block('brass',bronze,s*1.647,y,.521,.313,.089,.281)
    for(let j=-2;j<=2;j++)rosette(b,s*1.178,1.434+j*.291,.46,.206)
  }
}

// The markers are all original fixed architectural records. The chair and
// cabinet remain separate selectable objects even after the chair is moved.
export function spektranProp(b,o) {
  const {x,y,z,shape,frame}=o
  if(shape===544&&x>=1822&&x<=1841&&y>=2535&&y<=2546){
    brokenColumn(b,o)
    return true
  }
  if(x<1812||x>1851||y<2544||y>2571)return false
  if(shape===873&&frame===18){throne(b,o);return true}
  if(shape===406&&frame===1&&x===1830&&y===2562&&z===0){nightstand(b);return true}
  if(z===6&&((y===2555&&x>=1823&&x<=1840)||
    ((x===1823||x===1840)&&y>=2555&&y<=2570))){
    if((shape===420&&frame===11)||((shape===421||shape===422)&&frame===3)){
      galleryRail(b,shape===420)
      return true
    }
  }
  if(shape>=426&&shape<=430&&frame===1&&z===0&&(x===1826||x===1839)&&y>=2556&&y<=2560){
    riser(b,o)
  }
  if(shape===348&&z===0&&(x===1823||x===1840)&&y===2563){
    wallBay(b,o)
    // Preserve the original wall on the back, facing the service rooms.
    b.origin(x,0,y-1.5,-half)
  }
  return false
}

export function courtInterior(b,objects,lights) {
  palace(b,objects,lights)
  if(!objects.some(o=>o.shape===962&&o.x===1831&&o.y===2563&&o.z===11))return
  carpet(b)
  canopy(b,lights)
  if(objects.some(o=>o.shape===368&&o.frame===16&&o.x===1831&&o.y===2555&&o.z===5))balcony(b)
}
