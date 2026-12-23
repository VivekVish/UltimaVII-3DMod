import * as T from './lib/three.module.min.js'
import {prismLine as strut} from './arch-prisms.js'

// 0124 names the tiles one step south of these seats. Each is drawn as
// two adjacent halves in the supplied world. Their neighbours are still
// ordinary furniture, even when they share the same shape number.
const seats=[[2775,2180],[2727,2276],[2615,2468],[2615,2516],[2791,2516]]
export const gateThrone=o=>o.shape===292&&o.z===0&&
  seats.some(([x,y])=>x===o.x&&y===o.y&&o.frame===(y===2180?18:22))
const sides=[-1,1],half=Math.PI/2
const alabaster=0xbcb29b,ebony=0x292932,slate=0x66616a,bronze=0x996130
const gold=0xd8ae62,bright=0xfee9a8,pewter=0xb7b9bf,velvet=0x47602a
let loop,horns

// Smoothly shrink each silver tube along the sweep, with fine collars
// near the ferrule and an uninterrupted curved highlight at its point.
function sweptHorn(side){
  const arc=new T.CatmullRomCurve3([
    [.049,1.691,-.27],[.221,1.827,-.262],[.311,1.987,-.26],
    [.33,2.124,-.265],[.292,2.25,-.292],[.18,2.357,-.32]
  ].map(([x,y,z])=>new T.Vector3(x*side,y,z)))
  const g=new T.TubeGeometry(arc,32,.095,12,false)
  const p=g.attributes.position,d=new T.Vector3()
  for(let i=0;i<=32;i++){
    const t=i/32,c=arc.getPointAt(t)
    const scale=Math.pow(1-t,.748)*(i===8||i===10?1.18:1)
    for(let j=0;j<=12;j++){
      const k=i*13+j
      d.fromBufferAttribute(p,k).sub(c).multiplyScalar(scale).add(c)
      p.setXYZ(k,d.x,d.y,d.z)
    }
  }
  g.computeVertexNormals()
  return g
}
function virtueCrest(b) {
  // A silver ankh rises clear of the backrest. The loop stays open so
  // its silhouette reads against the blue tapestry across the room.
  loop??=new T.TorusGeometry(.32,.066,10,36)
  const ring=b.primitive(loop)
  ring('brass',pewter,0,1.965,-.265,.747,1,.99)
  b.beam('brass',pewter,0,1.375,-.265,.157,.531,.122)
  b.beam('brass',pewter,0,1.641,-.265,.906,.145,.129)
  for(const s of sides){
    b.beam('brass',gold,.408*s,1.641,-.265,.107,.216,.146)
    ring('brass',gold,0,1.965,-.265+.066*s,.744,1,.217)
  }
  b.block('brass',gold,0,1.4,-.204,.031,.352,.015)
  b.block('brass',gold,0,1.642,-.194,.718,.029,.022)
  b.tower('brass',bronze,0,1.641,-.184,.214,.048,.214,0,half)
  b.rock('polished',0x194c9a,0,1.641,-.152,.162,.171,.107)
  b.foliage('flame',0x518ecc,0,1.641,-.099,.051,.079,.023)
}

// The dark counterpart has a horned silver finial and red jewel.
// Taper the two swept horns into their points rather than drawing a
// flat silhouette. The same mounting pin passes through both collars.
function changeCrest(b){
  horns??=sides.map(sweptHorn)
  b.cylinder('wood',bronze,0,1.45,-.264,.181,.584,.181)
  for(const y of [1.314,1.57,1.65])b.cylinder('brass',gold,0,y,-.264,.204,.041,.204)
  b.tower('brass',pewter,0,1.826,-.264,.454,.201,.454,0,half)
  b.rock('polished',ebony,0,1.824,-.157,.374,.346,.159)
  b.rock('polished',0x9d1627,0,1.824,-.091,.205,.264,.102)
  b.foliage('flame',0xad1b18,0,1.824,-.039,.093,.151,.042)
  for(const s of sides){
    b.primitive(horns[s===1?1:0])('brass',pewter,0,0,0,1,1,1)
    b.beam('brass',gold,s*.109,1.732,-.148,.041,.261,.041,s*.477)
    for(const t of sides)strut(b,'brass',bright,[0,1.824+t*.141,-.085],[s*.116,1.824,-.086],.016)
  }
}

function throne(b,o,lights) {
  const virtue=o.frame===18,stone=virtue?alabaster:slate,inset=virtue?0x233759:ebony
  b.origin(o.x+.5,0,o.y)
  b.shade(0,0,0,3.36,1.99)
  for(const [y,h,w,d,m,c] of [
    [.062,.124,1.981,.994,'terfinStone',stone],[.135,.03,1.909,.958,'brass',bronze],
    [.253,.217,1.779,.867,'terfinStone',stone],[.382,.053,1.847,.919,'brass',gold],
    [.451,.109,1.936,.964,'terfinStone',stone]
  ])b.beam(m,c,0,y,0,w,h,d)
  b.beam('linen',velvet,0,.546,.102,1.518,.151,.779)
  b.block('brass',bronze,0,.549,.489,1.532,.013,.009)
  b.beam('terfinStone',stone,0,.91,-.353,1.788,1.194,.251)
  b.beam('brass',bronze,0,.937,-.215,1.491,.761,.077)
  b.beam('linen',inset,0,.937,-.148,1.45,.722,.092)
  // Lozenges pressed into the upholstered panel, with recessed gold
  // studs at the intersections. The seat itself stays clear.
  for(let i=-3;i<=3;i++)for(let j=0;j<3;j++){
    const x=i*.174,y=.767+.173*j
    if((i+j)%2)continue
    for(const s of sides)for(const t of sides)
      b.block('linen',virtue?0x394d6b:0x403d45,x+.087*s,y+.087*t,-.101,.245,.012,.008,s*t*.785)
    b.ball('brass',gold,x,y,-.1,.047,.047,.03)
  }
  for(const s of sides) {
    const x=.834*s
    b.beam('terfinStone',stone,x,.721,.093,.278,.557,.757)
    b.beam('brass',bronze,x,.99,.064,.309,.053,.842)
    b.beam('terfinStone',stone,x,1.053,.055,.321,.087,.881)
    b.beam('brass',bronze,x,.748,.467,.174,.401,.041)
    b.block('polished',inset,x,.743,.491,.132,.349,.015)
    b.block('brass',gold,x,.747,.498,.101,.101,.016,half/2)
    b.block('polished',inset,x,.747,.51,.054,.054,.018,half/2)
    for(const dy of [-.124,.124])b.tower('brass',bright,x,.747+dy,.501,.036,.017,.036,0,half)
    b.block('brass',bronze,.764*s,1.211,-.211,.051,.621,.057)
    b.beam('terfinStone',stone,.626*s,1.409,-.298,.529,.197,.268,-s*.371)
    b.tower('brass',bronze,.801*s,1.506,-.326,.201,.048,.201)
    b.rock('polished',inset,.801*s,1.601,-.326,.161,.196,.161)
    for(let j=0;j<4;j++){
      const u=(.133+j*.191)*s
      b.block('brass',bronze,u,.254,.439,.121,.121,.026,half/2)
      b.block('polished',inset,u,.254,.455,.077,.077,.018,half/2)
    }
  }
  b.beam('brass',gold,0,1.507,-.289,.863,.053,.236)
  if(virtue)virtueCrest(b)
  else changeCrest(b)
  // Catch light from the crest on the seat and its engraved arms.
  lights.push([...b.point(0,1.55,.832),virtue?1.21:1.73])
}

function column(b,round){
  const shaft=round?b.cylinder:b.box,stone=round?alabaster:slate
  b.shade(0,0,0,3.286,3.287)
  shaft('terfinStone',stone,0,1.25,0,1.439,2.41,1.439)
  for(const s of sides){
    for(const [step,h,d,m,tint] of [[.086,.172,1.984,'terfinStone',stone],
      [.185,.026,1.896,'brass',bronze],[.26,.125,1.741,'terfinStone',stone],
      [.354,.062,1.602,'brass',gold],[.425,.08,1.521,'polished',ebony]])
      shaft(m,tint,0,1.25+s*(1.25-step),0,d,h,d)
  }
  for(let i=0;i<(round?12:4);i++){
    const a=i*half/(round?3:1),x=Math.sin(a),z=Math.cos(a)
    for(const k of round?[0]:[-.61,0,.61]){
      const u=.72*x+k*z,v=.72*z-k*x
      b.block('brass',bronze,u,1.25,v,.039,1.627,.029,0,0,a)
      for(const s of sides)b.block('brass',gold,u,1.25+.652*s,v,.128,.128,.039,half/2,0,a)
    }
  }
}

// Four actual 338 light sources in each room. Keep their flame at the
// engine's lamp height, just above the gilt or crimson wax.
function lightStand(b,virtue){
  b.shade(0,0,0,.913,.913)
  b.candlestick('brass',virtue?gold:pewter,0,0,0,1.46,1.135,1.46)
  b.cylinder('linen',virtue?0xfad358:0x902737,0,.766,0,.132,.389,.132)
  b.cylinder('iron',ebony,0,.951,0,.022,.104,.022)
  b.fire('flame',virtue?0xffc433:0x489bff,0,.968,0,1.28,1.24,1.28)
  b.fire('flame',0xfff8d4,0,.972,.031,.786,.771,.79)
  for(const a of [0,half,-half])b.panel('aura',0xffbb6b,0,1.066,0,1.46,1.49,1,0,0,a)
}

export function throneProp(b,o,lights){
  const {shape:s,frame:f,x,y}=o
  if(o.z!==0||x<2611||x>2797||y<2178||y>2522)return false
  if(s!==292&&s!==897&&s!==338&&s!==687)return false
  for(const [u,v] of seats){
    const dx=x-u,dy=y-v,virtue=v===2180
    if(s===292&&!dx&&!dy&&f===(virtue?18:22))throne(b,o,lights)
    else if(s===897&&dx===1&&!dy&&f===(virtue?0:1))return true
    else if(s===687&&(dx===-4||dx===6)&&(dy===-2||dy===6))column(b,virtue)
    else if(s===338&&(dy===-2&&(dx===-3||dx===4)||dy===-1&&(dx===-4||dx===5)))lightStand(b,virtue)
    else continue
    return true
  }
  return false
}
