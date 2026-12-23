// Ordinary tools and valuables accepted by the inscription (0x334), plus
// the objects Penumbra examines later. These are shared by the room and pack.
import {BufferGeometry, CatmullRomCurve3, Euler, Float32BufferAttribute, LatheGeometry, Matrix4,
  TubeGeometry, Vector2, Vector3} from './lib/three.module.min.js'

const half=Math.PI/2, sides=[-1,1]
const bright=0xffdf87, gold=0xe9a536, bronze=0x8d4d18, steel=0xc8d5e2
const turn=(points,n=24)=>new LatheGeometry(points.map(([r,y])=>new Vector2(r,y)),n)
const tube=(points,r,n)=>new TubeGeometry(new CatmullRomCurve3(points),n,r,5,false)

// Frame zero shows the tool lying across the workbench on a diagonal.
// The narrower end of the haft rests lower than the head.
const angles=[half*1.5,half*1.5,half,0,-half]
const mallet=turn([[0,-.216],[.099,-.216],[.119,-.204],[.119,-.19],[.114,-.177],
  [.114,.177],[.119,.19],[.119,.204],[.099,.216],[0,.216]],16)

function hammer(b,shape,f) {
  const iron=shape===623, jewel=shape===557
  const scale=iron?1:jewel?.83:1.61
  const a=f<5?angles[f]:half*(1-(f-8)/4),c=Math.cos(a)*scale,s=Math.sin(a)*scale
  const head=.363, heel=-.449, radius=iron?.083:.119
  const rise=(radius-.048)/(head-heel)
  const point=(x,y=0,z=0)=>[x*c+z*s,scale*(.048+rise*(x-heel)+y),z*c-x*s]
  function shaft(t,d,h,color,material='iron',twist=0) {
    b.cylinder(material,color,...point(t),scale*d,scale*h,scale*d,-half+rise+twist,0,a)
  }
  function face(z,d,h,color,material='brass') {
    b.cylinder(material,color,...point(head,0,z),scale*d,scale*h,scale*d,0,half,a)
  }
  for(const t of [heel,head])b.shade(t*c,0,-t*s,scale*(t===head?.65:.27),scale*(t===head?.6:.27))
  shaft(-.04,.063,.869,0xb5703d,'wood')
  shaft(-.322,.079,.252,0x6f3628)
  shaft(heel,.094,.019,bronze,'brass')
  shaft(.222,.082,.128,0x423b35,'forged')
  if(iron) {
    b.beam('forged',0x665d57,...point(head),.163,.161,.29,0,0,a)
    for(const k of sides) {
      b.beam('brass',0x9295a3,...point(head,0,k*.162),.127,.125,.098,0,0,a)
      b.beam('brass',steel,...point(head,0,k*.206),.167,.166,.058,0,0,a)
    }
    if(b.near) {
      b.cylinder('brass',0x34291e,...point(head,.081),.093,.005,.093)
      b.cylinder('brass',gold,...point(head,.084),.074,.005,.074)
      b.block('iron',bronze,...point(head,.087),.034,.003,.034,0,0,a+half/2)
      for(const k of sides)face(k*.235,.114,.003,0x979fb1)
    }
  } else {
    b.primitive(mallet)('brass',gold,...point(head),scale,scale,scale,0,half,a)
    for(const k of sides) {
      face(k*.145,.238,.041,steel)
      if(b.near)face(k*.216,.185,.008,bronze)
    }
    if(jewel) {
      face(0,.238,.078,bronze)
      b.tower('brass',bright,...point(head,.115),.114,.027,.114)
      b.rock('polished',0x2769a4,...point(head,.146),.094,.059,.091)
      b.foliage('polished',0x6ccaf2,...point(head,.17),.047,.012,.047)
    }
  }
  if(!b.near)return
  shaft(.169,.087,.021,gold,'brass')
  shaft(.265,.096,.023,steel,'brass')
  for(let i=0;i<9;i++)shaft(-.428+.026*i,.084,.021,i%2?0x975136:0xa96143,'iron',.13)
  for(const t of [-.44,-.199,-.178])shaft(t,.089,.012,bright,'brass')
  if(!iron) {
    for(const k of sides) {
      face(k*.114,.234,.011,bright)
      face(k*.172,.234,.011,bright)
      face(k*.22,.153,.003,gold)
    }
  }
}

// The ten original thread frames are five dye pairs. A pair changes
// direction, not the dye. A loose strand curls away from the winding.
const dyes=[
  [0x92208e,0xe075cd,0x620657],[0xecbb25,0xffe384,0xb47e0e],
  [0x2749ce,0x799fff,0x121f99],[0xda2636,0xff8381,0x961630],
  [0x248336,0x7ed058,0x075a1b]
]
const direction=[0,.76,.76,0,.76,0,-.76,half,-.76,half]
const bobbin=turn([[0,-.358],[.017,-.341],[.022,-.31],[.036,-.293],[.03,-.277],
  [.024,-.244],[.024,.244],[.037,.273],[.03,.289],[.013,.354],[0,.36]],12)
// Turn a small wooden whorl with a recessed brass lip at the heel.
const whorl=turn([[.022,-.275],[.047,-.268],[.056,-.251],[.084,-.249],[.091,-.243],
  [.091,-.221],[.087,-.212],[.047,-.211],[.029,-.201],[.022,-.199]],18)
const whorlLip=turn([[.089,-.239],[.093,-.237],[.093,-.23],[.089,-.229]],18)
const radiusAt=t=>.04+.085*Math.cos(t*7.7)
const thread=turn([[.019,-.202],...Array.from({length:25},(_,i)=>{
  const t=(i-12)/60
  return [radiusAt(t),t]
}),[.019,.202]],18)
function wrap(frequency,segments) {
  const points=Array.from({length:segments+1},(_,i)=>{
    const t=.36*(i/segments-.5),a=t*frequency,r=radiusAt(t)+.0012
    return new Vector3(t,r*Math.sin(a),r*Math.cos(a))
  })
  return tube(points,.0047,segments)
}
const winding=wrap(277,192),crossed=wrap(-98,80)
const tail=tube([[.025,.099,.117],[.039,.037,.123],[.102,.01,.149],
  [.167,.008,.216],[.127,.008,.271],[-.028,.008,.261],[-.158,.008,.212],
  [-.22,.008,.263]].map(p=>new Vector3(...p)),.006,32)

function spindle(b,f) {
  const [dye,light,shadow]=dyes[f>>1]||dyes[0],a=direction[f]||0
  b.shade(0,0,0,.53,.53)
  if(!b.near) {
    b.cylinder('wood',0xd89a4e,0,.125,0,.048,.7,.048,-half,0,a)
    b.ball('linen',dye,0,.125,0,.4,.25,.25,0,0,a)
    return
  }
  const y=.13
  b.primitive(bobbin)('wood',0xd89a4e,0,y,0,1,1,1,-half,0,a)
  b.primitive(whorl)('wood',0xb26932,0,y,0,1,1,1,-half,0,a)
  b.primitive(whorlLip)('brass',bright,0,y,0,1,1,1,-half,0,a)
  b.primitive(thread)('linen',dye,0,y,0,1,1,1,-half,0,a)
  b.primitive(winding)('linen',shadow,0,y,0,1,1,1,0,0,a)
  b.primitive(crossed)('linen',light,0,y,0,1,1,1,0,0,a)
  b.primitive(tail)('linen',dye,0,0,0,1,1,1,0,0,a)
  for(const k of sides) {
    const t=k<0?-.287:.251
    b.cylinder('brass',gold,t*Math.cos(a),y,-t*Math.sin(a),.055,.019,.055,-half,0,a)
  }
}

// A continuous hollow band, with a rolled lip on either side and
// slightly darker metal on the inner wall.
const band=turn([[.11,.003],[.12,0],[.134,0],[.143,.005],[.15,.024],
  [.15,.04],[.143,.059],[.134,.064],[.12,.064],[.11,.061]],36)
const bore=turn([[.11,.061],[.106,.055],[.106,.009],[.11,.003]],36)
const distantBand=turn([[.106,0],[.15,0],[.15,.064],[.106,.064],[.106,0]],12)
const rim=turn([[.145,-.004],[.151,-.003],[.152,0],[.15,.003],[.146,.004]],36)
const channel=turn([[.134,.063],[.131,.066],[.121,.066],[.119,.063]],36)

// Cut a crown and table from alternating triangular facets. The four
// colours suggest reflected light even in the unlit corners of the vault.
function cutStone(){
  const facets=[[],[],[],[]]
  const vertex=(i,r,y)=>[Math.sin(i*half/2)*r,y,Math.cos(i*half/2)*r]
  for(let i=0;i<8;i++){
    const a=vertex(i,.5,0),b=vertex(i+1,.5,0)
    const c=vertex(i+.5,.28,1),d=vertex(i+1.5,.28,1)
    facets[i%3].push(a,b,c)
    facets[(i+2)%4].push(c,b,d)
    facets[i%2+2].push(c,d,[0,1,0])
  }
  return facets.map(points=>{
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(points.flat(),3))
    g.setAttribute('uv',new Float32BufferAttribute(new Float32Array(points.length*2),2))
    g.computeVertexNormals()
    return g
  })
}
const jewel=cutStone()
const sapphire=[0x104675,0x207cc2,0x73d6f6,0xe5faff]
const garnet=[0x87150f,0xcf3717,0xff9030,0xffe57e]
const emerald=[0x124728,0x148449,0x50d873,0xc7ff8e]
const moonstone=[0x675224,0xe9bf54,0xffeba1,0xfffbe8]

// Turn the actual tabletop model upright for the three velvet stands.
// The shelf is above eye level and a flat ring vanishes behind its lip.
const upright=new Matrix4().makeRotationX(half)
const settings={
  // Native 296 is pale yellow, 297 orange, 298 olive green.
  296:[0xecd050,0xfff1ba,0x896020],
  297:[0xe58426,0xffdc60,0x8d381e],
  298:[0x76994e,0xb5cc7c,0x354c2c]
}
function signet(b,shape,raised=false){
  const [tint,edge,inner]=settings[shape]
  const rotation=new Euler(0,0,0,'YXZ'),matrix=new Matrix4()
  function put(draw,finish,color,x,y,z,w,h,d,angle=0){
    if(!raised)return draw(finish,color,x,y,z,w,h,d,0,0,angle)
    if(angle){
      matrix.makeRotationY(angle).premultiply(upright)
      rotation.setFromRotationMatrix(matrix)
    }else rotation.set(half,0,0)
    draw(finish,color,x,.207-z,.135+y,w,h,d,rotation.z,rotation.x,rotation.y)
  }
  if(!raised)b.shade(0,0,0,.446,.446)
  put(b.primitive(b.near?band:distantBand),'brass',tint,0,0,0,1,1,1)
  if(!b.near){
    put(b.tower,'brass',edge,0,.077,-.132,.127,.063,.124)
    return
  }
  put(b.primitive(bore),'brass',inner,0,0,0,1,1,1)
  for(const y of [.013,.051])put(b.primitive(rim),'brass',edge,0,y,0,1,1,1)
  for(let i=-6;i<=6;i++){
    const a=i*Math.PI/9
    put(b.block,'brass',inner,.15*Math.sin(a),.032,.15*Math.cos(a),.034,.018,.004,a)
    put(b.block,'brass',edge,.152*Math.sin(a),.032,.152*Math.cos(a),.017,.012,.004,a)
    put(b.ball,'brass',edge,.126*Math.sin(a),.065,.126*Math.cos(a),.012,.008,.012)
  }
  const gem=(colors,w,h,d,y,z,a=0)=>{
    jewel.forEach((g,i)=>put(b.primitive(g),'polished',colors[i],0,y,z,w,h,d,a))
  }
  if(shape===296){
    // An almond-shaped bezel inset with a pale, almost clear eye.
    for(const s of sides){
      put(b.ball,'brass',edge,s*.079,.056,-.112,.054,.052,.114,s*.92)
      put(b.ball,'brass',edge,s*.109,.066,-.076,.026,.026,.026)
    }
    put(b.ball,'brass',tint,0,.063,-.138,.217,.078,.106)
    put(b.ball,'brass',edge,0,.086,-.138,.203,.052,.101)
    put(b.ball,'polished',0x39323b,0,.096,-.138,.16,.047,.077)
    gem(moonstone,.066,.024,.066,.116,-.138)
  }else if(shape===297){
    // A broad, stepped signet with a square carnelian and riveted flanks.
    for(const s of sides){
      put(b.beam,'brass',inner,s*.092,.056,-.089,.065,.068,.091,s*.66)
      put(b.beam,'brass',tint,s*.092,.086,-.089,.061,.011,.092,s*.66)
      for(let i=0;i<3;i++){
        put(b.block,'brass',edge,s*(.074+.015*i),.094,-.113+.019*i,.063,.009,.009,s*.66)
        put(b.ball,'brass',edge,s*(.074+.015*i),.098,-.113+.019*i,.015,.013,.015)
      }
    }
    put(b.tower,'brass',inner,0,.066,-.133,.167,.096,.154,half/4)
    put(b.tower,'brass',edge,0,.112,-.133,.165,.019,.147,half/4)
    put(b.block,'brass',inner,0,.124,-.133,.092,.012,.092,half/2)
    gem(garnet,.116,.039,.116,.13,-.133)
    for(const s of sides)put(b.ball,'brass',gold,s*.062,.125,-.133,.02,.021,.02)
  }else{
    // Twinned sprays of leaves meet beneath a long green stone.
    put(b.ball,'brass',inner,0,.06,-.133,.103,.084,.156)
    for(const s of sides)for(let i=0;i<4;i++){
      const x=s*(.044+i*.027),z=-.149+.027*i,a=s*(.246-.266*i)
      put(b.ball,'polished',i%2?tint:edge,x,.076,z,.047,.031,.09,a)
      put(b.block,'brass',0xd4ca7e,x,.089,z,.005,.006,.056,a)
    }
    put(b.ball,'brass',0xccc071,0,.09,-.134,.083,.055,.143)
    gem(emerald,.077,.041,.141,.112,-.134)
  }
}

export const vaultedRing=o=>o.y===2533&&o.z===4&&o.x>=1831&&o.x<=1833&&!!settings[o.shape]

export function vaultJewelry(b,o){
  if(o.y!==2533)return false
  if(o.shape===919&&o.frame===1&&o.x===1834&&o.z===3){
    // The mounts belong to the shelf and remain when a ring is taken.
    for(const x of [-1,0,1]){
      b.beam('wood',0x462725,x,.516,.165,.457,.032,.351)
      b.block('brass',0xbc823a,x,.534,.165,.447,.012,.344)
      b.beam('linen',0x552544,x,.549,.165,.439,.029,.336)
      if(b.near)for(const s of sides){
        b.cylinder('brass',gold,x+s*.063,.571,.209,.022,.044,.022)
        b.ball('brass',bright,x+s*.063,.593,.209,.027,.027,.027)
      }
    }
  }
  if(!vaultedRing(o))return false
  signet(b,o.shape,true)
  return true
}

function ring(b,shape,f) {
  const silver=shape===640&&f===1, arcane=shape===759, lit=arcane&&f===1
  const tint=silver?0xadbad8:gold, edge=silver?0xeffbff:bright
  b.shade(0,0,0,.446,.446)
  b.primitive(b.near?band:distantBand)('brass',tint,0,0,0,1,1,1)
  if(b.near) {
    b.primitive(bore)('brass',silver?0x6a778f:bronze,0,0,0,1,1,1)
    for(const y of [.016,.048])b.primitive(rim)('brass',edge,0,y,0,1,1,1)
    for(let i=0;i<18;i++) {
      const a=i*Math.PI/9
      b.block('brass',edge,.15*Math.sin(a),.032,.15*Math.cos(a),.014,.014,.002,half/2,0,a)
    }
  }
  if(!arcane)return
  b.tower('brass',tint,0,.05,-.13,.128,.092,.128,0,0,half/4)
  b.tower('brass',edge,0,.088,-.13,.143,.018,.143,0,0,half/4)
  b.tower('polished',0x103659,0,.096,-.13,.117,.01,.117)
  if(b.near){
    jewel.forEach((g,i)=>b.primitive(g)('polished',sapphire[i],0,.101,-.13,.121,.055,.121))
    for(let i=0;i<8;i++){
      const a=i*half/2
      b.ball('brass',bright,.058*Math.sin(a),.109,-.13+.058*Math.cos(a),.015,.033,.015)
    }
  }else b.rock('polished',0x36b7ed,0,.113,-.13,.105,.075,.105)
  for(const k of sides){
    b.beam('brass',tint,k*.093,.052,-.091,.093,.066,.051,0,0,-k*.77)
    b.tower('brass',edge,k*.099,.085,-.092,.063,.019,.063)
    if(b.near)jewel.forEach((g,i)=>b.primitive(g)('polished',(lit?emerald:moonstone)[i],
      k*.099,.094,-.092,.048,.018,.048))
  }
  if(lit) {
    b.primitive(rim)('flame',0x32ae76,0,.032,0,1,2,1)
    b.primitive(channel)('flame',0x46da91,0,0,0,1,1,1)
    if(b.near)for(let i=-4;i<=4;i++) {
      const a=i*Math.PI/6
      b.foliage('polished',0x157856,.126*Math.sin(a),.066,.126*Math.cos(a),.032,.014,.029,0,0,a)
    }
  }
}

// Blackrock breaks into flat, irregular facets. Keep the small silvery
// fracture lines on the faces themselves so they follow the rotated stone.
function fractured() {
  const foot=[[-.48,0,.109],[-.091,0,.233],[.271,0,.154],[.439,0,-.064],
    [.343,0,-.196],[.049,0,-.247],[-.324,0,-.163]]
  const waist=[[-.499,.081,.117],[-.16,.144,.263],[.283,.224,.199],[.48,.205,-.021],
    [.346,.161,-.207],[.077,.12,-.256],[-.367,.187,-.136]]
  const cap=[[-.27,.247,.08],[-.084,.324,.121],[.16,.411,.128],[.336,.361,.024],
    [.276,.362,-.085],[.122,.418,-.1],[-.031,.358,-.149]]
  const crown=[.144,.438,.011]
  const faces=[[],[],[],[],[]]
  const mix=(p,q,t)=>p.map((v,k)=>v+t*(q[k]-v))
  for(let i=0;i<7;i++) {
    const j=(i+1)%7
    faces[i%2].push(foot[i],foot[j],waist[j],foot[i],waist[j],waist[i])
    faces[0].push(foot[j],foot[i],[0,0,0])
    const scar=mix(mix(waist[i],waist[j],.517),cap[j],.449)
    scar[1]+=.033*Math.sin(1.72*i)
    faces[(i+1)%3].push(waist[i],waist[j],scar,waist[i],scar,cap[j])
    faces[(i+2)%3].push(waist[j],cap[j],scar)
    faces[i%2+2].push(cap[i],cap[j],crown)
    const a=waist[i],b=cap[j],c=cap[i]
    const t=i%2?.73:.33, line=mix(a,c,t),end=mix(b,c,.38)
    const tip=mix(a,c,t+.055)
    faces[(i+2)%3].push(a,b,end,a,end,line)
    faces[4].push(line,end,tip)
    faces[(i+1)%3].push(tip,end,c)
  }
  return faces.map(points=>{
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(points.flat(),3))
    g.setAttribute('uv',new Float32BufferAttribute(new Float32Array(points.length*2),2))
    g.computeVertexNormals()
    return g
  })
}

const fracture=fractured()
const onyx=[0x161323,0x2c2531,0x413f52,0x757995,0xa2aac2]
function blackrock(b) {
  const shard=(x,z,w,h,d,a)=>{
    fracture.forEach((g,i)=>b.primitive(g)('polished',onyx[i],x,0,z,w,h,d,0,0,a))
  }
  b.shade(0,0,0,1.78,1.03)
  shard(.132,-.021,1.08,1.058,1.205,.09)
  shard(-.293,.049,.654,.742,.737,.842)
  if(!b.near)return
  shard(-.523,.121,.298,.336,.605,-.27)
  shard(-.108,.235,.376,.503,.399,-.427)
  shard(.275,.184,.256,.281,.381,1.001)
}

function nugget(b) {
  b.shade(0,0,0,.64,.49)
  b.rock('brass',0xf9b728,.051,.126,-.041,.321,.269,.261,0,0,-.647)
  b.rock('brass',0xffc740,-.086,.093,.04,.256,.199,.24,0,0,.439)
  if(!b.near)return
  b.rock('brass',0xe0961d,.078,.069,.08,.147,.146,.174,0,0,.19)
  for(let i=0;i<14;i++) {
    const a=i*2.39,r=i%2?.122:.096,h=.97*Math.sin(i*1.28)
    const radial=r*Math.sqrt(1-h*h)
    b.rock('brass',i%3===0?0xdb810c:bright,(i%2?.051:-.086)+radial*Math.cos(a),
      (i%2?.126:.093)+r*h*.75,(i%2?-.041:.04)+radial*Math.sin(a),.068,.059,.057,0,0,a)
  }
}

function ingot(b) {
  b.shade(0,0,0,1.07,.62)
  b.beam('brass',0xb87417,0,.054,0,.734,.108,.354)
  b.beam('brass',gold,0,.114,0,.715,.076,.34)
  if(!b.near)return
  b.beam('brass',bright,0,.152,0,.626,.008,.261)
  b.beam('brass',0xcc8615,0,.156,0,.595,.006,.229)
  for(const k of sides) {
    b.block('brass',bright,k*.202,.16,0,.015,.006,.139)
    b.block('brass',bright,k*.245,.16,0,.015,.006,.076)
  }
  for(let i=0;i<8;i++)b.triangle('brass',i%2?gold:bright,0,.16,0,.051,i%2?.069:.1,1,0,-half,i*half/2)
}

export function offering(b,{shape,frame}) {
  const f=frame&31
  switch(shape) {
    case 296: case 297: case 298: signet(b,shape);break
    case 557: case 600: case 623: hammer(b,shape,f);break
    case 640: case 759: ring(b,shape,f);break
    case 645: nugget(b);break
    case 646: ingot(b);break
    case 654: spindle(b,f);break
    case 914: blackrock(b);break
    default:return false
  }
  return true
}
