// The cut flowers from Aimi's garden (999:4). The heads face up when the
// bunch is laid down. In the pack the cut ends point down and to the right.
import {BufferGeometry,CatmullRomCurve3,Color,Float32BufferAttribute,SphereGeometry,TubeGeometry,Vector3} from './lib/three.module.min.js'

const {sin,cos,PI}=Math
const cache=new Map()
const blooms=[
  // Centre of the calyx, radius, outward tilt and turn. The two smaller
  // yellow flowers sit in the gaps between the four roses.
  [-.067,.133,-.305,.123,-.42,.34],
  [ .149,.117,-.187,.128,-.55,-1.22],
  [ .026,.161,-.073,.119,-.16,1.73],
  [-.181,.104,-.073,.108,-.56,1.23],
  [-.164,.21,-.185,.087,-.37,2.02],
  [ .086,.114,-.387,.08,-.45,-.28]
]

// Curl both faces of each petal around the same rim. Duplicate the back
// vertices so the normals stay smooth when the player turns the item over.
function sheet(n,m,sample){
  const xyz=[],rgb=[],index=[],side=(n+1)*(m+1)
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const [x,y,z,tint]=sample(2*i/n-1,j/m)
    xyz.push(x,y,z)
    rgb.push(tint.r,tint.g,tint.b)
    if(i&&j){
      const a=j*(n+1)+i,b=a-n-1
      index.push(b-1,a-1,a,a,b,b-1)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(xyz.concat(xyz),3))
  g.setAttribute('color',new Float32BufferAttribute(rgb.concat(rgb),3))
  g.setIndex(index.concat(index.map(i=>i+side).reverse()))
  g.computeVertexNormals()
  g.userData.bakedPaint=true
  return g
}

function garden(near){
  const petals=Array.from({length:4},(_,layer)=>{
    const yellow=layer===3
    const dark=new Color(yellow?0xb5440d:0x630b24)
    const light=new Color(yellow?0xffcd36:0xe41b3e)
    const edge=new Color(yellow?0xffef89:0xff8190)
    const petal=sheet(near?6:2,near?4:2,(u,v)=>{
      const fold=sin(PI*v)
      const width=(yellow?.48:.93+.19*layer)*(.29+.69*sin(2.13*v))
      const a=width*u+v*(yellow?.15:.52)
      const radius=yellow?.97:.99-.32*layer
      const r=.076+v*(radius-.076)+fold*(yellow?.015:.089)-.15*u*u*v
      const y=(yellow?.41:.69+.124*layer)*v+.14*fold-.14*u*u*v+.046*u*v
      const tint=dark.clone().lerp(light,v).lerp(edge,v**6*(.44+.22*cos(u*8)))
      return [r*sin(a),y,r*cos(a),tint]
    })
    // Rotate around the flower's own axis before tilting the whole head.
    const count=yellow?8:5-layer
    return Array.from({length:count},(_,j)=>petal.clone().rotateY(2*PI*j/count+.76*layer))
  })
  const leaf=sheet(near?6:2,near?9:2,(u,v)=>{
    const w=sin(PI*v)**.81*(1+.054*sin(31*v))
    const tint=new Color(0x14432a).lerp(new Color(0x68a040),.58*v+.33*(1-u*u))
    if(!u)tint.lerp(new Color(0xc8cb67),.35)
    if(near&&Math.abs(u)<.4)u*=.2
    return [u*(.012+.488*w)+.17*sin(v*3),w*(.12+.097*Math.abs(u))-.084*v*v*u,-v,tint]
  })
  const core=near&&sheet(16,3,(u,v)=>{
    const a=PI*u*1.55,r=.128+.09*u+.034*v
    const tint=new Color(0x790c27).lerp(new Color(0xf73c50),v**4)
    return [r*sin(a),.54+.374*v-.1*u*u,r*cos(a),tint]
  })
  const pollen=near&&new SphereGeometry(.5,5,3)
  const stems=blooms.map(([x,y,z],i)=>{
    const a=i*PI/3
    const curve=new CatmullRomCurve3([
      new Vector3(.051*sin(a),.045+.032*cos(a),.432+.033*sin(2*a)),
      new Vector3(.022*sin(a),.083+.021*cos(a),.165),
      new Vector3(.46*x,.074+.39*(y-.11),-.009),
      new Vector3(x,y,z)
    ])
    return new TubeGeometry(curve,near?10:3,near?.011:.014,near?6:3,false)
  })
  const ties=near&&[-1,1].map(s=>sheet(4,9,(u,v)=>{
    const t=v-.135*(1-Math.abs(u))*v**6
    const tint=new Color(0xde8d37).lerp(new Color(0xffcf75),.67*u*u)
    return [s*(t*.084+.026*sin(5*t))+.018*u,.012*sin(6*t)-.062*t*t+.009*u*cos(6*t),.166*t,tint]
  }))
  return {petals,leaf,stems,ties,core,pollen}
}

export function abbeyBouquet(b){
  const {near}=b
  if(!cache.has(near))cache.set(near,garden(near))
  const {petals,leaf,stems,ties,core,pollen}=cache.get(near)
  b.shade(0,0,-.141,.88,.711)
  b.shade(0,0,.199,.253,.59)
  // Leaves fan out under the flower heads and over the gathered stems.
  const blade=b.primitive(leaf)
  for(const s of [-1,1]){
    blade('iron',0xffffff,0,.036,.092,.178,.24,.434,0,-.035,s*1.06)
    blade('iron',0xffffff,0,.037,-.093,.15,.29,.374,0,.141,s*.615)
    blade('iron',0xffffff,0,.055,-.016,.158,.31,.39,0,.097,s*1.04)
    blade('iron',0xffffff,0,.097,.143,.134,.24,.244,0,.18,s*1.33)
  }
  blooms.forEach(([x,y,z,r,pitch,turn],i)=>{
    const yellow=i>=4
    b.primitive(stems[i])('iron',i%2?0x507533:0x316433,0,0,0,1,1,1)
    if(near){
      const stem=stems[i].parameters.path.getPoint(0)
      b.ball('iron',0xa7be60,stem.x,stem.y,stem.z,.021,.021,.009)
      b.ball('iron',0x356128,x,y,z,r*.91,r*.63,r*.91)
    }
    const centre=yellow?.26:.38
    const cx=x+r*centre*sin(pitch)*sin(turn),cy=y+r*centre*cos(pitch),cz=z+r*centre*sin(pitch)*cos(turn)
    const draw=near?b.ball:b.rock
    draw('iron',yellow?0xc4770b:0x940727,cx,cy,cz,r*.73,r*.7,r*.73)
    if(near&&yellow)for(let j=0;j<13;j++){
      const a=j*2.4,d=.083*Math.sqrt(j),u=r*d*cos(a),v=r*d*sin(a)
      const h=r*(.374-d*d*1.53)*cos(pitch)-v*sin(pitch)
      const w=r*(.374-d*d*1.53)*sin(pitch)+v*cos(pitch)
      b.primitive(pollen)('iron',j%2?0xffcb37:0xf5a720,
        cx+u*cos(turn)+w*sin(turn),cy+h,cz+w*cos(turn)-u*sin(turn),.011,.011,.011)
    }
    if(near&&!yellow)b.primitive(core)('iron',0xffffff,x,y,z,r,r,r,0,pitch,turn)
    for(const layer of yellow?[3]:near?[0,1,2]:[0]){
      petals[layer].forEach((petal,j)=>{
        const scale=r*(1+.066*cos(j*4.7+i))
        b.primitive(petal)('iron',0xffffff,x,y,z,scale,scale,scale,0,pitch,turn)
      })
    }
  })
  // A small linen binding holds the stems together.
  b.cylinder('linen',0xc07a28,0,.083,.165,.089,.062,.089,0,PI/2)
  if(!near)return
  for(const s of [-1,1]){
    b.ring('linen',0xffc457,0,.083,.165+s*.024,.095,.095,.041)
    b.ring('linen',0xf1ad45,s*.055,.162,.154,.128,.071,.069,0,1.36,.22*s)
  }
  for(const tie of ties)b.primitive(tie)('linen',0xffffff,0,.133,.166,1,1,1)
  b.ball('linen',0xffc95c,0,.145,.166,.044,.051,.055)
}
