import * as T from './lib/three.module.min.js'

const half=Math.PI/2, sides=[-1,1]
const gold=0xe7b556, bronze=0x936437, silver=0xa9b6c5, slate=0x30303d, obsidian=0x1d1b2b
const azure=0x275fca, ice=0x6eabfc
const polar=(r,a)=>[r*Math.sin(a),-r*Math.cos(a)]
const at=(x,y,z)=>[x,y,z]

// Keep thin inlaid lines in the same batches as the stonework, even when
// they run obliquely across a joint or up the face of a crystal.
function line(b,finish,tint,[x,y,z],[u,v,w],width,depth=width) {
  const dx=u-x,dy=v-y,dz=w-z
  b.block(finish,tint,(x+u)/2,(y+v)/2,(z+w)/2,Math.hypot(dx,dy,dz)+width*.16,
    depth,width,Math.atan2(dy,Math.hypot(dx,dz)),0,Math.atan2(-dz,dx))
}

function emblem(b,f,project,r,width,finish,tint) {
  const n=[20,4,3][f]
  for(let i=0;i<n;i++) {
    const point=j=>project(...polar(r,(j+(f===1?.5:0))*4*half/n))
    line(b,finish,tint,point(i),point(i+1),width)
  }
}

// The shape's height is two lifts. Keep the rim and all the engraved
// detail below that plane so an inserted prism sits on the actual socket.
function pedestal(b,frame) {
  const f=frame%3, marble=frame<3?0xcac5b3:0x243976
  b.shade(0,0,0,1.66,1.66)
  for(const [y,h,w,finish,tint] of [
    [.066,.132,.985,'stone',0x6f6e77],[.149,.042,.907,'brass',bronze],
    [.209,.087,.842,'plaster',marble],[.495,.52,.724,'plaster',marble],
    [.761,.074,.816,'plaster',marble],[.812,.041,.875,'brass',bronze],
    [.883,.108,.963,'forged',slate],[.957,.072,.906,'polished',0x424352]
  ])b.tower(finish,tint,0,y,0,w,h,w,0,0,half/2)
  b.cylinder('polished',obsidian,0,.993,0,.763,.006,.763)
  emblem(b,f,(x,z)=>at(x,.993,z),[.286,.354,.339][f],.013,'flame',ice)
  if(!b.near)return
  for(const y of [.278,.71,.855,.913]) {
    const w=y>.8?.972:.732
    b.tower('brass',gold,0,y,0,w,.014,w,0,0,half/2)
  }
  for(let i=0;i<8;i++) {
    const a=(i+.5)*half/2,x=Math.sin(a),z=Math.cos(a)
    b.cylinder('brass',bronze,.358*x,.496,.358*z,.034,.414,.034)
    for(const y of [.302,.69])b.ball('brass',gold,.357*x,y,.357*z,.059,.053,.059)
  }
  // Repeat the socket glyph on the sides, visible from floor level.
  for(let i=0;i<4;i++) {
    const a=i*half,x=Math.sin(a),z=Math.cos(a)
    b.beam('brass',bronze,.341*x,.49,.341*z,.236,.285,.031,0,0,a)
    b.block('polished',obsidian,.358*x,.49,.358*z,.211,.254,.011,0,0,a)
    emblem(b,f,(u,v)=>at(.37*x+z*u,.493-v,.37*z-x*u),.089,.012,'flame',ice)
  }
}

// A tetrahedron stands on a triangular base, with one pole pointing up.
// Flat normals put the three distinct facets in the inventory light.
const corners=[0,1,2].map(i=>{
  const [x,z]=polar(.304,i*4*half/3)
  return at(x,.008,z)
})
corners.push(at(0,.487,0))
const tetra=new T.BufferGeometry()
tetra.setAttribute('position',new T.Float32BufferAttribute([0,1,2, 1,0,3, 2,1,3, 0,2,3].flatMap(i=>corners[i]),3))
tetra.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(24),2))
tetra.computeVertexNormals()
const meridian=new T.TorusGeometry(.486,.014,5,24)
const globe=new T.SphereGeometry(.5,24,16)

export {line as prismLine}

export function prism(b,f,enclosed=false) {
  if(!enclosed)b.shade(0,0,0,.964,.964)
  if(f===0) {
    const ring=b.primitive(meridian),orb=b.primitive(globe)
    orb('polished',0x332f43,0,.249,0,.488,.488,.488)
    for(const a of [0,half])ring('brass',silver,0,.249,0,.496,.496,.496,0,0,a)
    ring('flame',azure,0,.249,0,.499,.499,.499,0,half)
    // Repeat the blue aperture of the generator on its recovered prism.
    // Set the silver rim and eight small studs into the curved surface.
    for(const s of sides) {
      for(const [r,z,finish,tint] of [[.119,.213,'brass',silver],[.105,.22,'brass',gold],[.092,.227,'flame',ice]])
        ring(finish,tint,0,.249,z*s,2*r,2*r,.296)
      orb('polished',azure,0,.249,.219*s,.197,.197,.061)
      for(let i=0;i<8;i++) {
        const [x,y]=polar(.115,i*half/2)
        b.ball('flame',ice,x,.249+y,.217*s,.016,.016,.016)
      }
    }
    for(const s of sides) {
      ring('brass',silver,0,.249+.206*s,0,.259,.259,.352,0,half)
      ring('brass',silver,0,.249+.21*s,0,.243,.243,.294,0,half)
      b.ball('flame',ice,0,.249+.243*s,0,.032,.01,.032)
    }
  } else if(f===1) {
    b.beam('polished',0x242031,0,.238,0,.471,.471,.471)
    for(const s of sides)for(const t of sides) {
      b.block('brass',silver,.228*s,.238,.228*t,.018,.453,.018)
      b.block('brass',silver,0,.238+.228*s,.228*t,.454,.017,.017)
      b.block('brass',silver,.228*t,.238+.228*s,0,.017,.017,.454)
      for(const u of sides)
        b.beam('brass',bronze,.216*s,.238+.216*u,.216*t,.043,.043,.043)
    }
    // Inset the same concentric blue square on the four faces and
    // crown. Keep the base level for the socket on the Black Gate dais.
    const faces=[(x,y,d)=>at(x,.238+d,y)]
    for(const s of sides)faces.push((x,y,d)=>at(x,.238+y,d*s),(x,y,d)=>at(d*s,.238+y,x))
    for(const face of faces) {
      const square=(r,z,k,tint,finish='brass')=>emblem(b,1,(x,y)=>face(x,y,z),r,k,finish,tint)
      square(.266,.236,.007,bronze)
      square(.163,.237,.014,silver)
      square(.139,.239,.008,azure,'flame')
      square(.077,.239,.007,ice,'flame')
      for(const s of sides)for(const t of sides) {
        line(b,'brass',gold,face(.191*s,.191*t,.237),face(.114*s,.114*t,.237),.009)
        b.foliage('flame',ice,...face(.15*s,.15*t,.242),.016,.016,.016)
      }
      b.foliage('flame',azure,...face(0,0,.237),.029,.029,.029)
    }
  } else {
    b.primitive(tetra)('polished',0x373147,0,0,0,1,1,1)
    for(let i=0;i<3;i++) {
      line(b,'brass',silver,corners[i],corners[(i+1)%3],.014)
      line(b,'brass',silver,corners[i],corners[3],.015)
      const point=j=>corners[j].map((p,k)=>p*.7+corners[3][k]*.3)
      line(b,'flame',azure,point(i),point((i+1)%3),.014)
    }
  }
}

// Shapes 168/0..3 are the visible runs of the triangle. The other
// orientations are blank collision tiles in the original art. The script
// advances all frames by eight per solved socket, then removes the field.
export function barrierRun(o) {
  const f=o.frame%8
  if(f>=4)return
  const band=Math.floor(o.frame/8)
  let x=o.x-1,z=o.y,dx=2,dz=0
  if(f===0) {
    // The last two south-edge records overlap by one tile.
    if(o.x===2606&&o.y===2600)x++
  } else {
    const tip=f===3||o.x===2599&&o.y===2589
    dx=(f===2?-1:1)*(tip?2:1)
    dz=2
    x=o.x-(f===2?1:0)-dx/2
  }
  return {x,z,dx,dz,band}
}

function barrier(b,o) {
  const run=barrierRun(o)
  if(!run)return
  const {x,z,dx,dz,band}=run,length=Math.hypot(dx,dz)
  b.origin(x,o.z*.5,z,Math.atan2(-dz,dx))
  const height=1.024-.34*band
  for(const a of [0,Math.PI])b.panel('caseGlass',0x183581,0,height/2,0,length,height,1,0,0,a)
  for(let i=0;i<3-band;i++) {
    const y=.293+i*.34
    b.block('flame',0x083689,0,y,0,length,.012,.01)
  }
}

// Nine five-tile stones make up one dais. The middle stone owns the whole
// inlay so the lines meet cleanly at the joints and disappear with it.
function dais(b,f) {
  b.block('masonry',0x514f58,0,.189,0,4.991,.378,4.991)
  b.beam('stone',0x83808a,0,.429,0,4.993,.13,4.993)
  if(f!==4)return
  const trace=(x,z,u,v,width=.082)=>{
    line(b,'brass',gold,at(x,.492,z),at(u,.492,v),width,.013)
    line(b,'flame',0x88592a,at(x,.498,z),at(u,.498,v),width*.38,.003)
  }
  trace(-6.25,5.94,6.25,5.94)
  for(const s of sides) {
    trace(0,-6,s*6.25,5.94)
    trace(s*.21,-4.65,s*.21,-2.22,.13)
    trace(s*.21,-4.65,s*.78,-3.24,.142)
    trace(s*3.37,5.22,s*4.35,4.17,.19)
    trace(s*4.35,4.17,s*5.29,5.22,.19)
    trace(s*.4,1.97,s*3.48,1.97)
    trace(s*.86,2.05,s*.86,3.19)
    for(const [x,z,r] of [[.92,-2.69,.185],[4.31,5.19,.194],[1.83,3.74,.235]]) {
      b.cylinder('brass',gold,x*s,.491,z,2*r,.014,2*r)
    }
  }
  for(const r of [3.56,1.5]) {
    const n=48
    for(let i=0;i<n;i++) {
      const [x,z]=polar(r,4*half*i/n),[u,v]=polar(r,4*half*(i+1)/n)
      if(r>2||z>=0)trace(x,2+z,u,2+v,.11)
    }
  }
  trace(0,3.48,0,5.37,.115)
}

function gate(b) {
  // A lightless plane inset deep within a bevelled blackrock surround.
  b.shade(0,0,0,6.4,2.79)
  b.block('flame',0x020106,0,1.72,0,4.27,3.22,.09)
  for(const [w,h,d,r,finish,colour] of [
    [5,3.5,.791,.318,'stone',0x514957],
    [4.54,3.266,.574,.172,'forged',0x68626c],
    [4.29,3.127,.378,.123,'polished',obsidian],
    [4.12,3.026,.214,.036,'flame',0x34215e]
  ]) {
    b.beam(finish,colour,0,h-r/2,0,w,r,d)
    for(const s of sides)b.beam(finish,colour,s*(w-r)/2,(h-r)/2,0,r,h-r,d)
  }
  b.beam('polished',0x302934,0,.082,0,4.72,.164,.787)
  for(const s of sides) {
    for(const y of [.078,.421,2.984,3.421]) {
      b.beam('polished',0x24212e,s*2.29,y,0,.418,.138,.899)
      b.block('iron',0x89818c,s*2.29,y,0,.42,.029,.92)
    }
    if(!b.near)continue
    for(const y of [3.247,3.425])b.block('iron',0x777581,0,y,s*.398,4.37,.019,.015)
    for(const [x,f] of [[-.373,1],[0,0],[.373,2]]) {
      b.beam('polished',slate,x,3.336,s*.412,.307,.291,.063)
      emblem(b,f,(u,v)=>at(x+u,3.336-v,s*.445),.103,.014,'flame',0x897b60)
    }
    for(const t of sides) {
      b.block('iron',0x716b82,t*2.37,1.59,s*.398,.024,3.137,.015)
      for(const u of [-1,1]) {
        b.beam('forged',0x564c51,t*2.317,1.71+u*.826,s*.408,.156,.874,.086)
        b.beam('polished',obsidian,t*2.317,1.71+u*.648,s*.449,.081,.552,.036)
        b.beam('iron',0x766c78,t*2.317,1.71+u*.435,s*.468,.072,.072,.018,half/2)
      }
      for(let i=0;i<7;i++) {
        const x=t*(.713+i*.214)
        b.block('polished',obsidian,x,3.337,s*.399,.105,.105,.053,half/2)
        b.block('iron',0x8d8393,x,3.337,s*.427,.056,.056,.012,half/2)
      }
      b.beam('polished',obsidian,t*2.305,1.705,s*.402,.24,.24,.069,half/2)
      b.rock('brass',silver,t*2.305,1.705,s*.434,.164,.164,.061)
      for(const y of [.24,3.327]) {
        b.beam('polished',0x17171e,t*2.34,y,s*.451,.203,.203,.04,half/2)
        b.block('brass',silver,t*2.34,y,s*.473,.107,.107,.014,half/2)
        b.foliage('flame',0x7742af,t*2.34,y,s*.478,.102,.102,.04)
      }
    }
  }
}

function transmuter(b,f) {
  const a=f*half/2
  const point=t=>[t*Math.cos(a),t*Math.sin(a)]
  const rod=(finish,tint,pos,h,d)=>{
    const [x,z]=point(pos)
    b.cylinder(finish,tint,x,.095,z,d,h,d,half,0,-a)
  }
  b.shade(0,0,0,1.88,.74)
  rod('polished',0x591860,0,1.47,.098)
  rod('forged',slate,-.493,.416,.126)
  for(const x of [-.713,-.281,.553,.66])rod('brass',gold,x,.039,.162)
  for(let i=0;i<7;i++)rod('brass',bronze,-.655+i*.052,.016,.134)
  for(const t of [-.78,.791]) {
    const [x,z]=point(t)
    b.rock('polished',0x702282,x,.095,z,.183,.182,.183)
    b.foliage('flame',t>0?0xaf60d7:0x582281,x,.132,z,.143,.136,.144)
  }
}

export function prismwork(b,o) {
  const {shape:s,frame:f}=o
  if(s===577&&f<6)pedestal(b,f)
  else if(s===981&&f<3)prism(b,f)
  else if(s===168&&f<24)barrier(b,o)
  else if(s===412&&f<9)dais(b,f)
  else if(s===305&&f===0)gate(b)
  else if(s===771&&f<5)transmuter(b,f)
  else return false
  return true
}
