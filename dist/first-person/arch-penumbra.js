// The seaward chamber occupies the north wing of a larger timber house.
// Work from its fixed posts and wall runs, never from a clue, offering,
// sleeping actor or pedestal. All coordinates below are in map tiles.
import {CircleGeometry,RingGeometry,Shape,ShapeGeometry} from './lib/three.module.min.js'
import {ivy} from './arch-details.js'

const {PI,sin,cos}=Math,half=PI/2,sides=[-1,1]
const granite=0x788382,limestone=0xc4bca0,slate=0x4d5d63,ash=0x675049
const bronze=0x91613a,brass=0xd8a04c,gilt=0xf7d387,patina=0x40726b
const lead=0x2b3235,blue=0x193253,moon=0xa7e5e6
const disk=new CircleGeometry(.5,56),line=new RingGeometry(.482,.5,64)
const wide=new RingGeometry(.447,.5,48),arc=new RingGeometry(.42,.5,18,1,0,PI)
const opal=new CircleGeometry(.5,16),bezel=new RingGeometry(.42,.5,16)
const fanlight=new CircleGeometry(.5,18,0,PI)

const crescent=new Shape()
crescent.moveTo(.29,.379)
crescent.bezierCurveTo(-.174,.606,-.481,.27,-.474,-.035)
crescent.bezierCurveTo(-.46,-.466,.025,-.692,.394,-.282)
crescent.bezierCurveTo(-.209,-.52,-.341,.445,.29,.379)
const luna=new ShapeGeometry(crescent)
const rays=new Shape()
for(let i=0;i<16;i++){
  const a=i*PI/8,r=i%2?.092:i%4?.26:.5
  if(i)rays.lineTo(cos(a)*r,sin(a)*r)
  else rays.moveTo(cos(a)*r,sin(a)*r)
}
const compass=new ShapeGeometry(rays)

// A small cage lamp with a chimney and a stone corbel. The interior
// lamps sit against the room side of a wall, above the work surfaces.
function lamp(b,lights,x,y,z,side){
  const d=z+.224*side
  b.block('forged',lead,x,y,z,.195,.723,.134)
  b.block('masonry',slate,x,y-.293,z+side*.091,.274,.171,.279)
  b.block('brass',bronze,x,y-.189,d,.36,.055,.399)
  b.tower('flame',0xffbd62,x,y,d,.248,.344,.248,0,0,PI/8)
  b.cone('forged',patina,x,y+.274,d,.434,.169,.434)
  b.tower('brass',brass,x,y+.379,d,.071,.084,.071)
  for(const s of sides){
    b.tower('forged',lead,x,y+s*.184,d,.374,.054,.374)
    b.tower('brass',brass,x,y+s*.161,d,.329,.019,.329)
  }
  if(b.near){
    for(let i=0;i<8;i++){
      const a=(i+.5)*PI/4
      b.block('brass',bronze,x+.128*cos(a),y,d+.128*sin(a),.016,.321,.016)
    }
    b.panel('aura',0xffe7bf,x,y,d+.154*side,1.71,1.71,1,0,0,side<0?PI:0)
  }
  lights.push(b.point(x,y,d+.265*side))
}

// The roundel over the threshold and the much broader one set high
// over the bed share a pattern. Work in the plane of the arch, or look
// up at the coffer from below. The blue backing is a single opaque face.
function moonDial(b,y,z,size,overhead){
  const plane=(geometry,mat,color,u,v,d,w,h=w,angle=0)=>{
    const X=size*u,Y=size*v,D=size*d
    b.primitive(geometry)(mat,color,X,y+(overhead?-D:Y),z+(overhead?Y:D),
      size*w,size*h,1,angle,overhead?half:0)
  }
  plane(disk,'forged',blue,0,0,0,1)
  plane(wide,'brass',bronze,0,0,.002,.998)
  plane(line,'brass',gilt,0,0,.004,.948)
  plane(line,'brass',brass,0,0,.003,.734)
  plane(wide,'brass',bronze,0,0,.003,.544)
  plane(disk,'flame',0x0e2845,0,0,.004,.491)
  plane(luna,'brass',gilt,0,0,.005,.416,.416,.44)
  plane(luna,'flame',moon,0,0,.006,.386,.386,.44)
  plane(compass,'flame',0xfcebaa,.066,.048,.006,.107,.156)
  const count=overhead?24:12
  for(let i=0;i<count;i++){
    const a=i*PI*2/count
    const radial=(geometry,material,color,r,d,w,h)=>plane(geometry,material,color,-r*sin(a),r*cos(a),d,w,h,a)
    radial(compass,'brass',i%2?brass:gilt,.304,.004,.07,i%2?.071:.112)
    if(!b.near)continue
    radial(bezel,'brass',brass,.404,.005,.062,.099)
    radial(opal,'flame',i%2?0x445c68:0x4da2ba,.404,.006,.046,.08)
    radial(compass,'brass',gilt,.4,.007,.043,.077)
  }
}

function spire(b,x){
  b.tower('masonry',granite,x,3.027,.396,.96,1.18,.96,0,0,PI/8)
  for(const [h,w] of [[2.608,1.233],[2.873,1.07],[3.532,1.084]]){
    b.tower('plaster',limestone,x,h,.396,w,.113,w,0,0,PI/8)
    b.tower('brass',bronze,x,h+.069,.396,w+.015,.043,w+.015,0,0,PI/8)
  }
  b.cone('forged',patina,x,4.111,.396,1.186,1.059,1.186,0,0,PI/8)
  b.cone('brass',brass,x,4.707,.396,.179,.352,.179)
  if(b.near){
    for(const y of [3.82,4.066,4.312]){
      const w=1.26-(y-3.58)
      b.tower('brass',bronze,x,y,.396,w,.042,w,0,0,PI/8)
    }
    b.ball('brass',gilt,x,4.614,.396,.153,.149,.153)
  }
}

export function penumbraPortal(b,o,lights){
  if(o.x!==2729||o.y!==1391||o.z||!o.door||(o.shape!==270&&o.shape!==376))return false
  // Both the open 376 and the closed 270 share this original hinge.
  // Never draw the leaf here. Its renderer owns the visible lock and swing.
  b.origin(2727.5,0,1391)
  const run=2.582,rise=2.567,pitch=Math.atan2(rise,run),length=Math.hypot(run,rise)
  b.block('masonry',granite,0,2.814,.527,5.26,.621,.997)
  b.triangle('masonry',granite,0,3.111,1.028,2*run,rise)
  b.triangle('masonry',granite,0,3.111,1.008,2*run,rise,1,0,0,PI)
  // The dormer returns into the existing shingle roof, whose ridge and
  // eaves remain those of the large continuous north wing.
  for(const s of sides){
    b.block('shake',0x4b6c68,run*s*.5,3.144+rise*.5,-1.944,length+.138,.18,6.398,-s*pitch)
    b.block('brass',bronze,s*run*.5,3.164+rise*.5,1.223,length+.55,.148,.197,-s*pitch)
    b.block('plaster',limestone,s*run*.5,3.046+rise*.5,1.167,length+.312,.12,.229,-s*pitch)
    b.block('brass',brass,s*run*.5,3.196+rise*.5,1.329,length+.555,.024,.016,-s*pitch)
    spire(b,s*2.5)
  }
  b.block('forged',patina,0,5.72,-1.903,.193,.149,6.513)
  b.tower('brass',bronze,0,5.836,1.227,.223,.277,.223)
  b.spire('brass',brass,0,6.125,1.227,.153,.438,.153)
  for(const [y,w,h,d] of [[2.522,4.441,.084,.94],[2.65,4.72,.124,1.117],[2.768,4.61,.104,1.081]]){
    b.block('plaster',y===2.65?slate:limestone,0,y,d-.16,w,h,.32)
  }
  // Cut stone voussoirs around the tide clock. The jamb above the
  // four-tile opening stays above head height even in third person.
  for(let i=0;i<19;i++){
    const a=(i+.5)*PI/19
    b.block('plaster',i===9?0xdbcfa9:i%2?limestone:0x909b94,
      2.021*cos(a),2.81+2.021*sin(a),1.061,.324,i===9?.431:.297,.257,a-half)
  }
  b.primitive(arc)('brass',bronze,0,2.826,1.077,3.788,3.788)
  b.primitive(arc)('brass',brass,0,2.827,1.081,3.57,3.57)
  b.primitive(arc)('forged',blue,0,2.826,1.088,3.51,3.51)
  b.cylinder('forged',lead,0,3.675,1.086,1.769,.156,1.769,0,half)
  moonDial(b,3.675,1.171,1.675,false)
  if(b.near){
    for(const s of sides){
      for(let i=0;i<6;i++){
        const a=.096+.137*i,r=1.61
        b.primitive(compass)('brass',gilt,s*r*cos(a),2.826+r*sin(a),1.094,.093,.16,1,s*(a-half))
      }
      b.primitive(compass)('brass',brass,s*1.194,3.285,1.043,.342,.535)
      b.primitive(line)('brass',bronze,s*1.194,3.285,1.041,.364,.365)
    }
    b.primitive(compass)('brass',brass,0,5.242,1.043,.246,.329)
  }
  return true
}

// Engaged piers are on the solid tiles beside the door. The four walking
// tiles, the disappearing plaque, its key and the whole offering area
// in front of the house have no new ground geometry.
function pier(b,lights){
  b.block('masonry',slate,0,1.242,-.034,.993,2.484,.966)
  for(const [h,t,w,c] of [[.169,.338,1.054,granite],[.369,.065,1.084,limestone],
    [.459,.107,.996,slate],[2.283,.15,1.016,slate],[2.422,.123,1.105,limestone]]){
    b.block('plaster',c,0,h,.12,w,t,1.214)
  }
  for(const s of sides){
    b.tower('plaster',limestone,s*.354,1.351,.511,.179,1.714,.179)
    for(const y of [.553,.64,2.104,2.189]){
      b.tower('masonry',granite,s*.354,y,.511,.235,.063,.235)
      b.tower('brass',brass,s*.354,y+.031,.511,.22,.019,.22)
    }
    b.block('plaster',granite,s*.39,1.352,-.472,.133,1.707,.115)
  }
  b.block('forged',patina,0,1.351,.47,.517,1.727,.067)
  b.block('brass',bronze,0,.822,.522,.25,.25,.04,PI/4)
  b.primitive(compass)('brass',gilt,0,.822,.546,.205,.205)
  lamp(b,lights,0,1.607,.506,1)
  b.shade(0,0,.232,2.375,2.11)
}

// Leaded, round-headed lights sit in the same wall bays as the stock
// timber grilles. A double skin leaves the original footprint solid.
function bay(b,onCourt){
  b.block('stone',granite,0,1.247,0,4,2.494,.808)
  b.block('masonry',slate,0,.304,0,4,.608,.968)
  for(const y of [.105,.662,2.32,2.445]){
    b.block('plaster',y===.662?limestone:granite,0,y,0,4,.113,1.016)
  }
  for(const s of sides){
    b.block('wood',ash,1.844*s,1.486,0,.142,1.609,.918)
    b.block('plaster',limestone,0,.838,s*.47,2.976,.109,.206)
    b.block('forged',patina,0,.913,s*.473,2.779,.049,.143)
    for(const i of [-1,0,1]){
      const X=i*.814,h=i?1.596:1.766
      const side=s<0?PI:0
      const panel=(mat,c,y,z,w,height)=>b.panel(mat,c,X,y,s*z,w,height,1,0,0,side)
      panel('forged',lead,(h+.928)*.5,.419,.816,h-.919)
      panel('glass',i?0x6c999d:0xc6bca0,(h+.96)*.5,.433,.667,h-.96)
      b.primitive(arc)('plaster',limestone,X,h,s*.456,.816,.898,1,0,0,side)
      b.primitive(fanlight)('glass',i?0x6c999d:0xc6bca0,X,h,s*.424,.691,.771,1,0,0,side)
      if(!b.near)continue
      b.block('forged',lead,X,h,s*.448,.712,.039,.044)
      b.block('forged',lead,X,(h+1.304)*.5,s*.446,.034,h-.59,.033)
      b.block('forged',lead,X,1.269,s*.453,.715,.052,.045)
    }
  }
  for(const i of [-3,-1,1,3]){
    b.block('plaster',granite,i*.407,1.281,0,.115,.734,.998)
    b.block('plaster',limestone,i*.407,1.608,0,.15,.104,1.039)
  }
  if(b.near&&onCourt)ivy(b,onCourt*1.739,2.453,.507,onCourt<0?1.494:.943,321+onCourt)
  b.shade(0,0,0,5.6,2.89)
}

function post(b,o,lights){
  b.block('masonry',granite,0,1.25,0,1,2.5,1)
  for(const h of [.227,.552,2.254,2.41]){
    b.block('plaster',h===.227?slate:limestone,0,h,0,1.048,h===.227?.454:.115,1.048)
  }
  if(o.y===1376&&[2720,2735,2746].includes(o.x))lamp(b,lights,0,1.703,.518,1)
  if(o.y===1391&&o.x===2736)lamp(b,lights,0,1.703,-.518,-1)
}

// A shallow bronze coffer over the existing floor dial, above the full
// five lifts of normal clearance. Nothing is attached to the bed.
function ceiling(b,lights){
  b.origin(2737.5,0,1383)
  for(const [mat,c,y,w,h] of [['wood',ash,2.913,6.912,.19],['brass',bronze,2.813,6.794,.128],
    ['forged',patina,2.751,6.664,.091],['brass',brass,2.693,6.407,.04]]){
    b.cylinder(mat,c,0,y,0,w,h,w)
  }
  moonDial(b,2.669,0,6.08,true)
  lights.push(b.point(0,2.236,0).concat(4.71))
}

export function penumbraHall(b,o,lights,skylight,cover){
  const {x,y,z,shape}=o
  if(x<2719||x>2751||y<1376||y>1396)return false
  if(x===2739&&y===1387&&z===5&&shape===171&&cover.has(1383*4096+2737)){
    ceiling(b,lights)
    return true
  }
  if(z!==0)return false
  // The bedroom's eastern return is one tile behind the entry wall.
  const crossWall=y===1376||y===1391||y===1392&&x>=2736
  if(shape===497&&y===1391&&(x===2725||x===2730))pier(b,lights)
  else if((shape===497||shape===879)&&(crossWall||(x===2751||x===2719)&&y<1391))post(b,o,lights)
  else if(shape===355&&crossWall||shape===349&&
      (x===2751&&y<=1390||x===2719||x===2736&&y===1396)){
    bay(b,y===1391?(x===2724?1:-1):0)
    skylight(o,1.525)
  }else return false
  return true
}
