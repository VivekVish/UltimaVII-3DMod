import * as T from './lib/three.module.min.js'
import {castleMirror} from './fire-isle.js'
import {construction} from './arch-geometry.js'

const {PI,sin,cos,abs,sqrt,exp,pow}=Math
const sides=[-1,1],tau=PI*2
const bronze=0x85522f,brass=0xc48b4a,gold=0xe6c27a,iron=0x282328,slate=0x48424b
const stone='terfinStone',cache=new Map()

// All geometry is local to the mirror or its altar. Only construct a
// surface when the castle is streamed, and reuse it on a change of frame.
function form(key,build){
  if(!cache.has(key))cache.set(key,build())
  return cache.get(key)
}

// Parametric strips with baked pigment pass through the ordinary map
// worker. The cold glass, skin, flames and metal retain separate finishes.
function surface(nx,ny,sample,flip=false){
  const pos=[],rgb=[],idx=[]
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const [x,y,z,c,k=1]=sample(i/nx,j/ny)
    pos.push(x,y,z)
    rgb.push(c.r*k,c.g*k,c.b*k)
    if(!i||!j)continue
    const a=j*(nx+1)+i,b=a-1,d=a-nx-1,e=d-1
    if(flip)idx.push(e,b,d,d,b,a)
    else idx.push(e,d,b,d,a,b)
  }
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  mesh.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  mesh.setIndex(idx)
  mesh.computeVertexNormals()
  mesh.userData.bakedPaint=true
  return mesh
}

const bell=(v,m,w)=>exp(-(((v-m)/w)**2))
const swell=(x,y,u,v,w,h)=>bell(x,u,w)*bell(y,v,h)
const width=y=>.902+.083*bell(y,.036,.209)+.092*bell(y,-.471,.175)+.187*bell(y,-.785,.161)
const brow=x=>.16+.278*sin(x*3.69)
const eye=x=>.161+.359*(x-.356)
const grin=x=>-.43+.397*x*x+.035*x-.021*bell(x,0,.075)
const wrinkle=(x,y)=>sin(66*(y-.241*x+.018*cos(19*x)))*swell(x,y,.204,.54,.35,.203)
const rim=t=>.098*Math.max(.012,1-(t/.606)**2)
const teethLine=x=>.295-.17*x*x

// Sculpt the face as a continuous relief emerging from the oval glass.
// Eye recesses, cheeks, bridge and jaw share the same surface, including
// the crease that runs from each nostril down to the corner of the grin.
function depth(x,y){
  const u=abs(x),edge=Math.max(0,1-(x/width(y))**2-y*y)
  const g=(cx,cy,w,h)=>swell(u,y,cx,cy,w,h)
  const fold=.254-.812*(y+.078)+.46*(y+.078)**2
  let z=.188*sqrt(edge)
  z+=.065*g(.38,brow(u),.337,.076)+.039*g(.153,.381,.097,.224)
  z+=.023*g(.54,.607-.184*u,.151,.097)-.027*g(.163,.503,.035,.111)
  z-=.046*g(.353,eye(u),.246,.112)
  z+=.031*g(.323,eye(u)-.117,.227,.039)
  z+=.069*g(.611,.018+.29*(u-.591),.202,.132)
  z-=.038*g(.706,-.205,.123,.134)
  z+=.081*g(0,.089,.102,.283)+.075*g(0,-.061,.113,.109)
  z+=.057*g(.174,-.089,.099,.074)-.045*g(.126,-.115,.057,.036)
  z+=.043*g(.202,-.241,.312,.148)-.022*g(fold,-.208,.039,.184)
  z+=.012*g(fold+.082,-.188,.066,.177)
  z+=.03*g(.143,-.547,.309,.115)
  z-=.054*g(.207,grin(x),.386,.094)
  z+=.016*g(.206,grin(x)+.115,.337,.037)+.031*g(.215,grin(x)-.132,.369,.034)
  z+=.047*g(.072,-.761,.261,.148)-.012*g(0,-.729,.033,.084)
  z+=.023*g(.584,-.544,.202,.22)
  return .094+z+.01*wrinkle(u,y)+.0023*sin(91*x+6*sin(y*31))*cos(88*y-9*sin(12*x))
}

function visage(near){
  const dark=new T.Color(0x190a1f),skin=new T.Color(0x732d1f),high=new T.Color(0xea995b)
  const pigment=new T.Color(),slit=new T.Color(0x160911)
  return surface(near?162:56,near?132:44,(i,j)=>{
    const y=sin((j-.5)*PI),x=sin((i-.5)*PI)*sqrt(Math.max(0,1-y*y))*width(y)
    const u=abs(x),g=(cx,cy,w,h)=>swell(u,y,cx,cy,w,h)
    const hollow=1.12*g(.354,eye(u),.283,.188)+.75*g(.647,-.24,.124,.155)+
      .93*g(.202,grin(x),.47,.159)+.87*g(.144,-.134,.147,.038)+.74*g(.39,-.195,.044,.113)
    const shine=.91*g(.627,.013+.213*(u-.58),.269,.116)+.91*g(.307,brow(u),.284,.058)+
      .47*g(.059,-.034,.109,.158)+.45*g(.087,-.752,.274,.178)
    const grain=sin(x*176+sin(y*34)*7)*sin(167*y-x*11)+sin(38*x+cos(61*y))*cos(42*y)
    pigment.copy(skin).lerp(high,Math.min(1,shine)).lerp(dark,Math.min(.98,hollow))
    pigment.lerp(slit,Math.min(1,g(.135,-.12,.065,.031)*1.94))
    pigment.lerp(dark,.75*g(.635,.55,.267,.189))
    const edge=1-.34*bell(x*x+y*y,.911,.211)
    return [x*.423,y*.46,depth(x,y),pigment,edge*(.84+.209*grain+.29*wrinkle(u,y))]
  })
}

// Fit the lid and iris to the same eye socket from both sides. The two
// blue eyes and crooked smile follow portrait 290's mirror frames.
function lid(side,inner){
  const shadow=new T.Color(0x100715),cold=new T.Color(0x14239f),glint=new T.Color(0x518dff)
  const c=new T.Color()
  return surface(40,10,(i,j)=>{
    const t=2*i-1,bulge=pow(Math.max(0,1-t*t),.731)
    const x=.361+t*(inner?.149:.214)
    const y=eye(x)+bulge*(j-.59)*(inner?.123:.175)
    const socket=pow(Math.max(0,1-((x-.361)/.214)**2),.731)
    const z=depth(x,y)+.003+socket*.026+(inner?.002+.007*bulge:0)
    if(!inner)return [side*x*.423,y*.46,z,shadow]
    const r=abs(t+.078)
    c.copy(cold).lerp(glint,bell(r,.18,.192)).lerp(shadow,bell(r,0,.098))
    return [side*x*.423,y*.46,z,c,.31+.93*bell(j,.554,.373)]
  },side<0)
}

function mouth(){
  const shade=new T.Color(0x180911)
  return surface(64,10,(i,j)=>{
    const x=(i-.5)*1.212,y=grin(x)+(j*2-1)*rim(x)
    return [x*.423,y*.46,Math.max(depth(x,y)+.003,teethLine(x)-.017),shade]
  })
}

function teeth(top){
  const dark=new T.Color(0x5e3319),bone=new T.Color(top?0xe5ca75:0xbc9e46),pigment=new T.Color()
  return surface(12*10,9,(u,t)=>{
    const k=Math.min(11,Math.floor(u*12)),a=u*12-k
    const fangs=(k===2||k===9)&&top
    const w=fangs?(.08+.92*t):(.63+.356*sqrt(t))
    const x=(k-5.5+w*(a-.5))*.088
    const h=fangs?1.59:top?.885+.056*cos(31*k):.774-.082*cos(k*4)
    const y=grin(x)+(top?1:-1)*rim(x)*(.948-h*(1-t))
    const z=teethLine(x)+.014*sin(a*PI)-.012*t*t
    pigment.copy(dark).lerp(bone,(1-t**2)*(.22+.78*sin(a*PI)))
    return [x*.423,y*.46,z,pigment]
  },!top)
}

// Use transported rings for the tightly swept, corrugated horns.
function horn(s,near){
  const spine=new T.CatmullRomCurve3([[.194,.194,.103],[.351,.305,.183],[.49,.319,.173],
    [.568,.259,.146],[.605,.169,.149],[.601,.096,.194],[.556,.057,.225]]
    .map(([x,y,z])=>new T.Vector3(s*x,y,z)))
  const n=near?70:28,{normals,binormals}=spine.computeFrenetFrames(n)
  const color=new T.Color(),bone=new T.Color(0xf3cc85),base=new T.Color(0x361312)
  return surface(near?16:9,n,(i,t)=>{
    const j=Math.round(t*n),a=i*tau,k=.5+.5*cos(t*96+1.27*sin(a*2)+.5*sin(5*a))
    const r=.119*(1-t)**.69*(.94+.119*k)+.001
    const p=spine.getPoint(t).addScaledVector(normals[j],cos(a)*r).addScaledVector(binormals[j],sin(a)*r)
    color.copy(base).lerp(bone,.19*t+.76*t**3)
    return [p.x,p.y,p.z,color,.41+.83*k+.16*sin(17*a+8*t)]
  })
}

// A current of white-hot flame curls around the daemon. The cold
// highlights on the domed front are separate from the fire behind it.
function oval(sample,near){
  return surface(near?104:40,near?36:12,(i,r)=>sample(cos(tau*i)*.793*r,sin(tau*i)*.534*r,r),true)
}

function fire(frame,near){
  const pigment=new T.Color(),time=(frame-3)*.47
  return oval((x,y,r)=>{
    const t=y*15-time,d=sin(23*x+sin(9*y)-1.5*t)
    const u=32*x+2.07*sin(17*x+t*.52)+.85*d+.67*sin(t*.86)
    const tongue=.5+.5*cos(u+2.21*sin(.74*u+t*.61))
    const flare=.46+.34*sin(.88*u+t*.58)+.21*sin(2.3*u-.46*t)
    const k=Math.min(1,.035+.54*tongue+.46*flare+.23*bell(r,.9,.045))
    pigment.setRGB(.031+.55*k,.001+.43*k**3,.001+.42*k**7)
    return [x,y,.086+.008*r,pigment,(frame===3?1:.74)*(1-.82*bell(r,.99,.052))]
  },near)
}

function glass(){
  const tint=new T.Color(0x4a3644)
  return oval((x,y,r)=>[x,y,.102+.343*sqrt(1-r*r),tint,.26+2.4*bell(r,.94,.089)],true)
}

const pivot=[2215.5,1.73,1506]

function presence(b,lights,frame,animated){
  // The face moves inside its frame. Keep it separate from the surrounding
  // flames and every other fixture sharing these finishes in the same room.
  const actor=b.near&&animated?construction():b
  if(actor!==b)actor.origin(...pivot)
  const draw=(key,build,finish='iron',target=actor)=>target.primitive(form(key,build))(finish,0xffffff,0,0,0,1,1,1)
  draw('fire'+frame+b.near,()=>fire(frame,b.near),'flame',b)
  draw('face'+b.near,()=>visage(b.near))
  for(const s of sides){
    draw('horn'+s+b.near,()=>horn(s,b.near),'polished')
    if(b.near)draw('socket'+s,()=>lid(s,false))
    draw('eye'+s,()=>lid(s,true),'flame')
  }
  draw('smile',mouth)
  if(b.near){
    for(const top of [true,false])draw('teeth'+top,()=>teeth(top),'polished')
    draw('glass',glass,'caseGlass',b)
  }
  if(actor!==b)for(const batch of actor.finish())animated.push({...batch,arcadion:true})
  lights.push(b.point(-.45,.49,1.18))
}

// The socket, skin, mouth and fangs share a deformation in portrait space,
// so the teeth stay inside the lips even when the grin turns into a scowl.
export function mirrorExpression(mesh,finish){
  const g=mesh.geometry
  g.translate(-pivot[0],-pivot[1],-pivot[2])
  const p=g.attributes.position
  const delta=()=>new T.BufferAttribute(new Float32Array(p.count*3),3)
  const smile=finish!=='flame'&&delta(),lids=finish!=='polished'&&[delta(),delta()]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)/.423,u=abs(x),y=p.getY(i)/.46
    if(smile){
      const w=T.MathUtils.smoothstep(u,0,.59)*swell(u,y,.55,grin(x),.55,.34)
      smile.setXYZ(i,.068*x*w,.081*w,0)
    }
    if(lids){
      const gap=eye(u)-y
      const w=finish==='flame'?1:.82*(1-T.MathUtils.smoothstep(Math.hypot((u-.36)/.25,gap/.125),1,1.87))
      lids[Number(x>0)].setY(i,.46*gap*w)
    }
  }
  g.morphTargetsRelative=true
  g.morphAttributes.position=[smile,...(lids||[])].filter(Boolean)
  mesh.updateMorphTargets()
  mesh.position.fromArray(pivot)
  return cue=>{
    const bow=cue?.bow||0,curve=cue?.smile||0,blink=cue?.blink||0
    mesh.rotation.x=.16*bow
    mesh.position.y=pivot[1]-.043*bow
    mesh.position.z=pivot[2]-.03*bow
    const weights=mesh.morphTargetInfluences
    if(smile)weights[0]=curve<0?1.65*curve:curve
    if(lids){
      const wide=.32*(cue?.brow||0)
      const left=Math.max(blink,cue?.wink||0)
      weights[weights.length-2]=left-wide*(1-left)
      weights[weights.length-1]=blink-wide*(1-blink)
    }
  }
}

// The gabled temple and paired verde-antique columns in the supplied
// portrait form the setting for the oval in the world sprite.
function surround(b){
  b.beam('forged',iron,0,-.041,-.084,1.867,1.187,.318)
  const rim=b.primitive(form('rim'+b.near,()=>new T.TorusGeometry(1,.039,b.near?8:5,b.near?88:36)))
  rim('forged',bronze,0,0,.086,.824,.557,1)
  rim('brass',gold,0,0,.104,.791,.537,.6)
  if(b.near)rim('brass',brass,0,0,.112,.835,.57,.47)
  b.beam(stone,slate,0,-.674,.024,1.972,.112,.69)
  b.box('brass',bronze,0,-.611,.025,1.963,.03,.703)
  b.beam('forged',brass,0,-.577,.041,1.76,.051,.524)
  b.box('brass',gold,0,-.545,.052,1.764,.014,.525)
  b.box('forged',bronze,0,.551,.026,1.889,.066,.455)
  b.beam(stone,slate,0,.59,.026,1.98,.045,.512)
  for(const s of sides){
    const x=s*.899
    b.tower(stone,0x3c514c,x,.002,.103,.144,.949,.175)
    if(b.near)for(let j=-3;j<=3;j++){
      const a=j*.451
      b.cylinder('polished',j%2?0x435149:0x596056,x+sin(a)*.067,0,.102+cos(a)*.079,.021,.932,.027)
    }
    for(const t of sides){
      b.tower('brass',brass,x,.459*t,.105,.165,.049,.205)
      b.tower('brass',gold,x,.423*t,.105,.15,.013,.18)
      b.tower('forged',bronze,x,.49*t,.105,.185,.029,.239)
      b.box('brass',brass,x,.521*t,.108,.19,.044,.24)
      if(b.near)for(let j=0;j<12;j++){
        const a=.11+j*.11
        b.block('brass',bronze,s*.82*cos(a),t*.556*sin(a),.125,.022,.022,.022,PI/4)
        b.rock('brass',gold,s*.82*cos(a),t*.556*sin(a),.137,.013,.013,.009)
      }
    }
    b.box('forged',brass,s*.476,.632,.027,.958,.051,.45,-s*.109)
    b.box('brass',gold,s*.476,.66,.027,.959,.014,.462,-s*.109)
    b.beam('polished',0x4c3d3e,s*.253,.629,.035,.517,.068,.378)
  }
  b.beam('brass',gold,0,.636,.259,.093,.093,.042,PI/4)
  b.rock('polished',0x297064,0,.637,.281,.066,.066,.049)
  if(b.near)for(let i=-15;i<=15;i++){
    b.block('brass',i%3?brass:gold,i*.054,.552,.259,.033,.044,.033)
    b.block('brass',i%3?bronze:brass,i*.054,-.584,.305,.02,.04,.029,PI/4)
  }
  for(const s of sides){
    b.block('brass',bronze,s*.591,-.666,.367,.41,.018,.019)
    b.block('brass',gold,s*.612,-.666,.378,.308,.007,.01)
    b.block('brass',bronze,s*.842,-.666,.368,.044,.044,.02,PI/4)
    b.block('brass',gold,s*.842,-.666,.379,.025,.025,.018,PI/4)
  }
  for(let j=-2;j<=2;j++){
    b.beam('brass',brass,j*.18,-.666,.368,.068,.068,.021,PI/4)
    b.rock('polished',0x821522,j*.18,-.666,.383,.052,.052,.028)
  }
}

// Facets part along an irregular web radiating from the off-centre
// impact. Gaps expose hot fragments under the smoked silver backing.
function splinters(){
  const positions=[],rgb=[],palette=[0x080910,0x272433,0x2b3440,0x3f3540,0x51444a]
  const color=new T.Color(),streak=new T.Color(0xd2dbed),n=19
  function corner(i,j){
    i%=n
    const a=tau*(i+.213*sin(i*52+j*3)+.193*sin(19.41*i))/n
    const r=j===0?0:j===4?1.004:(j*.214+.105*sin(i*4.893+j*43))
    return [r*cos(a)*.789+(1-r)*.122,r*sin(a)*.532-(1-r)*.057]
  }
  for(let i=0;i<n;i++)for(let j=0;j<4;j++){
    const k=i*4+j
    if(k%17===1||k%13===3||(j===0&&i%3))continue
    const points=[corner(i,j),corner(i,j+1),corner(i+1,j+1),corner(i+1,j)]
    const x=points.reduce((s,p)=>s+p[0],0)/4,y=points.reduce((s,p)=>s+p[1],0)/4
    const z=.139+.009*cos(5*k)
    function point(p,scale,edge){
      const dx=(p[0]-x)*scale,dy=(p[1]-y)*scale
      positions.push(x+dx,y+dy,z+.111*(sin(17*k)*dx+cos(49*k)*dy)-edge*.004)
      color.set(palette[(k*13)%5])
      color.lerp(streak,edge*(.34+.31*cos(k*4))+.059*(.5+.5*cos(21*p[1]+9*p[0])))
      rgb.push(color.r,color.g,color.b)
    }
    for(let m=0;m<4;m++){
      if(j===0&&m===3)continue
      const a=points[m],b=points[(m+1)%4],edge=.927+.043*sin(k*8.67)
      point([x,y],1,0);point(a,edge,0);point(b,edge,0)
      point(a,edge,0);point(a,.982,1);point(b,edge,0)
      point(b,edge,0);point(a,.982,1);point(b,.982,1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.computeVertexNormals()
  g.userData.bakedPaint=true
  return g
}

function ruins(b){
  const ash=new T.Color(0x250d0b),ember=new T.Color(0xb2390d),c=new T.Color()
  const coal=form('coal'+b.near,()=>oval((x,y,r)=>[x,y,.092,c.copy(ash).lerp(ember,
    (.52+.48*cos(x*25+sin(y*51)))*bell(r,.572,.34))],b.near))
  b.primitive(coal)('flame',0xffffff,0,0,0,1,1,1)
  b.primitive(form('broken',splinters))('polished',0xffffff,0,0,0,1,1,1)
  if(b.near)for(let k=0;k<25;k++){
    const w=.055+.031*cos(k*3.37),x=.886*sin(k*7.47)
    b.rock('polished',k%3?0x574f58:0xadc3c5,x,-.721,.435+.019*cos(k*24),w,.017,w*.53,0,0,k)
  }
}

export function mirrorProp(b,o,lights,animated){
  if(!castleMirror(o))return false
  // The altar top is at lift 2. The next floor starts at lift 5.
  // 0350 starts at frame 3. 06F8 restores the flame unless 02F8
  // has already bound the daemon and left the mirror at frame 9.
  b.origin(...pivot)
  surround(b)
  if(o.frame===9)ruins(b)
  else presence(b,lights,o.frame,animated)
  return true
}
