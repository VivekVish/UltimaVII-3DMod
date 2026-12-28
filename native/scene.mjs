// The scene remains a Three.js hierarchy. This adapter resolves its camera,
// materials, deformed meshes and draw ranges without creating a GL context.
// The native device owns all GPU resources and performs the actual drawing.
import * as T from 'three'
import {createCanvas} from '@napi-rs/canvas'
import {effectMesh} from './scene-effects.mjs'

const stride=12, instanceStride=20, drawStride=24
const identity=new T.Matrix4()
const zeroToOne=new T.Matrix4().set(1,0,0,0, 0,1,0,0, 0,0,.5,.5, 0,0,0,1)
const white=new T.Color(1,1,1)
const encode=Uint8Array.from({length:256},(_,i)=>Math.round(255*new T.Color(i/255,0,0).convertLinearToSRGB().r))
const version=a=>a?.isInterleavedBufferAttribute?a.data.version:a?.version??0
const terrain=new Map(Object.entries({
  cobbles:3.8,floor:2.8,planks:3.3,rock:3,grass:5,scrub:3.1,dirt:4.7,sand:3,
  water:9,marsh:6,void:5,rug:2.6,ford:4.7
}))

// The first snapshot constructs and draws its ground in one synchronous
// call. Start decoding the shared albedos alongside the actor models, so
// the first frame has cobbles, turf and timber even on a cold start.
const substrate=['street','paving','planks','rock','grass','scrub','earth']
if(typeof document!=='undefined'){
  const {texture}=await import('../dist/first-person/wild-textures.js')
  for(const id of substrate)texture(id+'-color',true)
}
const soil=new T.Color(.25,.21,.17),meadow=new T.Color(.17,.26,.065)

// A cache entry outlives a brief turn of the camera, but does not retain
// the entire scene when changing towns. Recycled IDs stay small enough
// to represent exactly in the packed draw list.
function cache(release) {
  let next=1, bytes=0
  const keys=new WeakMap(), live=new Set(), recycled=[]
  function get(key,frame) {
    let slot=keys.get(key)
    if(!slot?.id){
      slot={id:recycled.pop()??next++,bytes:0}
      live.add(slot)
      keys.set(key,slot)
    }
    slot.frame=frame
    return slot
  }
  function uploaded(slot,size) {
    bytes+=size-slot.bytes
    slot.bytes=size
  }
  function sweep(frame) {
    const grace=bytes>384*1024*1024?1:75
    for(const slot of live)if(slot.frame<frame-grace){
      release(slot.id)
      recycled.push(slot.id)
      bytes-=slot.bytes
      slot.id=0
      live.delete(slot)
    }
  }
  return {get,uploaded,sweep}
}

function readPixels(texture,w,h) {
  const source=texture.image.nativeImage??texture.image
  if(texture.isDataTexture&&source.data?.BYTES_PER_ELEMENT===1&&source.data.length===w*h*4){
    const data=new Uint8Array(source.data)
    // Linear (non-colour) data needs conversion when supplied as a colour
    // map to the native sRGB view.
    if(texture.colorSpace!==T.SRGBColorSpace){
      for(let i=0;i<data.length;i++)if((i&3)!==3)data[i]=encode[data[i]]
    }
    return data
  }
  if(texture.isDataTexture)return null
  const canvas=createCanvas(w,h),ctx=canvas.getContext('2d')
  if(texture.flipY){ctx.translate(0,h);ctx.scale(1,-1)}
  ctx.drawImage(source,0,0,w,h)
  const pixels=ctx.getImageData(0,0,w,h).data
  return new Uint8Array(pixels.buffer,pixels.byteOffset,pixels.byteLength)
}

function textureId(gpu,cache,frame,material) {
  const map=material.map, alpha=material.alphaMap
  if(!map?.image?.width||map.isRenderTargetTexture||map.isCompressedTexture)return 0
  const slot=cache.get(alpha??map,frame)
  if(slot.bytes&&slot.mapId===map.id&&slot.version===map.version&&slot.alpha===alpha?.version)return slot.id
  const {width,height}=map.image
  const scale=map.isDataTexture?1:Math.min(1,1536/Math.max(width,height))
  const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale))
  const pixels=readPixels(map,w,h)
  if(!pixels)return 0
  if(alpha?.image?.width){
    const coverage=readPixels(alpha,w,h)
    if(coverage)for(let i=3;i<pixels.length;i+=4)pixels[i]=Math.round(pixels[i]*coverage[i-2]/255)
  }
  gpu.texture(slot.id,w,h,pixels)
  cache.uploaded(slot,pixels.byteLength)
  slot.mapId=map.id
  slot.version=map.version
  slot.alpha=alpha?.version
  return slot.id
}

function packGeometry(g,colors) {
  const {position:p,normal:n,uv,color:c}=g.attributes
  const data=new Float32Array(p.count*stride)
  for(let i=0,j=0;i<p.count;i++,j+=stride){
    data[j]=p.getX(i);data[j+1]=p.getY(i);data[j+2]=p.getZ(i)
    if(n){
      data[j+3]=n.getX(i);data[j+4]=n.getY(i);data[j+5]=n.getZ(i)
    }else data[j+4]=1
    if(uv){data[j+6]=uv.getX(i);data[j+7]=uv.getY(i)}
    data[j+8]=colors&&c?c.getX(i):1
    data[j+9]=colors&&c?c.getY(i):1
    data[j+10]=colors&&c?c.getZ(i):1
    data[j+11]=colors&&c?.itemSize===4?c.getW(i):1
  }
  return data
}

// Morph targets are in bind space. Transforming each joint once lets the
// same loop handle the single-weight rigs and the blended human shoulders.
const bone=new T.Matrix4()
function deform(o,slot,gpu) {
  const g=o.geometry,{skinIndex,skinWeight}=g.attributes
  const base=slot.base,out=slot.vertices
  out.set(base)
  for(const [name,offset] of [['position',0],['normal',3]]){
    const targets=g.morphAttributes[name]
    if(!targets)continue
    for(let k=0;k<targets.length;k++){
      const w=o.morphTargetInfluences[k]
      if(!w)continue
      const target=targets[k],relative=g.morphTargetsRelative
      if(gpu.morph&&target.array instanceof Float32Array&&!target.isInterleavedBufferAttribute&&target.itemSize===3){
        gpu.morph(out,base,target.array,(relative?2:0)+(offset?1:0),w)
        continue
      }
      for(let i=0,j=offset;i<target.count;i++,j+=stride){
        out[j]+=w*(target.getX(i)-(relative?0:base[j]))
        out[j+1]+=w*(target.getY(i)-(relative?0:base[j+1]))
        out[j+2]+=w*(target.getZ(i)-(relative?0:base[j+2]))
      }
    }
  }
  if(!o.isSkinnedMesh)return
  const {bones,boneInverses}=o.skeleton
  const matrices=slot.palette??=new Float32Array(bones.length*16)
  for(let i=0;i<bones.length;i++){
    bone.multiplyMatrices(o.bindMatrixInverse,bones[i].matrixWorld)
      .multiply(boneInverses[i]).multiply(o.bindMatrix).toArray(matrices,i*16)
  }
  if(gpu.skin){
    if(!slot.joints||slot.jointSource!==skinIndex||slot.weightSource!==skinWeight||
       slot.jointRevision!==version(skinIndex)||slot.weightRevision!==version(skinWeight)){
      slot.jointSource=skinIndex
      slot.weightSource=skinWeight
      slot.jointRevision=version(skinIndex)
      slot.weightRevision=version(skinWeight)
      slot.joints=new Uint16Array(skinIndex.count*4)
      slot.blend=new Float32Array(skinIndex.count*4)
      for(let i=0;i<skinIndex.count;i++)for(let k=0;k<4;k++){
        slot.joints[4*i+k]=skinIndex.getComponent(i,k)
        slot.blend[4*i+k]=skinWeight.getComponent(i,k)
      }
    }
    return gpu.skin(out,slot.joints,slot.blend,matrices)
  }
  const m=matrices
  for(let i=0,j=0;i<skinIndex.count;i++,j+=stride){
    const x=out[j],y=out[j+1],z=out[j+2],a=out[j+3],b=out[j+4],c=out[j+5]
    let px=0,py=0,pz=0,nx=0,ny=0,nz=0
    for(let k=0;k<4;k++){
      const w=skinWeight.getComponent(i,k)
      if(!w)continue
      const t=16*skinIndex.getComponent(i,k)
      px+=w*(x*m[t]+y*m[t+4]+z*m[t+8]+m[t+12])
      py+=w*(x*m[t+1]+y*m[t+5]+z*m[t+9]+m[t+13])
      pz+=w*(x*m[t+2]+y*m[t+6]+z*m[t+10]+m[t+14])
      nx+=w*(a*m[t]+b*m[t+4]+c*m[t+8])
      ny+=w*(a*m[t+1]+b*m[t+5]+c*m[t+9])
      nz+=w*(a*m[t+2]+b*m[t+6]+c*m[t+10])
    }
    out[j]=px;out[j+1]=py;out[j+2]=pz
    out[j+3]=nx;out[j+4]=ny;out[j+5]=nz
  }
}

function meshId(gpu,cache,frame,o,colors,eye) {
  const g=o.geometry,a=g.attributes
  const dynamic=o.isSkinnedMesh||o.morphTargetInfluences?.length
  const slot=cache.get(dynamic?o:g,frame)
  const revision=version(a.position)+version(a.normal)+version(a.uv)+version(a.color)+version(g.index)
  if(slot.geometry!==g.id||slot.revision!==revision||slot.colors!==colors){
    const vertices=packGeometry(g,colors)
    const indices=g.index?new Uint32Array(g.index.array):new Uint32Array(a.position.count)
    if(!g.index)for(let i=0;i<indices.length;i++)indices[i]=i
    cache.uploaded(slot,vertices.byteLength+indices.byteLength)
    slot.geometry=g.id
    slot.revision=revision
    slot.colors=colors
    if(!dynamic){
      gpu.mesh(slot.id,vertices,indices)
      return slot.id
    }
    slot.indices=indices
    slot.base=vertices
    slot.vertices=new Float32Array(vertices.length)
    slot.last=0
    slot.pose=null
  }
  if(dynamic){
    // Only touching the camera or changing the light doesn't change a
    // model's bind-space vertices. Keep its last GPU buffer in that case.
    const weights=o.morphTargetInfluences
    const e=o.matrixWorld.elements
    const distance2=(e[12]-eye.x)**2+(e[13]-eye.y)**2+(e[14]-eye.z)**2
    // Update distant animation less often. Keep the actual transform and
    // attachments current every frame, as well as all close-up speech.
    if(slot.last&&distance2>121&&frame-slot.last<(distance2>400?4:2))return slot.id
    let changed=!slot.last||weights?.some((w,i)=>slot.weights?.[i]!==w)
    if(o.isSkinnedMesh){
      const bones=o.skeleton.bones
      const pose=slot.pose??=new Float64Array(16*(bones.length+1))
      for(let i=0;i<=bones.length;i++){
        const matrix=(i===bones.length?o.bindMatrixInverse:bones[i].matrixWorld).elements
        for(let k=0;k<16;k++)if(pose[i*16+k]!==matrix[k]){
          changed=true
          pose[i*16+k]=matrix[k]
        }
      }
    }
    if(changed){
      deform(o,slot,gpu)
      gpu.mesh(slot.id,slot.vertices,slot.indices)
      slot.weights=weights?.slice()
      slot.last=frame
    }
  }
  return slot.id
}

const direction=new T.Vector3()
function lighting(scene,camera,projection) {
  const p=new Float32Array(80)
  zeroToOne.clone().multiply(projection).toArray(p)
  camera.position.toArray(p,16)
  const sky=scene.userData.backdrop
  const params=sky?.visible&&sky.children[0]?.material?.uniforms
  p[19]=params?.time?.value??performance.now()*.001
  const haze=scene.fog?.color??(scene.background?.isColor?scene.background:new T.Color(.09,.12,.16))
  haze.toArray(p,20)
  p[23]=scene.fog?.near??camera.far
  ;(params?.sky?.value??haze).toArray(p,24)
  p[27]=scene.fog?.far??camera.far+1
  p[44]=params?.overcast?.value??0
  p[45]=params?.flash?.value??0
  p[46]=params?.day?.value??0
  p[47]=params?1:0
  p[29]=1
  p[35]=1
  white.toArray(p,36)
  white.toArray(p,40)
  let light=48
  scene.traverseVisible(o=>{
    if(o.isDirectionalLight&&o.intensity>=p[31]){
      direction.subVectors(o.position,o.target.position).normalize().toArray(p,28)
      p[31]=o.intensity
      o.color.toArray(p,32)
    }else if(o.isHemisphereLight||o.isAmbientLight){
      p[35]=o.intensity
      o.color.toArray(p,36)
      ;(o.groundColor??o.color).toArray(p,40)
    }else if(o.isPointLight&&o.intensity>0&&light<80){
      direction.setFromMatrixPosition(o.matrixWorld).toArray(p,light)
      p[light+3]=o.distance||18
      o.color.toArray(p,light+4)
      p[light+7]=o.intensity
      light+=8
    }
  })
  return p
}

const unlit=1,blend=2,noWrite=4,noTest=8,add=16,twoSided=32,reverse=64,
  noFog=128,groundUV=256,water=512,leaves=1024
function surfaceFlags(m,o,span,kind) {
  let f=(m.isMeshBasicMaterial?unlit:0)|(m.transparent?blend:0)|
    (m.depthWrite?0:noWrite)|(m.depthTest?0:noTest)|
    (m.blending===T.AdditiveBlending?add:0)|(m.fog?0:noFog)
  if(m.side===T.DoubleSide)f|=twoSided
  else if((m.side===T.BackSide)!==(o.matrixWorld.determinant()<0))f|=reverse
  if(span)f|=groundUV
  if(kind==='water'||kind==='marsh')f|=water
  if(m.alphaMap&&o.isInstancedMesh||o.name==='Meadow grass')f|=leaves
  return f
}

const model=new T.Matrix4(),sphere=new T.Sphere(),batches=new WeakMap()
function visible(s,frustum,camera,shadow) {
  return frustum.intersectsSphere(s)||shadow&&s.center.distanceToSquared(camera.position)<(s.radius+11)**2
}
// Grass, trees and terrain usually have a large, static instance set. Cache
// transformed bounds and native matrix rows once per revision. A camera
// change only needs six scalar plane tests on those bounds.
function staticBatch(o) {
  const g=o.geometry,scales=g.attributes.sprigScale
  let b=batches.get(o)
  const revision=o.instanceMatrix.version+(o.instanceColor?.version??0)+version(scales)+version(g.attributes.position)
  if(b&&b.geometry===g&&b.count===o.count&&b.revision===revision&&b.color===o.instanceColor&&
    b.matrix===o.instanceMatrix&&b.world.equals(o.matrixWorld))return b
  if(!g.boundingSphere)g.computeBoundingSphere()
  const same=o.matrixWorld.equals(identity)
  const rows=new Float32Array(o.count*20),bounds=new Float32Array(o.count*4)
  const colors=o.instanceColor?.array
  let n=0
  for(let i=0;i<o.count;i++){
    const scale=scales?scales.getY(i):1
    if(!scale)continue
    model.fromArray(o.instanceMatrix.array,i*16)
    if(!same)model.premultiply(o.matrixWorld)
    sphere.copy(g.boundingSphere).applyMatrix4(model)
    sphere.center.toArray(bounds,n*4)
    bounds[n*4+3]=sphere.radius
    const at=n*20
    model.toArray(rows,at)
    if(scale!==1)for(let k=0;k<12;k++)rows[at+k]*=scale
    if(colors){
      rows[at+16]=colors[i*3];rows[at+17]=colors[i*3+1];rows[at+18]=colors[i*3+2]
    }else rows.fill(1,at+16,at+19)
    rows[at+19]=1
    n++
  }
  b={geometry:g,count:o.count,revision,world:o.matrixWorld.clone(),n,rows,bounds,color:o.instanceColor,matrix:o.instanceMatrix,
    visible:new Float32Array(n*20),camera:new T.Matrix4(),used:-1}
  batches.set(o,b)
  return b
}
function appendBatch(data,start,o,camera,frustum,projection) {
  const b=staticBatch(o)
  const {bounds,rows,visible}=b
  if(b.used<0||b.shadow!==o.castShadow||!b.camera.equals(projection)){
    b.camera.copy(projection)
    b.shadow=o.castShadow
    const planes=frustum.planes,eye=camera.position,shadow=o.castShadow
    let len=0
    instances:for(let i=0,j=0;i<b.n;i++,j+=4){
      const x=bounds[j],y=bounds[j+1],z=bounds[j+2],r=bounds[j+3]
      if(!shadow||(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2>(r+11)**2){
        for(let p=0;p<6;p++){
          const plane=planes[p],n=plane.normal
          if(x*n.x+y*n.y+z*n.z+plane.constant < -r)continue instances
        }
      }
      for(let k=0;k<20;k++)visible[len++]=rows[20*i+k]
    }
    b.used=len
  }
  data.set(visible.subarray(0,b.used),start)
  return start+b.used
}
function appendInstances(data,start,o,camera,frustum,projection) {
  const world=o.matrixWorld
  let at=start
  if(!o.isInstancedMesh){
    world.toArray(data,at)
    data.fill(1,at+16,at+20)
    return at+20
  }
  if(o.count>=32&&o.frustumCulled&&!o.userData.opacity)
    return appendBatch(data,start,o,camera,frustum,projection)
  const identityWorld=world.equals(identity)
  const {geometry:g,instanceMatrix:{array:source}}=o
  if(!g.boundingSphere)g.computeBoundingSphere()
  const scales=g.attributes.sprigScale
  const colors=o.instanceColor?.array
  for(let i=0,k=0;i<o.count;i++,k+=16){
    const scale=scales?scales.getY(i):1
    if(scale===0)continue
    model.fromArray(source,k)
    if(!identityWorld)model.premultiply(world)
    if(o.frustumCulled){
      sphere.copy(g.boundingSphere).applyMatrix4(model)
      if(!visible(sphere,frustum,camera,o.castShadow))continue
    }
    model.toArray(data,at)
    if(scale!==1)for(let j=0;j<12;j++)data[at+j]*=scale
    if(colors){
      data[at+16]=colors[i*3];data[at+17]=colors[i*3+1];data[at+18]=colors[i*3+2]
    }else data.fill(1,at+16,at+19)
    data[at+19]=o.userData.opacity?.[i]??1
    at+=20
  }
  return at
}

function rendererFor(gpu,canvas) {
  const meshes=cache(id=>gpu.freeMesh(id)),textures=cache(id=>gpu.freeTexture(id))
  const projection=new T.Matrix4(),frustum=new T.Frustum()
  const clearColor=new T.Color()
  let frame=0,scale=1,target=null,clearAlpha=1
  let instances=new Float32Array(16384*instanceStride)
  let draws=new Float32Array(512*drawStride)
  function render(scene,camera) {
    if(target)return
    if(renderer.autoClear){
      frame++
      meshes.sweep(frame)
      textures.sweep(frame)
    }
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(projection)
    const params=lighting(scene,camera,projection)
    let used=0,written=0
    const transparent=[]
    function submit(o,g,m,group,mesh,from,count) {
      if(!m?.visible||m.opacity<=0||m.isShaderMaterial)return
      m.onBeforeRender(renderer,scene,camera,g,o,group)
      const start=Math.max(group?.start??0,g.drawRange.start)
      const end=Math.min(g.index?.count??g.attributes.position.count,
        g.drawRange.start+g.drawRange.count,group?group.start+group.count:Infinity)
      if(end-start<3)return
      const kind=o.isInstancedMesh&&m.map&&m.customProgramCacheKey()
      const span=terrain.get(kind)
      const flags=surfaceFlags(m,o,span,kind)
      const tex=textureId(gpu,textures,frame,m)
      const color=span&&!tex?(kind==='grass'||kind==='scrub'?meadow:soil):(m.color??white)
      const glow=m.emissive
      const row=[mesh,tex,from,count,start,end-start,flags,m.alphaTest||0,
        color.r,color.g,color.b,m.opacity,
        (glow?.r??0)*(m.emissiveIntensity??1),(glow?.g??0)*(m.emissiveIntensity??1),
        (glow?.b??0)*(m.emissiveIntensity??1),m.roughness??.8,
        span?1/span:(m.map?.repeat.x??1),span?1/span:(m.map?.repeat.y??1),
        m.map?.offset.x??0,m.map?.offset.y??0,0,0,0,0]
      if(flags&blend){
        const distance=direction.setFromMatrixPosition(o.matrixWorld).distanceToSquared(camera.position)
        transparent.push({row,distance,order:o.renderOrder})
      }else write(row)
    }
    function write(row){
      if(written+drawStride>draws.length){
        const bigger=new Float32Array(draws.length*2)
        bigger.set(draws)
        draws=bigger
      }
      draws.set(row,written)
      written+=drawStride
    }
    scene.traverseVisible(object=>{
      if(!object.layers.test(camera.layers))return
      const o=object.isPoints||object.isSprite||object.material?.isShaderMaterial?
        effectMesh(object,camera,frustum):object
      if(!o?.isMesh||o.count===0)return
      const g=o.geometry,m=o.material
      if(!g?.attributes?.position?.count||g.index?.count===0||g.isInstancedBufferGeometry||!m||m.isShaderMaterial)return
      if(!o.isInstancedMesh&&o.frustumCulled){
        const bounds=o.isSkinnedMesh?o:g
        if(!bounds.boundingSphere)bounds.computeBoundingSphere()
        sphere.copy(bounds.boundingSphere).applyMatrix4(o.matrixWorld)
        if(!visible(sphere,frustum,camera,o.castShadow))return
      }
      o.onBeforeRender(renderer,scene,camera,g,m,null)
      const capacity=used+(o.isInstancedMesh?o.count:1)*instanceStride
      if(capacity>instances.length){
        const bigger=new Float32Array(Math.max(capacity,instances.length*2))
        bigger.set(instances)
        instances=bigger
      }
      const start=used
      used=appendInstances(instances,start,o,camera,frustum,projection)
      if(used===start)return
      const colors=Array.isArray(m)?m.some(entry=>entry.vertexColors):m.vertexColors
      const mesh=meshId(gpu,meshes,frame,o,colors,camera.position)
      const from=start/instanceStride,count=(used-start)/instanceStride
      if(Array.isArray(m)){
        for(const range of g.groups)submit(o,g,m[range.materialIndex],range,mesh,from,count)
      }else submit(o,g,m,null,mesh,from,count)
    })
    transparent.sort((a,b)=>a.order-b.order||b.distance-a.distance)
    for(const {row} of transparent)write(row)
    if(written)gpu.scene(params,draws.subarray(0,written),instances.subarray(0,used))
  }

  const renderer={
    isDirectX12:true,domElement:canvas,shadowMap:{autoUpdate:true},autoClear:true,render,
    setPixelRatio(value){scale=value},
    setSize(width,height){
      canvas.width=Math.floor(width*scale)
      canvas.height=Math.floor(height*scale)
    },
    // GPU uploads are lazy. Offscreen GL targets (mirrors, portrait
    // textures) must never replace a submitted main view.
    initTexture(){},
    clearDepth(){},
    getRenderTarget(){return target},
    setRenderTarget(value){target=value},
    getClearAlpha(){return clearAlpha},
    getClearColor(out){return out.copy(clearColor)},
    setClearColor(color,alpha){clearColor.set(color);clearAlpha=alpha}
  }
  return renderer
}

export function installScene(gpu) {
  globalThis[Symbol.for('u7.dx12')]=canvas=>rendererFor(gpu,canvas)
}
