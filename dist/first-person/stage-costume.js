// Gaye's stage costume, folded as in shape 838. The cape lies underneath
// the saffron tunic. Both closed layers can be turned over in the viewer.
import {BufferGeometry,CatmullRomCurve3,Float32BufferAttribute,TubeGeometry,Vector3} from './lib/three.module.min.js'

const {sin,cos,exp,PI}=Math
const wine=0xa31523,scarlet=0xd62825,saffron=0xee811d,gold=0xffcf63,bronze=0xad5b22
const leather=0x572919,honey=0xf9ac43
const cache=new Map()

// u runs across the garment from -1 to 1. v runs from collar to hem.
// Gather the sample points at the turned edges for a soft seam.
export function fold(sample,n,m){
  const xyz=[],uv=[],index=[],stride=n+1,layer=stride*(m+1)
  for(let side=0;side<2;side++)for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const u=-cos(PI*i/n),v=(1-cos(PI*j/m))*.5
    xyz.push(...sample(u,v,side))
    uv.push((u+1)*.5,v)
    const p=side*layer+j*stride+i
    if(i&&j){
      const q=p-stride
      if(side)index.push(q-1,q,p,p,p-1,q-1)
      else index.push(q-1,p-1,p,p,q,q-1)
    }
  }
  function seam(a,b){index.push(a,b,b+layer,b+layer,a+layer,a)}
  for(let i=0;i<n;i++){
    seam(i,i+1)
    seam(layer-i-1,layer-i-2)
  }
  for(let j=0;j<m;j++){
    seam((j+1)*stride,j*stride)
    seam(j*stride+n,(j+1)*stride+n)
  }
  const mesh=new BufferGeometry()
  mesh.setAttribute('position',new Float32BufferAttribute(xyz,3))
  mesh.setAttribute('uv',new Float32BufferAttribute(uv,2))
  mesh.setIndex(index)
  mesh.computeVertexNormals()
  return mesh
}

// The bindings follow the same rolled surface as the cloth.
export function cloth(x,y,z,floor,u,v,inside){
  const round=(u**16+(1-u**16)*(2*v-1)**16)*.38
  return [x,inside?floor+(y-floor)*round:y-(y-floor)*round,z]
}
function cape(u,v,inside){
  const edge=u**6,pleat=sin(13*u+4*v)+.45*cos(22*u-v*5)
  return cloth(u*(.455+.16*v-.038*(2*v-1)**8)+v*.068,
    .112+.032*pleat+.036*edge,
    -.67+1.36*v+.025*pleat+.055*edge*(1-2*v),
    .013*(1-cos(14*u+2*v-1)),u,v,inside)
}
function tunic(u,v,inside){
  const collar=exp(-8*u*u)*(1-v)**6,waist=exp(-58*(v-.57)**2)
  const ripple=sin(11*u+3*v)+.43*cos(19*u-6*v)
  return cloth(-.038+u*(.372-.078*waist+.025*v-.044*(2*v-1)**8),
    .245-.066*u**4-.042*collar-.03*waist+(.022-.019*waist)*ripple,
    -.575+1.06*v+.149*collar+.017*ripple*(1-waist)+u*.021,.06,u,v,inside)
}
function strap(u,v,inside,rise=0){
  const [x,y,z]=tunic(u,.57+v*.104-.052)
  return cloth(x*1.025,y+.028+rise,z,y-.05,u,v,inside)
}
function shoulder(s,u,v,inside){
  return cloth(-.038+s*(.26-.107*v)+(.147-.104*v)*u,
    .146+.151*sin(2.25*v)+.027*(1-u*u)+.022*cos((u*1.5-v*.2)*PI),
    -.652+.29*v+.022*u*s+.046*(1-v)*u*u,.088,u,v,inside)
}
function facing(u,v,inside){
  return cloth(-.038+u*.19,.231-.054*v-.035*(1-u*u)+.016*sin(u*5),
    -.607+.222*v+.022*u*u,.082,u,v,inside)
}
function sleeve(s,u,v,inside){
  return cloth(-.038+s*(.268+.101*v)+.099*u,
    .177+.014*sin(8*u+2*v)+.037*(1-u*u)-.023*v-.042*Math.max(0,-s*u)**2,
    -.526+.383*v-.064*s*u*v,.076,u,v,inside)
}

function sew(near){
  const pieces=[]
  const layer=(color,face,n,m)=>pieces.push([fold(face,near?n:6,near?m:4),color])
  layer(wine,cape,32,12)
  layer(saffron,tunic,30,18)
  // Extra clearance over the longer chords of the distant waist mesh.
  layer(leather,(u,v,inside)=>strap(u,v,inside,near?0:.025),18,6)
  layer(0x873e16,facing,10,6)
  for(const s of [-1,1])layer(wine,(u,v,inside)=>shoulder(s,u,v,inside),10,8)
  if(!near)return pieces
  function piping(color,r,count,path){
    const points=Array.from({length:count+1},(_,i)=>new Vector3(...path(i/count)))
    pieces.push([new TubeGeometry(new CatmullRomCurve3(points),count,r,5,false),color])
  }
  // Bound cloak hem, woven bands at the hem and neck, rolled leather edges.
  for(const [face,color,v,r] of [[cape,scarlet,.955,.009],[facing,saffron,.12,.019],[tunic,bronze,.938,.014],
    [tunic,honey,.924,.006],[tunic,honey,.951,.006],[tunic,bronze,.046,.019],
    [tunic,gold,.065,.005],[strap,0xb26036,.16,.004],[strap,0xb26036,.84,.004]]){
    piping(color,r,26,t=>face(1.91*(t-.5),v))
  }
  for(const s of [-1,1]){
    piping(scarlet,.01,20,t=>cape(s*.961,.05+t*.9))
    layer(0xe6741d,(u,v,inside)=>sleeve(s,u,v,inside),12,8)
    piping(bronze,.013,16,t=>sleeve(s,t*1.9-.95,.886))
    piping(honey,.006,16,t=>sleeve(s,t*1.9-.95,.851))
  }
  // Tonal ankh embroidery follows the actual ridges across the chest.
  const stitch=(u,v)=>{const p=tunic(u,v);p[1]+=.005;return p}
  piping(honey,.012,24,t=>stitch(.136*sin(t*PI*2),.275+.057*cos(t*PI*2)))
  piping(honey,.013,14,t=>stitch(t*.432-.216,.336))
  piping(honey,.014,6,t=>stitch(0,.33+t*.14))
  return pieces
}

export function stageCostume(b){
  if(!cache.has(b.near))cache.set(b.near,sew(b.near))
  for(const [mesh,color] of cache.get(b.near))b.primitive(mesh)('linen',color,0,0,0,1,1,1)
  b.shade(0,0,0,1.72,1.95)
  const [x,y,z]=strap(-.2,.5,false,b.near?0:.025)
  b.cylinder('brass',bronze,x,y+.001,z,.146,.025,.146)
  b.cylinder('brass',gold,x,y+.017,z,.131,.015,.131)
  if(!b.near)return
  for(const s of [-1,1]){
    const [x,y,z]=shoulder(s,0,.87)
    b.ball('brass',bronze,x,y-.003,z,.084,.037,.084)
    b.ball('brass',gold,x,y+.007,z,.068,.036,.068)
  }
  b.ring('brass',bronze,x,y+.026,z,.113,.113,.062,0,PI/2)
  b.ball('brass',gold,x,y+.027,z,.081,.035,.081)
  for(const u of [.24,.47,.7]){
    const [x,y,z]=strap(u,.5)
    b.ring('brass',bronze,x,y,z,.025,.025,.024,0,PI/2)
    b.cylinder('iron',0x241513,x,y,z,.015,.006,.015)
  }
}
