// These details share the architecture batches and use the dimensions of
// the original object. No independent scenery is placed on traversable tiles.
import {stageFlat} from './arch-stage.js'
import {prismwork} from './arch-prisms.js'
import {isDeck} from './stairs.js'
import {bridgeRail,bridgeTimbers} from './arch-bridge.js'
import {abbeyMemorial} from './arch-memorial.js'
const sides=[-1,1], half=Math.PI/2
const iron=0x4b4745, brass=0xc69448, oak=0x946443, dark=0x5b3d30, chalk=0xd3bd97
const cloth=[0x953c3a,0x44657a,0x48594a,0xa1723b,0x653841,0x395052]

const lining=.12

// Britain's shop stock is drawn one lift inside the counter. Its anchor
// identifies the glass section even when the sprite spans several tiles.
export function showcasePlacements(objects) {
  const cases=objects.filter(o=>o.shape===518 && o.z===2)
  if (!cases.length) return
  const tables=objects.filter(o=>(o.shape===847 || o.shape===333) && o.z===0 && o.h===2)
  const stock=objects.filter(o=>o.z===1 && o.h===1 && o.movable && !o.actor)
  const placements=new Map()
  for (const glass of cases) {
    const {x,y,w,d}=glass
    if (!tables.some(t=>x<=t.x && x-w>=t.x-t.w && y<=t.y && y-d>=t.y-t.d)) continue
    const items=stock.filter(o=>o.x<=x && o.x>x-w && o.y<=y && o.y>y-d)
    // Face the armour towards the aisle. The south row uses the same
    // glass frames as the north row. Crossbows share a section with bolts.
    const yaw=y===1469?Math.PI:[4,6,8].includes(glass.frame)?half:0
    for (const o of items) placements.set(o,{
      x:items.length>1?o.x:x-(w-1)/2, y:glass.z*.5+lining, z:y-(d-1)/2, yaw
    })
  }
  return placements
}

function showcase(b,w,d,h,raised) {
  const {block}=b
  block(raised?'counterGlass':'caseGlass',0xaedbcf,0,h/2,0,w-.02,h-.086,d-.02)
  if (raised) {
    // Lift even the smallest pieces clear of the bottom rail.
    block('wood',dark,0,.042,0,w-.16,.084,d-.16)
    block('brass',brass,0,.09,0,w-.18,.012,d-.18)
    block('linen',0x802c35,0,lining-.012,0,w-.22,.024,d-.22)
  }
  for(const s of sides) {
    for (const y of [.04,h-.04]) {
      block('wood',dark,s*(w/2-.046),y,0,.083,.081,d)
      block('wood',dark,0,y,s*(d/2-.046),w-.17,.081,.084)
    }
    for (const t of sides) block('brass',brass,s*(w/2-.039),h/2,t*(d/2-.039),.064,h,.064)
  }
}

function ruin(b,o,w,h,d) {
  const {block,box,tower}=b, f=o.frame
  if (o.shape===544) {
    tower('masonry',0x8e877a,0,.13,0,d*.88,.26,d*.88)
    tower('stone',0xb6a58d,0,.44,0,d*.622,.61,d*.622)
    b.rock('stone',0x897e6d,-.11,.73,.07,d*.716,h*.593,d*.661,0,.16,f*.7)
  } else if (o.shape===715) {
    if(abbeyMemorial(b,o))return
    box('stone',0xb9b4a8,0,.42,0,w*.678,.84,d*.321)
    b.cylinder('stone',0xb9b4a8,0,.81,0,w*.682,d*.314,.495,0,half)
    box('masonry',0x857f74,0,.101,0,w*.8,.202,d*.59)
    for (let j=0;j<3;j++) block('iron',0x554f44,0,.43+j*.15,0,w*(.26+j*.05),.028,d*.337)
  } else {
    const width=Math.min(w,d)*.58
    tower('masonry',0x8b8981,0,.155,0,d*.876,.31,d*.876)
    const color=0x7f8180
    b.rock('stone',color,0,h*.49,0,width*1.02,h*1.19,width*.95,.042,0,f*.17)
    for(const s of sides) box('stone',0x746f6d,s*width*.24,h*.47,0,width*.3,h*.814,width*.637,-s*.13)
  }
  b.shade(0,0,0,w*1.6,d*1.6)
}

function shipRail(b,w) {
  for (const s of sides) {
    const x=s*(w/2-.152)
    b.box('wood',dark,x,.68,0,.24,1.359,.267)
    b.box('forged',iron,x,1.31,0,.291,.129,.293)
    b.block('wood',oak,x*.5,.619,0,Math.hypot(x,1),.139,.187,s*Math.atan2(1,Math.abs(x)))
  }
  b.box('wood',oak,0,.16,0,w,.239,.371)
  b.box('wood',oak,0,1.119,0,w,.143,.316)
}

function machinery(b,o,w,h,d) {
  const {block,cylinder,ring}=b
  if (o.shape===917) {
    cylinder('wood',oak,0,h/2,0,.339,h,.339)
    for(const t of [.12,h-.134]) cylinder('forged',iron,0,t,0,.418,.153,.418)
  } else if (o.shape===880 || o.shape===862) {
    const horizontal=o.frame!==1
    cylinder('wood',oak,0,.208,0,.271,1.035,.271,horizontal?half:0,horizontal?0:half)
    cylinder('forged',iron,0,.208,0,.335,.105,.335,horizontal?half:0,horizontal?0:half)
  } else if (o.shape===933) {
    block('wood',dark,0,.44,0,w*.961,.894,d*.731)
    block('boards',oak,0,.871,0,w,.131,d*.951)
    for(const s of sides) block('wood',dark,s*.788,1.424,0,.119,1.992,.171)
    block('wood',oak,0,2.361,0,w,.19,.213)
    block('forged',iron,0,1.519,0,.217,1.569,.043)
    for (const t of [1.071,2.16]) block('forged',iron,0,t,0,1.66,.115,.094)
  } else {
    // Each pair of sprites describes a single waterwheel. Their drawing
    // lifts differ between towns, but the mill shafts are at lift three.
    // Seat the axle on the shaft and dip the lower paddles into the stream.
    if (o.shape===934 || o.shape===941) return
    const minoc=o.shape===951, reach=minoc?7.45:-4.15
    b.origin(o.x-.5,1.705,o.y+(minoc?-1:1),-half)
    const r=2.224
    for (const s of sides) {
      ring('wood',dark,0,0,s*d*.36,r*2.012,r*2.012,1.386)
      const side=s*.997
      block('masonry',0x9f9485,0,-1.63,side,.883,.778,.523)
      block('wood',dark,0,-.61,side,.318,1.61,.224)
      block('forged',iron,0,.011,side,.527,.559,.268)
      for(const t of sides) block('wood',oak,t*.487,-.831,side,.123,1.616,.159,t*.673)
    }
    cylinder('wood',oak,0,0,reach*.5,.257,Math.abs(reach),.257,0,half)
    cylinder('forged',iron,0,0,0,r*.216,d+.556,r*.216,0,half)
  }
}

export function millPaddles(b,d){
  const r=2.224
  b.origin(0,0,0,-half)
  for(let i=0;i<24;i++){
    const a=(i+.5)*Math.PI/12
    const x=Math.cos(a)*r, y=Math.sin(a)*r
    b.block('wood',oak,x*.45,y*.45,0,r*.881,.109,.169,a)
    b.block('boards',oak,x*.922,y*.922,0,.483,.105,d*.944,a)
    for(const s of sides)b.block('forged',iron,x*.813,y*.813,s*d*.321,.145,.152,.108,a)
  }
}

// Some dust in Skara Brae is still at an upper storey's drawing lift
// where the floor is missing. A patch can span two adjoining tables.
function supportedDust(o,objects) {
  if (!o.z) return true
  const surfaces=objects.filter(p=>p.z+p.h===o.z && !p.actor &&
    (isDeck(p) || p.name==='table' || p.name==='desk'))
  for (let x=o.x;x>o.x-o.w;x--) for (let y=o.y;y>o.y-o.d;y--)
    if (!surfaces.some(p=>x<=p.x && x>p.x-p.w && y<=p.y && y>p.y-p.d)) return false
  return true
}

export function townProp(b,o,name,w,h,d,objects=[],mirrors) {
  if (prismwork(b,o)) return true
  const {shape:s,frame:f}=o
  const {box,block,shade}=b
  if (s===289 && f<2) stageFlat(b,f,w,h)
  else if (s===518) showcase(b,w,d,h,o.z===2)
  else if (s===671 || s===960 || s===993) {
    const count = s===671 ? 5 : 2
    for(let i=0;i<count;i++) {
      const height = h*(.56+.29*Math.cos(i*2+f))
      const rx = Math.sin(f+i*3.68)*.52, rz = Math.cos(f+i*3.68)*.4
      b.cylinder('plaster',chalk,rx,height*.44,rz,height*.27,height*.88,height*.27)
      b.ball('plaster',0xd6b996,rx,height*.811,rz,height*.921,height*.164,height*.921)
      b.ball('plaster',f%2?0xa54939:0x9a684d,rx,height*.956,rz,height,height*.417,height)
    }
    shade(0,0,0,w+.38,d+.43)
  }
  else if (s===715 || s===544 || s===894 || s===634) ruin(b,o,w,h,d)
  else if (bridgeRail(s)) bridgeTimbers(o,b.block,b.near)
  else if (s===775) shipRail(b,w)
  else if ([880,862,917,933,934,941,942,951].includes(s)) machinery(b,o,w,h,d)
  else if (s===984 || s===923) {
    box('wood',oak,0,.141,0,w-.056,.278,.619)
    shade(0,0,0,w+.48,1.294)
  } else if (s===224 || s===209 || s===204 || s===207) {
    if (!supportedDust(o,objects)) return true
    const soot=s===204 || s===207
    const spread=o.z ? .89 : 1.45
    shade(0,0,0,w*spread,d*spread)
    if (soot) b.puddle('iron',0x433632,0,.014+f*.001,0,w*.852,d*.93,1,0,-half,.13*f)
    // Scatter fine flecks of ash directly on the surface.
    if (b.near) for(let i=0;i<22;i++) {
      const a=i*2.4+o.x+o.y*.5+f, r=.36*Math.sqrt((i+.5)/22)
      const size=.068+.033*Math.sin(i*4.61+f)
      b.triangle('plaster',soot?0x60554b:0x706052,Math.cos(a)*w*r,.02,Math.sin(a)*d*r,
        size,size*.56,1,0,-half,a*3)
    }
  } else if (s===681) {
    b.jar('polished',cloth[f%6],0,0,0,.414,.57,.414)
    b.ring('brass',brass,0,.44,0,.34,.34,.118,0,half)
    shade(0,0,0,.743,.742)
  } else if (s===819) {
    b.cask('wood',oak,0,0,0,.949,h,.949)
    for(const y of [.113,.274,.739,.894]) {
      const size=(.484+.071*Math.sin(y*Math.PI))*1.77
      b.cylinder('forged',iron,0,y*h,0,size,.052,size)
    }
    b.cylinder('wood',dark,.19,h-.013,0,.104,.04,.104)
    shade(0,0,0,1.5,1.5)
  } else if (/rug|carpet/.test(name) && s!==840) {
    const y=h+.029
    if(h>0) block('wood',dark,0,h/2,0,w,h,d)
    b.panel('tapestry',0xffffff,0,y,0,w,d,1,0,-half)
  } else if (/tapestry|painting|mirror|curtain/.test(name)) {
    const curtain=name==='curtain', painting=name==='painting', mirror=name==='mirror'
    const width=w*.898
    if (painting || mirror) {
      box('wood',dark,0,h*.5,0,width,h,.154)
      for(const t of sides) {
        block('brass',brass,0,h*(.5+t*.451),0,width-.106,.04,.207)
        block('brass',brass,t*(width*.5-.067),h*.5,0,.041,h*.93,.212)
      }
    } else {
      b.cylinder('brass',brass,0,h-.04,0,.063,w,.063,half)
      for (const t of sides) b.ball('brass',brass,t*w*.478,h-.04,0,.135,.135,.135)
    }
    if (curtain) {
      for(let j=0;j<18;j++) {
        const size=width/18
        block('plaster',cloth[(f>>1)%6],size*(j-8.5),h*.483,Math.sin(j*1.83)*.047,size*1.26,h*.948,.064,0,0,j%2?.46:-.46)
      }
    } else if (mirror) {
      block('polished',0x66808b,0,h*.5,0,width-.146,h*.897,.175)
      mirrors?.push({center:b.point(0,h*.5,.09),yaw:s===268?half:0,width:width-.146,height:h*.897})
    }
    else for(const t of sides) b.panel(painting?'painting':'tapestry',0xffffff,0,h*.498,t*(painting?.085:.012),
      width-.148,h*.894,1,0,0,t>0?0:Math.PI)
  } else if (s===675 && ![1,6,13,15].includes(f&31) && /quill|document/.test(name)) {
    b.block('plaster',chalk,0,.018,0,.458,.031,.586,0,0,.171)
    for(let i=0;i<6;i++) block('iron',iron,0,.034,.061*i-.177,.272,.007,.012,0,0,.171)
    if (name.includes('quill')) {
      b.jar('polished',0x384246,.219,0,.163,.212,.202,.212)
      b.rock('plaster',0xefdfbf,.294,.397,.159,.081,.472,.059,-.342)
    }
  } else return false
  return true
}
