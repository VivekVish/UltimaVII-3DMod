import {BufferGeometry,Float32BufferAttribute,LatheGeometry,SphereGeometry,Vector2} from './lib/three.module.min.js'
import {turnedDown} from './arch-bed.js'

const {PI,sin,cos}=Math
const half=PI/2,flax=0xf0e2c5,ivory=0xfff4de,hemp=0xc79959,oak=0x955a35
const sides=[-1,1],surfaces=new Map()

// Two-sided linen with UVs measured along the weave. The coloured borders
// follow the wrinkles in the same surface rather than hovering above it.
function sheet(key,cols,rows,sample,closed=false){
  key+=':'+cols+'x'+rows
  if(surfaces.has(key))return surfaces.get(key)
  const xyz=[],uv=[],index=[],back=(cols+1)*(rows+1)
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows
    xyz.push(...sample(2*u-1,v))
    uv.push(u,v)
    if(i&&j){
      const a=j*(cols+1)+i,b=a-cols-1
      index.push(b-1,a-1,a,a,b,b-1)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(closed?xyz:xyz.concat(xyz),3))
  g.setAttribute('uv',new Float32BufferAttribute(closed?uv:uv.concat(uv),2))
  g.setIndex(closed?index.reverse():index.concat(index.map(i=>i+back).reverse()))
  g.computeVertexNormals()
  surfaces.set(key,g)
  return g
}

// Drape over the foot rail at its actual height, including the lower
// frame when the spread is turned down. Leave the pillows for sleepers.
function towel(b,o,spread){
  const open=turnedDown(spread),north=o.y===403
  b.origin(o.x+.385,open?.524:.951,o.y-1+(north?.61:-.72),half)
  const profile=[[-.583,.038],[-.4,.048],[-.22,.032],[-.141,.047],[-.095,.072],
    [0,.075],[.087,.077],[.105,.057],[.108,.027],[.109,-.03],[.11,-.151],[.11,-.328],
    [.11,-.36],[.11,-.375],[.11,-.415],[.11,-.43],[.11,-.457],[.11,-.474]]
  const ranges=b.near?[[0,11,flax],[11,12,0x6a9a93],[12,13,ivory],[13,14,0x2d6266],
    [14,15,hemp],[15,16,flax],[16,17,ivory]]:[[0,11,flax],[11,15,0x437d79],[15,17,ivory]]
  for(const [a,z,color] of ranges){
    const mesh=sheet('towel'+a+'-'+z,b.near?40:8,z-a,(u,v)=>{
      const k=a+Math.round(v*(z-a)),[out,h]=profile[k]
      const fold=sin(13*u+.063*k)+.44*cos(22*u-.16*k)
      const drape=Math.max(0,-h)
      return [u*.469+.009*fold+.031*drape,h+.008*fold+.027*drape*u,out+(k>6?.002:.014)*fold]
    })
    b.primitive(mesh)('linen',color,0,0,0,north?1:.89,open?.78:1,1)
  }
}

const foliage=[0x657840,0x8e9958,0x4d663c,0x7c8a4c]
const flowers=[0xf3bf5d,0xc697db,0xf4e2b7,0xae88c4]
const buds=new SphereGeometry(.5,5,3)

// The bunches dry upside down on paired wooden pegs. Use the same
// splayed stem for the leaves and flower heads at each level of detail.
function bunch(b,x,kind){
  const tip=flowers[kind],length=[.48,.6,.52,.55][kind]
  const z=.72,top=1.79
  b.tower('wood',oak,x,1.947,.637,.073,.303,.073,0,half)
  b.ball('wood',0xc08956,x,1.947,.79,.098,.094,.07)
  b.ring('linen',hemp,x,1.879,z,.118,.222,.069)
  const leaf=sheet('leaf',2,3,(u,v)=>[u*(.03+.47*sin(v*PI)),v,.21*sin(PI*v)*Math.abs(u)+.23*v*v])
  const blade=b.primitive(leaf),floret=b.primitive(buds)
  for(let j=0;j<(b.near?9:5);j++){
    const a=j*2.4+kind,lean=.224*sin(a),depth=.177*cos(a)
    const l=length*(.74+.27*sin(1.5*a)**2)
    const X=t=>x+t*sin(lean),Y=t=>top-t*cos(lean)*cos(depth),Z=t=>z-t*cos(lean)*sin(depth)
    b.tower('wood',0xb4a162,X(l*.5-.046),Y(l*.5-.046),Z(l*.5-.046),.011,l+.092,.011,lean,depth)
    if(b.near){
      for(let k=0;k<6;k++){
        const t=l*(.17+k*.12)
        blade('iron',foliage[(k+j+kind)%4],X(t),Y(t),Z(t),kind%2?.044:.067,.151,.092,2.49-.145*cos(a),.301,a+k*2.4)
      }
      for(let k=0;k<6;k++){
        const t=l-k*.019,bud=(kind%2?.03:.043)+.003*k
        floret('linen',k%3?tip:kind%2?0x8864a4:0xd5a457,X(t)+.017*sin(k*2.4),Y(t),Z(t)+.017*cos(k*2.4),bud,.065,bud,a)
      }
    }else{
      b.foliage('iron',foliage[j%4],X(l*.47),Y(l*.47),Z(l*.47),.128,l*.87,.154,lean,depth)
      b.foliage('linen',tip,X(l*.91),Y(l*.91),Z(l*.91),.085,.164,.09,lean,depth)
    }
  }
  b.tower('linen',hemp,x,top,z,.072,.055,.072)
  if(b.near)for(const s of sides)b.ring('linen',flax,x,top+s*.015,z,.082,.082,.061,0,half)
}

export function treatmentRoom(b,o,coverlet){
  if(o.actor||o.z!==0)return
  if(o.shape===696&&o.frame===0&&o.x===260&&(o.y===403||o.y===413)&&o.w===5&&o.d===3&&coverlet){
    towel(b,o,coverlet.frame)
  }else if(o.shape===497&&o.frame===9&&o.x===255&&(o.y===405||o.y===410)){
    b.origin(o.x,0,o.y,half)
    b.box('wood',oak,0,1.944,.522,.925,.177,.085)
    b.block('wood',0xb7824d,0,2.033,.52,.944,.029,.104)
    for(const s of sides){
      b.tower('brass',0xc69448,s*.401,1.944,.567,.047,.016,.047,0,half)
      bunch(b,s*.209,o.y===405?(s>0?1:0):(s>0?2:3))
    }
  }
}

// Vary the turn of the fold along its edge so several layers nest together.
function pad(b,color,x,y,z,w,h,d,turn){
  if(!b.near)return b.block('linen',color,x,y,z,w,h,d,0,0,turn)
  const profile=[[0,-.5],[.39,-.5],[.47,-.404],[.498,-.217],[.5,.104],[.487,.31],[.46,.417],[.315,.477],[0,.5]]
  const fold=sheet('fold',32,profile.length-1,(u,v)=>{
    const [r,lift]=profile[Math.round(v*(profile.length-1))]
    const a=PI*u,round=t=>Math.sign(t)*Math.abs(t)**.27
    const pull=.009*cos(7*a)+.004*sin(10*a)
    return [r*(round(sin(a))+pull),Math.max(-.5,lift+.084*r*v*sin(12*a)),r*(round(cos(a))+pull)]
  },true)
  b.primitive(fold)('linen',color,x,y,z,w,h,d,0,0,turn)
}

const roll=new LatheGeometry([[0,-.5],[.443,-.5],[.483,-.492],[.5,-.459],[.5,.459],
  [.483,.492],[.443,.5],[0,.5]].map(([x,y])=>new Vector2(x,y)),32)

// Shape 827 has two rolls, a folded square and a forked strip. Keep the
// complete dressing inside the original one-tile footprint on each table.
export function bandage(b,frame){
  const loose=frame===0
  if(frame===1){
    b.shade(0,0,0,.63,.63)
    for(let i=0;i<3;i++)
      pad(b,i===2?ivory:flax,0,.024+i*.039,0,.368,.048,.353,PI/4+i*.041)
    if(b.near){
      const corner=sheet('corner',12,7,(u,v)=>[u*(.147-.129*v),
        .116+.027*sin(2*v)+.006*cos(6*u-2*v)-.009*u*u,.078-.145*v+.012*sin(4*u)])
      b.primitive(corner)('linen',flax,0,0,-.054,1,1,1)
    }
  }else if(frame===3){
    b.shade(0,0,0,.65,.64)
    pad(b,0xb97654,.066,.017,-.156,.459,.034,.113,.52)
    pad(b,0xd09570,-.075,.026,0,.115,.052,.501,.28)
    pad(b,0xc38562,-.099,.048,-.067,.153,.039,.148,-.53)
    if(b.near)for(const s of sides)for(let i=0;i<8;i++){
      const t=(i-3.5)*.047
      b.block('linen',flax,-.075+.038*s+t*sin(.28),.051,t*cos(.28)-.011*s,.005,.002,.026,0,0,.28)
    }
  }else{
    const z=loose?-.189:0,r=loose?.112:.098,y=r+(b.near?.001:0)
    b.shade(0,0,z,.516,.384)
    const drum=b.near?b.primitive(roll):b.cylinder
    drum('linen',ivory,0,y,z,2*r,.28,2*r,half)
    if(b.near){
      const coil=sheet('coil',1,163,(u,v)=>{
        const a=v*PI*11,d=.011+.074*v+.0023*u
        return [d*cos(a),d*sin(a),.0004*sin(a)]
      })
      for(const s of sides){
        b.primitive(coil)('linen',0xcaa986,s*.141,y,z,1,1,1,0,0,half)
        b.cylinder('linen',0xa28a69,s*.142,y,z,.019,.004,.019,half)
        drum('linen',flax,s*.116,y,z,2*r+.002,.008,2*r+.002,half)
      }
    }
    if(!loose)return
    b.shade(.024,0,.109,.485,.55)
    const strip=sheet('strip',b.near?6:2,b.near?23:8,(u,v)=>{
      const lift=.036*(1-v)**8+.053*v**8
      return [.126*u-.086*sin(4.8*v),.013+lift+.005*cos(6*v+3*u),-.155+.489*v+.039*u*sin(v*4)]
    })
    b.primitive(strip)('linen',ivory,0,0,0,1,1,1)
  }
}
