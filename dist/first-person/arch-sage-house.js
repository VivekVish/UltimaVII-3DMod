// Alagner's house, northern New Magincia. All decoration belongs to
// existing solid masonry, furniture and ceiling tiles. In particular
// nothing here occupies the floor of the hall or moves with a door.
import {RingGeometry,Shape,ShapeGeometry,Vector2} from './lib/three.module.min.js'
import {ivy} from './arch-details.js'

const {PI,sin,cos}=Math,half=PI/2,sides=[-1,1]
const bronze=0x995731,gold=0xda9d44,leaf=0xf9d17e,pearl=0xffedc2,verdigris=0x2a6866
const walnut=0x5a3021,ebony=0x321e1b,iron=0x3c3032,stone=0xa89172,marble=0xdbc9a1
const navy=0x152746,azure=0x244467,ink=0x162439

// Thin, flat inlays keep their profiles even in a grazing view down a wall.
let circle,moon
function orbit(b,x,y,z,r,h=r,angle=0,tint=gold,pitch=0){
  circle??=new RingGeometry(.481,.5,48)
  b.primitive(circle)('brass',tint,x,y,z,2*r,2*h,1,angle,pitch)
}

function crescent(b,x,y,z,r,angle=0){
  if(!moon){
    const outline=new Shape()
    outline.absarc(0,0,1,PI/3,5*PI/3,false)
    outline.absarc(.34,0,Math.hypot(.16,sin(PI/3)),-Math.atan2(sin(PI/3),.16),Math.atan2(sin(PI/3),.16),true)
    moon=new ShapeGeometry(outline)
  }
  b.primitive(moon)('brass',pearl,x,y,z,r,r,1,angle)
}

function star(b,x,y,z,r,angle=0){
  for(let i=0;i<8;i++){
    const a=angle+i*PI/4
    b.triangle('brass',i%2?gold:leaf,x,y,z,r*.35,r*(i%2?.558:1),1,a)
  }
  b.ball('brass',pearl,x,y,z+.008,r*.325,r*.325,.049)
}

// A small pierced bronze lamp with a ribbed glass bowl. The upper cap
// fits the stone portico as well as the ceiling bosses inside the study.
function lamp(b,x,y,z,lights){
  b.ball('flame',0xffcf7c,x,y,z,.31,.368,.31)
  for(const s of sides){
    b.tower('forged',iron,x,y+s*.151,z,.267,.063,.267)
    b.tower('brass',gold,x,y+s*.116,z,.291,.023,.291)
  }
  for(let i=0;i<8;i++){
    const a=i*PI/4
    b.block('brass',bronze,x+.146*sin(a),y,z+.146*cos(a),.022,.246,.026,0,0,a)
    if(!(i%2))b.panel('aura',0xffffff,x+.1*sin(a),y,z+.1*cos(a),1.163,1.163,1,0,0,a)
  }
  b.cone('brass',bronze,x,y+.217,z,.39,.149,.39)
  b.ball('brass',gold,x,y-.204,z,.078,.126,.078)
  lights.push(b.point(x,y,z))
}

function pier(b,s,lights){
  const x=2.263*s
  b.box('masonry',stone,x,1.231,.499,.542,2.462,.318)
  b.box('plaster',marble,x,1.274,.696,.36,1.834,.189)
  for(const [y,h,width] of [[.119,.238,.644],[.298,.127,.55],[.389,.072,.467],
    [2.145,.145,.496],[2.274,.127,.584],[2.397,.123,.642]])
    b.box('plaster',marble,x,y,.623,width,h,width*.886)
  for(const dx of [-.13,0,.13])b.cylinder('plaster',marble,x+dx,1.242,.788,.112,1.651,.112)
  for(const y of [.453,2.061])b.block('brass',gold,x,y,.753,.41,.036,.257)
  b.block('forged',iron,x,2.104,.983,.075,.053,.467)
  b.tower('brass',bronze,x,2.048,1.174,.061,.154,.061)
  lamp(b,x,1.732,1.174,lights)
}

export function sagePortal(b,o,lights,signs){
  const store=o.x===2185&&o.y===1983
  if(o.shape!==270||o.z!==0||o.w!==4||!(store||o.x===2233&&o.y===1919))return false
  const cx=o.x-1.5
  b.origin(cx,0,o.y)
  for(const s of sides)pier(b,s,lights)
  b.box('plaster',marble,0,2.511,.613,5.283,.134,.844)
  b.block('brass',gold,0,2.456,1.028,5.233,.037,.031)
  if(store)return true
  // The name is carved into the lintel. Use the existing streamed
  // lettering, so it remains legible even with the distant mesh.
  b.box('wood',ebony,0,2.829,.591,5.069,.543,.601)
  b.block('polished',navy,0,2.802,.898,4.939,.44,.059)
  signs.push({text:'ALAGNER',cx,cy:2.809,cz:o.y+.816,width:3.043,height:.486})
  b.box('plaster',marble,0,3.106,.701,5.402,.141,.809)
  b.triangle('polished',navy,0,3.158,.906,5.201,1.044)
  for(const s of sides){
    crescent(b,1.991*s,2.804,.947,.151,s>0?PI:0)
    for(const [y,width,h,tint] of [[3.667,2.919,.164,marble],[3.573,2.84,.046,stone]])
      b.box('plaster',tint,s*1.314,y,.758,width,h,.698,-s*.364)
    if(b.near){
      for(const i of [0,1,2])star(b,s*(.773+i*.289),3.403,.936,.095-i*.013)
      for(const x of [1.613,2.348])b.block('brass',gold,x*s,2.797,.951,.06,.06,.026,PI/4)
      ivy(b,s*2.783,2.987,.587,s>0?1.883:1.061,o.y+s)
    }
  }
  star(b,0,3.551,.952,.342)
  orbit(b,0,3.551,.943,.21)
  orbit(b,0,3.551,.947,.279)
  return true
}

function colours(b,tint){
  // Fixed tapestries, placed against the wall so they don't billow
  // through the adjacent lanterns or across an opening.
  b.tower('brass',bronze,0,2.259,.618,.067,1.419,.067,half)
  b.block('linen',tint,0,1.561,.635,1.119,1.375,.032)
  b.triangle('linen',tint,0,.876,.643,1.119,.481,1,PI)
  for(const s of sides){
    b.block('forged',iron,s*.568,2.267,.473,.093,.114,.36)
    b.ball('brass',gold,s*.736,2.26,.623,.122,.122,.122)
    b.block('linen',gold,s*.483,1.575,.654,.038,1.303,.013)
    b.block('linen',gold,s*.249,.711,.657,.685,.037,.011,s*.711)
    b.block('linen',tint,s*.382,2.236,.649,.167,.134,.042)
    crescent(b,s*.271,1.897,.675,.133,s===1?PI:0)
  }
  star(b,0,1.388,.679,.466)
  orbit(b,0,1.388,.67,.31)
  if(b.near)for(const k of [-1,0,1])for(const y of [.866,2.102])
    b.block('brass',gold,k*.161,y,.681,.052,.052,.021,PI/4)
}

// Rolling wall chart of the sea between Buccaneer's Den and New Magincia.
// Simplified coastal surveys from the installed surface tiles. North is up.
// Keep this an old navigator's chart, with no quest or item coordinates.
const islands=[
  [[1632,1700],[1728,1708],[1864,1876],[1848,1948],[1792,2004],[1776,2004],[1784,1956],
    [1808,1932],[1712,1916],[1680,1964],[1696,1980],[1696,2004],[1664,2012],[1696,2028],
    [1680,2068],[1704,2092],[1736,2084],[1736,2108],[1680,2148],[1616,2148],[1568,2108],
    [1504,2100],[1480,2124],[1472,2100],[1440,2100],[1456,2060],[1432,2052],[1336,2076],
    [1336,2004],[1400,1812],[1440,1788],[1480,1804],[1536,1740],[1592,1740]],
  [[1864,2012],[1880,2004],[1880,2076],[1848,2124],[1760,2164],[1808,2132],[1768,2036],[1824,2036]],
  [[2216,1820],[2232,1812],[2272,1852],[2288,1900],[2272,2004],[2240,2028],[2272,2060],
    [2272,2116],[2248,2140],[2192,2116],[2192,2148],[2272,2204],[2272,2260],[2320,2332],
    [2280,2460],[2232,2444],[2224,2396],[2136,2364],[2152,2300],[2136,2276],[2096,2300],
    [2088,2332],[2056,2332],[2008,2268],[2016,2236],[1976,2220],[1976,2180],[2072,2076],
    [2072,2036],[2120,1956],[2200,1900]]
]
let coasts
function chart(b,signs){
  const u=x=>(x-1824)*.001789+.211,v=y=>(2072-y)*.001789+1.371
  const umber=0x854327
  b.block('wood',ebony,0,1.367,.453,3.437,1.878,.146)
  b.block('linen',0xe2bd85,0,1.366,.557,3.158,1.678,.07)
  for(const s of sides){
    b.tower('wood',walnut,0,1.366+.841*s,.591,.106,3.393,.106,half)
    b.tower('brass',gold,s*1.699,1.366+.841*s,.591,.163,.057,.163,half)
    b.tower('brass',gold,-s*1.699,1.366+.841*s,.591,.163,.057,.163,half)
    b.panel('iron',umber,1.469*s,1.365,.598,.013,1.591)
    b.panel('iron',umber,0,1.365+.773*s,.598,2.948,.013)
  }
  if(b.near){
    for(let i=-6;i<7;i++)b.panel('linen',0xbf9263,i*.214,1.364,.596,.004,1.543)
    for(let i=-3;i<4;i++)b.panel('linen',0xbf9263,0,1.364+i*.213,.596,2.93,.004)
  }
  coasts??=islands.map(path=>new ShapeGeometry(new Shape(path.map(([x,y])=>new Vector2(u(x),v(y))))))
  for(const [i,outline] of islands.entries()){
    b.primitive(coasts[i])('linen',i?0x908546:0x908859,0,0,.603,1,1)
    if(!b.near)continue
    for(const [j,[x,y]] of outline.entries()){
      const [tx,ty]=outline[(j+1)%outline.length],dx=u(tx)-u(x),dy=v(ty)-v(y)
      b.panel('iron',0x623921,u(x)+dx/2,v(y)+dy/2,.607,Math.hypot(dx,dy)+.008,.009,1,Math.atan2(dy,dx))
    }
  }
  orbit(b,-1.143,1.773,.61,.206,.206,0,umber)
  b.cylinder('iron',ink,-1.143,1.773,.615,.366,.009,.366,0,half)
  star(b,-1.143,1.773,.631,.29)
  for(const [x,y] of [[1618,1880],[2145,2220]]){
    b.panel('iron',umber,u(x),v(y),.612,.094,.07)
    for(const t of [-1,0,1])b.panel('iron',umber,u(x)+t*.037,v(y)+.037,.615,.021,.043)
  }
  // Cartouches over the ports. As with the exterior lintel these use
  // the main thread's lettering so type stays sharp on a slanted wall.
  for(const [text,x,y] of [['Buccaneer’s Den',-.21,1.83],['New Magincia',.805,1.003]]){
    const [cx,cy,cz]=b.point(x,y,.496)
    b.block('linen',ink,x,y,.615,.656,.118,.012)
    signs.push({text,cx,cy,cz,vertical:true,width:1.005,height:.192})
  }
  if(b.near)for(let i=0;i<11;i++)for(let j=0;j<4;j++){
    const x=-1.37+j*.112,y=.855+i*.056
    b.panel('iron',umber,x,y,.61,.062+.039*cos(i*13+j*31),.012)
  }
}

// Botanical plates near the stills. Each specimen has its own paper,
// bound edge, stem, opposite leaf pairs and ink annotations.
let petal
function herbarium(b){
  if(!petal){
    const path=new Shape()
    path.moveTo(-.5,0)
    path.bezierCurveTo(-.25,.578,.19,.514,.5,0)
    path.bezierCurveTo(.23,-.143,.106,-.674,-.5,0)
    petal=new ShapeGeometry(path,6)
  }
  const paint=b.primitive(petal)
  b.box('wood',walnut,0,1.321,.467,3.65,1.814,.153)
  b.block('linen',0x253d37,0,1.321,.544,3.463,1.643,.036)
  for(let i=-1;i<=1;i++){
    const x=i*1.093,tint=[0x975331,0x384e35,0x36564f][i+1]
    b.block('linen',0xe2c693,x,1.327,.577,.942,1.379,.018)
    for(const s of sides){
      b.ball('brass',gold,x+.401*s,1.948,.592,.043,.043,.027)
      b.panel('iron',bronze,x,1.327+.533*s,.593,.722,.013)
      b.panel('iron',bronze,x+.39*s,1.327,.593,.011,1.078)
    }
    b.panel('iron',tint,x,1.333,.603,.014,.867)
    for(let j=0;j<6;j++){
      const h=1.152+j*.099,r=.196+.066*sin(.73*j+1.916*i)
      for(const s of sides){
        const a=s*(.548+i*.204+.121*sin(j+i)),dx=s*r*cos(a)*.493
        paint('iron',tint,x+dx,h,.604,r,.073+i*.031,.012,a)
        if(b.near)b.panel('linen',0xaca364,x+dx,h,.612,r*.824,.005,1,a)
      }
    }
    if(!b.near)continue
    for(let j=0;j<6;j++){
      paint('iron',[0xa44027,0xac690b,0x633e6d][i+1],
        x+.041*sin(j*PI/3),1.757+.041*cos(j*PI/3),.614,.106,.074,.016,half-j*PI/3)
      for(let k=-1;k<=1;k++)
        b.panel('iron',0x664329,x+.125*k,.992-.029*j,.608,.081+.032*cos(16*i+4*j+k),.009)
    }
    b.ball('brass',gold,x,1.757,.619,.045,.045,.012)
  }
}

function edging(b,x,y){
  // Keep the centre of the parquet and all of the actor marks on it
  // untouched. Inlay only the outermost band of the original floor.
  function edge(yaw){
    b.origin(x-1.5,0,y-1.5,yaw)
    b.block('wood',ebony,0,.007,1.815,4,.005,.33)
    for(const s of sides)b.block('brass',bronze,0,.01,1.817+s*.129,4,.004,.021)
    if(b.near)for(let j=-3;j<=3;j++){
      b.block('wood',0xc1844e,.512*j,.01,1.817,.138,.003,.138,0,0,PI/4)
      b.block('brass',leaf,.512*j,.012,1.817,.056,.003,.056,0,0,PI/4)
    }
  }
  if(x===2228||x===2236)edge(x===2228?-half:half)
  if(y===1908||y===1916)edge(y===1908?PI:0)
  b.origin(x-1.5,0,y-1.5)
}

// The two moons and the ecliptic, engraved in a single panel. The
// decorative star field is deterministic across chunk boundaries.
function sky(b){
  b.box('wood',ebony,0,1.342,.481,3.639,1.873,.154)
  b.block('linen',navy,0,1.342,.56,3.435,1.691,.023)
  for(const s of sides){
    b.block('brass',gold,s*1.639,1.342,.582,.016,1.529,.013)
    b.block('brass',gold,0,1.342+s*.767,.582,3.29,.016,.013)
    crescent(b,s*1.178,1.335,.602,.206,s>0?PI:0)
    orbit(b,s*1.178,1.335,.599,.289,.289,0,bronze)
    for(const t of sides)star(b,1.456*s,1.341+t*.576,.614,.123)
  }
  if(b.near)for(let i=0;i<141;i++){
    const x=1.576*sin(i*1.3846),y=.7*sin(4.45*i)
    const r=.01+.02*cos(i*4.8)**2
    b.panel('brass',i%5?pearl:gold,x,1.342+y,.581,r,r,1,PI/4)
  }
  for(let i=0;i<4;i++){
    const a=i*1.38,r=.661-i*.082
    orbit(b,0,1.342,.6+.005*i,r,i<2?r:.245,a,i===0?gold:leaf)
    b.ball('brass',i%2?pearl:gold,r*cos(a),1.342+r*sin(a),.632,.086,.086,.086)
  }
  star(b,0,1.342,.626,.315,.031)
}

// Shelves and books are separate Exult objects. Complete the bookcase
// behind the lower shelf, leaving both tops and all book targets exposed.
function press(b){
  b.block('boards',walnut,0,.765,-.52,4.94,2.433,.12)
  b.block('wood',ebony,0,-.25,0,4.952,.488,.911)
  for(const s of sides){
    b.box('wood',walnut,2.438*s,.72,.012,.114,2.424,.945)
    b.block('brass',gold,2.438*s,.773,.498,.023,2.281,.021)
    b.block('wood',0x8e512b,0,-.261+.192*s,.469,4.88,.062,.069)
  }
  if(b.near)for(let i=-2;i<=2;i++){
    const x=i*.958
    b.box('wood',walnut,x,-.256,.476,.915,.293,.086)
    b.block('wood',0x956139,x,-.256,.525,.812,.205,.024)
    b.block('brass',gold,x,-.256,.54,.118,.118,.027,PI/4)
    b.ring('brass',bronze,x,-.308,.574,.118,.134,.145)
  }
}

function bench(b){
  // A replaceable green work surface lies flush with the planks. The
  // manuscript and flasks above it still rest on the same two lifts.
  b.block('linen',0x244e48,0,.995,0,3.463,.018,1.526)
  for(const s of sides){
    b.block('brass',gold,s*1.665,1.005,0,.012,.004,1.412)
    b.block('brass',gold,0,1.005,s*.704,3.335,.004,.012)
    b.box('wood',walnut,0,.763,.79*s,3.548,.204,.146)
    b.block('brass',bronze,0,.677,.863*s,3.561,.035,.016)
    for(const t of sides){
      b.block('brass',gold,s*1.584,1.006,t*.626,.094,.004,.094,0,0,PI/4)
      if(b.near)b.block('wood',walnut,s*1.563,.591,t*.788,.389,.122,.103,-s*.648)
    }
  }
}

function dial(b){
  // A fine brass inlay in the dark slab beneath the native crystal.
  for(const r of [1.833,1.765,1.182,.968,.346])
    orbit(b,0,1.003,0,r,r,0,r>1.8?bronze:gold,-half)
  for(let i=0;i<16;i++){
    const a=i*PI/8
    b.triangle('brass',i%2?bronze:leaf,0,1.004,0,.253,i%2?.751:1.456,1,a,-half)
  }
  if(b.near)for(let i=0;i<96;i++){
    const a=i*PI/48
    b.block('brass',gold,1.648*sin(a),1.003,1.648*cos(a),i%4?.012:.029,.005,i%4?.067:.14,0,0,a)
  }
}

function sconce(b,dx,lights){
  b.box('wood',walnut,dx,1.889,.574,.231,.638,.247)
  b.block('forged',iron,dx,2.108,.786,.062,.058,.707)
  b.tower('brass',gold,dx,2.033,1.072,.049,.161,.049)
  lamp(b,dx,1.682,1.072,lights)
}

// The U7 ground floor is capped with a second, walkable layer of stone
// flags. Recess the underside only. The top stays at the original lift.
function coffer(b,x,y,lights){
  b.block('masonry',stone,0,.394,0,4,.2,4)
  b.block('plaster',marble,0,.249,0,3.84,.106,3.84)
  for(const s of sides){
    b.block('wood',walnut,1.937*s,.156,0,.126,.326,4)
    b.block('wood',walnut,0,.156,1.937*s,3.748,.326,.126)
    if(!b.near)continue
    b.block('wood',ebony,1.829*s,.119,0,.109,.212,3.742)
    b.block('wood',ebony,0,.119,1.829*s,3.548,.212,.109)
    b.block('wood',0x956544,1.708*s,.155,0,.148,.126,3.548)
    b.block('wood',0x956544,0,.155,1.708*s,3.252,.126,.148)
  }
  if(!(((y===1895||y===1915)&&(x===2227||x===2235))||(y===1911&&x===2219)||
      (y===1907&&x===2247)||(y===1915&&x===2243)))return
  b.tower('wood',walnut,0,.142,0,1.614,.133,1.614)
  b.tower('polished',navy,0,.064,0,1.411,.031,1.411)
  b.tower('brass',gold,0,.039,0,.536,.045,.536)
  if(b.near)for(let i=0;i<12;i++){
    const a=i*PI/6
    b.block('brass',gold,.455*sin(a),.044,.455*cos(a),.046,.016,.242,0,0,a)
  }
  if(y===1915&&(x===2227||x===2235)){
    // A shallow illuminated boss keeps the central aisle clear overhead.
    b.ball('flame',0xffcc77,0,.039,0,.408,.188,.408)
    lights.push(b.point(0,-.097,0))
  }else lamp(b,0,-.232,0,lights)
}

export function sageHouse(b,o,lights,signs){
  const {shape,x,y,z,w,d}=o
  if(x<2177||x>2255||y<1888||y>1983)return false
  if(shape===1014&&z===5&&w===4&&d===4&&x>=2211&&y<=1919&&(x<=2239||y>=1907)){
    coffer(b,x,y,lights)
    return true
  }
  if(z===0&&shape===253&&w===4){
    if(y===1919&&[2222,2229,2238,2245].includes(x)||y===1983&&x===2180)
      colours(b,x===2222||x===2245?verdigris:navy)
  }
  if(shape===919&&z===1&&y===1889&&(x===2229||x===2238))press(b)
  if(z!==0)return false
  if(shape===348&&x===2220&&[1892,1896,1900].includes(y)){
    b.origin(x,0,y-1.5,half)
    if(y===1896)chart(b,signs)
    else sconce(b,y===1900?1.433:-1.433,lights)
    b.origin(x,0,y-1.5,-half)
  }
  if(shape===348&&x===2239&&y===1909){
    sky(b)
    for(const s of sides)sconce(b,1.859*s,lights)
  }
  if(shape===348&&x===2239&&y===1902)herbarium(b)
  if(shape===189&&w===4&&d===4&&[2228,2232,2236].includes(x)&&[1908,1912,1916].includes(y))edging(b,x,y)
  if(shape===1003&&x===2226&&y===1895||shape===1018&&x===2234&&y===1894)bench(b)
  if(shape===964&&o.frame===1&&x===2218&&y===1910)dial(b)
  return false
}
