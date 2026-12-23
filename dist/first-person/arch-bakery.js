import {Box3,Color,Float32BufferAttribute,LatheGeometry,TorusGeometry,Vector2,Vector3} from './lib/three.module.min.js'

const {PI,sin,cos}=Math,half=PI/2,sides=[-1,1]
const oak=0xb57a41,beech=0xe2b36d,walnut=0x743f22,iron=0x413b37,flour=0xfff6e5
const turn=(profile,n=20)=>new LatheGeometry(profile.map(p=>new Vector2(...p)),n)

// The neck gathers around a cord on the closed sacks. Frame zero has a
// turned-out cuff with a hollow centre so the flour is visible from above.
function canvas(open){
  const profile=[[0,0],[.19,0],[.274,.032],[.302,.112],[.301,.184],[.287,.256],
    [.265,.306],...(open?[[.248,.36],[.275,.388],[.271,.429],[.25,.444],
      [.216,.431],[.217,.385],[.206,.329],[0,.299]]:
    [[.19,.359],[.106,.394],[.084,.413],[.119,.455],[.131,.484],[.046,.467],[0,.452]])]
  const g=turn(profile,36),p=g.attributes.position,colors=[]
  for(let i=0;i<p.count;i++){
    const j=i%profile.length,a=Math.floor(i/profile.length)*PI/18,y=p.getY(i)
    const fold=sin(a*6+y*8)+.44*sin(a*11-y*3)
    const r=profile[j][0]*(1+(.039+(open?.02:.114)*y)*fold)
    p.setXYZ(i,r*sin(a)+.087*y,y+.012*y*fold,.835*r*cos(a))
    const stripe=Math.abs(sin(a))<.12&&j>0&&j<=7
    const tint=stripe?0x8f4725:open&&j>=8?0xe0b986:0xc49962
    colors.push(...new Color(tint).multiplyScalar(.85+.16*fold).toArray())
  }
  g.setAttribute('color',new Float32BufferAttribute(colors,3))
  g.userData.bakedPaint=true
  g.computeVertexNormals()
  return g
}
const opened=canvas(true),tied=canvas(false)
function sack(b,f){
  const yaw=f===14?-.61:.24
  b.shade(0,0,0,1,.85)
  b.primitive(f?tied:opened)('linen',0xffffff,0,0,0,1,1,1,0,0,yaw)
  if(f){
    for(const y of [.394,.411])b.ring('linen',walnut,.034,y,0,.232,.198,.12,0,half,yaw)
    b.rock('linen',walnut,.04,.4,.078,.055,.044,.039)
    for(const s of sides)b.cylinder('linen',walnut,.041+s*.029,.37,.126,.016,.13,.016,s*.43,-.85)
  }else{
    b.ball('iron',flour,.034,.367,0,.462,.127,.391,0,0,yaw)
    if(b.near)for(let i=0;i<15;i++){
      const a=i*2.4,r=.036*Math.sqrt(i)
      b.rock('iron',i%2?0xecd7b3:flour,.034+r*sin(a),.428-r*r*.86,r*cos(a),.029,.014,.023)
    }
  }
}

const rollingPin=turn([[0,-.456],[.028,-.456],[.044,-.428],[.044,-.367],
  [.03,-.321],[.035,-.279],[.072,-.275],[.082,-.261],[.082,.261],
  [.072,.275],[.035,.279],[.03,.321],[.044,.367],[.044,.428],[.028,.456],[0,.456]])
const dish=turn([[0,0],[.188,0],[.234,.018],[.275,.116],[.251,.123],[.216,.042],[0,.032]])
const handle=new TorusGeometry(.256,.015,6,20,PI)

// Shape 863 includes every utensil in the bakery. Use the same models
// for a tool on the floor, its pack slot and the inspection turntable.
export function kitchenItem(b,frame){
  const f=frame&31
  if(f===0||f===13||f===14)return sack(b,f)
  const across=f===9||f===7
  if(f===8||f===9){
    b.shade(0,0,0,across?1.22:.41,across?.41:1.22)
    b.primitive(rollingPin)('wood',beech,0,.0855,0,1,1,1,across?half:0,across?0:half)
    for(const s of sides)for(const r of [.213,.236])
      b.cylinder('wood',walnut,across?s*r:0,.0855,across?0:s*r,.171,.01,.171,across?half:0,across?0:half)
    return
  }
  b.shade(0,0,0,.84,.78)
  if(f===10){
    // A wide bread paddle with a riveted heel. Its long handle runs back
    // diagonally, unlike either of the two turned rolling pins.
    const a=.65
    b.cylinder('wood',walnut,-.109,.036,-.143,.072,.78,.072,0,half,a)
    b.beam('wood',oak,.126,.026,.165,.37,.052,.432,0,0,a)
    b.beam('wood',beech,.259,.017,.341,.362,.025,.113,0,0,a)
    for(const r of [.102,.172])b.cylinder('iron',iron,r*sin(a),.069,r*cos(a),.032,.023,.032)
  }else if(f===1){
    b.beam('iron',0xb3ada6,0,.019,0,.57,.038,.46)
    b.beam('iron',0x8b857f,0,.038,0,.5,.018,.39)
  }else if(f===2){
    b.jar('polished',0xe5ddd0,0,0,0,.4,.468,.4)
    b.ring('polished',0xede4d7,.205,.276,0,.16,.221,.216)
    b.cylinder('iron',iron,0,.392,0,.153,.017,.153)
    for(const y of [.104,.126])b.cylinder('polished',0x506779,0,y,0,.389,.014,.389)
  }else if(f===6||f===7){
    b.cylinder('forged',iron,across?-.076:0,.049,across?0:-.076,.028,.592,.028,across?half:0,across?0:half)
    b.primitive(dish)('forged',iron,across?.256:0,0,across?0:.256,.373,.61,.373)
  }else if(f===15){
    b.cask('wood',oak,0,0,0,.39,.439,.39)
    for(const y of [.058,.37])b.cylinder('forged',iron,0,y,0,.39,.033,.39)
    b.cylinder('wood',beech,0,.55,0,.044,.31,.044)
  }else{
    const basket=f===11||f===12,sieve=f===5
    const surface=basket?'straw':sieve?'forged':'iron'
    const tint=basket?oak:sieve?iron:0x92503a
    b.primitive(dish)(surface,tint,0,0,0,1,basket?1.55:1,1)
    if(f===4)b.ball('iron',0xf5daa5,0,.088,0,.437,.138,.43)
    if(sieve)b.cylinder('wood',walnut,.334,.092,0,.051,.233,.051,half)
    if(basket)for(const s of sides)b.ring('straw',beech,s*.253,.19,0,.144,.119,.192,0,0,half)
    if(f===12)b.primitive(handle)('straw',beech,0,.193,0,1,1,1)
  }
}

// Both baking hearths have the same assembly. Another 846 in the world
// supports loose valuables, so leave that full-depth shelf alone.
function lintel(o,objects){
  return o.shape===846&&o.w===5&&o.d===1&&objects.some(p=>
    p.shape===831&&p.x===o.x-1&&p.y===o.y&&p.z+2===o.z)
}
const lip=.104
export function bakingHearth(b,o,objects){
  if(lintel(o,objects)){
    b.block('masonry',0x664b3e,0,.235,-.228,4.88,.47,.536)
    for(let i=-3;i<=3;i++)b.box('plaster',i%2?0x9b8066:0xab9077,i*.51,.194,-.164,.504,.362,.48)
    b.box('stone',0xb49978,0,.438,-.195,4.88,.124,2*(lip+.195))
    b.block('forged',iron,0,.036,.071,3.382,.072,.06)
    if(b.near){
      // Riveted lintel with a small wheat sheaf worked into the keystone.
      for(let i=-6;i<=6;i++)b.ball('brass',0xc89053,i*.233,.037,.102,.025,.024,.012)
      b.cylinder('brass',0xc39052,0,.211,.085,.012,.239,.012)
      for(const s of sides)for(let j=0;j<4;j++)
        b.ball('brass',0xe4b871,s*.022,.157+j*.044,.086,.026,.068,.021,-s*.69)
    }
    return true
  }
  if(o.shape!==831)return false
  // The bread rests exactly one lift above the floor. Keep the fire along
  // the back of the stone so both possible landing spots stay clear.
  b.shade(0,0,0,4.4,1.89)
  b.block('masonry',0x664833,0,.206,0,2.996,.412,.963)
  b.block('stone',0x9c7754,0,.451,0,2.996,.098,.99)
  for(let i=-2;i<=2;i++)b.box('plaster',i%2?0xa36342:0x96543a,i*.593,.219,.414,.582,.33,.168)
  b.block('stone',0x352724,0,.75,-.444,2.99,.5,.107)
  b.block('flame',0x8f2007,0,.521,-.35,2.87,.041,.117)
  const n=b.near?32:13
  for(let i=0;i<n;i++){
    const x=(i+.5-n/2)*2.84/n
    const glow=sin(i*2.67)
    b.rock('plaster',i%3?0x36241f:0x653626,x,.549,-.318,3.43/n,.096+.022*glow,.124,0,0,i)
    b.rock('flame',glow>.27?0xe25912:0xa0330b,x,.558+cos(i*8)*.024,-.311,2.58/n,.061,.082)
  }
  b.panel('aura',0xffffff,0,.603,-.228,3.56,.86)
  return true
}

export function bakeryBoxes(o,objects){
  if(o.actor)return
  const x=o.x-(o.w-1)*.5,z=o.y-(o.d-1)*.5,y=o.z*.5
  const box=(w,h,d,dx=0,dy=0,dz=0)=>new Box3().setFromCenterAndSize(
    new Vector3(x+dx,y+dy+h/2,z+dz),new Vector3(w,h,d))
  if(lintel(o,objects))return [box(5,.5,.5+lip,0,0,(lip-.5)/2)]
  if(o.shape===831)return [box(3,.5,1),box(3,.5,.243,0,.5,-.3785)]
  if(o.shape!==863)return
  const f=o.frame&31
  if(f===8||f===9)return [box(f===8?.26:.93,.206,f===8?.93:.26)]
  if(f===10)return [box(.63,.135,.625,.126,0,.186),box(.401,.135,.518,-.18,0,-.235)]
  if(f===15)return [box(.45,.713,.45)]
}
