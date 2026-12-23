import {BufferGeometry,BoxGeometry,CatmullRomCurve3,Color,ExtrudeGeometry,Float32BufferAttribute,
  LatheGeometry,Path,PlaneGeometry,RingGeometry,Shape,TubeGeometry,Vector2,Vector3} from './lib/three.module.min.js'
import {restingSword} from './arms-art.js'
import {isleBlank} from './black-sword.js'

// Fixtures are centred on their Exult footprints in arch-layout. A native
// lift is half a world unit. Keep their top surfaces at the placement lift.
const sides=[-1,1], half=Math.PI/2
const oak=0x99623d, walnut=0x643d29, iron=0x474348, blue=0x545561
const steel=0x979492, worn=0xb2aca2, gold=0xd99c42, bronze=0x976235

function plate(points,depth,r,holes=[]){
  const outline=new Shape(points.map(([x,z])=>new Vector2(x,-z)))
  outline.holes.push(...holes)
  const geo=new ExtrudeGeometry(outline,{depth:depth-2*r,bevelThickness:r,bevelSize:r,
    bevelSegments:2,curveSegments:8})
  geo.rotateX(-half)
  return geo.translate(0,r-depth/2,0)
}

// Join rings in the XZ plane from the foot upwards. The same construction
// gives an undercut web in solid metal and the ridges of folded hide.
function skin(rings){
  const xyz=[],uv=[],indices=[],cols=rings[0].length
  for(let j=0;j<rings.length;j++){
    for(let i=0;i<cols;i++){
      const k=j*cols+i,next=j*cols+(i+1)%cols
      xyz.push(...rings[j][i])
      uv.push(i*3/cols,j/(rings.length-1))
      if(j>0)indices.push(k-cols,k,next-cols,next-cols,k,next)
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// The square and round recesses go all the way through the heel. The
// smooth centre remains clear for an object resting on top of the anvil.
const square=new Path().moveTo(.613,.048).lineTo(.707,.048)
  .lineTo(.707,-.048).lineTo(.613,-.048).closePath()
const round=new Path().absarc(.813,0,.036,0,Math.PI*2)
const face=plate([[-.53,-.202],[-.46,-.229],[.835,-.229],[.905,-.192],
  [.905,.192],[.835,.229],[-.46,.229],[-.53,.202]],.101,.012,[square,round])
// Sample the worn metal between the ribs of the scanned sheet. A continuous
// top is important here, especially when the player inspects a loose anvil.
for(let i=0;i<face.attributes.position.count;i++){
  const {position:p,normal:n,uv}=face.attributes
  const u=Math.abs(n.getX(i))>.9?p.getZ(i):p.getX(i)
  const v=Math.abs(n.getY(i))>.9?p.getZ(i):p.getY(i)
  uv.setXY(i,u*.41,.067+v*.21)
}
const foot=plate([[-.598,-.35],[-.27,-.35],[-.2,-.27],[.18,-.27],[.26,-.35],
  [.59,-.35],[.59,.35],[.26,.35],[.18,.27],[-.2,.27],[-.27,.35],[-.598,.35]],.078,.016)
const waist=skin([[.055,.565,.325],[.086,.553,.304],[.115,.463,.219],[.154,.363,.157],
  [.19,.32,.135],[.225,.317,.133],[.27,.345,.145],[.33,.458,.195],
  [.37,.537,.217],[.397,.585,.23],[.414,.585,.23]].map(([y,a,b])=>{
  const curve=x=>Math.sign(x)*Math.pow(Math.abs(x),.42)
  return Array.from({length:24},(_,i)=>{
    const t=(i+.5)*Math.PI/12
    return [curve(Math.cos(t))*a,y,curve(Math.sin(t))*b]
  })
}))
const horn=new LatheGeometry([[0,0],[.142,0],[.154,.06],[.152,.13],[.129,.23],
  [.086,.345],[.034,.509],[.018,.568],[0,.575]].map(([r,y])=>new Vector2(r,y)),18)
// Flatten the shoulder and give the point a gentle upturn.
for(let i=0;i<horn.attributes.position.count;i++){
  const p=horn.attributes.position, t=p.getY(i)/.575
  p.setX(i,p.getX(i)*.72+.08*t*t)
}
horn.computeVertexNormals()

function anvil(b,enchanted){
  const trim=enchanted?gold:steel
  b.shade(0,0,0,2.12,1.28)
  b.primitive(foot)('forged',enchanted?iron:blue,0,.039,0,1,1,1)
  b.primitive(waist)('forged',enchanted?blue:0x686468,0,0,0,1,1,1)
  b.primitive(face)('forged',enchanted?0x9399be:0xadbfe1,0,.4495,0,1,1,1)
  b.beam('forged',blue,-.545,.399,0,.21,.123,.391)
  b.primitive(horn)('brass',trim,-.589,.358,0,1,1,1,half)
  if(!b.near)return
  for(const s of sides){
    b.block('brass',trim,.046,.395,s*.225,.954,.012,.016)
    for(const t of sides){
      const x=t*.478,z=s*.281
      b.cylinder('iron',0x302a26,x,.082,z,.103,.011,.103)
      b.tower('brass',trim,x,.095,z,.067,.023,.067)
    }
    if(enchanted){
      b.block('brass',gold,0,.218,.14*s,.121,.121,.022,half/2)
      b.block('iron',iron,0,.218,.151*s,.084,.084,.023,half/2)
      b.tower('brass',gold,0,.218,.161*s,.044,.035,.044,0,half)
    }
  }
}

// Work in hinge space, with the nozzle at the west end. The rigid boards
// carry the studs and valve with them as the gusset expands or compresses.
const outline=[[-.088,-.087],[.089,-.148],[.401,-.281],[.677,-.402],
  [.891,-.408],[1.061,-.351],[1.182,-.239],[1.236,-.084]]
const bag=outline.concat(outline.slice().reverse().map(([x,z])=>[x,-z]))
const board=plate(bag,.068,.011)
const hingeX=-.58, hingeY=.4, handle=2.47
const angle=stroke=>.34-.3*stroke

// Use the same three poses and linear interpolation as the animated mesh.
// The operating bar reaches the person standing just east of the fixture.
export function bellowsGrip(compression,out){
  const at=Math.max(0,Math.min(compression,1))*2
  const first=Math.min(1,Math.floor(at)),blend=at-first
  const a=angle(first*.5),b=angle((first+1)*.5)
  out.x=hingeX+handle*((1-blend)*Math.cos(a)+blend*Math.cos(b))
  out.y=hingeY+handle*((1-blend)*Math.sin(a)+blend*Math.sin(b))
  out.z=0
  return out
}
function gusset(stroke){
  const a=angle(stroke),s=Math.sin(a),c=Math.cos(a)
  const rings=[]
  for(let j=0;j<=16;j++){
    const u=j/16
    const fold=(j===0||j===16) ? .98 : j%2 ? 1.1+.019*stroke : .91
    rings.push(bag.map(([x,z])=>[
      hingeX+x+u*(x*(c-1)+.026*s)+.42*(fold-1)*x,
      .295+u*(hingeY+x*s-.026*c-.295),
      z*fold
    ]))
  }
  const hide=skin(rings).toNonIndexed()
  // The two sides of each fold face the light at different angles.
  hide.computeVertexNormals()
  return hide
}
const folds=[gusset(0),gusset(.5),gusset(1)]

// The firepit stands across a walkable strip of floor from the bellows.
// Sink the middle of the duct into the floor under a shallow bolted plate.
const elbows=[[-.957,.333],[-1.033,.319],[-1.069,.269],[-1.078,.177],[-1.078,.021]]
const elbow=new TubeGeometry(new CatmullRomCurve3(elbows.map(([x,y])=>new Vector3(x,y,0))),12,.073,10)
function airDuct(b,hinge){
  b.primitive(elbow)('forged',blue,0,0,0,1,1,1)
  b.cylinder('brass',hinge,-1.078,.139,0,.18,.051,.18)
  b.cylinder('forged',iron,-1.078,.071,0,.219,.102,.219)
  b.beam('forged',blue,-1.582,.021,0,1.248,.021,.315)
  b.cylinder('forged',iron,-2.008,.087,0,.213,.145,.213)
  b.cylinder('brass',hinge,-2.008,.165,0,.177,.045,.177)
  b.cylinder('forged',blue,-2.008,.23,0,.151,.13,.151)
  b.ball('forged',blue,-2.008,.29,0,.151,.151,.151)
  b.cylinder('forged',blue,-2.165,.29,0,.15,.312,.15,half)
  b.cylinder('brass',hinge,-2.083,.29,0,.198,.064,.198,half)
  if(!b.near)return
  for(const s of sides){
    b.block('brass',hinge,-1.55,.033,.139*s,1.078,.006,.016)
    for(const x of [-1.176,-1.556,-1.873])
      b.tower('brass',steel,x,.034,s*.104,.034,.009,.034)
  }
}

function bellows(b,f,linked){
  const stroke=(f%3)/2, a=angle(stroke)
  const magic=f>=3, hinge=magic?gold:bronze, paddle=magic?'forged':'wood'
  b.shade(0,0,0,2.21,1.28)
  for(const [x,span] of [[-.427,.415],[.353,.757]]){
    b.box('wood',walnut,x,.11,0,.153,.22,span)
    b.box('forged',iron,x,.049,0,.2,.091,span+.055)
  }
  b.beam('wood',walnut,-.004,.202,0,1.23,.101,.195)
  b.primitive(board)(paddle,magic?blue:oak,hingeX,.268,0,1,1,1)
  b.primitive(folds[2*stroke])('plaster',magic?0x534955:0x98523d,0,0,0,1,1,1)
  b.primitive(board)(paddle,magic?blue:0xb3784b,hingeX,hingeY,0,1,1,1,a)
  const c=Math.cos(a),s=Math.sin(a)
  const point=(x,y,z)=>[hingeX+x*c-y*s,hingeY+x*s+y*c,z]
  b.beam(paddle,magic?iron:walnut,...point(1.802,0,0),1.383,.08,.118,a)
  for(const x of [1.306,2.342]){
    b.beam('forged',iron,...point(x,0,0),.076,.103,.147,a)
    b.tower('brass',hinge,...point(x,.053,0),.043,.019,.043,a)
  }
  b.cylinder('wood',oak,...point(handle,0,0),.082,.442,.082,a,half)
  b.cylinder('forged',iron,-.736,.333,0,.19,.3,.19,half)
  b.cylinder('brass',hinge,-.917,.333,0,.153,.156,.153,half)
  if(linked)airDuct(b,hinge)
  else b.cylinder('iron',0x171213,-.996,.333,0,.114,.006,.114,half)
  b.cylinder('brass',hinge,hingeX,.349,0,.102,.296,.102,0,half)
  for(const side of sides){
    b.cylinder('brass',hinge,...point(handle,0,.217*side),.105,.042,.105,a,half)
    b.tower('iron',steel,hingeX,.349,side*.15,.058,.028,.058,0,half)
  }
  if(!b.near)return
  // Inlet and clamped leather flap on the top board.
  b.cylinder('forged',iron,...point(.803,.045,0),.337,.029,.337,a)
  b.cylinder('iron',0x201a1d,...point(.803,.061,0),.237,.007,.237,a)
  b.ring('brass',hinge,...point(.803,.064,0),.34,.34,.16,a,half)
  b.beam('plaster',0x522819,...point(.798,.084,0),.226,.021,.272,a)
  b.block('brass',hinge,...point(.689,.096,0),.033,.012,.293,a)
  b.beam('forged',iron,...point(.351,.046,0),.1,.031,.478,a)
  for(const side of sides){
    for(const [x,z] of outline.slice(1)){
      b.tower('brass',magic?gold:worn,...point(x,.041,z*.894*side),.034,.018,.034,a)
    }
    b.tower('brass',hinge,...point(.353,.069,.186*side),.056,.022,.056,a)
  }
}

function paint(geo,sample){
  const p=geo.attributes.position, rgb=[]
  for(let i=0;i<p.count;i++){
    const color=sample(p.getX(i),p.getY(i),p.getZ(i))
    rgb.push(color.r,color.g,color.b)
  }
  geo.userData.bakedPaint=true
  geo.setAttribute('color',new Float32BufferAttribute(rgb,3))
  return geo
}

// A low ripple in the normals catches window and fire light. The edge
// lies inside the lining, below the cap, at three distinct bucket levels.
const water=new PlaneGeometry(3.43,1.36,32,16).rotateX(-half)
for(let i=0;i<water.attributes.position.count;i++){
  const p=water.attributes.position,x=p.getX(i),z=p.getZ(i)
  p.setY(i,.006*Math.sin(10*x+7*z)+.004*Math.cos(19*z-4*x))
}
water.computeVertexNormals()
paint(water,(x,y,z)=>{
  const edge=Math.min(1,(1.715-Math.abs(x))*2.3,(.68-Math.abs(z))*2.7)
  return new Color(0x50666c).multiplyScalar(.18+edge*(.81+14*y+.07*Math.sin(9*x-4*z)))
})

function trough(b,magic,level){
  const mat=magic?'forged':'wood', strap=magic?'brass':'forged'
  const clasp=magic?bronze:iron, rim=magic?gold:0xb38357
  const boards=magic?[iron,blue,0x666168]:[0x805338,0x986246,0xa57451]
  b.shade(0,0,0,4.36,2.33)
  for(const x of [-1.424,1.424]){
    b.box(mat,magic?iron:walnut,x,.105,0,.318,.21,1.849)
    for(const t of sides)b.box(strap,clasp,x,.101,t*.898,.361,.185,.084)
  }
  b.box(mat,magic?iron:walnut,0,.248,0,3.748,.149,1.592)
  for(const side of sides){
    const sideZ=.735*side, endX=1.762*side
    for(let i=0;i<3;i++){
      const y=.355+.223*i
      b.box(mat,boards[i],0,y,sideZ,3.702,.227,.153)
      b.box(mat,boards[i],endX,y,0,.151,.227,1.359)
    }
    b.box(mat,rim,0,.929,sideZ,3.804,.102,.178)
    b.box(mat,rim,endX,.929,0,.178,.102,1.301)
    for(const x of [-1.59,0,1.59]){
      b.beam(strap,clasp,x,.599,side*.827,.114,.76,.057)
      b.beam(strap,clasp,x,.98,sideZ,.114,.036,.239)
      b.block(strap,clasp,x,.724,side*.648,.114,.524,.031)
      if(b.near)for(const y of [.338,.584,.826])
        b.tower('brass',magic?gold:steel,x,y,side*.858,.056,.029,.056,0,half)
    }
    for(const t of sides){
      b.box(strap,clasp,side*1.84,.599,.515*t,.058,.75,.134)
      if(b.near)for(const y of [.338,.826])
        b.tower('brass',magic?gold:steel,side*1.876,y,t*.515,.056,.03,.056,half)
    }
  }
  if(b.near){
    b.cylinder('forged',blue,1.86,.399,0,.236,.105,.236,-half)
    b.cylinder('wood',walnut,1.92,.399,0,.15,.098,.15,-half)
    b.beam('brass',bronze,1.97,.399,0,.04,.172,.055)
    if(!level)for(let i=-2;i<=2;i++)b.block('boards',boards[(i+3)%3],0,.323,i*.26,3.41,.027,.253)
  }
  if(level)b.primitive(water)('polished',0xffffff,0,.22+.2*level,0,1,1,1)
}

// Cast in one piece, from the outer foot up over the rolled lip and back
// down into the basin. The discarded grey pots lack the feet and ears.
function basin(scrap,near){
  const contour=[[0,.146],[.365,.146],[.49,.178],[.604,.234],[.703,.326],
    [.76,.46],[.768,.58],[.749,.686],[.717,.757],[.707,.777],[.722,.791],
    [.716,.818],[.682,.83],[.655,.878],[.644,.921],[.681,.934],[.696,.969],
    [.678,.996],[.621,1],[.594,.981],[.591,.935],[.608,.865],[.675,.735],
    [.709,.591],[.701,.47],[.65,.368],[.55,.283],[.419,.226],[.33,.211],[0,.211]]
  const geo=new LatheGeometry(contour.map(([r,y])=>new Vector2(r,y)),near?56:16)
  return paint(geo,(x,y,z)=>{
    const radius=Math.hypot(x,z), inner=radius<.726&&y<.737 || radius<.681&&y<.83 || radius<.62
    const glow=y>.976||y>.79&&y<.825&&radius>.709
    const tone=glow?0xb5a798:scrap?0x948f89:y>.765?0x736059:0x867e7a
    const fleck=.21*Math.sin(x*105+z*28+y*97)+.1*Math.sin(19*z-8*x)
    const soot=y<.34?.37:inner&&y<.965?.44:y<.78?.83:1
    return new Color(tone).multiplyScalar(soot*(1+fleck))
  })
}

// Water, stew and the two alchemical mixtures have the same meniscus
// but separate pigments. Leave the empty frame hollow down to the floor.
const fills=[null,0x4e92bc,0xbd6737,0x92a851,0xa33da4]
function brew(tint,near){
  const geo=new RingGeometry(0,.617,near?40:16,near?11:2).rotateX(-half)
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    p.setY(i,.012*(Math.hypot(x,z)/.617)**11+.004*Math.sin(21*x+6*z)+.003*Math.cos(29*z-13*x))
  }
  geo.computeVertexNormals()
  return paint(geo,(x,y,z)=>new Color(tint).multiplyScalar(
    (.9+20*y+.11*Math.sin(18*z-9*x))*(1-.77*(Math.hypot(x,z)/.617)**6)))
}

const bail=new TubeGeometry(new CatmullRomCurve3([[.795,.783,-.171],[.854,.767,-.206],
  [.883,.653,-.183],[.883,.569,-.095],[.883,.565,.095],[.883,.653,.183],
  [.854,.767,.206],[.795,.783,.171]].map(p=>new Vector3(...p))),22,.033,8)

function cauldron(b,f){
  const scrap=f===5, tint=fills[f]
  b.shade(0,0,0,1.96,1.96)
  b.primitive(basin(scrap,b.near))('brass',iron,0,scrap?-.146:0,0,1,1,1)
  if(scrap)return
  for(const s of sides){
    for(const t of sides){
      b.tower('forged',iron,.432*s,.18,.432*t,.145,.277,.145,.18*s,-.18*t)
      b.tower('brass',0x726766,.463*s,.041,.463*t,.177,.082,.177)
      if(!b.near)continue
      b.ball('brass',0x625653,.441*s,.288,.441*t,.192,.195,.192)
      b.beam('forged',0x9a8782,.756*s,.783,.132*t,.144,.116,.079)
      b.tower('brass',steel,.795*s,.783,.18*t,.071,.079,.071,0,half)
    }
    if(b.near)b.primitive(bail)('brass',worn,0,0,0,1,1,1,0,0,s>0?0:Math.PI)
    else b.block('iron',steel,.762*s,.787,0,.159,.099,.367)
  }
  if(tint)b.primitive(brew(tint,b.near))('polished',tint,0,.917,0,1,1,1)
  if(!b.near)return
  for(let i=0;i<12;i++){
    const a=(i+.5)*Math.PI/6
    b.tower('brass',0xac8259,.722*Math.sin(a),.739,.722*Math.cos(a),.051,.036,.051,-half,0,a-half)
  }
  if(tint&&f!==1)for(let i=1;i<=16;i++){
    const a=i*2.39,r=.21+.32*Math.abs(Math.cos(i)),size=.025+.013*(i%4)
    b.ball('polished',tint,r*Math.sin(a),.917,r*Math.cos(a),size,size*.56,size)
  }
}

// Curved arms change sides at the rivet and sit at different heights.
const jaws=sides.map(side=>new TubeGeometry(new CatmullRomCurve3([
  [-.412,-.103],[-.376,-.093],[-.218,-.089],[.081,-.019],
  [.143,.019],[.237,.084],[.304,.071],[.359,.027]
].map(([x,z])=>new Vector3(x,.039+side*.019,z*side))),24,.019,7))
const toolAngles=[.69,half,-half,0,-.67]
function tongs(b,f){
  const a=toolAngles[f]??0,c=Math.cos(a),s=Math.sin(a)
  const at=(x,y,z)=>[x*c+z*s,y,z*c-x*s]
  for(const [i,side] of sides.entries()){
    b.primitive(jaws[i])('brass',0x727374,0,0,0,1,1,1,0,0,a)
    b.beam('brass',worn,...at(.38,.037,.026*side),.102,.058,.034,0,0,a)
    b.ball('brass',steel,...at(-.412,.039+side*.019,-.103*side),.059,.04,.041)
  }
  b.cylinder('iron',iron,...at(.112,.042,0),.104,.081,.104)
  b.tower('brass',bronze,...at(.112,.088,0),.067,.028,.067)
  b.shade(0,0,0,.82,.46)
}

// The smith's workpiece follows the native colour stages. Keep the cool
// end dark throughout, with smaller flakes of scale over the hot surface.
const heats=[0,0x791f12,0xc5310d,0xf95910,0xffac35,0xffbc50,0xffcb7c,0xffd779]
const hot=new Map()
function ember(heat){
  if(!hot.has(heat)){
    const block=new BoxGeometry(1.43,.068,.13,24,3,5)
    const c=new Color(heat)
    const metal=paint(block,(x,y,z)=>{
      const distance=(x-.38)*1.48
      const tone=Math.max(.008,1-distance*distance-.33*(z/.065)**2)
      const fleck=1+.113*Math.sin(x*1063+y*584)*Math.sin(z*677+x*78)
      return new Color(.004+c.r*tone,.006+c.g*tone*tone,.014+c.b*tone*tone).multiplyScalar(fleck*(y<0?.72:1))
    })
    hot.set(heat,metal)
  }
  return hot.get(heat)
}
function billet(b,f){
  const heat=heats[f]??0
  if(heat)b.primitive(ember(heat))('flame',0xffffff,0,.034,0,1,1,1)
  else b.beam('forged',steel,0,.034,0,1.43,.068,.13)
  if(!b.near)return
  for(let i=0;i<13;i++){
    const x=-.107+.73*((i*.414)%1),z=Math.sin(i*7.94)*.043
    b.rock('forged',i%2?blue:iron,x,.067,z,.03+.005*(i%5),.004,.014,0,i)
  }
}

export function smithy(b,o,w,h,d){
  const f=o.frame&31
  switch(o.shape){
    case 431:bellows(b,f,o.airDuct);break
    case 991:anvil(b,f===1);break
    case 719:case 741:trough(b,f>=4,f&3);break
    case 994:tongs(b,f);break
    case 995:cauldron(b,f);break
    case 668:if(isleBlank(o.shape,f))restingSword(b,false,f);else billet(b,f);break
    default:return false
  }
  return true
}
