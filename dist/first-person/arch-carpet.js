import * as T from './lib/three.module.min.js'
import {weaveCarpet} from './arch-carpet-weave.js'

const {PI,sin,cos,abs,pow}=Math
const blue=0x264787, night=0x121f44, gold=0xd69843, flax=0xffdf91
const round=t=>Math.sign(t)*pow(abs(t),.53)
const key=(x,y,z)=>z*16777216+y*4096+x

// Share the silk batch with the moving edge cords. Negative channels mark
// moving cloth, unpatterned cord and the reflected heading respectively.
// World geometry, display rugs, cushions and passengers stay at rest.
function flightPaint(dye,turn,cord=false) {
  const c=new T.Color(dye)
  c.r=-c.r
  if(cord)c.g=-c.g
  if(turn)c.b=-c.b
  return c
}

function silkMotion(shader) {
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  shader.uniforms.flightTime={get value(){return reduced?.matches?0:performance.now()*.001}}
  shader.vertexShader=shader.vertexShader
    .replace('#include <common>', `#include <common>
      uniform float flightTime;
      varying float cord;
      float drift(vec2 p) {
        // Only the free outer tile ripples. Each end and its fringe move
        // together, even after the engine rotates all the authored tiles.
        vec2 margin=smoothstep(vec2(5.35,2.),vec2(6.,3.),abs(p));
        return (.082 * margin.x + .064 * margin.y) *
          (sin(p.x*1.48 + p.y*.89 - flightTime*1.87) +
           .31*sin(p.x*2.83 - p.y*2.24 - flightTime*2.81));
      }`)
    .replace('#include <color_vertex>', `#include <color_vertex>
      cord = color.g < 0. ? 1. : 0.;
      vColor = abs(vColor);`)
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      float lift=0.;
      if(color.r < 0.) {
        vec2 p = (uv-.5)*vec2(12.,-6.);
        lift = drift(p);
        if(color.g > 0.) {
          vec2 slope = vec2(drift(p+vec2(.01,0.))-lift,drift(p+vec2(0.,.01))-lift)*100.;
          if(color.b<0.) slope=vec2(-slope.y,slope.x);
          objectNormal.xz -= slope*objectNormal.y;
        }
      }`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.y += lift;`)
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <common>', `#include <common>
      varying float cord;`)
    .replace('#include <map_fragment>', `if(cord < .5) {
        #include <map_fragment>
      }`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      // Inlaid gilt threads pick up the sky along the woven motifs.
      roughnessFactor -= .38*smoothstep(.08,.48,diffuseColor.r-diffuseColor.b);`)
}

let silk
export function carpetSilk() {
  if(silk)return silk
  const settings={side:T.DoubleSide,roughness:.84,vertexColors:true}
  if(typeof document==='undefined'){
    const plain=new T.MeshStandardMaterial({...settings,color:blue})
    plain.onBeforeCompile=silkMotion
    return plain
  }
  const sheet=document.createElement('canvas')
  sheet.width=2048
  sheet.height=1024
  const threads=weaveCarpet(sheet)
  const map=new T.CanvasTexture(sheet)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  const bump=new T.DataTexture(threads,128,128,T.RedFormat)
  bump.repeat.set(16,8)
  bump.wrapS=bump.wrapT=T.RepeatWrapping
  bump.magFilter=T.LinearFilter
  bump.minFilter=T.LinearMipMapLinearFilter
  bump.generateMipmaps=bump.needsUpdate=true
  silk=new T.MeshStandardMaterial({...settings,map,bumpMap:bump,bumpScale:.0027})
  silk.onBeforeCompile=silkMotion
  return silk
}

// The original 292/13 sprite is a folded blue cushion with gilt tassels.
// Sink the padding around the centre button. Its welt follows the same
// rounded rectangular section, including on the sloping backrest.
let cushion,welt,embroidered,stitch
function seat(b,o) {
  b.origin(o.x,o.z*.5,o.y,(2-o.frame%4)*PI/2)
  if(!b.near){
    b.ball('linen',blue,0,.24,0,1,.52,.96)
    b.ball('linen',night,0,.688,-.372,.96,.264,1.033,0,1.405)
    return
  }
  if(!cushion){
    cushion=new T.SphereGeometry(.5,24,14)
    const p=cushion.attributes.position
    for(let i=0;i<p.count;i++){
      const x=round(p.getX(i)*2),z=round(p.getZ(i)*2)
      const r=x*x+z*z
      const tuck=.29*Math.exp(-6*r)+.038*cos(24*x)*sin(24*z)*r
      p.setXYZ(i,x*.5,round(p.getY(i)*2)*(.5-tuck),z*.5)
    }
    cushion.computeVertexNormals()
    // Continue the pattern around the curved edges to the welt. Projecting
    // straight through the pad would stretch the stars into long streaks.
    embroidered=cushion.clone()
    stitch=cushion.clone()
    for(let i=0;i<p.count;i++){
      const overhang=1+.27*pow(1-abs(p.getY(i))*2,2)
      const u=p.getX(i)*overhang,v=p.getZ(i)*overhang
      embroidered.attributes.uv.setXY(i,(304+u*300)/1200,.5-v*.50)
      stitch.attributes.uv.setXY(i,(155+u*124)/1200,.5-v*.19)
    }
    welt=new T.TorusGeometry(.5,.014,4,32)
    const q=welt.attributes.position
    for(let i=0;i<q.count;i++){
      const x=q.getX(i),y=q.getY(i),r=Math.hypot(x,y)
      q.setXYZ(i,round(x/r)*r,q.getZ(i),-round(y/r)*r)
    }
    welt.computeVertexNormals()
  }
  const piping=b.primitive(welt)
  b.primitive(cushion)('linen',night,0,.147,0,1,.31,.96)
  b.primitive(stitch)('silk',0xc9e3ff,0,.36,.061,.99,.33,.853)
  piping('linen',0x932e27,0,.147,0,1,.93,.961)
  piping('brass',gold,0,.368,.061,.996,.69,.86)
  const pitch=1.405
  b.primitive(embroidered)('silk',0xfbf7fb,0,.688,-.372,.96,.264,1.033,0,pitch)
  piping('brass',gold,0,.688,-.372,.97,.78,1.04,0,pitch)
  b.shade(0,.013,0,1.57,1.52)
  for(const side of [-1,1])b.ball('brass',gold,0,.688,-.372+side*.072,.082,.079,.046)
  for(const x of [-.293,0,.293]){
    const y=.37-.053*abs(x),z=.484-.054*abs(x)
    b.cylinder('linen',flax,x,y-.053,z,.025,.108,.025)
    b.cone('linen',x?gold:0x9d4133,x,y-.147,z,.08,.144,.08)
    b.ball('brass',gold,x,y-.095,z,.054,.047,.054)
  }
  b.ball('brass',gold,0,.441,.061,.073,.032,.073)
}

// The two short ends carry knotted, splayed skeins. Changing the seed in
// carpet space keeps their lay intact through travel and quarter-turns.
const skein=new T.CylinderGeometry(.108,.5,1,5,1,true)
const bead=new T.SphereGeometry(.5,5,3)
function fringe(b,x,y,z,side,seed,moving,turn) {
  // Each knot and all three locks share the UV at the point of attachment.
  for(const {attributes:{uv}} of [skein,bead]){
    for(let i=0;i<uv.count;i++)uv.setXY(i,.5+x/12,.5-z/6)
  }
  const dye=c=>moving?flightPaint(c,turn,true):c
  const yarn=b.primitive(skein),bend=sin(seed*3)*.08
  const accent=Math.round(seed-.5)%4===0
  b.primitive(bead)(moving?'silk':'brass',dye(gold),x+side*.041,y-.043,z,.09,.096,.088)
  for(let n=-1;n<=1;n++){
    const length=(accent?.331:.246)+.038*sin(seed*24+n)
    const angle=side*(.365+.079*cos(seed*8+n))
    const pitch=.205*n+bend
    yarn(moving?'silk':'linen',dye(accent?0xac3622:n===0?flax:gold),x+side*.044+length*.5*sin(angle),
      y-.049-length*.46,z-length*.5*sin(pitch),.06,length,.044,angle,pitch)
  }
}

// Turn the reflected barge frames back into the original north/south
// borders (8/10), west/east bindings (20/22), corners (0..3) and field.
function local(o) {
  return o.frame&32 ? {x:o.y,z:-o.x,f:(o.frame&31)^1} : {x:o.x,z:o.y,f:o.frame}
}

function rug(b,pieces) {
  const tiles=pieces.map(local),first=pieces[0],turn=first.frame&32
  const west=tiles.find(t=>[0,1,20].includes(t.f))?.x
  const east=tiles.find(t=>[2,3,22].includes(t.f))?.x
  const north=tiles.find(t=>[0,3,8].includes(t.f))?.z
  const south=tiles.find(t=>[1,2,10].includes(t.f))?.z
  // A second 2 x 2 museum piece has the four corners but no barge.
  // For partial scans use the known deck span without drawing absent tiles.
  const w=west!=null&&east!=null?east-west+1:12
  const d=north!=null&&south!=null?south-north+1:6
  const start=west??(east!=null?east+1-w:Math.min(...tiles.map(t=>t.x)))
  const top=north??(south!=null?south+1-d:Math.min(...tiles.map(t=>t.z)))
  const cx=start+(w-1)*.5,cz=top+(d-1)*.5
  b.origin(turn?-cz:cx,first.z*.5,turn?cx:cz,turn?-PI/2:0)
  const n=b.near?4:2
  const patch=new T.PlaneGeometry(1,1,n,n).rotateX(-PI/2)
  const face=b.primitive(patch),p=patch.attributes.position,uv=patch.attributes.uv
  const moving=first.aboard&&w===12&&d===6
  const field=moving?flightPaint(0xffffff,turn):0xffffff
  function height(x,z){
    const end=pow(Math.max(0,abs(x)-w/2+1),4)
    const edge=pow(Math.max(0,abs(z)-d/2+1),4)
    return .501+.006*sin(x*3+z)*cos(z*5)
      +end*(.19+.045*cos(z*1.95)) +edge*(.061*sin(2.2*x+z)-.086)
  }
  // A continuous rolled hem follows the exact boundary heights of each
  // patch, so there is no gap between cloth and binding as it bows.
  const roll=new T.CylinderGeometry(.5,.5,1,b.near?8:5,n,true)
  const across=roll.clone().rotateZ(-PI/2),along=roll.rotateX(PI/2)
  function hem(strip,x,z,end) {
    const {position,uv,normal}=strip.attributes
    const radius=end?.051:.038
    for(let i=0;i<position.count;i++){
      const u=x+(end?0:position.getX(i)),v=z+(end?position.getZ(i):0)
      position.setY(i,height(u,v)-radius*.73+normal.getY(i)*radius)
      uv.setXY(i,.5+u/w,.5-v/d)
    }
    b.primitive(strip)(moving?'silk':end?'linen':'brass',moving?flightPaint(gold,turn,true):gold,
      x,0,z,end?2*radius:1,1,end?1:2*radius)
  }
  const normal=new T.Vector3()
  for(const tile of tiles){
    const x=tile.x-cx,z=tile.z-cz
    for(let i=0;i<p.count;i++){
      const u=x+p.getX(i),v=z+p.getZ(i)
      p.setY(i,height(u,v))
      uv.setXY(i,.5+u/w,.5-v/d)
      // Sample across patch boundaries to keep the highlights continuous.
      normal.set(height(u-.005,v)-height(u+.005,v),.01,height(u,v-.005)-height(u,v+.005)).normalize()
      patch.attributes.normal.setXYZ(i,normal.x,normal.y,normal.z)
    }
    face('silk',field,x,0,z,1,1,1)
    // A boarded mesh lifts as a unit. A ground decal would follow it
    // through the air, so leave the cast shadow to the directional light.
    if(!first.z&&!first.aboard)b.shade(x,0,z,1.65,1.65)
    const f=tile.f
    const end=f===20||f===0||f===1?-1:f===22||f===2||f===3?1:0
    const side=f===8||f===0||f===3?-1:f===10||f===1||f===2?1:0
    if(end){
      const u=x+end*.5
      hem(along,u,z,true)
      if(b.near)for(let j=0;j<8;j++){
        const v=z+(j-3.5)/8
        fringe(b,u,height(u,v),v,end,8*v,moving,turn)
      }
    }
    if(side)hem(across,x,z+side*.5,false)
  }
}

// One component per connected set of 840 tiles on a single lift. Only
// replace seats standing on these tiles. Don't use the barge as a proxy
// for visible cloth, nor include any unrelated 292 furniture or actors.
export function buildCarpets(b,objects) {
  const parts=objects.filter(o=>!o.actor&&o.shape===840)
  if(!parts.length)return
  const deck=new Map(parts.map(o=>[key(o.x,o.y,o.z),o]))
  const drawn=new Set()
  for(const o of parts){
    if(drawn.has(o))continue
    drawn.add(o)
    const pieces=[o]
    for(const tile of pieces){
      const at=key(tile.x,tile.y,tile.z)
      for(const shift of [-1,1,-4096,4096]){
        const next=deck.get(at+shift)
        if(!next||drawn.has(next))continue
        drawn.add(next)
        pieces.push(next)
      }
    }
    rug(b,pieces)
  }
  for(const o of objects)if(!o.actor&&o.shape===292&&o.frame>=12&&o.frame<=15&&deck.has(key(o.x,o.y,o.z-1))){
    seat(b,o)
    drawn.add(o)
  }
  return drawn
}
