import * as T from './lib/three.module.min.js'
import {caddelliteHelm} from './caddellite-helm.js'

const {PI,sin,cos}=Math
const basalt=[0x161930,0x25273a,0x343449,0x2f3045,0x323557]
const cobalt=[0x1a2587,0x2435a5,0x283793,0x3642b6,0x434fbb]
const violet=[0x596cdd,0x7584ee,0x6477fc,0x5458cc,0x5960d5]
const frost=[0x6ca5ea,0xadcefc,0x6f9bdd,0x91b5ff,0xcae8ff]
const noise=n=>sin(7.31*n+17.7)**2

// Collect mineral faces by colour once per appearance.
function facets(){
  const groups=new Map()
  function face(c,a,b,d){
    if(!groups.has(c))groups.set(c,[])
    groups.get(c).push(...a,...b,...d)
  }
  function bake(){
    return Array.from(groups,([color,xyz])=>{
      const uv=[]
      for(let i=0;i<xyz.length;i+=3)uv.push(1.22*xyz[i]+xyz[i+1],1.22*xyz[i+2]-xyz[i+1])
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      g.computeVertexNormals()
      return [color,g]
    })
  }
  return {face,bake}
}

// Broken plates with a band of blue glass below the pale cleavage plane.
// Smaller plates are embedded off-axis, with a shared flat resting edge.
function shard(face,seed,x,y,z,w,h,d,lean,count,veined) {
  const profile=[]
  for(let i=0;i<count;i++){
    const a=2*PI*(i+.19*noise(i+seed))/count+seed
    const u=w*sin(a),v=d*cos(a),k=.81+.19*noise(seed*9+i*6)
    const point=(r,j)=>[x+u*r*k+lean*j,y+h*j,z+v*r*k]
    const top=.77+.14*sin(a)+.08*noise(seed*3+i)
    profile.push([point(.73,0),point(1,.32+.12*noise(i+seed)),point(.88,top-.06),
      point(.86,top),point(.61,top+.16)])
  }
  for(let i=0;i<count;i++){
    const a=profile[i],b=profile[(i+1)%count],j=(i+seed)%5
    face(basalt[j],b[0],a[0],[x,y,z])
    for(const [lo,hi,palette] of [[0,1,basalt],[1,veined?2:3,cobalt],[3,4,violet]]){
      face(palette[j],a[lo],b[lo],a[hi])
      face(palette[(j+1)%5],a[hi],b[lo],b[hi])
    }
    if(veined){
      face(i%3?violet[j]:frost[j],a[2],b[2],a[3])
      face(violet[j],a[3],b[2],b[3])
    }
    face(i%3?violet[j]:frost[j],a[4],b[4],[x+lean*.82,y+h*1.07,z])
  }
}

// The five small 728 sprites have different silhouettes. Keep that
// distinction when a fragment is picked up, dropped or seen in the pack.
const fragments=[
  [.21,.22,.15,.067,-1], [.17,.29,.153,-.045,1], [.214,.205,.16,-.077,1],
  [.17,.23,.182,.048,-1], [.206,.19,.17,.083,1]
]
function chunk(frame,near){
  const {face,bake}=facets()
  const [w,h,d,lean,s]=fragments[frame]
  shard(face,frame+1,-lean*.6,0,0,w,h,d,lean,near?9:5,near)
  if(near){
    shard(face,frame+3,s*w*.54,0,d*.6,w*.55,h*.62,d*.55,lean*.5,5,true)
    shard(face,frame+4,-s*w*.65,0,d*.44,w*.41,h*.41,d*.58,-lean*.49,5,false)
    shard(face,frame+7,s*w*.45,0,-d*.6,w*.64,h*.78,d*.55,-lean*.67,5,false)
    for(let i=0;i<12;i++){
      const a=2*PI*i/12+frame,r=.8+noise(i+17)*.22
      shard(face,frame+11+i,r*w*cos(a),0,r*d*sin(a),.033+.029*noise(i+8),
        h*(.18+.32*noise(i+9)),.051,.035*cos(a),5,true)
    }
  }
  return bake().map(([c,g])=>[c,g,basalt.includes(c)?'plaster':'blueOre'])
}

// Clip a ribbon to each triangle in the crust. Both sides of a shared
// edge then meet at the same point, even at a boundary between pieces.
function ribbon(face,points,level,width,lift,tint){
  let ring=points.map((p,i)=>[p,level[i]])
  for(const sign of [1,-1]){
    const next=[]
    for(let i=0;i<ring.length;i++){
      const [a,u]=ring[i],[b,v]=ring[(i+1)%ring.length]
      const keep=u*sign<=width
      if(keep)next.push(ring[i])
      if(keep!==(v*sign<=width)){
        const h=width*sign,t=(h-u)/(v-u)
        next.push([a.map((c,k)=>c+(b[k]-c)*t),h])
      }
    }
    ring=next
  }
  const surface=ring.map(([[x,y,z]])=>[x,y+lift,z])
  for(let i=2;i<ring.length;i++)face(tint,surface[0],surface[i-1],surface[i])
}

// The map places four 4×4 sections around a single centre. Sample the
// same irregular profile on the adjoining edges even across LOD boundaries.
// Round off the corners where two loose pieces lie at ground level.
function meteor(frame,near){
  const {face,bake}=facets()
  const matrix=facets()
  const fault=(u,v)=>sin(3.7*u+2.43*v+sin(3*v))+.5*cos(u-5*v)
  const x=frame&1?-2:2,z=frame&2?-2:2
  const n=24
  function node(i,j){
    const k=i*457+j*313
    const jitter=(p,seed)=>(p+(Math.abs(p)===n||!p?0:.57*(noise(seed)-.5)))/n
    const a=jitter(i,k),b=jitter(j,k+97)
    const radius=3.71+.09*sin(6*a-5*b)+.062*cos(11*b-4*a)+.063*(noise(k+51)-.5)
    const u=radius*a*Math.sqrt(1-.473*b*b),v=radius*b*Math.sqrt(1-.473*a*a)
    const edge=n-Math.max(Math.abs(i),Math.abs(j))
    const relief=.134*sin(u*2.14+v)+.103*sin(v*4-u)*cos(u*3-v*2)
    const crest=.933-.022*(u*u+v*v)+relief-.085*Math.abs(fault(u,v))+.11*noise(k+1)
    const y=edge===0?-.066:edge===1?.3+.14*noise(k+33):crest
    return [x+u,y,z+v]
  }
  function facet(p,q,r,k){
    const pick=Math.abs(k)%5
    const points=[p,q,r],level=points.map(([px,,pz])=>fault(px-x,pz-z))
    const c=level[0]>.17||p[1]>.79?cobalt:basalt
    matrix.face(c[pick],p,q,r)
    if(Math.min(...level)>.24||Math.max(...level)<-.24)return
    ribbon(face,points,level,.235,.004,cobalt[pick])
    ribbon(face,points,level,near?.047:.084,.008,p[1]>.72?frost[pick]:violet[pick])
  }
  const i0=frame&1?0:-n,j0=frame&2?0:-n
  for(let i=i0;i<i0+n;i++)for(let j=j0;j<j0+n;j++){
    const k=i*47+j*31,p=node(i,j),q=node(i,j+1),r=node(i+1,j+1),s=node(i+1,j)
    if(noise(k)>.5){
      facet(p,q,r,k)
      facet(r,s,p,k+1)
    }else{
      facet(q,r,s,k)
      facet(s,p,q,k+1)
    }
  }
  return [...matrix.bake().map(([c,g])=>[c,g,'plaster']),...bake().map(([c,g])=>[c,g,'blueOre'])]
}

const cache=new Map()

// Approximate the rounded surface with four steps. The rectangular TFA
// footprint alone would intercept the loose pieces on the outer corners.
export function meteorBounds(o){
  const sx=o.frame&1?1:-1,sz=o.frame&2?1:-1
  const x=o.x-1.5-sx*2,z=o.y-1.5-sz*2
  return [3.73,3.43,2.87,1.71].map((w,i)=>{
    const d=i===3?.74:1,h=1-i*.118
    return new T.Box3().setFromCenterAndSize(
      new T.Vector3(x+sx*w/2,o.z*.5+h/2,z+sz*(i+d/2)),new T.Vector3(w,h,d))
  })
}

export function caddellite(b,{shape,frame}){
  if(shape!==638&&shape!==728&&shape!==184)return false
  const helmet=shape===638,impact=shape===184
  const f=helmet?0:(frame&31)%(impact?4:5)
  const key=shape+'/'+f+'/'+b.near
  if(!cache.has(key)){
    if(helmet)cache.set(key,[[0xffffff,caddelliteHelm(b.near),'caddelliteMetal']])
    else cache.set(key,impact?meteor(f,b.near):chunk(f,b.near))
  }
  for(const [color,g,material='polished'] of cache.get(key))b.primitive(g)(material,color,0,helmet?.143:0,0,1,1,1)
  if(!impact)b.shade(0,0,0,.78,.68)
  if(shape===728&&b.near)b.panel('mineralWash',0x334c91,0,.025,0,1.27,1.17,1,0,-PI/2)
  return true
}
