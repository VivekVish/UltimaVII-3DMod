// The original bow traps fire south from the north wall of Deceit.
// These are fixed architectural details. Only the game fires a missile.
const sides=[-1,1],half=Math.PI/2
const ash=0xb09d82,slate=0x635b50,iron=0x443934,bronze=0xaf7741,brass=0xdab36b
const rust=0x842b23,bone=0xffe6b3

// Crosslet loophole at the firing height, with a deep, splayed reveal.
// Its dark backing sits just outside the ordinary wall at z=.395.
function loophole(b,i){
  const stone=i%3?0x998971:0x857769
  b.block('iron',0x08090b,0,.927,.41,1.055,1.257,.024)
  b.block('masonry',slate,0,.194,.497,1.64,.358,.29)
  b.block('plaster',ash,0,.367,.587,1.536,.088,.326)
  for(const s of sides){
    b.block('masonry',stone,.629*s,.984,.491,.296,1.188,.264)
    b.block('plaster',stone,.342*s,1.197,.526,.412,.66,.256,0,0,-.24*s)
    b.block('plaster',slate,.342*s,.554,.526,.412,.274,.256,0,0,-.24*s)
    b.block('forged',iron,.553*s,.78,.601,.223,.173,.126)
    b.block('brass',bronze,.574*s,.78,.673,.101,.101,.027,half/2)
    b.block('plaster',ash,0,1.582+s*.076,.534,1.735-.108*s,.143,.322)
    if(b.near)for(const [height,h] of [[1.179,.614],[.578,.214]])
      b.block('forged',bronze,s*.174,height,.689,.043,h,.032)
  }
  // A guide bed under the shaft, never a second arrow in flight.
  b.block('forged',iron,0,.669,.593,.179,.057,.401)
  for(const s of sides)b.block('brass',brass,.063*s,.713,.596,.031,.036,.389)
  b.shade(0,0,.566,2.81,1.42)
}

// Enamelled danger badges above the slots. Both the head and the
// split flights of each crossed arrow are visible at a distance.
function badge(b){
  b.block('forged',iron,0,1.862,.542,.738,.738,.236,half/2)
  b.block('brass',bronze,0,1.862,.673,.657,.657,.045,half/2)
  b.block('plaster',rust,0,1.862,.704,.588,.588,.028,half/2)
  for(const s of sides){
    const angle=s*.615
    b.block('iron',bone,0,1.864,.727,.027,.465,.013,angle)
    b.triangle('iron',bone,-s*.11,2.02,.74,.132,.12,1,angle)
    for(const t of sides)
      b.block('iron',bone,.124*s+.021*t,1.689+.014*s*t,.737,.033,.099,.015,angle+t*.396)
    if(b.near){
      b.foliage('brass',brass,s*.346,1.862,.725,.081,.081,.058)
      b.foliage('brass',brass,0,1.862+s*.346,.725,.081,.081,.058)
    }
  }
}

// Braced roof timbers and iron cages alternate with the open bays.
// Keep all the returns against the walls or above the walking space.
function truss(b,lights){
  b.block('wood',0x71513a,0,2.737,4.5,.295,.307,8.567)
  for(const s of sides){
    const side=z=>4.5+s*(z-4.5)
    b.block('wood',0x82583c,0,2.466,side(1.204),.207,.188,1.816,0,-s*.415)
    for(const z of [.586,1.764]){
      b.block('forged',iron,0,2.737,side(z),.323,.344,.173)
      if(b.near)b.foliage('brass',bronze,0,2.552,side(z),.124,.083,.124)
    }
    b.block('masonry',slate,0,1.182,side(.433),.509,2.364,.435)
    for(const y of [.265,2.077]){
      b.block('plaster',ash,0,y,side(.506),.723,.245,.471)
      b.block('forged',bronze,0,y+.106,side(.52),.775,.05,.504)
    }
  }
  // Keep the cage flat against the pier. The first row along the
  // wall is a through lane even where there is a light overhead.
  b.block('forged',iron,0,1.262,.637,.108,.127,.186)
  b.foliage('brass',bronze,0,1.229,.678,.497,.384,.226)
  b.foliage('flame',0xffb241,0,1.546,.678,.273,.565,.18)
  for(const s of sides){
    b.block('brass',brass,0,1.521+s*.204,.678,.392,.058,.208)
    b.block('forged',iron,.144*s,1.53,.759,.037,.43,.041,-s*.08)
    b.block('forged',iron,.076*s,1.53,.779,.021,.422,.019,s*.373)
  }
  b.foliage('forged',iron,0,1.764,.678,.546,.236,.232)
  b.panel('aura',0xffffff,0,1.55,.818,1.569,1.654)
  lights.push(b.point(0,1.544,1.133))
}

// Split planks opposite each bow carry old shafts. The shafts are
// snapped short, so none project across the path of a fresh arrow.
function backstop(b,i){
  for(let j=0;j<5;j++){
    const x=(j-2)*.297,h=1.124+.133*Math.cos(i+4*j)
    b.block('wood',j%2?0x724933:0x88664b,x,.265+h*.5,.493,.291,h,.171)
  }
  for(const y of [.335,1.183])b.block('forged',iron,0,y,.594,1.638,.094,.054)
  if(!b.near)return
  for(let j=0;j<2+i%3;j++){
    const a=i*7+j*2.31,x=Math.sin(a)*.511,y=.79+.306*Math.cos(2*a)
    const pitch=.184*Math.sin(a*3),length=.145+.056*Math.sin(a+1)
    b.foliage('iron',0x24160f,x,y,.582,.12,.154,.045,a)
    b.block('wood',0xc89c67,x,y-pitch*length*.5,.578+length*.5,.029,.029,length,0,pitch)
    if(length>.17)b.block('iron',j%2?rust:bone,x,y-pitch*(length-.063),.523+length,.022,.081,.131,a,pitch)
  }
  b.shade(0,0,.521,2.76,1.415)
}

// A raised tread in a recessed iron socket. Keep the entire plate on
// the safe tile under the slit, clear of the first tile hit by a shaft.
function pressurePlate(b){
  const z=1.07
  b.block('forged',iron,0,.015,z,1.38,.03,.84)
  b.block('brass',brass,0,.031,z,1.324,.016,.793)
  b.block('iron',0x180f0b,0,.039,z,1.244,.012,.72)
  b.beam('brass',0xffd384,0,.048,z,1.12,.066,.61)
  b.block('forged',0xeeb968,0,.081,z,1.066,.008,.556)
  b.block('iron',0x314541,0,.087,z,.31,.008,.31,0,0,half/2)
  b.block('brass',0xffde91,0,.092,z,.216,.008,.216,0,0,half/2)
  if(b.near)for(const s of sides)for(const t of sides){
    b.tower('iron',iron,s*.461,.089,z+t*.21,.083,.017,.083)
    b.foliage('brass',brass,s*.461,.099,z+t*.21,.073,.027,.073)
  }
}

function paving(b,i){
  // The band joins the plates along the north wall. Only the opposite
  // wall carries the old arrowheads marking the direction of fire.
  for(const z of [1.07,7.787]){
    b.block('masonry',slate,0,.002,z,3.996,.009,.69)
    for(const s of sides)b.block('brass',bronze,0,.009,z+s*.279,3.99,.006,.033)
  }
  pressurePlate(b)
  for(const s of sides)b.block('brass',brass,s*.12,.014,7.787,.061,.009,.372,0,0,-s*.79)
  if(!b.near)return
  for(let j=0;j<3;j++){
    const a=i*4.71+j*2.29,x=1.33*Math.sin(a+.84),z=7.48+.688*Math.sin(2*a)
    b.block('wood',0xb48855,x,.022,z,.028,.027,.351,0,0,a)
    b.block('iron',j%2?rust:bone,x+.137*Math.sin(a),.026,z+.137*Math.cos(a),.079,.018,.114,0,0,a)
  }
}

export function arrowGallery(b,mounts,lights){
  const wall=(x,y)=>{
    const o=mounts.get(y*4096+x)
    return o?.shape===253&&o.z===0&&o.h===5&&o.w===4&&o.d===1&&o.solid
  }
  for(let x=2652,i=0;x<=2716;x+=4,i++){
    if(!wall(x,1027)||!wall(x,1036))continue
    b.origin(x,0,1027)
    loophole(b,i)
    badge(b)
    paving(b,i)
    b.origin(x,0,1036,Math.PI)
    backstop(b,i)
    if(i%2===0){
      b.origin(x+2,0,1027)
      truss(b,lights)
    }
  }
}
