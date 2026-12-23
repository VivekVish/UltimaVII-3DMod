import {BufferGeometry,Color,Float32BufferAttribute} from './lib/three.module.min.js'

const tau=Math.PI*2
const cache=new Map()
const ivory=0xf1d697, straw=0xc69658, umber=0x4a2d1c

// The four houses use the same cut and weave with different vegetable dyes.
// Keep surface colours and the UVs in the ordinary architectural batches.
class Weave {
  vertices=[]
  uv=[]
  colors=[]
  faces=[]
  point(x,y,z,u,v,c,k=1){
    this.vertices.push(x,y,z)
    this.uv.push(u,v)
    this.colors.push(c.r*k,c.g*k,c.b*k)
  }
  stitch(width){
    const first=this.vertices.length/3-width*2
    for(let i=first;i<first+width-1;i++){
      const next=i+width
      this.faces.push(i,next,i+1, i+1,next,next+1)
    }
  }
  make(){
    const g=new BufferGeometry()
    g.userData.bakedPaint=g.userData.paintedUV=true
    g.setAttribute('position',new Float32BufferAttribute(this.vertices,3))
    g.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    g.setAttribute('color',new Float32BufferAttribute(this.colors,3))
    g.setIndex(this.faces)
    g.computeVertexNormals()
    return g
  }
}

// An open underside follows the slope of the thatch. The outer corners
// curl upward, bringing the drip line beyond the square corner posts.
function thatch(near,kind){
  const roof=new Weave(), n=near?120:48
  const brown=new Color(0x886340), dry=new Color(0xd2ad67)
  const peak=.13*(kind-1)
  function course(i,rise,r,tint,fringe=0){
    for(let j=0;j<=n;j++){
      const a=tau*(j%n)/n,x=Math.sin(a),z=Math.cos(a)
      const square=1/(x**4+z**4)**.25
      const f=r/4.84, waviness= .055*Math.sin(7*a+kind)+.029*Math.sin(17*a-kind)
      const wisp=fringe*(Math.sin(73*a)*.026+.037*Math.cos(41*a)+.012*Math.sin(57*a))
      const d=r*(1+(square-1)*f)+f*(waviness+wisp)
      const y=rise+peak*(1-f)+f*f*(1.54*(square-1)+waviness)+wisp
      roof.point(x*d,y,z*d,13*j/n,r*.59+.06,y<2.47?brown:dry,
        tint*(.95+.074*Math.sin(a*19)+.045*Math.sin(a*31)))
    }
    if(i)roof.stitch(n+1)
  }
  // Profile crosses each cut end and turns inward to the next course.
  // The collar intersects the trunk in the centre of the two solid tiles.
  const profile=[
    [.48,5.65,.64],[1.5,4.77,1.07],[1.48,4.62,.61],[1.29,4.69,.45],
    [2.4,4.01,1.01],[2.36,3.84,.65],[2.18,3.88,.42],
    [3.35,3.39,1.03],[3.32,3.22,.57],[3.09,3.24,.42],
    [4.2,2.99,1.09],[4.17,2.77,.58],[3.93,2.79,.46],
    [4.86,2.71,1.1,1],[4.84,2.49,.77,1],[4.68,2.48,.61,.35],
    [3.44,2.69,.77],[2.04,3.26,.68],[.4,4.62,.42],[.48,5.65,.44]
  ]
  profile.forEach(([r,rise,tint,fringe],i)=>course(i,rise,r,tint,fringe))
  // Each bundle begins on the leading edge of the lowest tier and
  // hangs a different distance below the eave.
  const eave=profile.findIndex(course=>course[3]===1)
  if(near)for(let j=0;j<n;j++){
    const first=roof.vertices.length/3
    for(let i=0;i<2;i++)for(const edge of [0,1]){
      const k=(j+edge)%n, a=tau*k/n, p=3*(eave*(n+1)+k)
      const height=.231+.072*Math.sin(47*a)+.042*Math.sin(13*a+kind)
      const x=roof.vertices[p],y=roof.vertices[p+1],z=roof.vertices[p+2]
      const f=i?1.008:.984
      roof.point(x*f,y-(i?height:.055),z*f,13*(j+edge)/n,2.8+i*.33,
        dry,(i?.82:1.04)+.11*Math.cos(7*j))
    }
    roof.faces.push(first,first+2,first+1,first+1,first+2,first+3)
  }
  return roof.make()
}

// Traversable reed mat. The thin inlaid rings and paired triangular stitches
// lie flat on the deck, short of the loose ring in the north nest.
function mat(near,dye){
  const weave=new Weave(), n=near?96:48
  function band(start,end,color,a=0,b=0){
    const tint=new Color(color)
    for(let i=0;i<2;i++){
      for(let j=0;j<=n;j++){
        const phase=tau*j/n,zig=Math.abs(j%(n/24)/(n/48)-1)
        const r=i?end+zig*b:start+zig*a
        const x=r*Math.sin(phase),z=r*Math.cos(phase)
        weave.point(x,.009,z,.83*x,.83*z,tint,.94+.06*Math.cos(j*2.6))
      }
      if(i)weave.stitch(n+1)
    }
  }
  band(.34,.84,umber)
  band(.84,.914,straw)
  band(.914,.997,umber)
  band(.997,1.18,dye)
  band(1.18,1.23,ivory)
  band(1.23,1.29,umber,0,.206)
  band(1.29,1.36,straw,.206,.206)
  band(1.36,1.75,dye,.206,-.162)
  band(1.75,1.82,ivory,-.162,-.162)
  band(1.82,1.924,umber,-.162,0)
  band(1.924,1.968,straw)
  band(1.968,2.124,dye)
  band(2.124,2.17,ivory)
  band(2.17,2.22,umber)
  band(2.22,2.25,straw)
  if(near)for(let i=0;i<n;i++){
    const c=new Color(i%4?straw:ivory)
    for(const r of [2.24,2.326+.029*Math.cos(i*5)]){
      for(const j of [0,.66]){
        const phase=tau*(i+j)/n
        weave.point(r*Math.sin(phase),.006,r*Math.cos(phase),j,r,c)
      }
    }
    weave.stitch(2)
  }
  return weave.make()
}

// A low, double-faced plaited screen hangs between staves. The openings
// between units let light across the platform and through to the canopy.
function panel(near,dye){
  const cloth=new Weave(), c=new Color(),n=near?16:8
  const warp=(x,y)=>.035*Math.sin(22*x)+.011*Math.sin(47*x)+.066*(1-4*x*x)*y*y
  for(const side of [-1,1]){
    function strip(y0,y1,color,layer,delta=0){
      for(let i=0;i<2;i++){
        for(let j=0;j<=n;j++){
          const x=(j/n-.5)*side
          const edge=i?(j%4===2?delta:j%2?delta*.5:0):0
          const v=(i?y1:y0)+edge
          cloth.point(x*.94,.85-v-.047*(1-4*x*x),warp(x,v)+side*layer,
            x*.83,v,c.set(color),.94+.06*Math.sin(37*x))
        }
        if(i)cloth.stitch(n+1)
      }
    }
    strip(0,.59,dye,.008)
    strip(.036,.09,ivory,.012)
    strip(.146,.177,straw,.013,.132)
    strip(.322,.36,umber,.014,.11)
    strip(.491,.518,ivory,.012)
    strip(.558,.604,straw,.011,.051)
  }
  return cloth.make()
}

// The forest's leaf atlas supplies alpha-tested blades. Drooping strings
// of foliage run along the outside of the railing, clear of the steps.
function garland(near,kind){
  const spray=new Weave(),stems=new Weave(),count=near?9:4
  const blade=new Color(.93,1.37,.92),tip=new Color(.67,1.17,1.37)
  const twig=new Color(.44,.28,.11)
  for(let i=0;i<count;i++){
    const phase=2.397*i+1.56*kind
    const start=(i+.5)/count-.5
    const span=.4+.66*(.5+.5*Math.cos(i*2.38+kind))
    const leaves=Math.round(span*(near?10:7))
    for(let j=0;j<=leaves;j++){
      const offset=j/leaves,s=offset*span
      const a=j*2.42+phase, width=(.122-.043*offset)*(.9+.14*Math.cos(a))
      const x=start+.088*Math.sin(s*6.2+phase),y=-(s+.1*Math.sin(phase)*offset)
      const z=.112*Math.sin(s*2+phase)+.097*offset
      const r=.019*(1.1-offset)
      for(const sign of [-1,1])stems.point(x+sign*r,y,z,.5+sign*.02,s,twig)
      if(j)stems.stitch(2)
      if(!j)continue
      for(const t of [0,.49,1]){
        const ridge=.057*Math.sin(t*Math.PI),bladeLength=.165+.053*Math.sin(i+j)
        for(const side of [-1,1]){
          const h=width*side
          spray.point(x+Math.sin(a)*t*.199+Math.cos(a)*h,
            y-t*bladeLength+ridge+.53*h,z+Math.cos(a)*t*.197-Math.sin(a)*h,
            (564+112*t+side*15)/800,1-(334-46*t+side*33)/800,
            j%3===1?tip:blade,.75+.46*t)
        }
        if(t) spray.stitch(2)
      }
    }
  }
  return {leaves:spray.make(),stems:stems.make()}
}

export function wovenParts(b,kind,dye){
  const key=kind*2+Number(b.near)
  if(!cache.has(key))cache.set(key,{
    roof:thatch(b.near,kind),mat:mat(b.near,dye),panel:panel(b.near,dye),...garland(b.near,kind)
  })
  const parts=cache.get(key)
  return {
    roof:b.primitive(parts.roof),mat:b.primitive(parts.mat),
    panel:b.primitive(parts.panel),leaves:b.primitive(parts.leaves),stems:b.primitive(parts.stems)
  }
}
