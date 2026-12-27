import * as T from 'three'
import {maneSurface} from './avatar-mane.js'
import {batlinCut} from './people-batlin.js'

const {abs,sin,cos,PI,max}=Math
const {lerp,smoothstep}=T.MathUtils
const V=T.Vector3

// Guide positions in thousandths of the bust's local coordinates. The
// scalp and the dense mass of hair are already in the scan. Only the
// outer locks, wisps and flyaways need geometry of their own.
const waves=[
  [[2,696,551],[161,704,609],[369,570,499],[488,375,319],[534,330,97],[586,194,-84],[566,-140,-121],[507,-523,-99],[474,-965,-141],[475,-1244,-133]],
  [[5,786,448],[184,801,538],[379,685,442],[500,520,308],[567,373,120],[611,183,-41],[580,-172,-86],[542,-528,-135],[493,-934,-168],[488,-1190,-171]],
  [[4,917,245],[182,917,311],[408,768,226],[531,583,131],[588,353,14],[616,122,-100],[591,-183,-164],[533,-511,-226],[510,-887,-248],[456,-1242,-260]],
  [[2,938,44],[167,949,-12],[385,829,-95],[518,586,-187],[555,370,-262],[569,81,-326],[558,-193,-354],[499,-561,-369],[467,-942,-350],[413,-1198,-381]],
  [[0,918,-130],[163,914,-230],[358,761,-347],[438,561,-432],[447,336,-512],[459,85,-536],[453,-204,-543],[409,-559,-530],[391,-917,-499],[350,-1221,-516]],
  [[0,865,-299],[131,820,-419],[211,713,-515],[230,504,-597],[243,304,-651],[232,75,-658],[249,-221,-655],[221,-549,-616],[194,-906,-606],[181,-1236,-592]],
  [[0,831,-342],[14,782,-458],[0,709,-554],[20,511,-631],[0,293,-692],[10,45,-697],[0,-193,-685],[25,-536,-649],[0,-929,-617],[22,-1247,-602]]
]

const pinned=[
  [[3,659,469],[110,706,534],[279,589,525],[416,368,421],[462,122,352],[439,-116,283],[407,-364,246],[319,-611,244],[228,-807,215],[203,-929,178]],
  [[8,793,395],[158,807,459],[333,642,482],[495,389,335],[536,127,260],[564,-133,219],[517,-372,182],[394,-576,157],[264,-775,147],[233,-921,162]],
  [[6,896,275],[171,901,293],[389,686,334],[526,465,218],[580,148,126],[604,-127,88],[554,-356,72],[434,-573,82],[292,-766,104],[207,-913,104]],
  [[8,929,16],[153,944,15],[400,729,-61],[546,429,-79],[602,116,-67],[597,-155,-105],[563,-326,-91],[445,-552,-106],[340,-702,-81],[206,-878,-69]],
  [[4,914,-106],[138,922,-199],[366,741,-316],[458,437,-373],[492,189,-414],[486,-96,-441],[486,-291,-347],[407,-476,-251],[302,-618,-174],[234,-751,-104]],
  [[0,872,-241],[120,837,-372],[218,693,-471],[260,453,-551],[259,219,-584],[267,12,-593],[272,-246,-562],[246,-411,-473],[186,-525,-391],[152,-648,-264]],
  [[0,821,-344],[4,766,-445],[12,658,-519],[0,453,-596],[14,199,-638],[0,-42,-637],[6,-255,-609],[0,-399,-542],[0,-507,-441],[0,-595,-361]]
]

const temples=[
  [[118,675,512],[90,699,580],[-50,687,617],[-224,623,606],[-373,513,527],[-454,387,410],[-502,305,312],[-525,287,151],[-539,291,55],[-550,143,-62]],
  [[124,679,532],[177,679,557],[290,610,549],[388,503,486],[459,374,409],[492,288,306],[509,243,226],[528,261,86],[551,250,10],[535,107,-83]]
]

// Sample the part, fan over the brow, and sweep the ends back above
// the ears. The three busts share a cut but have different hairlines.
function shortStyle(name){return name==='beard'||name==='villager'||name==='young'||name==='batlin'||name==='dupre'}

function shortCut(name,random,card){
  const child=name==='young',high=name==='beard'
  const low=child?465:high?695:616
  const front=child?742:543
  for(const k of [-1,1]){
    const long=k<0
    for(let i=0;i<38;i++){
      const u=(i%13+random())/13,phase=random()*PI*2
      const kind=Math.floor(i/13)
      const rise=115
      const height=low+u*(902-low)+(long?0:child?126:99)
      const z=front-u*(front+255)
      const points=[
        [241,low+u*(856-low),z-49],
        [long?157:311,height+rise*.7,z+26],
        [long?-8:417,height+rise,z+47],
        [long?-214:474,height+rise*.43-46,z+29],
        [long?-369:509,height-83,z-93],
        [k*486,height-124,z-239],
        [k*501,height-210,z-418]
      ].map(([x,y,z],j)=>{
        const w=phase+1.45*j
        return new V(x+17*sin(w),y+21*cos(w)+58*u*sin(j*.68),z+19*cos(w)+25*sin(.76*j+phase)+u*72*cos(j*.61+phase))
      })
      const width=kind===0?51+random()*33:kind===1?23+random()*24:1.8+random()*2
      const lift=kind===0?20+10*random():kind===1?21+19*random():23+37*random()
      card(new T.CatmullRomCurve3(points),width,kind,long?18:12,lift)
    }
  }
  // Shorter curls flatten down the back of the head.
  for(let i=0;i<32;i++){
    const u=2*((i+random())/32)-1,phase=random()*PI*2
    const points=[[60,841,-204],[110,794,-351],[183,684,-468],
      [241,542,-512],[311,414,-535],[359,265,-528]].map(([x,y,z],j)=>{
        const a=u*1.46
        return new V(x*1.55*sin(a)+42*cos(phase+j*.91),y+43*sin(phase+j),
          z*cos(a)+20*sin(phase+j*.88))
      })
    card(new T.CatmullRomCurve3(points),i%3===0?73:i%3===1?32:2,i%3,10,10+random()*22)
  }
  // Strands that have slipped out of the forelock.
  for(let i=0;i<25;i++){
    const u=(i%9+random())/9,phase=random()*PI*2
    const points=[[245,low+104,front-48],[150,low+62,front+11],[54,low+9,front+37],
      [-118,low-11,front+24],[-228,low-46,front-12],[-336,low-101,front-84],
      [-402,low-188,front-165]].map(([x,y,z],j)=>new V(x+47*sin(phase+j*.62),
        y+143*u-13+22*sin(phase+j),z+10*cos(phase+j)))
    card(new T.CatmullRomCurve3(points),i<4?19:i<15?13:2,i<4?0:i<15?1:2,14,11+random()*28)
  }
  // Cross the crown diagonally to break up the parallel comb lines.
  for(const k of [-1,1]){
    for(let i=0;i<10;i++){
      const phase=random()*PI*2
      const points=[[170,833,181],[203,839,84],[285,802,-98],[337,693,-280],
        [389,572,-345],[405,379,-333]].map(([x,y,z],j)=>new V(k*(x-18*i+38*sin(phase+j)),
          y+16*cos(phase+j),z-14*i+32*cos(phase+j*1.15)))
      card(new T.CatmullRomCurve3(points),i%2?24:1.8,i%2?1:2,11,17+random()*26)
    }
  }
  if(!child){
    for(let i=0;i<12;i++){
      const phase=random()*PI*2
      const points=[[210,low+66,405],[162,low+107,480],[42,low+68,540],
        [-82,low+12,563],[-189,low-9,526],[-248,low-58,505],
        [-305,low-119,456],[-372,low-130,381]].map(([x,y,z],j)=>new V(
          x+32*sin(phase+j*.63),y+i*8-48+18*sin(phase+j*.76),z+7*cos(phase+j)))
      card(new T.CatmullRomCurve3(points),i<6?9:2,i<6?1:2,17)
    }
  }else{
    for(let i=0;i<18;i++){
      const u=random(),phase=random()*PI*2
      const points=[[215,555,681],[188,515,756],[112,461,791],[14,434,807],
        [-109,416,789],[-166,383,774],[-214,345,749],[-258,315,675]]
        .map(([x,y,z],j)=>new V(x+16*cos(phase+j),
          y+93*u-45+15*sin(phase+j*.84),z+8*cos(phase+1.11*j)))
      card(new T.CatmullRomCurve3(points),i<6?39:i<12?20:2,i<6?0:i<12?1:2,15)
    }
  }
}

// Dupre's portrait has a broken fringe and loose waves over both ears.
// Follow the part from the forehead to the crown, then fan the locks
// round the head. Turn the lower ends in under the angle of the jaw.
const dupreGuides=[
  [[0,943,265],[154,929,294],[343,773,381],[425,601,350],[436,441,345],[419,289,306],[449,152,256],[466,35,170],[400,-130,145],[411,-303,78]],
  [[0,970,182],[196,959,229],[382,817,268],[492,631,248],[524,431,190],[576,238,189],[551,80,128],[473,-91,100],[505,-261,64],[412,-406,-29]],
  [[0,985,53],[196,971,80],[421,820,75],[519,622,55],[552,430,2],[600,248,-31],[599,52,-28],[527,-145,-86],[561,-303,-113],[466,-460,-150]],
  [[0,977,-94],[204,962,-132],[402,821,-161],[508,643,-183],[544,432,-205],[550,211,-220],[525,24,-220],[495,-175,-295],[547,-347,-318],[435,-490,-368]],
  [[0,935,-242],[177,921,-319],[333,791,-386],[424,617,-421],[446,416,-427],[447,205,-419],[425,4,-422],[408,-206,-454],[392,-394,-452],[348,-544,-410]],
  [[0,851,-316],[96,846,-450],[190,727,-559],[232,569,-616],[246,391,-626],[239,173,-605],[228,-24,-568],[221,-222,-585],[216,-412,-579],[179,-575,-522]],
  [[0,816,-362],[0,811,-490],[0,694,-589],[0,535,-663],[0,347,-675],[0,157,-660],[0,-52,-616],[0,-239,-614],[0,-434,-625],[0,-579,-571]]
]
function dupreCut(random,card,fit){
  for(const k of [-1,1])for(const [kind,count] of [[0,35],[1,31],[2,23]]){
    for(let i=0;i<count;i++){
      const u=6*(i+random())/count,j=Math.floor(u)
      const phase=2*PI*random(),wave=4.9*u+k
      const lift=(kind===0?-5:kind===1?16:31)+11*random()
      const end=57*sin(wave)+142*(random()-.5)
      const points=dupreGuides[j].map((row,n)=>{
        const p=new V(...row).lerp(new V(...dupreGuides[j+1][n]),u-j)
        const out=new V(p.x,max(0,p.y-390),p.z).normalize()
        p.addScaledVector(out,(lift+33*sin(n*1.58+wave)+16*cos(phase+n))*smoothstep(n,0,3))
        p.x=k*(p.x-33*(1-smoothstep(n,0,1.7)))+31*(1-smoothstep(n,0,4))+9*sin(phase+n)
        p.y+=end*smoothstep(n,6,9)+11*cos(phase+1.2*n)-21*(1-smoothstep(n,1,3))
        p.z+=32*sin(wave+1.43*n)+13*sin(phase+1.1*n)-44*sin(n*1.4)*sin(u*PI/6)
        return p
      })
      card(new T.CatmullRomCurve3(points),kind===0?87+random()*31:kind===1?24+random()*25:2,kind,21)
    }
  }
  // Split the fringe into overlapping tufts, leaving the eyebrows clear.
  for(const [kind,count] of [[0,33],[1,26],[2,20]])for(let i=0;i<count;i++){
    const u=2*(i+random())/count-1,phase=random()*2*PI
    const tip=363+47*sin(7*u)+25*cos(14*u)+68*(random()-.5)
    const points=[]
    for(let j=0;j<=8;j++){
      const t=j/8
      const x=65+u*(99+347*sin(t*1.61))-61*t+47*sin(6*u+3*t)+22*sin(phase+5*t)
      const p=new V(x,lerp(956,tip,t*t)-u*u*155*sin(PI*t),178+449*sin(t*1.94)-251*u*u*t)
      fit(p,66*sin(t*2.95)-27*(1-t)**3+10*sin(phase+3*t)+16*sin(u*16))
      points.push(p)
    }
    card(new T.CatmullRomCurve3(points),kind===0?63:kind===1?21:2,kind,15)
  }
  // Sweep the outer edge of the fringe back over the temples.
  for(const k of [-1,1])for(let i=0;i<24;i++){
    const u=(i%8+random())/8,phase=random()*2*PI
    const points=[[94,932,244],[233,886,368],[343,767,441],[386,596,447],
      [406,455,399],[434,336,343],[451,205,266],[482,76,198],
      [452,-56,163],[426,-195,93]].map(([x,y,z],n)=>{
        const f=sin(PI*n/9),turn=u*f
        return new V(k*(x+64*turn+13*sin(phase+n)),y-127*u*smoothstep(n,5,9)+21*cos(phase+n),
          z-112*turn+14*sin(phase+n*.9))
      })
    card(new T.CatmullRomCurve3(points),i<8?55:i<16?26:2,Math.floor(i/8),18)
  }
}

// Short cuts use the same atlas as the adults. Comb a few overlapping
// layers from the crown, then let the ends leave the scalp over the brow
// and ears. The guide coordinates are in the same units as shortCut.
function childLocks(cut,random,card,fit){
  const shag=cut==='locks',curl=cut==='tousled',crop=cut==='crop',short=cut==='short'
  const depth=crop||short?565:780
  function lock(points,width,kind){
    // Smooth the radial samples at the part to avoid sharp bends where
    // the guide crosses from one scalp sector into the next.
    for(let i=1;i<points.length-1;i++){
      const middle=points[i-1].clone().lerp(points[i+1],.5)
      points[i].lerp(middle,i<4?.61:.28)
    }
    card(new T.CatmullRomCurve3(points),width,kind,18)
  }
  const counts=crop?20:short?28:46
  for(let i=0;i<counts*2;i++){
    const fine=i>=counts,u=(i%counts+random())/counts*2-1
    const side=u<0?-1:1,r=abs(u),phase=6.28*random()
    const end=shag?346-139*u-95*r:curl?152+46*sin(u*10+1):crop?495:short?384-46*u:191+79*u
    const tip=end+random()*85-(fine?52:21)
    const points=[]
    for(let j=0;j<=9;j++){
      const t=j/9,angle=phase+t*7
      const lift=sin(PI*t),fall=t*t
      const flow=shag?side*46*lift+75*fall:short?-166*lift:curl?93*sin(t*8+u*6)*t:119*lift
      const wave=curl?33*sin(angle)*t:13*sin(angle)
      const x=lerp(153*u+(shag?-206:0),u*(shag?452:493),t)+flow+wave
      const y=lerp(937,tip,fall)+wave*.5
      const z=depth*sin(.17+t*1.57)-r*r*306*t+wave*.49
      const p=new V(x,y,z)
      fit(p,(curl?66:shag?47:27)*lift+wave*.41+(fine?22:4)+23*t-31*(1-t)**4)
      points.push(p)
    }
    lock(points,fine?i%2?2:19:39+random()*27,fine?i%2?2:1:0)
  }
  // Break the silhouette at the temples, with much longer side locks
  // for Coop and shorter, lifted waves around Garritt's ears.
  if(crop||short)return
  // A second layer falls across the part instead of terminating along
  // the same line as the heavier locks. Vary the tips within each curl.
  for(let i=0;i<41;i++){
    const u=i/40*2-1,phase=random()*6.28
    const tip=shag?268-121*u-61*u*u:curl?165+53*cos(8*u):205
    const points=[]
    for(let j=0;j<=10;j++){
      const t=j/10,w=sin(PI*t)
      const wave=curl?71*sin(7*u+8*t):0
      const x=lerp(shag?-237:121,447*u,t)+w*(shag?-93:-48)+wave*t+21*cos(phase+t*5)
      const y=lerp(873,tip+34*sin(phase),t)+wave*.36
      const p=new V(x,y,depth*sin(.34+t*1.27)-253*u*u*t)
      fit(p,(curl?82:67)*w+46*t+sin(phase+7*t)*15-36*(1-t)**4)
      points.push(p)
    }
    lock(points,i%4===0?2:i%3===0?18:45,i%4===0?2:i%3===0?1:0)
  }
  for(const k of [-1,1])for(let i=0;i<38;i++){
    const u=(i%19+random())/19,phase=6.28*random()
    const finish=shag?-33+77*sin(6*u):curl?64+138*u:208+160*u
    const points=[]
    for(let j=0;j<=9;j++){
      const t=j/9,wave=(curl?45:18)*sin(phase+9*t)
      const p=new V(k*(131+418*sin(1.62*t)+wave),lerp(899,finish,t*t)+wave,
        (469-u*810)*(.6+.4*t)+wave)
      fit(p,15+(curl?44:23)*sin(PI*t)+.51*wave-37*(1-t)**5)
      points.push(p)
    }
    lock(points,i<19?79:i<31?29:2,i<19?0:i<31?1:2)
  }
}

const geometries=new Map(),materials=new Map()
let atlas
function pigment(name,hair,cut){
  if(name==='coils')return materials.get('coils')
  const colour=name==='pinned'&&!cut?0x403933:hair
  const key=cut?cut+colour:name==='beard'?name:name+colour
  if(!materials.has(key)){
    if(!atlas)atlas=maneSurface()
    const surface=atlas.clone()
    surface.onBeforeCompile=atlas.onBeforeCompile
    surface.color.setHex(colour)
    if(name==='waves')surface.color.multiplyScalar(1.29).addScalar(.025)
    if(name==='beard')surface.color.setHex(0x423930)
    if(name==='villager'||name==='young'){
      if(cut==='sweep')surface.color.setHex(0xe9ba80)
      else if(cut)surface.color.multiplyScalar(1.15).addScalar(.012)
      else surface.color.multiplyScalar(.46).addScalar(.051).multiply(new T.Color(0xffe2c2))
    }
    if(shortStyle(name)||name==='cropped')surface.depthWrite=false
    if(name==='dupre')surface.color.multiplyScalar(.84)
    if(name==='batlin'){
      surface.color.setHex(0x644938)
      surface.side=T.FrontSide
    }
    surface.roughness=name==='batlin'?.64:.69
    materials.set(key,surface)
  }
  return materials.get(key)
}

// Scatter little clusters of tightly curled fibres across the existing
// cap. The cards have a raised centre so they also read in silhouette.
function coils(scan){
  let seed=866
  const random=()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
  const n=128,data=new Uint8Array(n*n*4)
  for(let i=0;i<260;i++){
    const x=random()*n,y=random()*n,r=3+10*random()
    const phase=random()*PI*2,h=64+183*random()
    for(let j=0;j<50;j++){
      const theta=phase+.12*j
      const px=Math.round(x+r*cos(theta)),py=Math.round(y+r*sin(theta)+j*.14)
      if(px<0||px>=n||py<0||py>=n)continue
      const a=1-smoothstep(Math.hypot(px-64,py-64),30,64)
      const q=(py*n+px)*4
      data[q]=data[q+1]=data[q+2]=h
      data[q+3]=255*a
    }
  }
  const map=new T.DataTexture(data,n,n)
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  const surface=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.78,transparent:true,
    alphaTest:.025,side:T.DoubleSide,forceSinglePass:true})
  materials.set('coils',surface)
  const p=scan.attributes.position
  const position=[],normal=[],color=[],uv=[],index=[]
  const used=[]
  for(let i=0;i<11500&&used.length<1380;i++){
    const root=new V().fromBufferAttribute(p,Math.floor(random()*p.count)).multiplyScalar(1000)
    const {x,y,z}=root
    if(y<(z<0?280-405*smoothstep(-z,0,445):701-390*smoothstep(abs(x),180,518)))continue
    if(abs(x)>368&&z>-255&&y<287)continue
    if(used.some(q=>q.distanceToSquared(root)<535))continue
    used.push(root)
    const n=new V(x,y-334,z+47).normalize()
    const a=new V().crossVectors(n,new V(.2,1,.03)).normalize().applyAxisAngle(n,random()*PI)
    const b=new V().crossVectors(a,n)
    const radius=69+25*random(),gain=.092+.042*random()
    const first=position.length/3
    for(const [u,v] of [[0,0],[-1,-1],[1,-1],[1,1],[-1,1]]){
      const point=root.clone().addScaledVector(a,radius*u).addScaledVector(b,radius*v)
        .addScaledVector(n,u||v?-8:13+16*random())
      position.push(point.x*.001,point.y*.001,point.z*.001)
      const face=n.clone().addScaledVector(a,.135*u).addScaledVector(b,.135*v)
      normal.push(face.x,face.y,face.z)
      color.push(gain,gain*.95,gain*.9)
      uv.push(.5+u*.5,.5+v*.5)
    }
    for(let k=1;k<=4;k++)index.push(first,first+k,first+(k%4)+1)
  }
  const g=new T.BufferGeometry()
  g.setIndex(index)
  for(const [key,d,size] of [['position',position,3],['normal',normal,3],['color',color,3],['uv',uv,2]])
    g.setAttribute(key,new T.Float32BufferAttribute(d,size))
  g.normalizeNormals()
  return g
}

// Record the radius of the upper scalp in a small angular grid. The
// combed styles have an irregular crown, so a spherical cap would leave
// the part floating above the skin when seen from the side.
function crownFit(scan,short){
  const origin=short?127:300
  const p=scan.attributes.position,radii=new Float32Array(48*32),weight=new Float32Array(48*32)
  const sample=new V()
  function radius(point,write){
    const r=point.length(),u=Math.atan2(point.x,point.z)*24/PI+24,v=point.y/r*31
    let sum=0,n=0
    for(let j=Math.floor(v)-1;j<=Math.ceil(v)+1;j++){
      if(j<0||j>31)continue
      for(let i=Math.floor(u)-1;i<=Math.ceil(u)+1;i++){
        const w=max(0,4-(i-u)**2-(j-v)**2)
        const k=j*48+(i+48)%48
        if(write){
          radii[k]+=w*r
          weight[k]+=w
        }else if(weight[k]){
          sum+=w*radii[k]/weight[k]
          n+=w
        }
      }
    }
    return n?sum/n:r
  }
  for(let i=0;i<p.count;i++){
    sample.fromBufferAttribute(p,i).multiplyScalar(1000)
    sample.y-=origin
    if(sample.y>0)radius(sample,true)
  }
  return (p,lift)=>{
    if(p.y<=(short?129:345))return
    const t=short?smoothstep(p.y,129,163):smoothstep(p.y,345,544)
    p.y-=origin
    const r=p.length()
    const q=radius(p,false)
    p.multiplyScalar(lerp(1,short?(q+lift)/r:Math.min(1,(q+15)/r),t))
    p.y+=origin
  }
}

function layers(name,scan,cut){
  if(name==='coils')return coils(scan)
  const dupre=name==='dupre',short=shortStyle(name)||name==='cropped',slick=name==='batlin'
  const fit=crownFit(scan,short)
  let seed=159197
  function random(){
    seed=Math.imul(seed,1664525)+1013904223|0
    return (seed>>>0)/4294967296
  }
  const position=[],normal=[],uv=[],color=[],fibre=[],index=[],distant=[]
  const side=new V(),out=new V(),axis=new V(),previous=new V()
  function card(path,width,kind,rows,lift){
    const start=position.length/3
    const fly=kind===2,dense=dupre&&kind===0
    const cols=slick&&!fly||dense||kind===0&&!short?2:1
    const lane=fly||dense?0:kind===1&&!dupre?6+(random()>.5):1+Math.floor(5*random())
    const tint=dupre?.38+1.07*random():.71+.62*random(),phase=random()*PI*2
    const silver=slick&&tint>1.16&&(fly||kind===1)
    if(lift!=null){
      // Smooth the fitted path before sampling tangents for the ribbon.
      // Independent projections of each edge would introduce sharp bends.
      path.arcLengthDivisions=24
      const points=path.getSpacedPoints(9)
      for(const [j,p] of points.entries()){
        const v=j/9
        fit(p,lift*sin(PI*v)+7*sin(phase+v*9)-8*(1-smoothstep(v,0,.24)))
      }
      for(let i=1;i<points.length-1;i++){
        const midpoint=points[i-1].clone().lerp(points[i+1],.5)
        points[i].lerp(midpoint,.44)
      }
      path=new T.CatmullRomCurve3(points)
    }
    previous.set(0,0,0)
    for(let i=0;i<=rows;i++){
      const v=i/rows,q=short?v:v*(.49+.51*v)
      const p=path.getPoint(q),t=path.getTangent(q)
      if(!short)fit(p)
      axis.set(p.x,max(0,p.y-305),p.z).normalize()
      side.crossVectors(t,axis).normalize()
      if(side.dot(previous)<0)side.negate()
      previous.copy(side)
      side.applyAxisAngle(t,(slick?.11:.21)*sin(13*v+phase))
      out.crossVectors(side,t).normalize()
      const front=out.dot(axis)<0?-1:1
      const root=smoothstep(v,0,slick?.105:.21)
      const taper=1-smoothstep(v,dupre?.8:.68,1)
      const span=width*(.09+.91*root)*taper*(1-.18*smoothstep(p.y,624,851))
      const light=tint*(.55+.45*root)*(.9+.1*sin(14*v+phase))*(silver?2.15:1)
      for(let j=0;j<=cols;j++){
        const s=2*j/cols-1
        const rise=.14*span*front*(1-s*s)
        position.push(
          .001*(p.x+side.x*s*span+out.x*rise),
          .001*(p.y+side.y*s*span+out.y*rise),
          .001*(p.z+side.z*s*span+out.z*rise))
        normal.push(out.x+side.x*s*front*.2,out.y+side.y*s*front*.2,out.z+side.z*s*front*.2)
        fibre.push(t.x,t.y,t.z)
        const strength=fly?.49:slick?.98-.93*s*s:dense?.9-.65*s*s:kind===1?.8:cut?.83:short?.47:.77-.67*s*s
        const fade=dupre||cut?smoothstep(1-v,0,dupre?.17:.27):slick?smoothstep(1-v,.06,.32):short?.75:1
        color.push(light,light*(silver?1.32:1),light*(silver?2:1),strength*root*fade)
        uv.push((lane+.5+s*(fly?.04:.488))/8,v)
        if(j&&i){
          const d=start+i*(cols+1)+j,a=d-cols-2
          index.push(a,a+1,d-1,a+1,d,d-1)
          // The scanned head underneath has short hair. Keep the main
          // locks at a distance, sampling every third row of each strip.
          if(dense&&i%3===0){
            const b=d-3*(cols+1)-1
            distant.push(b,b+1,d-1,b+1,d,d-1)
          }
        }
      }
    }
  }

  if(slick){
    batlinCut(random,card,fit)
  }else if(dupre){
    dupreCut(random,card,fit)
  }else if(cut){
    childLocks(cut,random,card,fit)
  }else if(short){
    shortCut(name,random,card)
  }else{
    const loose=name==='waves',guides=loose?waves:pinned
    for(const k of [-1,1]){
      function lock(u,kind){
        const f=u*6,j=Math.min(5,Math.floor(f))
        const points=[],phase=random()*PI*2
        const height=kind===2?13+18*random():kind===1?8+19*random():10*random()
        const wave=kind===2?9:kind===1?6:4
        const tail=random()*121-64
        for(let i=0;i<10;i++){
          const a=guides[j][i],b=guides[j+1][i]
          let x=k*lerp(a[0],b[0],f-j),y=lerp(a[1],b[1],f-j),z=lerp(a[2],b[2],f-j)
          const part=1-smoothstep(i,0,4),front=1-smoothstep(u,.07,.57)
          if(loose){
            x+=108*front*part*(1-smoothstep(i,0,2)*.68)
            if(k>0&&i<4)z-=21*front
            if(i===1&&k<0)z+=23*front
          }
          const t=phase+1.44*i
          y-=smoothstep(y,836,915)*(i===1?29:17)
          if(i>4&&loose)x*=1-.039*smoothstep(i,4,6)
          const push=height*smoothstep(i,0,2)
          axis.set(x,max(0,y-305),z).normalize()
          x+=axis.x*push+wave*cos(t)
          y+=axis.y*push+tail*smoothstep(i,7,9)+wave*sin(t)
          z+=axis.z*push+wave*sin(t)
          points.push(new V(x,y,z))
        }
        const path=new T.CatmullRomCurve3(points)
        const width=kind===0?92+random()*47:kind===1?24+random()*36:1.3+random()*2.4
        card(path,width,kind,kind===0?24:18)
      }
      for(let i=0;i<17;i++)lock((i+random()*.84)/17,0)
      for(let i=0;i<11;i++)lock(random(),1)
      for(let i=0;i<10;i++)lock(random(),2)
      if(!loose){
        for(let i=0;i<14;i++){
          const u=i/14,phase=random()*PI*2
          const points=[[0,676,463],[95,719,540],[255,632,526],[350,448,464],[414,261,403],
            [416,61,352],[427,-132,263],[413,-323,240],[341,-589,241],[266,-822,219]]
            .map(([x,y,z],j)=>{
              const d=sin(j/9*PI)
              return new V(k*(x+d*(u*66-20)+7*sin(j*1.41+phase)),y+9*cos(j+phase),
                z+d*(14-21*u)+9*sin(phase+1.7*j))
            })
          card(new T.CatmullRomCurve3(points),i<5?26:i<9?11:1.8,i<5?0:i<9?1:2,21)
        }
      }
      if(loose){
        // The side part bends around the brow and passes behind the
        // ear. A few loose strands slip forward at the temple.
        for(let i=0;i<19;i++){
          const u=i/19,wisp=i>=13,phase=random()*6.28
          const points=temples[k>0?1:0].map(([x,y,z],j)=>{
            const rise=sin(PI*j/9)
            const t=phase+1.18*j
            const outer=11+7*cos(t+2.13)
            if(!wisp)y+=(u*98-69)*rise
            if(wisp&&j>4){
              const loose=(j-4)/5
              y-=loose*(157+22*cos(phase))
              z+=loose*(140+62*sin(phase))
              x+=k*loose*32
            }
            return new V(x+rise*(7*cos(t)+k*outer*j/8),
              y+rise*(8*sin(t)+17),z+rise*(12*cos(t)+outer*(1-j/9)))
          })
          card(new T.CatmullRomCurve3(points),wisp?1+1.8*random():i<9?43:19,wisp?2:i<9?0:1,19)
        }
        for(let i=0;i<11;i++){
          const d=random(),phase=random()*PI*2
          const points=temples[k>0?1:0].map(([x,y,z],j)=>{
            const v=j/9
            const w=sin(v*PI)
            const down=smoothstep(v,.49,1)
            return new V(x+k*w*(d*13-18),y+w*(-42+17*d)-down*(270+92*d),
              z+w*(28+11*cos(j*1.32+phase))+down*(314+72*d))
          })
          card(new T.CatmullRomCurve3(points),i<3?13:i<6?8:1.55,i<3?0:i<6?1:2,23)
        }
        for(let i=0;i<11;i++){
          const s=i/11,phase=random()*PI*2
          const points=[[543,403,38],[554,283,-73],[564,125,-100],[512,-83,-63],
            [454,-317,-38],[422,-590,-41],[391,-885,-37],[370,-1226,-40]]
            .map(([x,y,z],j)=>new V(k*(x-132*s*smoothstep(j,1,5)+13*sin(phase+1.7*j)),
              y+13*sin(j+phase),z+12*cos(phase+2*j)))
          card(new T.CatmullRomCurve3(points),i%3?54:21,i%3?0:1,15)
        }
      }
    }
  }
  if(name==='waves'){
    // Separate the lifted roots on the long side of the part. A few
    // bright hairs lie across the denser base instead of a hard seam.
    for(let i=0;i<13;i++){
      const phase=random()*PI*2,d=i/13
      const points=[[103,684,544],[73,740,571],[-16,779,557],[-172,757,547],
        [-336,664,481],[-477,523,337],[-556,368,175],[-568,247,21]]
        .map(([x,y,z],j)=>new V(x+11*sin(j+phase),y-67*d*smoothstep(j,0,3)+11*sin(phase+j*.71),
          z+55*d*smoothstep(j,0,3)+8*cos(j+phase)))
      card(new T.CatmullRomCurve3(points),i%3===0?37:i%2?17:2,i%3===0?0:i%2?1:2,18)
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(index)
  for(const [key,data,size] of [['position',position,3],['normal',normal,3],['fibre',fibre,3],['color',color,4],['uv',uv,2]])
    g.setAttribute(key,new T.Float32BufferAttribute(data,size))
  g.normalizeNormals()
  if(dupre){
    const silhouette=new T.BufferGeometry().setIndex(distant)
    for(const [key,attribute] of Object.entries(g.attributes))silhouette.setAttribute(key,attribute)
    geometries.set('dupre-far',silhouette)
  }
  return g
}

export function portraitHair(portrait,name,style,id,obj){
  if(id===0||id===236||obj?.name==='Ellen'||style.hat||style.hood||style.veil||style.seer||style.penumbra)return
  if(style.batlin)name='batlin'
  if(style.dupre)name='dupre'
  if(shortStyle(name)){
    if(style.type==='jester'||style.chuckles||style.danag||style.alagner||style.sultan||style.zorn)return
  }else if(!['waves','pinned','coils'].includes(name)&&!(name==='cropped'&&style.cut))return
  const cut=style.cut&&style.cut!=='sweep'&&(name==='young'||name==='cropped')?style.cut:null
  const key=cut||name
  if(!geometries.has(key))geometries.set(key,layers(name,portrait.geometry,cut))
  const strands=new T.Mesh(geometries.get(key),pigment(name,style.hair,style.cut))
  strands.receiveShadow=true
  const group=new T.LOD()
  group.name='Portrait strands'
  group.addLevel(strands,0)
  group.addLevel(style.dupre?new T.Mesh(geometries.get('dupre-far'),strands.material):new T.Group(),13)
  portrait.add(group)
  return group
}
