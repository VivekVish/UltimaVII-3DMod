// The laboratory survived under a stone upper storey. The workshop to
// the south lost its slate roof in patches. Use the actual wall, ceiling
// and roof modules so the stairwell and all the breaches remain open.
import {LatheGeometry,PlaneGeometry,RingGeometry,Vector2} from './lib/three.module.min.js'
import {trentSmithy} from './arch-skara-smithy.js'

const {cos,sin,PI}=Math,half=PI/2,sides=[-1,1]
const granite=0x847872,ash=0x594c48,soot=0x312727,walnut=0x58352a,oak=0x8c5630
const iron=0x332f34,verdigris=0x41615e,copper=0x98572f,brass=0xbe8644,gilt=0xd3ae68

// Open sills, not glass blocks. Broken lead and fragments of crown glass
// cling to the arch. The unobstructed view is out over the water.
function casement(b,daylight,nx,nz){
  const dir=nx?-nx:nz
  daylight.push([...b.point(0,1.716,dir*1.16),nx,nz])
  b.box('stone',granite,0,.986,0,4,.115,1.082)
  b.block('wood',soot,0,2.421,0,4,.159,.718)
  for(const s of sides){
    b.box('stone',ash,1.889*s,1.714,0,.224,1.42,.72)
    b.box('stone',granite,1.858*s,1.181,0,.298,.148,.829)
    b.box('stone',granite,1.852*s,1.836,0,.313,.162,.868)
    for(let i=0;i<5;i++){
      const a=(i+.5)*PI/10
      const x=1.796*cos(a),y=.514*sin(a)
      b.box('stone',i%2?ash:granite,s*x,1.851+y,0,
        .034+Math.hypot(.559*sin(a),.162*cos(a)),.195,.771,-s*Math.atan2(.514*cos(a),1.796*sin(a)))
    }
    const x=1.29*s
    b.block('forged',iron,x,1.64,0,.055,1.22,.076)
    b.block('wood',walnut,x,1.065,0,.158,.104,.144)
    b.block('forged',iron,x,1.921,0,.88,.041,.067)
    b.triangle('clearGlass',0x84bbc7,x+s*.211,1.94,0,.41,.182,1)
    if(!b.near)continue
    for(let i=0;i<3;i++){
      b.block('forged',verdigris,s*(.594+.435*i),2.08,0,.036,.431-.09*i,.044,-s*.63)
      b.triangle('clearGlass',0xabdcda,s*(.7+.422*i),2.239-.101*i,.01,.328,.211,1,PI+s*.21)
      b.triangle('caseGlass',0x86ada7,s*(1.473+.086*i),1.043,.012,.164,.12+.1*i,1,s*.18)
    }
  }
  b.beam('stone',0xa59581,0,2.336,0,.278,.333,.919)
  b.ring('forged',iron,0,2.017,0,.313,.325,.253)
  b.block('forged',iron,0,2.05,0,.379,.033,.038)
}

let silk
function charredSilk(b){
  if(!silk){
    silk=new PlaneGeometry(1,1,48,16)
    const p=silk.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),t=.5-p.getY(i)
      p.setZ(i,(.042+.051*t)*sin(39*x+t)+.017*sin(76*x-3*t))
      p.setY(i,.5-t+.018*cos(39*x)+t**6*(.15+.09*sin(9*x)+.079*cos(67*x)))
    }
    silk.computeVertexNormals()
  }
  b.primitive(silk)('gateTorn',0,0,1.189,.683,3.71,2.126,1)
  b.cylinder('forged',iron,0,2.258,.678,.074,3.865,.074,half)
  for(const s of sides){
    b.ball('brass',brass,s*1.937,2.258,.678,.11,.11,.11)
    b.block('forged',iron,s*1.76,2.258,.504,.086,.112,.431)
  }
  for(let i=-3;i<=3;i++)b.ring('brass',copper,i*.526,2.226,.675,.134,.179,.171,0,0,half)
}

// The lone loose vial is on a 5-tile shelf at lift four. Keep every
// built-in drawer and bracket below the top edge so it can be picked up.
function cabinet(b){
  b.block('wood',soot,0,.098,-.489,4.735,.819,.302)
  b.box('wood',soot,0,.237,0,4.876,.414,.838)
  b.box('wood',walnut,0,.451,0,4.981,.098,.948)
  for(let i=-4;i<=4;i++){
    const x=i*.534
    b.block('wood',i%3?walnut:0x693c29,x,.227,.421,.512,.287,.053)
    b.block('forged',iron,x,.233,.451,.224,.109,.019)
    b.block('linen',i===-1?ash:0xb29568,x,.241,.465,.172,.064,.011)
    if(b.near)for(let j=-1;j<=1;j++)b.block('iron',ash,x+j*.036,.241,.473,.01,.028,.008,.151*j)
    b.ring('brass',brass,x,.164,.482,.082,.093,.12)
    if(i%2)continue
    b.block('wood',soot,x,-.172,-.394,.104,.512,.137)
    b.block('wood',oak,x,-.166,-.037,.105,.129,.855,0,-.521)
    b.block('forged',iron,x,.034,0,.123,.066,.882)
  }
  b.shade(0,-1.5,0,5.42,1.891)
}

// Inlaid circles mark the hearth and each real receiver, not a guessed
// bottle order. Neither the nozzle plates nor their contents are redrawn.
const circles=new Map()
function circle(b,r,w,y,colour,x=0,z=0){
  const key=r+'/'+w
  let strip=circles.get(key)
  if(!strip){
    strip=new RingGeometry(r-w,r,Math.max(28,Math.ceil(25*r)))
    circles.set(key,strip)
  }
  b.primitive(strip)('brass',colour,x,y,z,1,1,1,0,-half)
}

let canopy
function hearth(b){
  b.shade(0,0,0,5.423,5.423)
  b.shade(0,0,0,3.327,3.327)
  for(const [r,w] of [[1.21,.056],[1.327,.021],[1.689,.023],[1.753,.032]])circle(b,r,w,.013,brass)
  for(let i=0;i<48;i++){
    const a=i*PI/24
    b.block('brass',i%4?copper:gilt,1.506*sin(a),.012,1.506*cos(a),.035,.005,i%4?.101:.295,0,0,a)
    if(i%12===0)b.block('brass',gilt,1.992*sin(a),.011,1.992*cos(a),.177,.005,.177,0,0,PI/4)
  }
  for(const [x,z] of [[-3,0],[-2,2],[0,3],[2,-2]]){
    circle(b,.471,.036,.014,copper,x,z)
    b.shade(x,0,z,1.243,1.243)
  }
  // A soot-black bell over the flame with a riveted copper lip. It
  // stops above head height and attaches to the surveyed stone deck.
  canopy??=new LatheGeometry([[.453,2.489],[.571,2.36],[.874,2.217],[1.267,2.151],
    [1.28,2.182],[.885,2.254],[.59,2.419],[.548,2.51]].map(p=>new Vector2(...p)),48)
  b.primitive(canopy)('brass',copper,0,0,0,1,1,1)
  b.cylinder('forged',soot,0,2.47,0,.946,.061,.946)
  for(let i=-4;i<=4;i++)b.block('forged',iron,.094*i,2.424,0,.04,.04,.998-.027*i*i)
  for(let i=0;i<24;i++){
    const a=i*PI/12,u=sin(a),v=cos(a)
    b.block('forged',iron,1.241*u,2.159,1.241*v,.335,.091,.094,0,0,a)
    b.tower('brass',brass,1.297*u,2.163,1.297*v,.047,.052,.047,0,half,a)
    if(i%3===0){
      b.block('forged',iron,1.112*u,2.343,1.112*v,.076,.471,.052,0,-.646,a)
      b.block('brass',brass,.847*u,2.274,.847*v,.041,.044,.793,0,.316,a)
    }
  }
}

function vault(b,x,y){
  b.block('masonry',0x736866,0,.244,0,4,.5,4)
  const sill=y===1475||y===1491
  const end=x===291||x===303
  if(y===1479||y===1487||y===1495||y===1499){
    const s=y===1479||y===1495?-1:1
    const z=y===1487?.392:s*1.41
    b.box('stone',ash,0,-.084,z,4,.18,.334)
    b.block('stone',granite,0,-.179,z,4,.043,.253)
    if(end&&(x===303||y!==1479)){
      const side=x===291?-1:1
      const edge=x===291&&y===1487?1.95:1.092
      b.box('stone',ash,(edge-.664)*side,-.368,z,1.563,.234,.31,.347*-side)
      b.block('masonry',ash,(edge-.049)*side,-.544,z,.379,.216,.353)
    }
  }
  const t=x===291||x===295?-1:1
  b.block('wood',soot,t*1.234,-.063,0,.178,.134,4)
  if(end&&sill)b.box('stone',ash,t*.275,-.114,0,.463,.234,4)
  if(x===299&&y===1483){
    b.origin(296,0,1480)
    hearth(b)
  }
}

function portal(b,outer){
  // Stone voussoirs spring from the last two surviving door piers.
  b.box('wood',soot,0,2.391,0,4.816,.195,.841)
  for(const s of sides){
    b.box('stone',granite,2.457*s,1.137,.329,.551,2.304,.526)
    b.box('masonry',ash,2.457*s,.192,.341,.717,.39,.701)
    b.beam('stone',ash,2.457*s,1.825,.316,.676,.27,.743)
    for(let i=0;i<5;i++){
      const a=(i+.5)*PI/10
      b.box('stone',i%2?ash:granite,s*2.214*cos(a),1.878+.482*sin(a),.328,
        .041+Math.hypot(.684*sin(a),.151*cos(a)),.316,.693,-s*Math.atan2(.482*cos(a),2.214*sin(a)))
    }
    b.shade(s*2.437,0,.383,1.522,2.286)
  }
  b.beam('stone',ash,0,2.374,.431,.387,.476,.722)
  if(!outer)return
  // Copper alembic, soldered into the burnt lintel as the shop mark.
  b.cylinder('forged',iron,0,2.81,.612,1.071,.246,1.071,0,half)
  b.cylinder('brass',verdigris,0,2.81,.748,.968,.036,.968,0,half)
  b.ring('brass',brass,0,2.81,.789,1.041,1.041,.418)
  b.ring('brass',gilt,-.104,2.731,.813,.391,.364,.283)
  b.block('brass',gilt,-.104,2.955,.812,.118,.221,.044)
  b.block('brass',gilt,.104,2.974,.815,.486,.063,.061,-.366)
  b.ball('brass',gilt,.297,2.744,.812,.093,.137,.052)
}

function sootStreaks(b,frame){
  for(const s of sides){
    b.panel('shadow',0,0,.429,s*.401,2.241,1.903,1,0,0,s<0?PI:0)
    if(!b.near)continue
    for(let i=0;i<7;i++){
      const x=.809*sin(i*11+frame),h=.606+.275*cos(i+frame)
      b.panel('shadow',0,x,h*.576,s*.413,.282,h,1,.198*sin(5*i),0,s<0?PI:0)
    }
  }
}

// Surviving counters all have the same lift-two work surface. The
// scorch rings are inlaid flush beneath the loose flasks on the tables.
function bench(b,x){
  for(const s of sides){
    b.block('wood',soot,0,.831,s*1.346,4.671,.268,.142)
    for(const t of sides){
      b.block('forged',iron,t*2.261,.84,s*1.357,.169,.278,.152)
      b.tower('brass',copper,t*2.261,.85,s*1.437,.054,.033,.054,0,half)
    }
    for(let i=-2;i<=2;i++){
      const u=i*.851
      b.block('wood',walnut,u,.817,s*1.42,.822,.193,.044)
      if(b.near)b.block('forged',iron,u,.828,s*1.471,.241,.027,.088)
    }
  }
  b.puddle('linen',0x462d28,-1.24,1.002,-.48,1.413,.936,1,0,-half,x)
  b.puddle('linen',soot,-1.19,1.004,-.465,1.029,.619,1,0,-half,x+.15)
  circle(b,.361,.013,1.006,verdigris,-1.19,-.478)
  circle(b,.291,.011,1.006,copper,-1.19,-.478)
  for(let i=0;i<9;i++){
    const a=x+i*1.264,r=.035+.064*cos(i*2.18)**2
    b.puddle('linen',i%3?ash:soot,-1.17+.68*sin(a),1.003,.15+.39*cos(a),r,r*.697,1,0,-half)
  }
  b.shade(0,0,0,6.15,4.73)
}

function lab(b,o,lights,daylight){
  const {x,y,z,shape:s,frame:f}=o
  if(s===1014&&z===5&&x>=291&&y<=1503&&o.w===4&&o.d===4)vault(b,x,y)
  else if(s===858&&x===288&&y===1484&&z===3){
    b.origin(x,1.5,1482,half)
    cabinet(b)
  }else if(z>0){
    if(z===2&&s===177&&x===297&&y===1482&&(f&31))lights.push([296,1.742,1480,4.42])
    if(z===6&&(s===206||s===219||s===220||s===221)){
      // The fire broke courses between the intact upper-storey pillars.
      const h=o.h*.5
      for(let i=0;i<4;i++){
        const v=h*(.975-.248*sin(x+y+i)**2)
        b.block('stone',i%2?ash:granite,-.75+i*.5,v/2,0,.504,v,.791)
        b.rock('stone',ash,-.75+i*.5,v,0,.604,.199,.819,i*.176)
      }
      return true
    }
    return false
  }else if(s===849&&f===7&&(y===1472||y===1488))charredSilk(b)
  else{
    if(s===971&&y===1497)bench(b,x)
    if(s===204||s===207)sootStreaks(b,f)
    if(s===346&&y===1472)casement(b,daylight,0,1)
    if(s===359&&x===303)casement(b,daylight,-1,0)
    if(s===359&&x===288)casement(b,daylight,1,0)
    if(s===425&&x===298&&(y===1488||y===1503)){
      b.origin(295.5,0,y)
      portal(b,y===1503)
      b.origin(x,0,y)
    }
    return false
  }
  return true
}

// The pot is animated and movable. Anchor its fire scar to the room,
// not to shape 995, so lifting it exposes the ashes below.
function ashes(b){
  b.shade(0,0,0,3.23,3.23)
  b.puddle('linen',soot,0,.007,0,2.346,2.179,1,0,-half)
  for(let i=0;i<13;i++){
    const a=i*PI*2/13
    b.rock('stone',i%2?ash:granite,.886*cos(a),.041,.886*sin(a),.227,.179,.387,0,0,-a)
  }
}

function bundles(b){
  b.cylinder('wood',walnut,0,2.364,0,.089,3.117,.089,half)
  for(const s of sides)b.block('forged',iron,1.468*s,2.491,0,.046,.349,.069)
  for(let i=-2;i<=2;i++){
    const u=i*.581
    const y=2.159-.058*cos(i*34)
    b.ring('linen',oak,u,y+.111,0,.132,2*(2.439-y-.111),.183,0,0,half)
    b.cylinder('straw',brass,u,y,0,.087,.067,.084)
    for(let j=0;j<7;j++){
      const a=j*2.412+i,h=.217+.062*sin(i+j*13)
      b.foliage('linen',j%3?0x7b6f45:0x60592f,u+.067*sin(a),y-h*.433,.058*cos(a),
        .059,h*1.401,.064,.491*sin(a),-.606*cos(a))
      if(b.near)b.rock('linen',i%2?0xb58b4e:0x886373,u+.128*sin(a),y-h,.12*cos(a),.047,.074,.048,a)
    }
  }
}

// A small star of lead and crown glass survives in the front gable.
function gableLight(b){
  b.cylinder('forged',iron,0,0,0,1.941,.254,1.941,0,half)
  for(const s of sides){
    b.cylinder('glass',0x6c8d9a,0,0,s*.137,1.698,.025,1.698,0,half)
    b.ring('wood',walnut,0,0,s*.151,2.011,2.011,1.066)
    b.ring('brass',brass,0,0,s*.172,1.372,1.372,.323)
    b.ring('forged',iron,0,0,s*.181,.569,.569,.342)
    for(let i=0;i<8;i++){
      const a=i*PI/4
      b.block('forged',iron,.535*sin(a),.535*cos(a),s*.159,.049,.644,.058,-a)
      b.block('brass',gilt,.641*sin(a),.641*cos(a),s*.194,.091,.091,.043,-a+PI/4)
    }
    b.ball('polished',verdigris,0,0,s*.158,.39,.39,.178)
  }
}

// The five damaged panels (223) are interleaved with ordinary slate
// (962/963). Resolve each in place on the same east-west pitched roof.
// Otherwise a merged 16x16 roof and its ceiling seal all five breaches.
export function skaraRoof(b,o){
  const {x,y,z,frame:f,shape:s}=o
  if(z!==5||x<291||x>303||y<1619||y>1631||o.w!==4||o.d!==4||
    (s!==962&&s!==963&&s!==223))return false
  const broken=s===223,cx=x-1.5,cz=y-1.5,side=y<1624?-1:1
  const slope=.666,pitch=side*Math.atan(slope),scale=1/cos(pitch)
  const level=v=>2.74+slope*(8-Math.abs(cz+v-1623.5))
  const ridge=y===1623||y===1627
  b.origin(cx,0,cz)
  function section(u,a,v,w){
    const length=(v-a)*scale,mid=(v+a)/2
    b.block('boards',broken?soot:0x6d4835,u,level(mid)-.113,mid,w,.147,length,0,pitch)
    b.block('shake',broken?0x42424a:0x616371,u,level(mid),mid,w,.135,length,0,pitch)
  }
  if(!broken)section(0,-2,2,4)
  else{
    // Splintered ends on both sides of the opening, in roof space.
    for(let i=0;i<10;i++){
      const u=(i-4.5)*.4
      const gap=.46+.79*(1-(u/2)**2),offset=.279*sin(i*5+f)
      section(u,-2,offset-gap+.244*cos(i*3+f),.402)
      section(u,offset+gap+.183*sin(i*9+f),2,.402)
    }
  }
  for(const u of [-1.941,0,1.941]){
    if(broken&&u===0){
      b.block('wood',ash,u,level(-1.214)-.332,-1.214,.184,.223,1.974,0,pitch+.137)
      continue
    }
    b.block('wood',broken?soot:walnut,u,level(0)-.251,0,.157,.214,4*scale,0,pitch)
  }
  // The collar ties, front and back plates and end gables are anchored
  // to each section, so clipping a streamed room cannot leave a whole roof.
  b.block('wood',soot,-1.86,2.633,0,.273,.298,4)
  if(ridge){
    if(side===1){
      b.block('wood',soot,0,7.774,-2,4,.494,.362)
      b.block('forged',iron,0,8.064,-2,4,.246,.364)
      b.block('wood',walnut,-1.86,5.22,-2,.231,5.054,.236)
    }
    b.block('wood',walnut,-1.86,3.596,-.34*side,.205,.237,3.872,0,side*.567)
  }else{
    b.block('wood',soot,0,2.557,side*1.576,4,.238,.473)
    b.block('wood',ash,0,2.564,side*1.993,4,.14,.152)
    for(const u of [-1.32,.64]){
      b.block('wood',walnut,u,2.326,side*1.681,.174,.662,.187)
      b.block('wood',soot,u+.201,2.295,side*1.681,.596,.102,.133,.762)
    }
  }
  if(x===291||x===303){
    const u=x===291?-1.582:1.582
    b.block('wood',soot,u,2.576,0,.326,.269,4)
    b.block('wood',ash,u,level(0)-.384,0,.346,.292,4*scale,0,pitch)
    for(let i=0;i<12;i++){
      const v=(i-5.5)/3
      if(broken&&i>3&&i<9)continue
      const rise=(level(v)-2.62)*(broken?.69+.32*sin(5*i+f):1)
      b.block('boards',broken?soot:ash,u,2.571+rise/2,v,.183,rise,.334)
    }
  }
  if(x===303&&y===1623){
    b.origin(303.081,4.351,1621.5,half)
    gableLight(b)
  }
  if(x===295&&y===1623){
    b.origin(294.5,0,1622.5)
    ashes(b)
  }
  if(y===1619&&(x===291||x===295)){
    b.origin(cx,0,1616.187)
    bundles(b)
  }
  return true
}

export function skaraEntrance(b,o,lantern,lights){
  if(o.x!==303||o.y!==1625||o.z!==0||o.shape!==376)return false
  // Fixed south post. Keep the lantern clear of the swinging door.
  b.origin(303,0,1623.5,half)
  b.box('wood',soot,0,2.522,.313,4.925,.233,.477)
  for(const s of sides){
    b.box('wood',walnut,s*2.194,1.967,.389,.183,1.062,.189)
    b.block('wood',ash,s*1.919,2.201,.392,.901,.13,.137,-s*.719)
    b.block('forged',iron,s*2.199,2.491,.573,.197,.298,.081)
  }
  b.block('forged',iron,-2.265,2.219,.835,.074,.084,.973)
  b.block('forged',iron,-2.265,2.071,.684,.061,.055,.519,0,-.625)
  lantern(b,-2.265,1.841,1.206)
  lights.push(b.point(-2.265,1.841,1.23))
  return true
}

function lookingGlass(b){
  // An unsupported rectangle used to stand behind the real chest. Set
  // the old silver into a floor frame with trunnions, feet and a crest.
  b.shade(0,0,0,2.91,1.314)
  for(const s of sides){
    b.box('wood',walnut,.807*s,.092,0,.273,.183,.855)
    b.box('wood',soot,.807*s,1.121,0,.162,2.151,.2)
    for(const h of [.27,1.164,1.343,2.054])
      b.tower('brass',brass,.807*s,h,0,.276,.062,.276)
    b.ball('brass',copper,.807*s,2.203,0,.205,.223,.207)
    b.block('wood',oak,s*.672,.313,0,.601,.119,.17,.879*s)
    b.cylinder('brass',brass,s*.761,1.253,0,.118,.391,.118,half)
  }
  b.box('wood',walnut,0,.169,0,1.655,.253,.205)
  b.ball('wood',walnut,0,1.264,0,1.485,2.076,.222)
  b.ring('brass',brass,0,1.264,.044,1.508,2.098,.451)
  b.ball('polished',0x6b8494,0,1.264,.108,1.255,1.754,.095)
  b.ball('caseGlass',0xc8c8e3,0,1.264,.119,1.247,1.741,.092)
  for(let i=0;i<24;i++){
    const a=i*PI/12
    b.ball('brass',i%3?copper:gilt,.646*sin(a),1.264+.899*cos(a),.098,.048,.048,.052)
  }
  b.ring('brass',brass,0,2.262,.014,.306,.292,.344)
  b.ball('polished',verdigris,0,2.262,.057,.187,.193,.115)
}

function readingCloth(b){
  // Leave the bronze feet of the ball and the loose red potion visible.
  b.panel('linen',0x352942,0,1.003,0,1.648,2.866,1,0,-half)
  for(const s of sides){
    b.block('linen',0x362444,0,.783,1.434*s,1.648,.442,.027)
    b.block('linen',brass,0,.622,1.434*s,1.648,.036,.031)
    b.block('linen',brass,s*.746,1.004,0,.021,.003,2.866)
    for(let i=-8;i<=8;i++)b.block('linen',oak,i*.093,.547+.021*cos(i),1.434*s,.022,.097,.023)
  }
  circle(b,.451,.021,1.006,brass)
  circle(b,.634,.019,1.006,gilt)
  for(let i=0;i<12;i++){
    const a=i*PI/6
    b.block('linen',brass,.543*sin(a),1.006,.543*cos(a),.056,.005,.06,0,0,PI/4)
  }
}

function mordra(b,o,lights,daylight){
  const {shape:s,x,y,z}=o
  if(s===848&&o.frame===2&&x===300&&y===1618&&z===0){
    lookingGlass(b)
    return true
  }
  if(s===729&&x===294&&y===1618&&z===2)lights.push([294,1.69,1618,1.786])
  if(z)return false
  if(s===633&&x===295&&y===1619)readingCloth(b)
  if(s===971&&x===291&&y===1626)bench(b,x)
  if(s===359&&x===288&&y===1626)casement(b,daylight,1,0)
  return false
}

export function skaraHouse(b,o,lights,daylight){
  if(o.x<272)return trentSmithy(b,o,lights)
  if(o.x>303)return false
  if(o.y>=1472&&o.y<=1503)return lab(b,o,lights,daylight)
  if(o.x>=288&&o.y>=1616&&o.y<=1631)return mordra(b,o,lights,daylight)
  return false
}
