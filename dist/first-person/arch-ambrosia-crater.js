import * as T from './lib/three.module.min.js'

// The ridge changes direction at the ends of the native 4x4 mountain
// pieces. Local +Z points into the basin. The four open lanes north of
// the pool run between x=2709.5 and x=2713.5.
const {PI,sin,cos}=Math,half=PI/2
const shelves=[
  [2713.5,371.5,0,14],[2727.5,371.5,-half,8],
  [2727.5,379.5,0,4],[2731.5,379.5,-half,12],
  [2731.5,391.5,PI,4],[2727.5,391.5,-half,4],
  [2727.5,395.5,PI,13],[2714.5,395.5,half,4],
  [2714.5,391.5,PI,3],[2711.5,391.5,half,4],
  [2711.5,387.5,PI,4],[2707.5,387.5,half,16],
  [2707.5,371.5,0,2]
]

// Let the columns own the exposed face. Otherwise the irregular low
// outcrops from the surrounding ridge can poke right through them.
export function backCrags(o,bounds){
  if(o.z||o.x<2707||o.x>2735||o.y<371||o.y>399)return
  const r=o.x+.5,l=r-o.w,b=o.y+.5,t=b-o.d
  for(const [x,z,a,n] of shelves){
    if(a===0&&b===z&&r>x&&l<x+n)bounds.south=Math.min(bounds.south,z-.36)
    if(a===PI&&t===z&&r>x-n&&l<x)bounds.north=Math.max(bounds.north,z+.36)
    if(a===half&&r===x&&b>z-n&&t<z)bounds.east=Math.min(bounds.east,x-.36)
    if(a===-half&&l===x&&b>z&&t<z+n)bounds.west=Math.max(bounds.west,x+.36)
  }
}
function stream(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}

// Shoot broken, closely spaced basalt columns up the face of the ridge.
// Rings share the same split lines, with the top kicked away from the
// impact. Bake the stain darkening the foot of each column into the mesh.
function shelf(span,index){
  const rnd=stream(21957+index),xyz=[],uv=[],paint=[]
  const stone=new T.Color()
  function vertex(p,strength,u){
    xyz.push(...p)
    uv.push(u*.47,(p[1]-.15*p[0])*.44)
    paint.push(stone.r*strength,stone.g*strength,stone.b*strength)
  }
  function column(x,w,h,depth){
    stone.set([0xc1c9d9,0xc4c8df,0xcbd3eb,0xc0b7a8,0xe2dacf,0xd9cdb4][Math.floor(rnd()*6)])
    const tilt=(rnd()-.5)*h*.24,rake=.03+rnd()*.125,start=rnd()*.4
    const rim=Array.from({length:7},(_,i)=>{
      const a=(i+rnd()*.29)*2*PI/7+start
      return [w*sin(a)*(.83+.17*rnd()),w*cos(a),(.11*rnd()-.047)*h]
    })
    const nick=.41+.32*rnd()
    let last
    for(const [y,r,f,shade] of [[-.32,1.2,0,.37],[h*.16,1,0,.84],
      [h*nick,.91,.2,1],[h*nick+.09,.86,.21,.55],[h*.94,.8,.94,1],[h,.68,1,1.27]]){
      const ring=rim.map(([u,v,q])=>{
        const height=y+q*f,s=height/h
        return [Math.max(.015,Math.min(span-.015,x+u*r+tilt*s)),
          height,Math.min(.14,v*r-w+depth-rake*height)]
      })
      if(last)for(let i=0;i<7;i++){
        const j=(i+1)%7,a=last[i],b=last[j],c=ring[j],d=ring[i]
        const k=.86+rnd()*.22
        const l=i*w,r=(i+1)*w
        vertex(a,k*last.shade,l);vertex(b,k*last.shade,r);vertex(d,k*shade,l)
        vertex(b,k*last.shade,r);vertex(c,k*shade,r);vertex(d,k*shade,l)
      }
      ring.shade=shade
      last=ring
    }
    for(let i=1;i<6;i++){
      vertex(last[0],1.15,0);vertex(last[i],1.15,i*w);vertex(last[i+1],1.15,(i+1)*w)
    }
  }
  for(let i=0;i<span;i++){
    const ridge=.5+.5*sin(i*.62+index*1.573)
    column(i+.5,1.01+rnd()*.78,2.81+5.2*ridge+rnd()*2.85,.18)
    column(i+.29,.42+rnd()*.29,1.3+ridge*2.35+rnd()*2.5,.23)
    column(i+.84,.26+rnd()*.29,.42+rnd()*2.37,.24)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(paint,3))
  g.userData.bakedPaint=g.userData.paintedUV=true
  g.computeVertexNormals()
  return g
}

// Runnels in the peat lead away from the water. Small eroded flecks lie
// flat in these cracks. Leave all the blue rock to the original objects.
function scorchedEarth(b){
  b.origin(2719.5,0,383.5)
  const rnd=stream(387)
  for(let i=0;i<26;i++){
    const theta=2*PI*(i+rnd()*.96)/26,steps=3+Math.floor(6*rnd())
    let r=5.16+.4*rnd(),x=r*sin(theta),z=r*cos(theta)
    for(let j=0;j<steps;j++){
      const step=.29+rnd()*.63,angle=theta+1.37*(rnd()-.5)
      const dx=step*sin(angle),dz=step*cos(angle)
      const w=(1-j/steps)*(.033+.096*rnd())
      b.block('plaster',0x735a4c,x+dx/2,.004,z+dz/2,w,.007,step+.06,0,0,angle)
      if(rnd()>.22)b.rock('plaster',rnd()>.5?0xaf9178:0x8c786a,
        x,(rnd()-.5)*.021,z,.1+rnd()*.22,.032+rnd()*.054,.12+rnd()*.26,0,0,angle)
      x+=dx;z+=dz;r+=step
      if(r>9.8)break
    }
  }
  for(let i=0;i<11;i++){
    const a=i*2*PI/11
    b.panel('mineralWash',0x172b61,4.25*sin(a),.016,4.25*cos(a),4.8,4.6,1,0,-half)
  }
}

function hangingRoots(b,rnd,x,h){
  // The top and foot of the buttress overlap, with the roots attached
  // to the leading edge of the upper stone.
  b.rock('basalt',0xb8b9cd,x+.34,h*.44,-.69,1.82,h*1.45,2.25)
  b.rock('basalt',0x98a389,x+.34,h-.21,-.69,1.48,1.62,2.33,.17)
  for(let i=0;i<5;i++){
    const len=Math.floor(3+rnd()*7)
    let u=x+rnd()*.69,v=h
    for(let j=0;j<len;j++){
      const a=(rnd()-.5)*.65,w=.094+rnd()*.098
      b.block('wood',0x534425,u,v,.357,.027,.25,.025,a)
      b.foliage('plaster',rnd()>.64?0xb99a4e:0x91ae56,u+(i%2?-.072:.072),v,.381,w,.306,.049,(i%2?-1:1)*.59)
      u+=sin(a)*.11;v-=.198
    }
  }
}

const cliffs=[]
// Only a complete impact site gets the surrounding landscape. No ore
// count is tested here, so gathering the last stone keeps the shoreline.
export function hasImpact(objects){
  let pieces=0
  for(const o of objects){
    if(o.shape!==184||o.actor||o.z||o.frame<0||o.frame>3)continue
    if(o.x===2719+(o.frame&1)*4&&o.y===383+(o.frame>>1)*4)pieces|=1<<o.frame
  }
  return pieces===15
}
export function impactBasin(b,objects,lights){
  if(!hasImpact(objects))return
  const rnd=stream(725)
  for(const [i,[x,z,a,span]] of shelves.entries()){
    b.origin(x,0,z,a)
    const g=cliffs[i]??=shelf(span,i)
    b.primitive(g)('basalt',0xffffff,0,0,0,1,1,1)
    for(let j=.6;j<span-1;j+=1.86+rnd()*1.2){
      b.shade(j,0,0,3.86,2.71)
      if(rnd()>.55)hangingRoots(b,rnd,j,2.41+rnd()*1.1)
    }
  }
  scorchedEarth(b)
  for(const i of [-1,1])for(const j of [-1,1])lights.push([2719.5+2.66*i,1.017,383.5+2.66*j,4.1])
}
