// Zorn's shop. The firepit, sword blank, bellows and quench water all move
// independently of the building. Anchor its fittings to the masonry and
// roof survey so a change in the smith's routine never removes them.
import {CatmullRomCurve3,ExtrudeGeometry,LatheGeometry,Path,RingGeometry,Shape,
  TubeGeometry,Vector2,Vector3} from './lib/three.module.min.js'

const {PI,sin,cos}=Math,half=PI/2,tau=PI*2,sides=[-1,1]
const soot=0x282125,iron=0x48444a,steel=0x8f908d,edge=0xc0bba6,slate=0x616474
const oak=0x8c5935,walnut=0x5b3525,bronze=0xaf6838,copper=0x894632,gold=0xeeb164
const turn=points=>new LatheGeometry(points.map(p=>new Vector2(...p)),48)
const tube=(points,r,n=12)=>new TubeGeometry(new CatmullRomCurve3(points.map(p=>new Vector3(...p))),n,r,6)
const relief=points=>new ExtrudeGeometry(new Shape(points.map(p=>new Vector2(...p))),
  {depth:.031,bevelThickness:.009,bevelSize:.008,bevelSegments:1})

// A hollow spun hood with an underturned lip. The dark interior of the
// throat is open to the sparks. Four short chains take the weight from
// the two beams on either side of the fire.
let hood,flange,rib,link,paver
function smokeHood(b){
  hood??=turn([[1.33,2.16],[1.33,2.28],[1.19,2.32],[.96,2.406],[.72,2.55],
    [.545,2.72],[.48,2.86],[.48,3.08],[.438,3.08],[.438,2.844],[.51,2.695],
    [.69,2.521],[.94,2.374],[1.174,2.285],[1.282,2.251],[1.282,2.16],[1.33,2.16]])
  flange??=turn([[1.274,2.21],[1.273,2.122],[1.332,2.122],[1.352,2.141],
    [1.352,2.166],[1.342,2.176],[1.341,2.204],[1.274,2.21]])
  b.primitive(hood)('forged',0x675453,0,0,0,1,1,1)
  b.primitive(flange)('brass',bronze,0,0,0,1,1,1)
  b.cylinder('iron',soot,0,2.933,0,.91,.072,.91)
  b.cylinder('forged',iron,0,2.813,0,1.082,.089,1.082)
  b.shade(0,0,0,7.1,7.1)
  if(!b.near)return
  rib??=tube([[0,2.176,1.321],[0,2.28,1.325],[0,2.324,1.19],[0,2.41,.96],
    [0,2.555,.72],[0,2.72,.55],[0,2.816,.492]],.027,9)
  link??=turnLink()
  for(let j=0;j<12;j++) {
    const a=tau*j/12
    b.primitive(rib)('brass',j%3?bronze:gold,0,0,0,1,1,1,0,0,a)
    for(const r of [a+.128,a+.387]){
      b.tower('brass',gold,1.334*sin(r),2.24,1.334*cos(r),.042,.031,.042,0,half,r)
    }
  }
  for(const t of sides){
    const z=t*.919
    b.box('wood',walnut,0,2.902,z,4.16,.162,.192)
    for(const s of sides){
      const x=s*.919
      b.block('forged',iron,x,2.88,z,.244,.156,.245)
      b.block('forged',iron,x,2.316,z,.127,.171,.128,0,0,PI/4)
      for(let j=0;j<5;j++)b.primitive(link)('brass',j%2?steel:iron,x,2.385+j*.098,z,1,1,1,0,0,j*half+.27)
    }
  }
  // Individually cut refractory paving, set flush with the existing
  // floor. Scatter broken coal and scale next to the edge of the pit.
  paver??=new RingGeometry(1.854,2.486,3,1,0,tau/22-.008)
  for(let i=0;i<22;i++){
    b.primitive(paver)('plaster',[0x876858,0x715955,0x62524d,0x81604e][i%4],
      0,.011,0,1,1,1,0,-half,i*tau/22)
  }
  for(let j=0;j<61;j++){
    const a=j*2.399,r=1.973+.62*sin(j*3.63)**4,d=.026+.079*cos(j*8.2)**4
    b.rock('iron',j%6?soot:copper,r*sin(a),.019,r*cos(a),d,.019+d*.29,d*.71,0,0,a)
  }
}

function turnLink(){
  const loop=new CatmullRomCurve3(Array.from({length:8},(_,i)=>
    new Vector3(.037*sin(i*PI/4),.069*cos(i*PI/4),0)),true)
  return new TubeGeometry(loop,10,.012,5,true)
}

function flue(b,chimneys){
  // Run through the ridge, inside the roof cavity above the smoke hood.
  b.box('masonry',0x947464,0,5.901,0,1.359,5.814,1.232)
  b.box('stone',0x85746b,0,8.68,0,1.54,.176,1.398)
  b.box('plaster',0x8f7966,0,8.861,0,1.69,.194,1.487)
  b.block('forged',iron,0,8.335,0,1.41,.1,1.274)
  for(const s of sides){
    b.cylinder('plaster',0x834530,s*.355,9.206,0,.526,.613,.526)
    b.cylinder('forged',iron,s*.355,9.433,0,.603,.143,.603)
    b.cylinder('iron',0x180f0e,s*.355,9.52,0,.424,.015,.424)
    if(b.near)for(const t of sides){
      b.block('forged',iron,s*.62,8.299,t*.601,.174,.589,.103)
      b.tower('brass',bronze,s*.62,8.335,t*.66,.064,.041,.064,0,half)
    }
  }
  chimneys.push(b.point(0,9.543,0))
}

// Raised, openwork trade mark in the masonry bay beside the door. The
// silhouette of the smith's own anvil is visible from across the street.
let anvil,hammer,scroll
function tradeMark(b){
  anvil??=relief([[-.66,-.043],[-.355,-.043],[-.355,-.012],[.581,-.012],
    [.581,-.116],[.423,-.136],[.223,-.221],[.161,-.334],[.197,-.429],
    [.357,-.473],[.368,-.536],[-.337,-.536],[-.321,-.473],[-.21,-.427],
    [-.17,-.324],[-.222,-.231],[-.456,-.178],[-.568,-.123]])
  hammer??=relief([[-.346,-.064],[-.214,-.121],[-.113,-.128],[-.054,-.092],
    [.114,-.092],[.302,-.14],[.302,.14],[.114,.092],[-.068,.092],
    [-.205,.081],[-.345,.005]])
  const y=1.335
  b.tower('forged',iron,0,y,.489,1.699,.122,1.699,0,half,0)
  b.tower('brass',bronze,0,y,.551,1.603,.047,1.603,0,half)
  b.tower('wood',0x682d25,0,y,.594,1.533,.064,1.533,0,half)
  b.tower('iron',0x322c32,0,y,.631,1.382,.024,1.382,0,half)
  b.primitive(anvil)('brass',gold,0,y,.66,1,1,1)
  b.block('brass',gold,.027,y+.441,.659,.082,.645,.035,-1.267)
  b.primitive(hammer)('brass',gold,-.253,y+.354,.678,.842,.881,1,-1.267)
  if(!b.near)return
  b.block('brass',edge,.112,y-.034,.705,.921,.029,.029)
  for(let j=-2;j<=2;j++){
    const a=1.027+j*.361
    b.triangle('brass',gold,-.294-.053*sin(a),y+.06+.053*cos(a),.666,
      .046,j%2?.106:.157,1,a)
  }
  for(let j=0;j<8;j++){
    const a=tau*j/8
    b.tower('brass',gold,.744*sin(a),y+.744*cos(a),.626,.054,.049,.054,0,half)
  }
}

function sconce(b,lights,lantern,x){
  b.box('wood',walnut,x,1.861,.485,.186,.787,.198)
  b.block('forged',iron,x,2.235,.798,.066,.079,.754)
  b.block('forged',iron,x,2.117,.732,.044,.048,.558,0,-.557)
  lantern(b,x,1.814,1.109)
  lights.push(b.point(x,1.811,1.236))
}

// The original ironbound leaf pivots at the east jamb. Keep the entire
// awning above that sweep and leave its lantern and ivy in place.
function threshold(b,lights,lantern){
  b.block('plaster',0x84726b,0,.004,0,3.907,.039,1.756)
  for(const s of sides)b.block('forged',iron,0,.029,s*.779,3.913,.026,.096)
  b.block('boards',walnut,0,2.665,1.066,5.682,.131,1.824,0,.23)
  b.block('forged',copper,0,2.752,1.084,5.772,.085,1.869,0,.23)
  b.box('wood',oak,0,2.424,1.922,5.796,.163,.173)
  b.block('brass',bronze,0,2.473,2.014,5.808,.058,.042)
  if(!b.near)return
  scroll??=tube([[0,2.003,.586],[0,2.087,.76],[0,2.15,1.248],
    [0,2.357,1.66],[0,2.383,1.377],[0,2.301,1.251],[0,2.211,1.319]],.026,18)
  for(const s of sides){
    const x=s*2.724
    b.box('wood',walnut,x,1.862,.516,.178,1.22,.244)
    b.block('wood',oak,x,2.504,1.173,.152,.166,1.67,0,.222)
    b.block('forged',iron,x,2.226,1.157,.076,.054,1.405,0,-.302)
    b.primitive(scroll)('forged',iron,x,0,0,1,1,1)
    for(const h of [1.379,2.024,2.343]){
      b.block('forged',iron,x,h,.575,.22,.088,.207)
      b.tower('brass',bronze,x,h,.68,.051,.035,.051,0,half)
    }
  }
  for(let j=-6;j<=6;j++){
    b.block('brass',bronze,j*.471,2.782,1.106,.053,.069,1.866,0,.23)
    b.tower('brass',gold,j*.471,2.387,2.016,.05,.029,.05,0,half)
  }
  // The right lamp is already carried by the ordinary street entrance.
  sconce(b,lights,lantern,-2.243)
}

// A pair of round jaws, the flattened reins and their peened pivot.
// Hang each set at the neck so its handles splay under the peg rail.
let jaw
function tongs(b,x,length){
  jaw??=tube([[.018,0,0],[.071,.081,0],[.08,.148,0],[.032,.207,0]],.019,8)
  for(const s of sides){
    b.primitive(jaw)('brass',steel,x,1.552,.648,1,1,1,0,0,s===1?0:PI)
    b.block('forged',steel,x+s*.057,1.566-length*.5,.648,.04,length,.044,s*.119)
    b.block('brass',edge,x+s*.028,1.762,.648,.054,.038,.07)
    b.tower('brass',iron,x+s*.094,1.596-length,.648,.053,.107,.058,s*.119)
  }
  b.tower('brass',iron,x,1.559,.647,.114,.077,.114,0,half)
  b.tower('brass',bronze,x,1.559,.69,.068,.029,.068,0,half)
}

function mallet(b,x,length,width){
  b.tower('wood',oak,x,1.75-length*.5,.657,.063,length,.086)
  b.box('forged',slate,x,1.663,.656,width,.161,.157)
  for(const s of sides){
    b.tower('brass',steel,x+s*width*.476,1.663,.656,.166,.047,.166,half)
    b.tower('brass',edge,x+s*width*.54,1.663,.656,.139,.021,.139,half)
    b.tower('brass',bronze,x,1.516+s*.043,.657,.082,.033,.107)
  }
  b.tower('wood',walnut,x,1.824-length,.657,.088,.156,.096)
}

function pegboard(b,farrier){
  b.box('wood',walnut,0,1.574,.46,3.774,.208,.114)
  b.block('forged',iron,0,1.607,.561,3.788,.049,.081)
  for(const s of sides){
    b.box('wood',oak,s*1.786,1.568,.513,.147,1.477,.187)
    for(const y of [1.05,1.562,2.085]){
      b.block('forged',iron,s*1.786,y,.525,.177,.103,.217)
      b.tower('brass',bronze,s*1.786,y,.643,.067,.042,.067,0,half)
    }
  }
  if(!b.near)return
  if(farrier){
    // A succession of graduated bending forms, bolted to the rail.
    for(let j=0;j<4;j++){
      const x=-1.193+j*.796,r=.218+j*.035
      b.tower('wood',walnut,x,1.474,.617,r*1.87,.117,r*2,0,half)
      b.tower('brass',j%2?bronze:steel,x,1.474,.685,r*1.614,.043,r*1.74,0,half)
      b.tower('forged',iron,x,1.474,.716,r*1.452,.038,r*1.553,0,half)
      b.block('brass',bronze,x,1.474,.757,.105,r*1.134,.062)
      for(const s of sides)b.tower('brass',edge,x,1.474+s*r*.363,.795,.042,.024,.042,0,half)
    }
    return
  }
  // Short angled pins retain the heads when a hammer is lifted out.
  for(const [x,length,width] of [[-1.344,.944,.401],[-.799,.781,.324],[-.315,.684,.262],
    [.27,.745,0],[.722,.626,0],[1.139,.838,0]]){
    if(width)mallet(b,x,length,width)
    else tongs(b,x,length)
    for(const s of sides)b.tower('brass',iron,x+.083*s,1.577,.668,.046,.269,.046,0,half-.151)
  }
}

// Long graded iron stock and brass rod, retained against the wall above
// the horseshoe bench. Leave the loose shoes and the bag on its top.
function ironStock(b){
  for(const s of sides){
    b.box('wood',walnut,1.383*s,1.545,.466,.152,1.448,.172)
    for(let i=0;i<3;i++){
      const x=1.383*s,y=1.138+i*.367
      b.block('forged',iron,x,y,.698,.081,.076,.533)
      b.block('forged',steel,x,y+.099,.919,.082,.241,.08,0,.079)
      b.block('forged',iron,x,y-.101,.687,.049,.045,.384,0,-.533)
      if(b.near)b.tower('brass',bronze,x,y+.146,.964,.042,.029,.042,0,half)
    }
  }
  for(let i=0;i<3;i++)for(let j=0;j<(b.near?5:1);j++){
    const x=.123*sin(j*7+i*3),y=1.232+i*.367+(j>2?.087:0),z=.619+.102*(j%3)+(j>2?.045:0)
    const d=.109-i*.011
    const draw=i===0?b.block:b.tower
    draw('brass',[iron,steel,bronze][i],x,y,z,d,3.477+.37*cos(i*4.18+j*3.6),d,half)
  }
}

// The third loose horseshoe is *outside* the 971 table footprint, one
// tile to its south at table height. Suspend it on the apron in that same
// tile. The hook belongs to the table and stays when the shoe is taken.
function apron(b){
  b.box('wood',walnut,0,.803,.383,2.824,.168,.126)
  b.block('forged',iron,0,.944,.434,2.838,.092,.044)
  for(const x of [-1.309,-.814,0,.814,1.309])b.tower('brass',bronze,x,.94,.46,.056,.032,.056,0,half)
  b.block('forged',iron,1,1.009,.454,.093,.383,.077)
  b.tower('brass',steel,1,1.131,.541,.054,.203,.054,0,half)
  b.tower('brass',bronze,1,1.131,.646,.085,.037,.085,0,half)
}

let shoe
function horseshoe(b,o){
  const hanging=o.y===470
  b.origin(o.x,o.z*.5,o.y,hanging?0:o.frame ? .454 : -.71)
  if(!b.near&&!hanging)return false
  if(!shoe){
    const outline=new Shape()
    outline.moveTo(-.196,-.197).lineTo(-.218,.01)
    outline.bezierCurveTo(-.218,.282,.218,.282,.218,.01)
    outline.lineTo(.196,-.197).lineTo(.132,-.197).lineTo(.144,.01)
    outline.bezierCurveTo(.144,.206,-.144,.206,-.144,.01)
    outline.lineTo(-.132,-.197).closePath()
    for(const s of sides)for(const [x,y] of [[.172,-.092],[.18,.007],[.153,.102]]){
      const hole=new Path()
      hole.absarc(x*s,y,.017,0,tau)
      outline.holes.push(hole)
    }
    shoe=new ExtrudeGeometry(outline,{depth:.034,bevelSize:.005,bevelThickness:.005,
      bevelSegments:1,curveSegments:4})
  }
  b.primitive(shoe)('brass',o.frame?steel:0x817369,0,.006,hanging?-.446:0,1,1,1,0,hanging?0:-half)
  if(!hanging)b.shade(0,0,0,.69,.65)
  return true
}

export function minocSmithy(b,o,lights,chimneys,lantern){
  const {x,y,z,shape:s}=o
  if(s===998&&(z===0&&y===465&&(x===1447||x===1448)||
    z===2&&(y===469&&(x===1442||x===1443)||y===470&&x===1443))){
    return horseshoe(b,o)
  }
  if(s===963&&x===1447&&y===471&&z===5){
    b.origin(1447.5,0,470.5)
    flue(b,chimneys)
    smokeHood(b)
  }
  if(z)return
  if(s===971&&x===1443&&y===469){
    b.origin(1442,0,469)
    apron(b)
  }
  if(s===425&&x===1445&&y===479){
    b.origin(1447.5,0,479)
    threshold(b,lights,lantern)
  }
  if(s===253&&x===1444&&y===479){
    b.origin(1443.55,0,478.943)
    tradeMark(b)
  }
  if(s===253&&y===464&&(x===1445||x===1454)){
    b.origin(x-1.5,0,y)
    pegboard(b,x===1445)
  }
  if(s===348&&x===1440&&y===469){
    b.origin(x,0,467.5,half)
    ironStock(b)
  }
  if(s===425&&y===464&&(x===1441||x===1455)){
    b.origin(x,0,y)
    sconce(b,lights,lantern,0)
  }
}
