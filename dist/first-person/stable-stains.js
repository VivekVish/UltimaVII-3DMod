import * as T from 'three'

// One shared decal atlas. World dimensions include space for stray drops.
// Each entry is [left, top, width, height, world width, world depth].
const width=2048, height=1024
const victim=[0,0,1024,1024,4.6,4.6]
const stablehand=[1024,0,640,640,3.56,3.56]
const spots=Array.from({length:4},(_,i)=>[1024+i*256,768,256,256,1.74,1.74])
const prints=Array.from({length:6},(_,i)=>[1664+i%2*192,Math.floor(i/2)*256,192,256,.48,.64])
const tau=Math.PI*2

function paint() {
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  const g=canvas.getContext('2d',{willReadFrequently:true})
  let state=867
  function rand() {
    state=(Math.imul(1664525,state)+1013904223)>>>0
    return state/4294967296
  }
  function region([x,y,w,h,sx,sy],draw) {
    g.save()
    g.beginPath()
    g.rect(x+5,y+5,w-10,h-10)
    g.clip()
    g.translate(x+w/2,y+h/2)
    g.scale(w/sx,h/sy)
    draw()
    g.restore()
  }
  function dot(x,z,a,b,angle,amount=1) {
    g.globalAlpha=amount
    g.beginPath()
    g.ellipse(x,z,a,b,angle,0,tau)
    g.fill()
  }
  // Paint fluid depth into the alpha channel. Overlapping lobes merge
  // before shading so the joined pool has no artificial internal rims.
  function pool(x,z,w,d,angle=0) {
    g.save()
    g.translate(x,z)
    g.rotate(angle)
    g.scale(w,d)
    const phase=rand()*tau
    for(let j=0;j<5;j++) {
      g.globalAlpha=[.47,.72,.82,.88,1][j]
      g.beginPath()
      for(let k=0;k<120;k++) {
        const a=k*tau/120
        const r=1.03-.053*j+.106*Math.sin(3*a+phase)+.081*Math.cos(7*a-2*phase)
          +.055*Math.sin(11*a+phase)+.044*Math.cos(19*a+phase)+rand()*.052
        g.lineTo(r*Math.cos(a),r*Math.sin(a))
      }
      g.fill()
    }
    for(let i=0;i<38;i++) {
      const a=rand()*tau, r=.92+rand()*.19, s=.02+rand()**3*.16
      dot(Math.cos(a)*r,Math.sin(a)*r,s,s*.65,a,.42+rand()*.56)
    }
    g.restore()
  }
  function spray(x,z,length,angle,spread,count) {
    for(let i=0;i<count;i++) {
      const a=angle+(rand()-.5)*spread, t=rand()**1.48
      const r=.003+rand()**4*.037*(1-.81*t)
      dot(x+Math.cos(a)*length*t,z+Math.sin(a)*length*t,r*(1+rand()*t*2),r,a,.49+rand()*.51)
    }
  }
  function drag(x,z,dx,dz,w) {
    const a=Math.atan2(dz,dx), len=Math.hypot(dx,dz)
    g.save()
    g.translate(x,z)
    g.rotate(a)
    for(let i=0;i<42;i++) {
      const y=(rand()-.5)*w, l=len*(.36+rand()*.73), start=rand()*.21
      g.globalAlpha=.17+rand()*.56
      g.lineWidth=.002+rand()**3*w*.18
      g.beginPath()
      g.moveTo(start*l,y)
      g.quadraticCurveTo(l*.47,y*.88+.06*w,l,y*.58+w*(rand()-.5)*.11)
      g.stroke()
    }
    g.restore()
    spray(x,z,len*1.54,a,.51,45)
  }
  function straw(count,radius) {
    g.save()
    for(let i=0;i<count;i++) {
      const a=rand()*tau, r=Math.sqrt(rand())*radius, t=rand()*tau
      const x=r*Math.cos(a), z=r*Math.sin(a), len=.022+rand()**2*.16
      g.globalAlpha=.41+.53*rand()
      g.strokeStyle=rand()<.6?'#ae6b30':'#eab45e'
      g.lineWidth=.003+rand()*.007
      g.beginPath()
      g.moveTo(x,z)
      g.lineTo(x+Math.cos(t)*len,z+Math.sin(t)*len)
      g.stroke()
    }
    g.restore()
  }
  region(victim,()=>{
    spray(0,0,2.11,0,tau,570)
    drag(.39,-.34,.6,-1.44,.24)
    drag(-.3,.21,-.79,1.38,.27)
    drag(.16,.03,1.45,.15,.36)
    pool(-.08,-.19,.81,.83,.23)
    pool(.12,.37,.69,.46,-.32)
    pool(-.09,-.78,.39,.36)
    for(const s of [-1,1]) {
      drag(s*.36,-.35,s*.67,-.68,.17)
      drag(s*.28,.36,s*.74,.83,.14)
      pool(s*.53,-.54,.47,.23,-s*.71)
      pool(s*.45,.51,.42,.29,s*.96)
      spray(s*.49,-.48,1.39,s>0?-.94:-2.53,1.03,168)
      spray(s*.38,.5,1.42,s>0?.67:2.27,.92,137)
      pool(s*1.06,-1.01,.109,.071,s*.55)
      pool(s*.94,1.06,.132,.075,s*.7)
    }
    straw(168,1.86)
  })
  region(stablehand,()=>{
    // Center this patch slightly south of the hips so it ends at the wall.
    g.translate(0,-.31)
    spray(0,-.37,1.61,1.57,3.57,412)
    pool(-.14,-.35,.87,.56,-.15)
    pool(.21,.05,.61,.47,.38)
    drag(.19,-.06,.81,.78,.21)
    drag(-.24,.06,-.05,1.09,.12)
    for(const s of [-1,1]) {
      pool(s*.73,-.55,.36,.22)
      spray(s*.66,-.44,.88,1.57,3.81,124)
    }
    straw(52,1.31)
  })
  spots.forEach((cell,i)=>region(cell,()=>{
    const w=[.28,.215,.127,.178][i], d=[.2,.173,.093,.118][i]
    spray(0,0,.76,0,tau,110)
    if(i!==2) drag(0,0,.62,.029,d*.9)
    pool(0,0,w,d,.25)
    pool(-w*.91,-d*.61,w*.44,d*.66)
    spray(w,0,.48,.13,1.28,43)
    if(i===2) spray(0,.11,.51,1.71,1.85,75)
  }))

  // Left sole in local north, mirrored at placement for a right step.
  // The raised instep leaves a break between heel and ball.
  prints.forEach(cell=>region(cell,()=>{
    dot(-.006,.147,.074,.087,-.14,.98)
    dot(-.064,.047,.03,.098,-.093,.72)
    dot(-.007,-.079,.109,.077,.23,.98)
    dot(-.065,-.021,.041,.06,.04,.84)
    for(const [x,y,r] of [[.069,-.201,.041],[.001,-.202,.027],[-.048,-.186,.022],
                         [-.087,-.168,.018],[-.115,-.14,.014]]) {
      dot(x,y+rand()*.006,r*.9,r*1.16,.19,.96)
    }
    spray(-.04,.15,.129,1.5,3.9,19)
    spray(.027,-.18,.122,-1.57,3.42,16)
    g.save()
    g.globalCompositeOperation='destination-out'
    for(let i=0;i<380;i++) {
      dot(rand()*.24-.12,rand()*.47-.236,.001+rand()**3*.008,.001+rand()**3*.012,.32,.21+rand()*.72)
    }
    g.restore()
  }))

  const rgba=g.getImageData(0,0,width,height).data
  const relief=new Uint8Array(width*height*2)
  for(let p=0;p<relief.length;p+=2) relief[p+1]=233
  for(let i=0;i<rgba.length;i+=4) {
    const depth=rgba[i+3]/255
    if(!depth) continue
    const k=i>>1
    if(rgba[i+1]>30) continue // straw
    const x=(i>>2)%width, y=Math.floor((i>>2)/width)
    const print=x>=1664 && y<768
    const n=rand(), grit=rand()
    const wet=print?.19:Math.min(1,Math.max(0,(depth-.73)*4.2))
    const tone=.85+.18*n+.13*grit
    rgba[i]=(110-31*wet)*tone
    rgba[i+1]=(21-15*wet)*tone
    rgba[i+2]=(12-3*wet)*tone
    rgba[i+3]*=print?.87+.28*grit:.81+.17*wet+.07*n
    relief[k]=depth*(112+grit*(48-41*wet))
    relief[k+1]=186-101*wet+33*n
  }
  function texture(data,format,space) {
    const map=new T.DataTexture(data,width,height,format)
    map.colorSpace=space
    map.generateMipmaps=true
    map.minFilter=T.LinearMipmapLinearFilter
    map.magFilter=T.LinearFilter
    map.anisotropy=8
    map.needsUpdate=true
    return map
  }
  const finish=texture(relief,T.RGFormat,T.NoColorSpace)
  return new T.MeshStandardMaterial({
    map:texture(new Uint8Array(rgba.buffer),T.RGBAFormat,T.SRGBColorSpace),
    roughnessMap:finish,bumpMap:finish,bumpScale:.003,envMapIntensity:.33,
    transparent:true,depthWrite:false,alphaTest:.024,polygonOffset:true,polygonOffsetUnits:-1
  })
}

let material
let boards

// Local paint coordinates in metres, origin at the base of the wall.
// Use a single canvas so the shadow and the runs down the grain stay in
// register across the projecting post, lower rail and stone footing.
function wallPaint() {
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=768
  const g=canvas.getContext('2d')
  g.translate(512,768)
  g.scale(320,-320)
  let seed=41426
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function shadow(x,y,r,s,angle=0) {
    g.save()
    g.translate(x,y);g.rotate(angle);g.scale(r,s)
    const grad=g.createRadialGradient(0,0,.12,0,0,1)
    grad.addColorStop(0,'#090506e5')
    grad.addColorStop(.5,'#0d06088f')
    grad.addColorStop(1,'#10070a00')
    g.fillStyle=grad;g.fillRect(-1,-1,2,2)
    g.restore()
  }
  shadow(.13,1.04,.63,1.11,.31)
  shadow(-.218,1.793,.42,.43)
  shadow(.59,1.415,.75,.216,.15)
  shadow(-.68,1.476,.665,.21,-.22)
  shadow(.26,.82,.54,.51)
  shadow(.923,1.57,.37,.145,.57)
  shadow(-.91,1.62,.34,.158,-.72)
  function spot(x,y,r,stretch,angle) {
    g.beginPath()
    g.ellipse(x,y,r*stretch,r,angle,0,tau)
    g.fill()
  }
  for(let i=0;i<1380;i++){
    const a=random()*tau,dist=random()**1.84
    const x=.036+dist*1.51*Math.cos(a),y=1.07+dist*.94*Math.sin(a)+x*.23
    const radius=.002+random()**5*.039*(1.13-dist)
    g.fillStyle=i%3?'#590309':'#360204'
    g.globalAlpha=.41+random()*.55
    spot(x,y,radius,1+random()*2.6,a)
    if(i%10===0&&radius>.006) {
      const len=random()**2*(1.27-dist)
      const width=Math.min(.019,radius*.67)
      g.lineWidth=width
      g.strokeStyle=g.fillStyle
      g.beginPath();g.moveTo(x,y)
      const dx=random()*.03-.015
      g.lineTo(x+dx,y-len*.86);g.lineTo(x+dx*.75,y-len);g.stroke()
      spot(x+dx*.75,y-len,width*.64,1.4,1.57)
    }
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return new T.MeshStandardMaterial({map:tex,roughness:.68,transparent:true,depthWrite:false})
}

export function wallStains() {
  boards??=wallPaint()
  const p=[],uv=[],indices=[]
  function panel(x1,y1,x2,y2,z) {
    const n=p.length/3
    for(const [x,y] of [[x1,y1],[x2,y1],[x2,y2],[x1,y2]]) {
      p.push(x,y,z-1.2)
      uv.push(x/3.2+.5,y/2.4)
    }
    indices.push(n,n+1,n+2,n,n+2,n+3)
  }
  panel(-1.5,0,-.5,.43,.532)
  panel(-1.5,.43,-.5,2.24,.508)
  panel(-.5,0,1.6,.33,.479)
  panel(-.5,.33,1.6,.465,.484)
  panel(-.5,.465,1.6,2.26,.399)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,boards)
  mesh.receiveShadow=true
  return mesh
}

export function stableStains(objects,figures) {
  const group=new T.Group()
  const positions=[],uv=[],indices=[]
  function place([u,v,w,h,sx,sy],x,y,z,angle=0,side=1,scale=1) {
    const start=positions.length/3, c=Math.cos(angle)*scale, s=Math.sin(angle)*scale
    for(const [i,j] of [[0,0],[0,1],[1,1],[1,0]]) {
      const dx=(i-.5)*sx,dz=(j-.5)*sy
      positions.push(x+c*dx-s*dz,y+.003,z+s*dx+c*dz)
      uv.push((u+(side===1?i:1-i)*w)/width,(v+j*h)/height)
    }
    indices.push(start,start+1,start+2,start,start+2,start+3)
  }
  for(const o of figures) {
    if(o.shape===867) place(victim,o.x-2,o.z*.5,o.y-2)
    if(o.shape===414 && o.frame===26) place(stablehand,o.x-1,o.z*.5,o.y-.49)
  }
  for(const {shape,frame:f,x,y,z} of objects) {
    if(shape!==912) continue
    const n=Math.sin(x*527+y*367)
    // Two original marks coincide with lights. Keep them within the
    // same map tiles but clear of the feet of the brass candlesticks.
    if(f<4) {
      const byLight=x===1066 && y===2199
      place(spots[f],x+(byLight?.36:0),z*.5,y,n*3.1,1,.97+.2*n)
    } else if(f>=24 && f<32) {
      const side=f%2===0?1:-1
      const heading=Math.floor((f-24)/2)*Math.PI/2
      const turn=f<26 && y>=2185?.35:f===26 && y===2178?-.49:0
      const byLight=x===1072 && y===2194
      place(prints[(x*13+y*7)%6],x-(byLight?.36:0),z*.5,y+(byLight?.19:0),
        heading+turn-.12*side+.061*n,side,.97+.04*n)
    }
  }
  if(indices.length) {
    material??=paint()
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const decals=new T.Mesh(geometry,material)
    decals.receiveShadow=true
    decals.renderOrder=-1
    group.add(decals)
  }
  return group
}
