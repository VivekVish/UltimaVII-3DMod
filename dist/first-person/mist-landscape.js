import * as T from 'three'
import {texture} from './wild-textures.js'
import {tileKey as key} from './roadbed.js'

const {hypot,sin,cos,PI,max,min}=Math,tau=PI*2
// The ferry piers end at x=438 and 516. A pair of irregular rows of
// shape 331 marks the old street west from the Skara Brae sign. From
// there the foot track turns between the dead trees and skirts the bay.
const paths=[
  {width:1.32,path:[[560,1609],[556,1612],[549,1617],[543,1620],[534,1622],[528,1624],[518,1624]]},
  {width:2.05,path:[[438,1624],[430,1624],[420,1625],[412,1623],[405,1622],[397,1622],
    [389,1622],[378,1625],[369,1624],[362,1622],[351,1622]]},
  {width:1.32,path:[[399,1622],[391,1613],[384,1605],[377,1598],[377,1595],[370,1588],[358,1576],
    [348,1566],[341,1559],[334,1557],[317,1556],[312,1547],[311,1538],
    [304,1528],[303,1519],[301,1513],[296,1506],[296,1501]]},
  {width:1.32,path:[[317,1556],[322,1566],[326,1574],[326,1582],[321,1598],[315,1605],[306,1616],[304,1621]]},
  // The two open gates and gaps in the headstones form the old cemetery
  // walk. A separate, much fainter trail runs outside the north wall.
  {width:1.04,path:[[351,1622],[342,1624],[330,1626],[325,1629],[327,1635],[326,1640],[322,1644],
    [317,1645],[309,1654],[304,1655],[285,1655],[281,1655],[275,1652]]},
  {width:1.23,path:[[325,1629],[316,1625],[307,1618],[302,1615],[296,1615],[289,1611],[278,1604],
    [270,1597],[264,1591],[255,1591]]},
  {width:.79,path:[[274,1599],[271,1609],[273,1617],[275,1624],[278,1631],[277,1637],[278,1645]]},
  // North of the smithy, the old road between the paired roadside
  // stones survives alongside a shortcut around the water's edge.
  {width:1.47,path:[[306,1616],[299,1608],[291,1602],[281,1596],[272,1586],[264,1578],[257,1571],
    [253,1566],[253,1542],[245,1534]]},
  {width:.91,path:[[245,1534],[240,1528],[240,1523],[233,1515],[232,1509],[226,1504],[226,1498],
    [219,1491],[215,1485],[215,1460],[210,1453],[201,1444],[199,1435],[192,1427],[182,1417]]},
  {width:2.12,paved:true,path:[[245,1534],[246,1521],[249,1508],[247,1494],[248,1474],[247,1455],[238,1447],
    [230,1437],[219,1425],[210,1417],[197,1415],[182,1417],[175,1412],[169,1407],[168,1403]]}
]
function trails(cx,cz){
  const trail=new Map()
  for(const {path,width,paved} of paths)for(let i=1;i<path.length;i++){
    const [x0,z0]=path[i-1],[x1,z1]=path[i]
    if(Math.abs(x0-cx)>72||Math.abs(z0-cz)>72)continue
    const u=x1-x0,v=z1-z0,d=u*u+v*v
    for(let z=min(z0,z1)-5;z<=max(z0,z1)+5;z++){
      for(let x=min(x0,x1)-5;x<=max(x0,x1)+5;x++){
        const t=max(0,min(1,((x-x0)*u+(z-z0)*v)/d))
        const dx=x-x0-t*u,dz=z-z0-t*v,r=hypot(dx,dz),k=key(x,z)
        if(r>5||r>=(trail.get(k)?.r??Infinity))continue
        const w=width+.18*sin(x*.41-z*.27)
        trail.set(k,{r,dx,dz,width:w,road:r<w,quality:min(.87,(5-r)*.48),paved})
      }
    }
  }
  return trail
}

// Only use the two free channels in the outdoor sand texture. Blue is
// soot in the lee of surviving structures. Alpha starts at 64 for ash
// and runs up to 255 along the worn path. No extra samplers on WebGL2.
export const skaraAsh=`
  if(!underground && p.x<450. && p.x>120. && p.y< -1300. && p.y> -1750.){
    vec4 scar=texture2D(sandMap,wildGrid);
    if(scar.a>.01){
      vec2 layer=mat2(.61,-.79,.79,.61)*p;
      float drift=texture2D(waves,layer*vec2(.046,.163)).b;
      float streak=texture2D(waves,layer*vec2(.38,1.73)).b;
      vec3 chips=texture2D(map,layer*.87).rgb;
      float fleck=dot(chips,vec3(.24,.6,.16));
      float burn=smoothstep(.06,.93,scar.b+.49*irregular+.23*(streak-.5));
      float lime=smoothstep(.39,.82,.48*drift+.29*detail+.23*streak+.42*(fleck-.21));
      vec3 slate=texture2D(map,p*.192).rgb;
      vec3 cinder=(.55*slate+.45*chips)*vec3(.46,.49,.56);
      vec3 powder=(vec3(.118,.13,.157)+.91*slate)*(.67+.59*streak);
      vec3 ash=mix(cinder,powder,lime);
      ash*=.79+.19*grit+.44*irregular+.38*streak;
      vec3 carbon=(vec3(.013,.011,.012)+chips*.17)*(.42+.62*detail);
      ash=mix(ash,carbon,burn*.91);
      float tread=smoothstep(.09,.89,1.333*(scar.a-.251)+.48*irregular+.23*(streak-.5));
      vec3 track=(.44*slate+.41*chips+.15*diffuseColor.rgb)*vec3(.94,.82,.72);
      float headland=1.-smoothstep(1420.,1530.,-p.y);
      float cemetery=smoothstep(1610.,1640.,-p.y)*(1.-smoothstep(324.,352.,p.x));
      ash*=mix(vec3(1.),vec3(.6,.68,.86),headland);
      ash*=mix(vec3(1.),vec3(.84,.73,.64),cemetery);
      track*=mix(vec3(1.),vec3(.87,.98,1.18),headland);
      track*=1.+.28*max(headland, cemetery);
      // Courses of salt-split stone show through the ash on the last
      // approach to the tower. Fade even the joints under deeper drifts.
      float apron=1.-smoothstep(27.,53.,length(p-vec2(168.,-1403.)));
      if(apron*tread>.001){
        vec2 paving=p*vec2(.81,1.21)+.045*vec2(grit,streak)+.11*vec2(drift,detail);
        float row=floor(paving.y);
        paving.x+=.5*mod(row,2.)+.17*sin(row*2.37);
        vec2 block=floor(paving);
        float age=fract(sin(dot(block,vec2(12.2,9.1)))*174.31);
        vec2 face=.5-abs(fract(paving)-.5);
        float crack=min(face.x,face.y)+.018*(fleck-.34);
        float edge=smoothstep(.01,.058,crack);
        vec3 slab=(.62*slate+.38*chips)*vec3(.64,.69,.86)*(.61+.92*age);
        slab*=.22+.78*edge+.54*smoothstep(.022,.05,crack)*(1.-smoothstep(.05,.085,crack));
        float reveal=smoothstep(.33,.75,drift+.32*irregular+.18*(age-.5));
        track=mix(track,slab,apron*reveal*.92);
      }
      ash=mix(ash,track*(.73+.48*grit),tread*(1.-.52*burn));
      diffuseColor.rgb=mix(diffuseColor.rgb,ash,smoothstep(.0,.20,scar.a));
      sheen=max(sheen,.22*burn+.13*tread);
    }
  }`

const timber=new Set([185,325,313,309,315])
const masonry=new Set([425,544,894,204,207])
const verge=kind=>kind==='grass'||kind==='dirt'||kind==='scrub'
const shingle=[0xb1a090,0xb6ada0,0x978e81,0xcabeac,0x868990]
const shale=[0x897d74,0x6c6866,0x675f58,0x9d9587,0x4c4f58]
const grit=[0x2a2623,0x393a3c,0x5d5145,0x857868,0x48413c]
// Each step crosses open sea, from the ruins at the northern tip to
// the southern spit. Exclude the mainland across the narrow channel.
export const skaraIsland=(x,z)=>x>=128&&z>=1312&&z<1744&&
  x<(z<1456?304:z<1520?352:z<1680?448:368)
export function mistyChannel(state,tiles,under,roads,worn,compact,seed){
  const {x:cx,y:cz,objects=[]}=state
  if(state.map||state.dungeon||cx<76||cx>636||cz<1260||cz>1796)return
  if(cx>501&&(cz<1530||cz>1708))return
  const trail=trails(cx,cz),blocked=new Set(worn.keys()),soot=new Map()
  const beds={chips:[],timbers:[],thorn:[],rush:[],soil:[]},marks=[],graves=[]
  const radius=compact?22:34
  const approach=(x,z)=>x>=516&&x<=584&&z>=1588&&z<=1650
  function char(x,z,r,shade){
    for(let i=Math.ceil(x-r);i<=x+r;i++)for(let j=Math.ceil(z-r);j<=z+r;j++){
      const k=key(i,j),f=1-((i-x)**2+(j-z)**2)/(r*r)
      if(f>0)soot.set(k,max(soot.get(k)||0,f*f*shade))
    }
  }
  for(const o of objects){
    if(o.z>1||o.actor)continue
    const {x,y:z,w=1,d=1,shape}=o
    if(o.solid||o.movable||o.body||o.door||o.container||shape===777||shape===776||shape===840||shape===713){
      const m=o.door||shape===777||shape===776?2:shape===715?0:o.movable||o.container||o.body||shape===713?1:0
      for(let i=x-w+1-m;i<=x+m;i++)for(let j=z-d+1-m;j<=z+m;j++)blocked.add(key(i,j))
    }
    if(!skaraIsland(x,z)||o.z)continue
    const a=x-(w-1)*.5,b=z-(d-1)*.5
    if(shape===715&&x>=272&&x<=337&&z>=1637&&z<=1698){
      graves.push([a,b])
      char(a,b,2.42,1.26)
    }
    else if(timber.has(shape))char(a,b,4.6,1.54)
    else if(shape===993||shape===960||shape===671)char(a,b,2.45,.82)
    else if([253,348,871,869,879,910].includes(shape))char(a,b,3.19,1.13)
    else if(masonry.has(shape))char(a,b,3.8,1.27)
    else if(shape===320)char(a,b,2.6,.97)
    else if(shape===331)char(a,b,1.52,.72)
    else if(shape===224||shape===209)char(a,b,2.82,.71)
  }
  function place(kind,x,z,yaw,w,h,d,color){
    const k=key(Math.round(x),Math.round(z))
    if(blocked.has(k)||worn.has(k)||roads.get(k)?.road)return
    const lane=trail.get(k)
    if(lane&&lane.r<lane.width+.27)return
    const t=tiles.get(k)
    if(x<450?t!=='rock'&&t!=='dirt':!verge(t)&&t!=='sand')return
    beds[kind].push([x,z,yaw,w,h,d,color])
  }
  function rubble(x,z,r,shade,rand){
    for(let i=0,n=(compact?2:4)+rand()*3;i<n;i++){
      const a=tau*rand(),l=rand()*r,s=(.07+rand()**2*.41)*(1.12-.42*l)
      place('chips',x+l*cos(a),z+l*sin(a),a,s,s*(.18+.24*rand()),s*(.52+.51*rand()),shade[i%5])
    }
  }
  // Low, settled earth at the foot of the original headstones. Keep the
  // aisle unobstructed and let the ground fall away around loose bars,
  // monuments, mushrooms and doors. No extra markers or collision.
  for(const [x,z] of graves){
    if((x-cx)**2+(z-cz)**2>radius*radius)continue
    const rand=seed(x*2,z-79)
    for(const side of [1,-1]){
      let clear=true
      for(const u of [x-.5,x+.5])for(const d of [1,2]){
        const k=key(u,z+d*side)
        if(tiles.get(k)!=='rock'||blocked.has(k)||trail.get(k)?.road)clear=false
      }
      if(!clear)continue
      const depth=1.98+rand()*.36
      beds.soil.push([x,z+(depth*.5+.14)*side,(rand()-.5)*.14,1.3+.22*rand(),
        .075+.063*rand(),depth,rand()<.5?0x5e5855:0x504f50])
      for(let j=0;j<11;j++){
        const a=x+(j%2?1:-1)*(.57+.21*rand()),b=z+side*(.46+rand()*1.76)
        const h=.27+.35*rand()
        if(j<5)place('rush',a,b,rand(),h,h*.68,h,rand()<.5?0xcfad79:0x887751)
        else place('chips',a,b,rand()*.59,h*.53,.05+.057*rand(),.36,shale[j%5])
      }
      break
    }
  }
  for(const {x,y:z,shape} of state.terrain){
    const old=skaraIsland(x,z)
    if(!old&&!approach(x,z))continue
    const k=key(x,z),kind=under(x,z),lane=trail.get(k),dark=soot.get(k)||0
    if(old){
      // Use the same material down to the waterline. Only change the
      // renderer's temporary surface table, never the map or water.
      if(kind==='dirt'&&shape>=85&&shape<=109)tiles.set(k,'rock')
      else if(kind!=='rock')continue
      const track=lane?min(1,max(0,(lane.width+.85-lane.r)*.51)):0
      marks.push([x,z,min(255,Math.round(dark*255)),64+Math.round(191*track)])
    }
    if(old?kind!=='rock'&&kind!=='dirt':!verge(kind)&&kind!=='sand')continue
    if(!old&&lane&&verge(kind)&&!roads.has(k)&&!blocked.has(k)){
      roads.set(k,lane)
      if(lane.road)worn.set(k,0)
    }
    if(shape>150||blocked.has(k)||worn.has(k)||roads.get(k)?.road||(x-cx)**2+(z-cz)**2>radius*radius)continue
    const edge=lane?lane.r-lane.width:12
    if(edge<.27)continue
    const rand=seed(x+395,z-171)
    if(compact&&rand()<.56)continue
    const a=x+.69*(rand()-.5),b=z+.69*(rand()-.5),angle=tau*rand()
    const bank=.51+.27*sin(.72*x+.31*z)+.13*cos(.96*z-.13*x)+.09*sin(1.41*x-1.16*z)
    if(!old){
      const sea=kind==='sand',border=edge<2.13
      if((sea||border)&&rand()<.064+.19*bank)rubble(a,b,.78,sea?shingle:shale,rand)
      if(bank>.43&&rand()<(sea?.17:border?.44:.11)){
        const h=(.43+.75*bank)*(.67+.43*rand())
        for(let j=0;j<(sea?3:2);j++){
          const q=angle+2.4*j,l=j?.29+rand()*.33:0,s=h*(j?.39+.45*rand():1)
          const hue=sea?(rand()<.45?0xd0a968:0xe1c288):0xaebc76
          place('rush',a+l*cos(q),b+l*sin(q),(rand()-.5)*1.56,s,s,s,hue)
        }
      }
      continue
    }
    // Old beams decay beside the burnt foundations. Edge stones and
    // bleached stalks echo the line of the original brambles and walls.
    const fringe=dark>.11||edge<1.45
    const churchyard=x>268&&x<338&&z>1634&&z<1697,north=z<1500&&x<260
    if(lane?.paved&&edge<1.2&&rand()<.61){
      // Exposed, shallow edges of the former stone road. Follow the
      // channel between the existing rocks; retain the worn centre.
      place('chips',a,b,Math.atan2(lane.dx,lane.dz)+.41*(rand()-.5),
        .83+.45*rand(),.054+.056*rand(),.48+.44*rand(),rand()<.47?0x998f81:0x817b78)
    }
    if(rand()<((fringe?.24:.071)+bank*.15)*(churchyard?.5:1))
      rubble(a,b,fringe?.92:.64,bank>.51?shale:grit,rand)
    if(bank>.42&&rand()<(fringe?.54:.19)){
      const q=(.42+.83*bank)*(.61+rand()*.51)
      if((churchyard||north)&&rand()<.37)
        place('rush',a,b,angle,q*.76,q*(.4+rand()*.58),q,rand()<.5?0xb49a73:0x8c7968)
      else place('thorn',a,b,angle,q,q*(.48+rand()*.88),q*(.52+rand()*.79),rand()<.24?0xcfb98f:0x705c47)
    }
    if(!churchyard&&dark>.22&&edge>1.38&&rand()<.113){
      const s=.68+rand()*.67
      place('timbers',a,b,angle,s,s,s,rand()<.54?0x685850:0x514e51)
    }
  }
  return {beds,marks}
}

function shape(kind){
  const positions=[],uv=[],colors=[],faces=[]
  function point(x,y,z,u,v,shade){
    positions.push(x,y,z)
    uv.push(u,v)
    colors.push(shade,shade,shade)
    return positions.length/3-1
  }
  const quad=(a,b,c,d)=>faces.push(a,b,c,c,b,d)
  if(kind==='chips'){
    const rim=[[-.51,-.26],[-.38,.38],[.2,.53],[.51,.29],[.37,-.39]]
    for(const [n,[y,w,s]] of [[-.23,1,.18],[.55,1,.72],[.85,.79,1.31]].entries()){
      for(let j=0;j<rim.length;j++){
        const [x,z]=rim[j],h=y+.13*cos(j*6.9)+.085*sin(j*3.6)
        const v=point(x*w+h*.09,h,z*w,x*.45+h*.21,z*.4+.18*h,s*(.88+.16*sin(j*4)))
        if(n){
          const t=j===rim.length-1?v-j:v+1
          quad(v-5,t-5,v,t)
        }
      }
    }
    for(let i=1;i<4;i++)faces.push(10,10+i,11+i)
  }else if(kind==='soil'){
    // An irregular rim settles into the surrounding ash. The flattened
    // crown catches raking light and the lip carries a darker soil line.
    const n=22
    for(const [tier,[r,h,c]] of [[.53,-.21,.18],[.47,.32,.49],[.38,.79,1.22],[.17,.92,1]].entries()){
      for(let i=0;i<n;i++){
        const a=i*tau/n,f=r*(1+.076*cos(7*a)+.061*sin(3*a))
        const x=f*cos(a),z=-f*sin(a)
        const k=point(x,h+.17*cos(4*a+tier),z,.81*x,1.21*z,c*(1+.29*sin(i*6.71)))
        const j=i===n-1?k+1-n:k+1
        if(tier)quad(k-n,j-n,k,j)
      }
    }
    const middle=point(0,.81,0,0,0,.93)
    for(let i=0;i<n;i++)faces.push(middle,3*n+i,3*n+(i+1)%n)
  }else if(kind==='timbers'){
    // A partly buried length of charcoal, the pale inner grain splitting
    // into slivers at the exposed end. Orient the grain along the shaft.
    function beam(x,z,a,l,w,y0,y1,n=4){
      const u=cos(a),v=sin(a),start=positions.length/3
      for(let i=0;i<3;i++)for(let j=0;j<n;j++){
        const q=(j+.5)*tau/n,depth=Math.sign(cos(q))*w*(.74+.31*cos(q)**2)
        const t=[0,.84,1][i]+(i===2?.075*cos(j*4.3):i===0?.023*sin(j*1.4):0)
        const y=y0+(y1-y0)*t+w*Math.sign(sin(q))*(.48+.34*sin(q)**2)
        const k=point(x+u*l*t-v*depth,y,z+v*l*t+u*depth,j/n*.52,t*1.65,.59+.49*sin(q)+.21*cos(j*2.1))
        if(i){
          const next=j===n-1?k-j:k+1
          quad(k-n,k,next-n,next)
        }
      }
      for(const t of [0,1]){
        const end=point(x+u*l*t,y0+(y1-y0)*t,z+v*l*t,.12,.5,1.52)
        for(let j=0;j<n;j++){
          const p=start+2*t*n
          if(t)faces.push(end,p+(j+1)%n,p+j)
          else faces.push(end,p+j,p+(j+1)%n)
        }
      }
    }
    beam(-.73,.01,.18,1.27,.108,.038,.118,8)
    beam(-.35,-.11,.8,.86,.048,.026,.033)
    beam(.37,.165,.24,.26,.025,.175,.237)
    beam(.35,.192,.32,.25,.019,.174,.209)
  }else if(kind==='thorn'){
    // Split dead stems with smaller forks. A handful of copper-coloured
    // seed heads still catch light against the darker rubble.
    function stem(x,y,z,a,len,h,r,c){
      const u=cos(a),v=sin(a),px=x+len*u,pz=z+len*v
      const k=point(x-v*r,y,z+u*r,0,0,c*.35)
      point(x+v*r,y,z-u*r,0,0,c*.43)
      point(px-v*r*.24,y+h,pz+u*r*.24,0,0,c*1.32)
      point(px+v*r*.24,y+h,pz-u*r*.24,0,0,c)
      quad(k,k+1,k+2,k+3)
    }
    for(let i=0;i<10;i++){
      const a=i*2.39996,h=.36+.15*sin(i*4),l=.24+.14*cos(i*2.2)
      const u=cos(a),v=sin(a),x=u*.061,z=v*.061
      stem(x,-.018,z,a,l,h,.017,.7)
      for(let j=0;j<3;j++){
        const f=.46+j*.18
        stem(x+l*u*f,h*f-.018,z+l*v*f,a+.59*(j%2?-1:1),.081+.062*cos(i*6+j),.056+.19*f,.009,.93)
      }
      if(i%3===1){
        const m=point(x+l*u,h-.041,z+l*v,0,0,.74)
        point(x+l*u-.023,h+.03,z+l*v+.023,0,0,1.52)
        point(x+l*u+.032,h+.018,z+l*v-.014,0,0,1.21)
        point(x+l*u+.026,h+.067,z+l*v,0,0,1.63)
        quad(m,m+1,m+2,m+3)
      }
    }
  }else{
    // Windswept rushes also scale down to dried tufts in the graveyard.
    for(let i=0;i<17;i++){
      const a=i*2.39996,u=cos(a),v=sin(a),h=.57+.21*cos(i*4.5)
      for(let j=0;j<4;j++){
        const t=j/3,y=h*(t+.26*sin(t*3.66))-.035
        const d=.056+(.38+.14*sin(i*3))*t**1.57,w=[.012,.032,.017,.001][j]
        for(const s of [-1,1])point(u*d+v*w*s+t*t*.19,y,v*d-u*w*s,0,0,(.17+.85*t)*(1+.17*s))
        const k=positions.length/3
        if(j)quad(k-4,k-3,k-2,k-1)
      }
      if(i%5===0){
        const x=u*.21+.16,z=v*.21
        const k=point(0,0,0,0,0,.4)
        point(.016,0,.012,0,0,.39)
        point(x,h,z,0,0,1)
        point(x+.013,h,z+.009,0,0,.88)
        quad(k,k+1,k+2,k+3)
        for(let j=0;j<6;j++){
          const m=point(x+.02*j,h+.031*j,z,0,0,.93)
          point(x+.028*j+.036,h+.061+.03*j,z+.048*cos(3*j),0,0,1.94)
          point(x+.021*j+.026,h+.048+.031*j,z-.015*cos(3*j),0,0,1.62)
          faces.push(m,m+1,m+2)
        }
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return geometry
}

const cache=new Map()
function material(kind,clock,windStrength,compact){
  const textureName=kind==='timbers'?'bark':kind==='chips'?'rock':kind==='soil'?'earth':null
  const surfaces=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  if(textureName){
    surfaces.map=texture(textureName+'-color',true)
    surfaces.normalMap=texture(textureName+'-normal')
    surfaces.normalScale.set(.86,.86)
  }
  surfaces.customProgramCacheKey=()=>kind+Number(compact)
  surfaces.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{clock,windStrength})
    if(textureName){
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vMapUv+=fract(instanceMatrix[3].xz*.391);
        vNormalMapUv=vMapUv;`)
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        ${kind==='soil'?`
          float dapple=texture2D(map,vMapUv*3.1).g;
          float loam=dot(diffuseColor.rgb, vec3(.3,.56,.14));
          diffuseColor.rgb=vec3(1.12,.93,.86)*loam*(1.21+4.47*dapple);
        `:'diffuseColor.rgb*=3.28;'}`)
    }
    shader.vertexShader='uniform float clock,windStrength;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 anchor=instanceMatrix[3].xz;
      ${textureName?'':`
        float wind=sin(dot(anchor,vec2(.46,.85))-clock*1.83);
        float ripple=sin(dot(position.xz,vec2(2.1,3.8))+clock*3.6);
        transformed+=transpose(mat3(instanceMatrix))*vec3(.093,0.,.028)*
          (wind+.21*ripple)*position.y*position.y*windStrength;`}
      transformed*=1.-smoothstep(${compact?'8.,12.':'17.,23.'},distance(anchor,cameraPosition.xz));`)
  }
  return surfaces
}

const names={chips:'Chipped slate',timbers:'Charred timber',thorn:'Burnt scrub',rush:'Salt marsh rushes',soil:'Settled earth'}
export function dressChannel(out,coast,mask,pixel,compact,clock,windStrength){
  if(!coast)return
  for(const [x,z,shade,track] of coast.marks){
    const p=pixel(x,z)
    mask[p+2]=shade
    mask[p+3]=track
  }
  const m=new T.Object3D(),tint=new T.Color()
  for(const [kind,instances] of Object.entries(coast.beds)){
    if(!instances.length)continue
    const id=kind+Number(compact)
    if(!cache.has(id))cache.set(id,{geometry:shape(kind),surface:material(kind,clock,windStrength,compact)})
    const {geometry,surface}=cache.get(id)
    const mesh=new T.InstancedMesh(geometry,surface,instances.length)
    mesh.name=names[kind]
    instances.forEach(([x,z,yaw,w,h,d,color],i)=>{
      m.position.set(x,0,z)
      m.scale.set(w,h,d)
      m.rotation.y=yaw
      m.updateMatrix()
      mesh.setMatrixAt(i,m.matrix)
      mesh.setColorAt(i,tint.set(color))
    })
    mesh.receiveShadow=true
    mesh.castShadow=!compact
    out.add(mesh)
  }
}
