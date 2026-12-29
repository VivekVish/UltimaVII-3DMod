import * as T from 'three'
import {clamp,rise} from './ending-timeline.js'

const tau=Math.PI*2
export function generator(seed) {
  return () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296)
}

// Tileable, multi-scale height field shared by the ashlar, columns and
// polished stone. The same seed keeps the grain fixed during camera moves.
export function mineral(seed) {
  const random=generator(seed), size=512
  const field=new Float32Array(size*size)
  for (let step=128; step>=1; step/=2) {
    const n=size/step
    const lattice=Float32Array.from({length:n*n},()=>random()-.5)
    for (let y=0; y<size; y++) {
      const v=(y%step)/step, row=Math.floor(y/step)*n, next=(row+n)%(n*n)
      for (let x=0; x<size; x++) {
        const u=(x%step)/step, i=Math.floor(x/step), j=(i+1)%n
        const a=lattice[row+i]*(1-u)+lattice[row+j]*u
        const b=lattice[next+i]*(1-u)+lattice[next+j]*u
        field[y*size+x]+=(a*(1-v)+b*v)*(step===1?.64:1)
      }
    }
  }
  const data=new Uint8Array(size*size*4)
  for(let i=0;i<field.length;i++){
    const c=Math.min(255,Math.max(20,175+field[i]*47))
    data[4*i]=data[4*i+1]=data[4*i+2]=c
    data[4*i+3]=255
  }
  const map=new T.DataTexture(data,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  map.anisotropy=4
  return map
}

export function mesh(parent,geometry,material,x=0,y=0,z=0) {
  const object=new T.Mesh(geometry,material)
  object.position.set(x,y,z)
  parent.add(object)
  return object
}

function dressedBlock() {
  const g=new T.BoxGeometry(1,1,1,5,5,5)
  const {position:p,normal}=g.attributes
  const v=new T.Vector3(), q=new T.Vector3()
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i)
    for(const axis of ['x','y','z']) {
      if(Math.abs(v[axis])>.25&&Math.abs(v[axis])<.49) v[axis]=.478*Math.sign(v[axis])
    }
    q.copy(v).clampScalar(-.479,.479)
    v.sub(q).normalize()
    normal.setXYZ(i,v.x,v.y,v.z)
    q.addScaledVector(v,.021)
    p.setXYZ(i,q.x,q.y,q.z)
  }
  return g
}

function overlayTexture(draw) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  draw(canvas.getContext('2d'))
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return map
}

function inlay(ctx){
  ctx.translate(512,512)
  ctx.strokeStyle=ctx.fillStyle='#ffce75'
  const ring=(r,w)=>{
    ctx.beginPath()
    ctx.arc(0,0,r,0,tau)
    ctx.lineWidth=w
    ctx.stroke()
  }
  for(const r of [485,472,433,424,352,346,131,120]) ring(r,r===472?7:3)
  for(let i=0;i<96;i++){
    ctx.rotate(tau/96)
    ctx.fillRect(-1,441,2,i%4===0?23:10)
    if(i%4===0){
      ctx.beginPath()
      ctx.moveTo(-12,399);ctx.lineTo(0,363);ctx.lineTo(12,399);ctx.lineTo(0,416)
      ctx.closePath();ctx.stroke()
    }
  }
  for(let i=0;i<3;i++){
    ctx.rotate(tau/3)
    ctx.beginPath()
    ctx.moveTo(0,-336);ctx.lineTo(285,166);ctx.lineTo(-285,166)
    ctx.closePath();ctx.lineWidth=6;ctx.stroke()
    ctx.fillRect(-3,-332,6,210)
    ring(44,3)
  }
}

function runner(ctx){
  ctx.fillStyle='#8d1e24'
  ctx.fillRect(0,0,1024,1024)
  for(let i=0;i<1024;i+=16)for(let j=0;j<1024;j+=16){
    ctx.fillStyle=((i+j)/16)%2?'#80171d':'#931f22'
    ctx.fillRect(i,j,15,15)
  }
  for(let k=0;k<2;k++){
    ctx.fillStyle=ctx.strokeStyle='#cf9248'
    for (const x of [18,27,91,96]) ctx.fillRect(x,0,4,1024)
    for(let i=0;i<16;i++){
      ctx.beginPath()
      ctx.moveTo(61,64*i);ctx.lineTo(81,64*i+32);ctx.lineTo(61,64*i+64);ctx.lineTo(41,64*i+32)
      ctx.closePath();ctx.lineWidth=5;ctx.stroke()
      ctx.fillRect(56,64*i+27,10,10)
    }
    ctx.translate(1024,0);ctx.scale(-1,1)
  }
}

// Both the cast glow and the yellow core are view-facing, but the
// wrought-iron basket and its socket are solid geometry.
function glowTexture(){
  return overlayTexture(ctx=>{
    const g=ctx.createRadialGradient(512,512,0,512,512,512)
    for(const [x,a] of [[0,1],[.07,.88],[.17,.36],[.46,.085],[1,0]])g.addColorStop(x,'rgba(255,255,255,'+a+')')
    ctx.fillStyle=g;ctx.fillRect(0,0,1024,1024)
  })
}
export function halo(scene,map,color,scale,x,y,z) {
  const sprite=new T.Sprite(new T.SpriteMaterial({map,color,blending:T.AdditiveBlending,
    transparent:true,depthWrite:false,toneMapped:false}))
  sprite.position.set(x,y,z)
  sprite.scale.setScalar(scale)
  scene.add(sprite)
  return sprite
}

function particleField(scene,random){
  const vertices=[],colors=[]
  for(let i=0;i<1700;i++){
    // Keep the torchlit dust in the side aisles, clear of the face of
    // the Gate even at the widest point of the lateral drift.
    const x=17*(random()-.5),y=random()*12,z=28*random()
    const bright=random()**2
    if(Math.abs(x)<3.5)continue
    vertices.push(x,y,z)
    colors.push(bright,.58*bright,.22*bright)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const mat=new T.ShaderMaterial({
    vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{time:{value:0},height:{value:1}},
    vertexShader:`uniform float time,height; varying vec3 dust;
      void main(){
        vec3 p=position;
        p.y=mod(p.y+time*(.055+.11*color.r),12.);
        p.x+=sin(p.y*.83+time*.41)*.32;
        vec4 v=modelViewMatrix*vec4(p,1.);
        dust=color*(.48+.38*sin(time*.85+p.z*67.))*smoothstep(1.,5.,-v.z);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(.022*height/(-v.z),1.,14.);
      }`,
    fragmentShader:`varying vec3 dust;
      void main(){gl_FragColor=vec4(dust,.65*max(0.,1.-length(gl_PointCoord-.5)*2.));}`
  })
  scene.add(new T.Points(g,mat))
  return (t,h)=>{mat.uniforms.time.value=t;mat.uniforms.height.value=h}
}

export function buildHall(scene,film,height) {
  const random=generator(818), map=mineral(49), flare=glowTexture()
  const stone=new T.MeshStandardMaterial({map,color:0x918678,bumpMap:map,bumpScale:.26,roughness:.81})
  const trim=new T.MeshStandardMaterial({map,color:0xc5b296,bumpMap:map,bumpScale:.17,roughness:.64})
  const bronze=new T.MeshStandardMaterial({map,color:0xeab35d,metalness:.58,roughness:.42})
  const iron=new T.MeshStandardMaterial({color:0x2e2829,roughness:.51,metalness:.39})
  const black=new T.MeshStandardMaterial({map,color:0x201c2a,roughness:.65})
  const block=dressedBlock(), dummy=new T.Object3D()
  const stones=[]
  function brick(x,y,z,w,h,d,light=1,rotation=0){
    dummy.position.set(x,y,z)
    dummy.scale.set(w,h,d)
    dummy.rotation.set(0,0,rotation)
    dummy.updateMatrix()
    stones.push([dummy.matrix.clone(),new T.Color().setScalar(light*(.65+random()*.45))])
  }
  for(let row=0;row<22;row++){
    for(let i=-8;i<8;i++){
      const x=1.55*(i+row%2*.5)
      brick(x,.35+row*.7,-2.06+random()*.034,1.546,.696,.8)
    }
  }
  for(let row=0;row<22;row++){
    for(let i=-6;i<=6;i++){
      const z=-1+row*1.68
      brick(i*1.73,-.182,z,1.724,.36,1.672,.67)
    }
  }
  // The arch and colonnade remain in place for the reverse dolly after
  // the shatter. Recessed side walls keep the aisles in deep shadow.
  for(const side of [-1,1]){
    mesh(scene,new T.BoxGeometry(1,16,37),black,9.7*side,7.99,15)
    for(let i=0;i<10;i++)brick(4.05*side,.34+i*.68,-1.19,.91,.676,.98,1.45)
    mesh(scene,new T.BoxGeometry(.17,6.8,.26),bronze,3.59*side,3.4,-.73)
  }
  for(let i=0;i<31;i++){
    const a=Math.PI*(i+.5)/31
    brick(4.05*Math.cos(a),6.8+4.05*Math.sin(a),-1.18,
      i===15?1.24:.94,.426,.99,i===15?2.2:1.55,a)
  }
  mesh(scene,new T.TorusGeometry(3.59,.085,10,96,Math.PI),bronze,0,6.8,-.73)
  const masonry=new T.InstancedMesh(block,stone,stones.length)
  stones.forEach(([matrix,color],i)=>{masonry.setMatrixAt(i,matrix);masonry.setColorAt(i,color)})
  scene.add(masonry)
  mesh(scene,new T.BoxGeometry(22,.1,38),black,0,-.13,15)
  mesh(scene,new T.BoxGeometry(22,1,38),black,0,13,15)
  const seal=mesh(scene,new T.PlaneGeometry(8.2,8.2),new T.MeshStandardMaterial({
    map:overlayTexture(inlay),transparent:true,metalness:.5,roughness:.35,depthWrite:false}),0,.011,.83)
  seal.rotation.x=-Math.PI/2
  const cloth=overlayTexture(runner)
  cloth.wrapT=T.RepeatWrapping
  cloth.repeat.set(1,7)
  const carpet=mesh(scene,new T.PlaneGeometry(4.4,30),new T.MeshStandardMaterial({
    map:cloth,roughness:.95,bumpMap:map,bumpScale:.11}),0,.013,19.65)
  carpet.rotation.x=-Math.PI/2
  const sockets=[]
  const cylinder=(parent,mat,top,bottom,h,x,y,z)=>mesh(parent,new T.CylinderGeometry(top,bottom,h,28),mat,x,y,z)
  for(let i=0;i<6;i++)for(const side of [-1,1]){
    const z=2+i*5, x=side*6
    const column=new T.Group()
    column.position.set(x,0,z)
    scene.add(column)
    mesh(column,block,stone,0,.19,0).scale.set(1.86,.38,1.86)
    cylinder(column,trim,.55,.66,9.8,0,5.49,0)
    for(const [y,r,h,m] of [[.46,.88,.16,trim],[.62,.77,.20,stone],[.77,.70,.12,bronze],
      [.92,.69,.15,trim],[1.11,.67,.07,bronze],[5.46,.644,.18,iron],[8.98,.61,.11,bronze],
      [9.35,.68,.44,stone],[9.72,.88,.3,trim],[10,1.06,.21,bronze]]) {
      cylinder(column,m,r,r,h,0,y,0)
    }
    mesh(column,block,stone,0,11.26,0).scale.set(2.18,2.3,2.18)
    for(let j=0;j<16;j++){
      const a=j*tau/16
      cylinder(column,stone,.042,.069,7.86,.588*Math.sin(a),5.07,.588*Math.cos(a))
    }
    const sx=x-side*.9, sz=z+.39
    mesh(scene,block,iron,x-side*.61,5.06,sz).scale.set(.84,.16,.18)
    cylinder(scene,iron,.26,.10,.48,sx,5.26,sz)
    cylinder(scene,bronze,.285,.285,.065,sx,5.47,sz)
    for(let j=0;j<6;j++){
      const a=j*tau/6
      cylinder(scene,bronze,.012,.032,.43,sx+.225*Math.sin(a),5.55,sz+.225*Math.cos(a))
    }
    const core=halo(scene,flare,0xffc14b,1,sx,5.8,sz)
    const flame=halo(scene,flare,0xffecd2,1,sx,5.72,sz+.04)
    const aura=halo(scene,flare,0xff7019,3.5,sx,5.85,sz)
    let light
    if(i<4){
      light=new T.PointLight(0xff983e,27,10,1.65)
      light.position.set(sx-side*.32,5.92,sz)
      scene.add(light)
    }
    sockets.push({light,core,flame,aura,sx})
  }
  // Sample the changing torch pixels from the loop in the empty hall.
  const flickers=film.frames.map((frame,i)=>{
    const pal=film.palettes[i]
    let value=0
    for (let j=0;j<film.width*85;j++) value+=Math.max(0,pal[3*frame[j]]-104)
    return value
  })
  const mean=flickers.reduce((a,b)=>a+b,0)/flickers.length||1
  const dust=particleField(scene,random)
  const ambient=new T.HemisphereLight(0xabbeff,0x88604f,.66)
  const moon=new T.DirectionalLight(0x9aacff,1.35)
  moon.position.set(3,8,-4)
  const pool=new T.PointLight(0x9d8bff,44,14,1.5)
  pool.position.set(0,3.8,.76)
  const fill=new T.PointLight(0xffd1a1,23,16,1.42)
  fill.position.set(-2,8,6)
  scene.add(ambient,moon,pool,fill)
  return ({t,sinceHit,victory},blast)=>{
    dust(t,height)
    const cold=victory?rise(1,6,sinceHit):rise(2,13,t)
    ambient.intensity=.42-.21*cold
    pool.color.set(victory?0x8274ff:0xff231a)
    pool.intensity=32+blast*510-cold*21
    fill.intensity=19+blast*68-cold*10
    moon.intensity=1.22-.73*cold
    sockets.forEach(({light,core,flame,aura,sx},i)=>{
      const k=Math.floor(t*film.fps+i)%flickers.length
      const f=1+.082*Math.sin(t*17+i)+.065*Math.sin(t*7.7+2*i)+.12*clamp(flickers[k]/mean)
      core.scale.set(.99,1.83*f,1)
      flame.scale.set(.60,.93*f,1)
      core.position.x=sx+.034*Math.sin(t*9+i)
      aura.material.opacity=.48*f
      if(light)light.intensity=31*f
    })
  }
}
