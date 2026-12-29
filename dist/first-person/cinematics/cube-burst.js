// Fragments are local to the generator. The map and shell scale stay intact.
const {PI,sin,cos,sqrt,exp,min,max}=Math, TAU=2*PI
function rng(seed=144){
  return ()=>{seed=1664525*seed+1013904223>>>0;return seed/4294967296}
}

function torus(T,root,r,w,c){
  const mesh=new T.Mesh(new T.TorusGeometry(r,w,5,100),new T.MeshBasicMaterial({color:c,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  mesh.rotation.x=PI/2;root.add(mesh);return mesh
}
function sprites(T,root,n,c,draw){
  const r=rng(8123)
  const particles=Array.from({length:n},()=>[r(),r(),r(),r(),r(),r()])
  const geo=new T.IcosahedronGeometry(1)
  const mesh=new T.InstancedMesh(geo,new T.MeshBasicMaterial({color:c}),n)
  mesh.frustumCulled=false
  root.add(mesh)
  const m=new T.Matrix4()
  return (t)=>{
    particles.forEach((a,i)=>{
      const [x,y,z,w,h=w]=draw(t,...a)
      mesh.setMatrixAt(i,m.makeScale(w,h,w).setPosition(x,y,z))
    })
    mesh.instanceMatrix.needsUpdate=true
  }
}


// Fracture the foremost layer along irregular seams. Each piece has its
// own thick edge, pivot, velocity and spin. The old square never rotates.
function plates(T,root) {
  const r=rng(4521),s=5.88
  const sites=Array.from({length:80},()=>[(2*r()-1)*s,(2*r()-1)*s])
  const alloys=[0x43475d,0x323347,0x80745d,0x464451,0x586a84].map(color=>
    new T.MeshStandardMaterial({color,emissive:0xb4daff,roughness:.51,metalness:.32,flatShading:true}))
  const chunks=sites.map(([x,y],index)=>{
    let hull=[[-s,-s],[s,-s],[s,s],[-s,s]]
    for(const [a,b] of sites){
      if(a===x&&b===y)continue
      const side=([u,v])=>(a-x)*(u-(x+a)/2)+(b-y)*(v-(y+b)/2)
      const next=[]
      for(let i=0;i<hull.length;i++){
        const p=hull[i],q=hull[(i+1)%hull.length],l=side(p),k=side(q)
        if(l<=0)next.push(p)
        if((l<=0)!==(k<=0))next.push(p.map((u,j)=>u+(q[j]-u)*l/(l-k)))
      }
      hull=next
    }
    const front=hull.map(([u,v])=>[u-x,v-y,.08])
    const back=front.map(([u,v])=>[u*.72,v*.72,-.12-r()*.25])
    const vertices=[]
    for(let i=0;i<hull.length;i++){
      const j=(i+1)%hull.length
      vertices.push(0,0,.08,...front[i],...front[j],0,0,-.29,...back[j],...back[i],
        ...front[i],...back[i],...front[j],...back[i],...back[j],...front[j])
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.computeVertexNormals()
    const m=new T.Mesh(g,alloys[index%alloys.length])
    root.add(m)
    const speed=.68+r()*.98
    return {m,x,y:y+s,vx:x*speed+r()*3-1.5,vy:3.8+y*.73+r()*4.2,vz:1.3+r()*5.3,
      sx:r()*15-7.5,sy:r()*18-9,sz:r()*9-4.5,life:.49+r()*.61}
  })
  const ss=T.MathUtils.smoothstep
  return t=>{
    for(const mat of alloys)mat.emissiveIntensity=1.45*exp(-t*t/.0062)
    for(const {m,x,y,vx,vy,vz,sx,sy,sz,life} of chunks){
      const h=y+t*(vy-9.81*t)
      m.visible=t>=0&&t<life&&h>0
      if(!m.visible)continue
      m.position.set(x+vx*t,h,s+vz*t)
      m.rotation.set(sx*t,sy*t,sz*t)
      m.scale.setScalar((.98-.39*ss(t,0,.23))*(1-ss(t,.21,life))*ss(h,0,.76))
    }
  }
}

function makeBurst(T,root) {
  const r=rng(773),H=11.76,ss=T.MathUtils.smoothstep
  const fracture=plates(T,root)
  const ring=torus(T,root,1,.006,0xbdf4ff)
  const splinters=[]
  const shapeGeo=new T.DodecahedronGeometry(1)
  const mats=[0x242335,0x393043,0x62536c,0x44353c,0x9f7344].map(col=>new T.MeshStandardMaterial({color:col,flatShading:true,roughness:.52,metalness:.2}))
  for(let i=0;i<158;i++){
    const a=r()*TAU,d=1+r()*5,w=.06+r()**2*.62
    const h=r()*H*.86
    const m=new T.Mesh(shapeGeo,mats[i%5])
    m.scale.set(w*1.66,w*.93,w*.72)
    root.add(m)
    splinters.push({m,a,d,h,w,rise:3.3+r()*7.4,pace:r()*5+.5,delay:r()*.18,spin:r()*5+1})
  }
  const sparks=sprites(T,root,430,new T.Color(3,2.23,1.22),(t,a,b,c,d,e,k)=>{
    const q=t-e*.43,dist=2.8+q*(2.3+8*b)
    const y=1.6+c*4.3+q*(3+d*11)-7.5*q*q
    const w=q>0&&y>.12?.017+.057*k:0
    return [sin(a*TAU)*dist,y,cos(a*TAU)*dist,w,w*(1.5+1.9*d)]
  })
  const ashes=sprites(T,root,285,new T.Color(.59,1.43,2.8),(t,a,b,c,d,e,k)=>{
    const angle=a*TAU+t*.22,h=((t*.155+c)%1+1)%1
    const radius=4+b*6.9
    const w=.018*(.6+k)*(1-ss(t,2.34,3.63))*sin(PI*h)*min(1,max(.12,1+t*.14))
    return [sin(angle)*radius,h*6.1,cos(angle)*radius,w,w*(1.5+d)]
  })
  return q=>{
    fracture(q)
    for(const {m,a,d,h,w,rise,pace,delay,spin} of splinters){
      const dt=q-delay, radius=d+pace*min(dt,(rise+sqrt(rise*rise+39.24*h))/19.62)
      const y=h+rise*dt-9.81*dt*dt
      m.visible=dt>=0&&dt<2.78
      const scale=w*(1-ss(dt,1.59,2.78))
      m.scale.set(scale*1.66,scale*.93,scale*.72)
      m.position.set(sin(a)*radius,max(w*.39,y),cos(a)*radius)
      const age=min(dt,(rise+sqrt(rise*rise+39.24*h))/19.62)
      m.rotation.set(a+age*spin,spin*age,age*4)
    }
    ring.visible=q>=0&&q<1
    ring.scale.setScalar(3+max(0,q)*19)
    ring.position.y=.23;ring.material.opacity=1.58*(1-ss(q,.02,.71))
    sparks(q);ashes(q)
  }
}

// One reusable particle pool per scene. Draw it only on the live
// frame that needs it. Normal gameplay, skips and aborted shots retain
// the native model and lights.
const pools=new WeakMap()
function pool(T,materials) {
  const group=new T.Group()
  group.name='Cube shatter'
  group.position.set(1767.5,0,2775.5)
  const explode=makeBurst(T,group)
  const glow=new T.Sprite(new T.SpriteMaterial({map:materials().aura.map,color:0xc7e5ff,
    blending:T.AdditiveBlending,depthWrite:false,transparent:true}))
  glow.position.set(0,5.25,7.25)
  group.add(glow)
  return {group,update(q,scene){
    explode(q+.03)
    const flash=exp(-((q-.02)**2)/.086)
    const tail=1-T.MathUtils.smoothstep(q,.08,2.8)
    glow.scale.setScalar(14+7*flash)
    glow.material.opacity=.06*tail+1.22*flash
    // Keep the renderer's fixed light count so the flash does not trigger
    // a new lighting shader on every visible material. The lantern is first.
    const lamps=scene.children.filter(o=>o.isPointLight && o.visible).slice(1)
      .sort((a,b)=>a.intensity-b.intensity).slice(0,2)
    const old=lamps.map(o=>[o,o.position.clone(),o.color.clone(),o.intensity,o.distance,o.decay])
    const flashLight=(o,x,y,z,color,power,distance)=>{
      if(!o)return
      o.position.set(x,y,z)
      o.color.setHex(color)
      o.intensity=power
      o.distance=distance
      o.decay=1.65
    }
    flashLight(lamps[0],1767.5,6,2776.5,0xffdfaf,1493*flash+173*tail,27)
    flashLight(lamps[1],1767,2,2783.9,0x7bd2fa,536*flash+58*tail,14)
    return ()=>{
      for(const [o,pos,col,power,range,decay] of old){
        o.position.copy(pos)
        o.color.copy(col)
        o.intensity=power
        o.distance=range
        o.decay=decay
      }
    }
  }}
}

export function liveBurst(body,stage,q) {
  return (T,scene,materials)=>{
    if(!body || !body.visible || body.name!=='Cube Generator')throw Error('Missing visible Cube')
    let rig=pools.get(scene)
    if(!rig){
      rig=pool(T,materials)
      pools.set(scene,rig)
    }
    const reset=rig.update(q,scene)
    const visible=body.visible
    scene.add(rig.group)
    // 5 and 6 are the two sinking meshes. 7 is the final foundation.
    if(stage<7)body.visible=false
    return ()=>{
      reset()
      body.visible=visible
      scene.remove(rig.group)
    }
  }
}
