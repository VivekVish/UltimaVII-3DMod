import * as T from './lib/three.module.min.js'

const {PI,sin,cos}=Math,half=PI/2

// A folded blade, painted on both faces. The last four variants are the
// Greer plant's curling leaves at different stages of its opening cycle.
const blades=new Map()
function blade(kind,near){
  const key=2*kind+Number(near)
  if(blades.has(key))return blades.get(key)
  const g=new T.PlaneGeometry(1,1,near?6:2,near?12:5)
  const p=g.attributes.position,vertices=[],colors=[],uv=[]
  const narrow=kind===0,heart=kind===1,greer=kind>=3
  const base=new T.Color(greer?0x173b13:0x1d3718)
  const tip=new T.Color([0x8fa347,0x6b9846,0x477635][kind]??0x659436)
  const tint=new T.Color()
  for(let i=0;i<p.count;i++){
    const t=.5-p.getY(i),u=p.getX(i)*2,edge=Math.abs(u)
    const spread=Math.sin(PI*t)**(narrow?1.12:heart?.54:.65)
    const width=.008+spread*(heart?Math.min(1,Math.max(.045,(t-.33)*9))*(1.5-t):1)
    const bend=greer?((6-kind)*.6+.44)*t:.077*sin(t*5)
    const lift=sin(t*(narrow?2.13:greer?3:2.71))*(.87-.16*edge*width)
    const x=u*width*.5,z=t-(heart?.18:0)*edge*width
    const y=lift+.056*width*(edge===0?1:sin(29*t)*edge)
    vertices.push(x*cos(bend)+z*sin(bend),y,z*cos(bend)-x*sin(bend))
    tint.copy(base).lerp(tip,Math.min(1,t*1.31))
    tint.multiplyScalar(edge===0?1.39:edge===1?.58:.87+.22*cos(t*36+edge))
    colors.push(tint.r,tint.g,tint.b)
    uv.push((u+1)*.5,t)
  }
  const front=Array.from(g.index.array)
  g.setIndex([...front,...front.reverse().map(i=>i+p.count)])
  for(const [name,values,size] of [['position',vertices,3],['color',colors,3],['uv',uv,2]])
    g.setAttribute(name,new T.Float32BufferAttribute([...values,...values],size))
  g.deleteAttribute('normal')
  g.computeVertexNormals()
  g.userData.bakedPaint=g.userData.paintedUV=true
  blades.set(key,g)
  return g
}

function rosette(b,o,f){
  const greer=o.shape===160
  // Frames 0 and 11 curl inwards. At the middle of the cycle the
  // whorl reaches across most of the four-tile patch.
  const opening=greer?Math.min(f,11-f)/5:1
  const kind=greer?3+Math.round(opening*3):f
  const draw=b.primitive(blade(kind,b.near))
  const seed=o.x*.717+o.y*.239
  const radius=greer?1.23+.58*opening:.89
  const count=greer?8:f===0?13:9
  const width=greer?.52:f===0?.151:f===1?.567:.58
  b.shade(0,0,0,radius*2.86,radius*2.86)
  b.ball('treeBark',0xa19e69,0,.062,0,.31,.135,.31)
  for(let i=0;i<count;i++){
    const a=seed+i*2*PI/count,level=.5+.5*cos(i*4.162+seed)
    const rise=greer?1.24-.62*opening:.44+.51*level
    draw('plaster',0xffffff,0,.013,0,width*(.82+.18*level),rise,radius*(1-.17*level),0,0,a)
  }
  for(let i=0;i<(b.near?6:3);i++){
    const a=seed+2.4*i
    draw('plaster',0xffffff,0,.038,0,width*.56,(greer?1.51:1.024)*(1-i*.052),
      radius*(.165+i*.089),0,0,a)
  }
}

// Clipped foliage follows the arched profile of a leaping dolphin. Its
// tail forms the pedestal. The four garden frames face different ways.
function topiary(b,f){
  const angle=[-half,PI,half,0][f]
  const s=sin(angle),c=cos(angle)
  b.shade(0,0,0,2.91,2.64)
  b.cylinder('treeBark',0xd2c6a4,0,.42,0,.201,.84,.201)
  function crown(z,y,w,h,d,pitch=0,x=0){
    const cx=c*x+s*z,cz=c*z-s*x
    b.ball('plaster',y>2?0x3f5b30:0x354526,cx,y,cz,w,h,d,0,pitch,angle)
    if(!b.near)return
    // Leaf sprays only along the silhouette, with a continuous dark
    // interior so the clipped forms hold together as they recede.
    const k=Math.max(6,Math.ceil((w+h+d)*15))
    for(let i=0;i<k;i++){
      const a=i*2.4,t=i*2/k-1,r=Math.sqrt(1-t*t)
      const u=.46*w*r*sin(a),v=.46*h*t,l=.46*d*r*cos(a)
      const dy=v*cos(pitch)-l*sin(pitch),dz=l*cos(pitch)+v*sin(pitch)
      const size=.109+Math.min(w,d)*.213
      b.panel('treeLeaf',0xf1f7da,cx+c*u+s*dz,Math.max(size*.66,y+dy),cz+c*dz-s*u,size,size,1,a,-t,angle+a)
    }
  }
  crown(0,.259,1.42,.54,1.28)
  crown(-.26,.78,.49,1.09,.55,-.62)
  for(const side of [-1,1]){
    crown(.116,.73,.287,.377,.799,-.36,side*.333)
    crown(-.12,1.837,.263,.637,.439,.65,side*.346)
  }
  crown(-.507,1.376,.633,1.25,.695,-.184)
  crown(-.368,1.996,.807,1.191,.922,.632)
  crown(.138,2.279,.73,.781,1.033,.162)
  crown(-.484,2.457,.237,.824,.318,-.788)
  crown(.647,2.19,.338,.264,.595,.25)
}

const rubbleTints=[0x958777,0x996337,0xc06c37,0x696762]
const sectors=24
let heap
function mound(){
  if(heap)return heap
  const g=new T.RingGeometry(.003,1,sectors,8).rotateX(-half)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z)
    const edge=1+.056*cos(15*x+2*z)+.043*sin(7*z-5*x)
    const y=(1-r**1.42)*(1+.074*sin(x*29-z*7)+.092*cos(z*18+x*3))
    p.setXYZ(i,x*edge,y,z*edge)
  }
  g.computeVertexNormals()
  return heap=g
}

function debris(b,o,f){
  const seed=o.x*4.117+o.y*.351
  const coarse=!(f&1),tint=new T.Color(rubbleTints[f])
  const surface=coarse?'basalt':'plaster'
  b.shade(0,0,0,6.4,6.4)
  const g=mound(),p=g.attributes.position
  b.primitive(g)('basalt',rubbleTints[f],0,0,0,2.1,.958,2.067,0,0,seed)
  // Seat the rubble on actual vertices, including where the mound
  // slopes steeply. The larger stones keep their positions at distance.
  function gravel(row,col,size,index){
    const i=row*(sectors+1)+col%sectors,x=2.1*p.getX(i),z=2.067*p.getZ(i)
    const a=seed+2.4*index
    const color=tint.clone().multiplyScalar(.95+.52*sin(4*a))
    const y=Math.max(size*.293,p.getY(i)*.958)
    size=Math.min(size,2*(1.49-y))
    b.rock(surface,color,x*cos(seed)+z*sin(seed),y,z*cos(seed)-x*sin(seed),
      size,size*.831,size*.929,.51*cos(a),.52*sin(a),a)
  }
  const count=coarse?18:10
  for(let i=0;i<count;i++){
    const r=Math.sqrt(i/count)
    const size=(coarse?1.08:.56)*(1.01-r*.48)*(.89+.1*cos(i*1.34))
    gravel(Math.round(7*r),Math.round(i*9.17),size,i)
  }
  if(!b.near)return
  for(let i=0;i<68;i++){
    const a=seed+i*2.404
    const size=(coarse?.327:.211)*(.78+.47*sin(7*a))
    gravel(Math.round(8*Math.sqrt(i/68)),Math.round(i*9.17)+5,size,i)
  }
}

// The pool has four rounded lobes and a low return between them. The
// rim and water share one outline so the ripples meet the stone lip.
const extent=a=>2.57-.49*cos(4*a)-.128*cos(8*a)
const pools=new Map()
function poolForms(near){
  if(pools.has(near))return pools.get(near)
  const n=near?112:48
  const wall=new T.LatheGeometry([[.927,0],[.927,.12],[.895,.16],[.87,.44],
    [.945,.463],[.96,.535],[.944,.561],[.823,.561],[.806,.529],[.806,.178]]
    .map(([r,y])=>new T.Vector2(r,y)),n)
  const p=wall.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),radius=extent(Math.atan2(x,z))
    p.setXYZ(i,radius*x,p.getY(i),radius*z)
  }
  wall.computeVertexNormals()
  const water=new T.RingGeometry(.004,1,n,near?39:8).rotateX(-half)
  const q=water.attributes.position,rgb=[]
  const tint=new T.Color(0x397989)
  for(let i=0;i<q.count;i++){
    const r=Math.hypot(q.getX(i),q.getZ(i)),a=Math.atan2(q.getX(i),q.getZ(i))
    const dist=.815*r*extent(a)
    const y=.009*sin(26*dist+cos(a*6))+.006*sin(dist*13*sin(a))
    q.setXYZ(i,dist*sin(a),y,dist*cos(a))
    const k=(1+13*y)*(1-.84*r**8)
    rgb.push(tint.r*k,tint.g*k,tint.b*k)
  }
  water.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  water.userData.bakedPaint=true
  water.computeVertexNormals()
  const forms={wall,water}
  pools.set(near,forms)
  return forms
}
function pool(b,f){
  const {wall,water}=poolForms(b.near)
  b.shade(0,0,0,7.37,7.37)
  b.primitive(wall)('terfinStone',0xb5ac97,0,0,0,1,1,1)
  b.primitive(water)('polished',0xffffff,0,.431,0,1,1,1)
  b.cylinder('terfinStone',0x797368,0,.508,0,.55,.186,.55)
  b.ring('brass',0xa9884c,0,.615,0,.427,.427,.246,0,half)
  b.ball('polished',0x94d0cb,0,.689,0,.304,.529,.304)
  if(!b.near)return
  for(let i=0;i<7;i++){
    const a=i*2*PI/7
    for(let j=1;j<=8;j++){
      const t=(j+(f%5)*.14)/9,r=.13+t
      const y=.713+.977*t-1.238*t*t
      b.ball('polished',0xb2e0dc,r*sin(a),y,r*cos(a),.039,.055,.108,0,Math.atan(2.476*t-.977),a)
    }
    b.ring('polished',0x679ca2,1.145*sin(a),.44,1.145*cos(a),.344,.344,.082,0,half)
  }
}

export function wildProp(b,o){
  const f=o.frame&31
  switch(o.shape){
    case 160: case 326: rosette(b,o,f); break
    case 655: topiary(b,f); break
    case 202: debris(b,o,f); break
    case 893: pool(b,f); break
    default: return false
  }
  return true
}
