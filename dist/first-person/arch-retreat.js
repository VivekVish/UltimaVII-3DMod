import * as T from './lib/three.module.min.js'
import {gateMasonry} from './arch-details.js'

// The gold-on-red hangings are the Retreat's 849/1 and 293/1. Repeat
// their climbing lozenges on the gate, with a silver inverted triangle
// drawn from the Fellowship medallion (955), rather than a town's arms.
const sides=[-1,1], half=Math.PI/2, eighth=Math.PI/8
const ivory=0xe0ceb0, bronze=0xb4844a, gold=0xf5c57a
const walnut=0x65432f, oak=0x9f6236, iron=0x413c40, tile=0xab5239
let silk
export function retreatSilk() {
  if(silk)return silk
  const weave={side:T.DoubleSide,roughness:.83}
  if(typeof document==='undefined')return new T.MeshStandardMaterial({...weave,color:0x881a27})
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=768
  const g=canvas.getContext('2d')
  g.fillStyle='#881a27'
  g.fillRect(0,0,512,768)
  g.translate(256,384)
  function path(c,w,...points) {
    g.beginPath()
    for(const [x,y] of points)g.lineTo(x,y)
    if(w){g.strokeStyle=c;g.lineWidth=w;g.stroke()}
    else {g.fillStyle=c;g.fill()}
  }
  g.lineJoin='round'
  for(let j=-5;j<=5;j++)for(let i=-3;i<=3;i++) {
    g.save()
    g.translate(i*88+(j&1)*44,j*86)
    path('#581220',4,[0,-84],[44,0],[0,84],[-44,0],[0,-84])
    for(const s of sides){
      path('#c47239',3,[0,0],[24,24*s],[0,56*s],[-24,24*s],[0,0])
      path('#e0a850',0,[0,3*s],[7,24*s],[0,42*s],[-7,24*s])
    }
    g.restore()
  }
  for(const [inset,color,w] of [[15,'#551422',30],[10,'#e9b55a',5],[26,'#e2a94e',6],[37,'#f1ca85',2]]){
    g.lineWidth=w
    g.strokeStyle=color
    g.strokeRect(inset-256,inset-384,512-2*inset,768-2*inset)
  }
  // Keep one full bolt for the wider wall panels. A stretched copy of
  // the vertical standard would flatten its silver medallion.
  g.drawImage(canvas,0,0,512,768,256,-384,512,768)
  g.save()
  g.scale(1,.82)
  g.beginPath()
  g.arc(0,0,164,0,Math.PI*2)
  g.fillStyle='#671326'
  g.fill()
  g.strokeStyle='#e2ad59'
  g.lineWidth=5
  g.stroke()
  for(let i=0;i<48;i++){
    g.rotate(Math.PI/24)
    path('#f4ca81',0,[0,150],[4,157],[0,164],[-4,157])
  }
  path('#e6a950',0,[-123,-72],[123,-72],[0,139])
  path('#e4e2dd',0,[-113,-66],[113,-66],[0,127])
  path('#969ab9',0,[-113,-66],[0,0],[0,127])
  path('#c0c5d8',0,[113,-66],[0,0],[0,127])
  g.restore()
  // Vary the weft across the whole bolt. No random changes on a rebuild.
  for(let j=-384;j<384;j+=2){
    g.fillStyle='rgba(33,2,2,'+(.12+.08*Math.sin(j*17))+')'
    g.fillRect(-256,j,1024,1)
  }
  for(let i=-256;i<768;i+=3){
    g.fillStyle='rgba(255,218,180,'+(.06+.04*Math.cos(i*3))+')'
    g.fillRect(i,-384,1,768)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return silk=new T.MeshStandardMaterial({...weave,map})
}

const fabrics=[]
function hanging(b,x,y,z,w,h,yaw=0) {
  const wide=w>h
  const key=2*Number(wide)+Number(b.near)
  let fabric=fabrics[key]
  if(!fabric){
    fabric=fabrics[key]=new T.PlaneGeometry(1,1,b.near?24:14,b.near?8:3)
    const p=fabric.attributes.position
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),t=.5-v
      fabric.attributes.uv.setX(i,(wide?.75:.25)+.495*u)
      p.setZ(i,(.6+.39*t)*(.045*Math.cos(26*u+t)+.012*Math.sin(43*u)))
      p.setY(i,v-.027*t**3*(1-4*u*u))
    }
    fabric.computeVertexNormals()
  }
  b.primitive(fabric)('retreatSilk',0xffffff,x,y,z,w,h,1,0,0,yaw)
  b.block('forged',iron,x,y+h/2,z,w+.28,.067,.09)
  for(const s of sides)b.tower('brass',gold,x+s*(w/2+.14),y+h/2,z,.125,.104,.125,half)
}

// Three independently lit facets meet at the raised boss of each
// silver medallion. Match the downward point of the pendant sprite.
let silver
function pendant(b,y,z,w,yaw=0) {
  if(!silver){
    const edge=[[-.5,0,0],[0,-.866,0],[.5,0,0]]
    silver=new T.BufferGeometry()
    const vertices=edge.flatMap((v,i)=>[...v,...edge[(i+1)%3],0,-.3,.166])
    silver.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    silver.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(18),2))
    silver.computeVertexNormals()
  }
  b.primitive(silver)('polished',0xced3ea,0,y,z,w,w,w,0,0,yaw)
}

function lamp(b,lights,x,y,z) {
  b.block('flame',0xffc364,x,y,z,.226,.33,.226)
  b.spire('forged',iron,x,y+.301,z,.524,.28,.524)
  for(const s of sides){
    b.block('forged',iron,x,y+s*.173,z,.336,.064,.336)
    b.block('brass',gold,x,y+s*.155,z,.35,.018,.35)
    for(const t of sides)b.block('forged',iron,x+s*.12,y,z+t*.12,.034,.35,.034)
    b.panel('aura',0xffffff,x,y,z+s*.15,1.28,1.28,1,0,0,s<0?Math.PI:0)
  }
  lights.push(b.point(x,y,z))
}

// The two little glazed rooms sit on solid drums. All the eaves and
// canopy timbers return to the masonry instead of ending in mid-air.
function lookout(b,x) {
  const drum=(finish,c,y,d,h)=>b.tower(finish,c,x,y,0,d,h,d,0,0,eighth)
  drum('masonry',0xa69d8e,4.93,3.78,4.89)
  for(const h of [4.46,4.69,6.89,7.18])drum('plaster',ivory,h,4.07,.17)
  drum('wood',walnut,7.34,4.34,.18)
  drum('brass',bronze,7.24,4.21,.061)
  b.spire('shake',tile,x,9.05,0,4.74,3.31,4.74,0,0,eighth)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    const face=(finish,c,r,h,w,t,d)=>b.block(finish,c,x+Math.sin(a)*r,h,Math.cos(a)*r,w,t,d,0,0,a)
    face('wood',walnut,1.76,5.77,.82,1.66,.18)
    face('glass',0xe3b879,1.86,5.79,.61,1.36,.042)
    face('wood',walnut,1.9,5.79,.062,1.4,.06)
    face('wood',walnut,1.9,6.09,.65,.071,.06)
    for(const h of [5,6.54])face('plaster',ivory,1.83,h,1.03,.137,.44)
    const r=a+eighth
    b.block('brass',bronze,x+1.18*Math.sin(r),9.05,1.18*Math.cos(r),.061,.084,4.1,0,.95,r)
    if(b.near)face('wood',walnut,1.88,7.06,.23,.43,.46)
  }
  b.tower('forged',iron,x,10.73,0,.095,.92,.095)
  b.ball('brass',gold,x,10.84,0,.29,.33,.29)
  b.spire('brass',gold,x,11.2,0,.17,.58,.17)
}

function gateway(b,lights) {
  // Share the two arch reveals with gateOccluders. This 4x4 object
  // starts at lift four, above the independently moving gate below it.
  gateMasonry(b.box)
  b.block('masonry',0xa09f9c,0,.25,0,4,.5,4)
  b.origin(1767.5,0,2933.5)
  for(const s of sides){
    const x=s*3.55
    lookout(b,x)
    for(const t of sides){
      b.box('plaster',ivory,x,4.41,t*1.91,3.17,.24,.72)
      hanging(b,x,3.14,t*2.23,1.36,1.96,t<0?Math.PI:0)
      b.block('forged',iron,s*2.37,1.5,t*2.35,.145,.118,.66)
      lamp(b,lights,s*2.37,1.697,t*2.58)
    }
    b.box('wood',walnut,0,2.51,2*s,4.45,.24,.48)
    b.block('boards',walnut,0,3.14,1.87*s,4.5,1.11,.25)
    b.box('wood',oak,0,3.61,s*1.99,4.41,.146,.36)
    b.block('wood',walnut,0,4.66,s*1.96,4.45,.23,.4)
    for(let i=-3;i<=3;i++){
      b.block('wood',walnut,i*.605,3.53,2.06*s,.098,2.14,.17)
      if(b.near)b.block('brass',gold,i*.605,3.61,2.16*s,.083,.083,.034,.785)
    }
    for(let i=-3;i<3;i++){
      b.block('wood',oak,(i+.5)*.605,3.09,2.06*s,.642,.082,.092,.72)
      b.block('wood',oak,(i+.5)*.605,3.09,2.06*s,.642,.082,.092,-.72)
    }
    b.block('wood',walnut,0,4.79,2.25*s,4.56,.169,.32)
    b.block('shake',tile,0,5.418,s*1.24,4.72,.193,2.842,0,s*.49)
  }
  b.block('wood',walnut,0,6.081,0,4.81,.23,.27)
  // Return the Retreat plaque to its stone backing on the east pier.
  for(const x of [3.86,5.14])b.block('wood',walnut,x,1.37,2.15,.16,.5,.43)
}

// The barred leaf belongs to the door, never the gatehouse. Once
// usecode opens or destroys it the passage is completely clear.
function grille(b) {
  for(let i=-7;i<=7;i++){
    const x=i*.26
    b.block('forged',iron,x,1.264,0,.083,2.42,.103)
    b.cone('forged',iron,x,.104,0,.125,.191,.123,Math.PI)
    if(b.near)for(const h of [.358,1.178,1.927])for(const s of sides)
      b.tower('brass',bronze,x,h,s*.097,.058,.048,.058,0,half)
  }
  for(const h of [.358,1.178,1.927,2.419])b.box('forged',iron,0,h,0,3.957,.112,.181)
  for(const s of sides) {
    b.box('forged',iron,0,1.178,s*.112,.4,.406,.087,.785)
    b.tower('brass',gold,0,1.178,s*.165,.309,.048,.309,0,half)
    b.tower('iron',0x221917,0,1.214,s*.191,.079,.018,.079,0,half)
    b.block('iron',0x221917,0,1.155,s*.193,.048,.102,.016)
  }
  b.shade(0,0,0,5,1)
}

// A pediment against the hall's south gable. Its lintel and the
// carved work stay up when the two native four-tile doors swing away.
function porch(b,lights) {
  b.origin(1783.5,0,2911)
  b.block('wood',walnut,0,2.604,1,9.94,.282,2.37)
  b.box('plaster',ivory,0,2.769,2.117,10.09,.14,.339)
  b.triangle('boards',walnut,0,2.761,2.169,9.95,2.34)
  b.triangle('plaster',0xe4c69a,0,2.889,2.193,8.64,2.001)
  b.block('wood',oak,0,2.837,2.217,9.472,.113,.18)
  b.block('wood',walnut,0,5.129,1.23,.266,.24,2.7)
  for(const s of sides){
    b.block('shake',0xc36643,2.53*s,3.95,1.25,5.73,.19,2.61,-s*.436)
    b.box('wood',walnut,2.53*s,3.929,2.498,5.778,.25,.223,-s*.436)
    b.block('brass',bronze,2.53*s,3.95,2.615,5.69,.035,.017,-s*.436)
    b.box('wood',walnut,4.42*s,2.048,1.215,.241,.2,1.897,0,-.638)
    b.block('wood',walnut,4.42*s,1.513,.49,.307,1.931,.14)
    b.block('wood',walnut,4.42*s,1.227,.666,.159,.095,.321)
    lamp(b,lights,s*4.42,1.449,.824)
    hanging(b,s*5.553,1.433,.609,1.147,1.88)
    for(let i=1;i<=4;i++){
      const h=1.782-i*.324
      b.block('wood',oak,s*i*.713,2.898+h*.5,2.224,.079,h,.092)
    }
  }
  const cap=(finish,c,r,z)=>b.cylinder(finish,c,0,3.692,z,r,.087,r,0,half)
  cap('wood',walnut,1.71,2.301)
  cap('polished',0x84192b,1.51,2.354)
  b.ring('brass',gold,0,3.692,2.393,1.636,1.636,.237)
  b.triangle('brass',gold,0,4.039,2.402,1.11,.966,1,Math.PI)
  pendant(b,4.018,2.413,1.016)
}

function leaf(b,hinge) {
  b.shade(0,0,0,4.89,1.52)
  b.block('boards',0x955331,0,1.245,0,3.985,2.457,.162)
  for(const h of [.193,1.084,2.287])b.box('wood',walnut,0,h,0,3.968,.219,.267)
  for(let i=-2;i<=2;i++)b.block('wood',walnut,i*.949,1.236,0,.164,2.444,.25)
  for(const s of sides){
    for(let i=-1.5;i<2;i++)for(const [y,h] of [[.631,.556],[1.679,.903]]){
      b.block('wood',oak,i*.949,y,.094*s,.701,h,.055)
      if(b.near){
        b.block('wood',walnut,i*.949,y,.13*s,.568,h-.108,.048)
        b.block('boards',0x995839,i*.949,y,.16*s,.515,h-.157,.044)
      }
    }
    for(const h of [.21,2.295]){
      b.block('forged',iron,hinge*1.302,h,s*.164,1.36,.096,.082)
      if(b.near)for(const t of [.716,1.178,1.638,1.859])b.tower('brass',gold,hinge*t,h,s*.206,.066,.046,.066,0,half)
    }
    b.tower('brass',bronze,-hinge*1.669,1.093,s*.17,.359,.113,.359,0,half)
    b.block('forged',iron,-hinge*1.669,1.073,s*.254,.084,.083,.163)
    b.ring('brass',gold,-hinge*1.669,.951,s*.334,.256,.294,.279)
  }
}

function pillar(b) {
  b.shade(0,0,0,3.22,1.743)
  for(const t of sides)b.block('terfinStone',ivory,0,1.25+t*1.164,0,1.856,.172,.849)
  for(const s of sides){
    const x=s*.497
    b.cylinder('terfinStone',0x942330,x,1.25,0,.598,2,.598)
    for(const t of sides){
      b.tower('terfinStone',ivory,x,1.25+t*1.031,0,.829,.177,.829)
      if(!b.near)continue
      b.tower('brass',gold,x,1.25+t*.926,0,.711,.072,.711)
      b.tower('brass',bronze,x,1.25+t*.836,0,.642,.047,.642)
    }
    if(b.near)for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      b.block('polished',0xad4543,x+.291*Math.sin(a),1.25,.291*Math.cos(a),.046,1.606,.042,0,0,a)
    }
  }
}

function chair(b) {
  b.shade(0,0,0,1.48,1.33)
  const cushion=b.near?b.beam:b.block
  b.block('wood',walnut,0,.377,0,.796,.143,.791)
  cushion('linen',0xa4202c,0,.466,-.041,.749,.113,.672)
  b.block('wood',walnut,0,.814,.339,.671,.562,.096)
  cushion('linen',0xa4202c,0,.824,.287,.534,.439,.081)
  b.block('wood',oak,0,1.104,.347,.813,.111,.125)
  for(const s of sides){
    b.block('wood',walnut,s*.324,.554,.338,.102,1.108,.109)
    b.block('wood',walnut,s*.324,.173,-.315,.1,.346,.1)
    if(b.near){
      b.block('wood',walnut,s*.324,.169,0,.068,.069,.666)
      b.block('brass',bronze,0,.382,s*.4,.73,.026,.022)
      b.tower('brass',gold,s*.327,1.169,.348,.128,.062,.127)
    }
  }
}

function lectern(b,x=1784,z=2886.5) {
  b.origin(x,0,z)
  b.shade(0,0,0,1.74,2.27)
  b.box('wood',walnut,0,.102,0,.89,.205,1.496)
  b.box('wood',oak,0,.515,0,.652,.698,1.012)
  b.box('wood',walnut,0,.914,0,.907,.146,1.451,0,-.167)
  b.box('wood',oak,0,.959,0,.978,.107,1.526,0,-.167)
  b.block('wood',walnut,0,.918,-.711,.91,.103,.061)
  for(const s of sides){
    b.box('wood',walnut,s*.343,.513,.445,.129,.769,.143)
    b.block('brass',gold,s*.344,.507,.521,.023,.621,.012)
  }
  hanging(b,0,.626,.567,.458,.66)
}

// Britain's chapter house uses the same Fellowship furnishings.
export {hanging, pendant, pillar, chair, lectern, icon}

// The wooden frame supports the triangular silver icon beside the dais.
// The original long axis runs north to south, with the relief facing east.
function icon(b) {
  b.shade(0,0,0,2.29,1.742)
  for(const s of sides){
    b.box('wood',walnut,s*.71,.111,0,.27,.208,.862)
    b.box('wood',oak,s*.71,1.018,0,.133,1.848,.168)
    b.ball('brass',gold,s*.71,1.952,0,.176,.196,.176)
    for(const h of [.22,.349,1.724])b.tower('brass',bronze,s*.71,h,0,.242,.068,.242)
    b.block('brass',gold,s*.551,1.618,0,.025,.349,.025)
    b.block('polished',0xe1e4ec,s*.28,.956,0,1.188,.107,.116,s*1.069)
  }
  b.box('wood',walnut,0,1.832,0,1.69,.116,.119)
  b.box('wood',walnut,0,.251,0,1.498,.117,.128)
  b.block('polished',0xe1e4ec,0,1.469,0,1.237,.116,.116)
  pendant(b,1.465,0,1.171,Math.PI)
  pendant(b,1.465,0,1.171)
}

// The landing uses the lift-one 4x4 modules of the original T-shaped
// pier. Boarding ends exactly at lift two where the stair run meets it.
function landing(b,o) {
  if(!b.near){
    b.block('boards',0x9e795a,0,.287,0,3.998,.426,3.998)
    return
  }
  b.block('wood',0x504033,0,.223,0,3.994,.301,3.992)
  const boards=[0x97795b,0x9e7858,0x957358,0xa18366,0x89735f]
  for(let i=0;i<14;i++){
    const z=(i-6.5)*4/14
    b.block('wood',boards[(i*7+o.x+o.y)%5],0,.432,z,3.981,.136,.274)
    for(const s of sides)b.block('iron',iron,s*1.831,.502,z,.034,.012,.034)
  }
  for(const s of sides)b.block('wood',walnut,s*1.831,.054,0,.226,.298,3.965)
}

function mooring(b,o,lights) {
  if(o.shape!==420){
    const w=Math.max(o.w,o.d)+.768
    for(const y of [.384,.839])b.box('wood',0x886040,0,y,0,w,.117,.14)
    return
  }
  b.tower('wood',0x695241,0,-.398,0,.338,2.77,.338)
  b.tower('wood',0x8e6d4a,0,.858,0,.321,.417,.321)
  for(const y of b.near?[-.112,.282,.722,.977]:[.977])b.tower('forged',iron,0,y,0,.383,.089,.383)
  if(b.near)for(let i=0;i<5;i++)b.tower('linen',0xb39369,0,.489+i*.042,0,.395,.044,.395)
  if(o.y===2945){
    b.block('wood',walnut,0,1.31,0,.131,.651,.131)
    b.tower('brass',bronze,0,1.604,0,.406,.087,.406)
    lamp(b,lights,0,1.825,0)
  }
}

export function retreatProp(b,o,lights) {
  const {shape:s,frame:f,x,y,z}=o
  if(x<1756||x>1795||y<2880||y>2967)return false
  if(y===2935&&x===1769){
    if(s===257&&f===0&&z===4)gateway(b,lights)
    // 0x81c and 0x81d preserve the style's high bits while the gate
    // unlocks (270/6 to 270/4) and turns into the passage (376/5).
    else if(z===0&&(s===270&&(f===6||f===4)||s===376&&f===5))grille(b)
    else if(s!==896||f!==2||z!==5)return false // The gallery rail replaces the crenels.
  }else if(y>=2945&&x<=1779){
    if(s===367&&z===1)landing(b,o)
    else if(z===2&&(s===420&&f===7||f===2&&[378,421,422,538].includes(s)))mooring(b,o,lights)
    else return false
  }else if(y===2911&&s===908&&x===1783&&z===5)porch(b,lights)
  else if(y===2911&&z===0&&(x===1783&&s===432&&f===4||x===1787&&s===270&&f===16))leaf(b,x===1783?-1:1)
  else if(y===2911&&z===0&&(x===1780&&s===433&&f===5||x===1787&&s===376&&f===17))leaf(b,1)
  else if(z!==0||x<1772||x>1794||y>2910)return false
  else if(s===913&&(f===2||f===3)||s===920&&f===2)pillar(b)
  else if(s===849&&f===1&&y===2880)hanging(b,0,1.29,.602,3.529,1.982)
  else if(s===293&&f===1)hanging(b,0,1.29,-.602,3.529,1.982,Math.PI)
  else if(s===873&&f===4&&x>=1777&&x<=1790&&y>=2892&&y<=2898)chair(b)
  else if(s===697&&f===2&&x===1784&&y===2887)lectern(b)
  else if(s===724&&f===0&&x===1773&&y===2887)icon(b)
  else return false
  return true
}
