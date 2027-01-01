// Fit the cast's MetaHuman faces to the much smaller monster rigs. All
// modelling below uses millimetres in the plane of the two eye centres.
import * as T from 'three'
import {acquireCast} from './cast-assets.js'
import {monsterDistance} from './people-monsters.js'
import {useOriginalModel} from './model-selection.js'

const {abs,min,max,exp,hypot,sin,atan2}=Math
const {smoothstep,lerp}=T.MathUtils
const designs=new Map()

// Keep the complete procedural model as a fallback. Partition its
// triangles once so that hair, ear joints, the hat and the statue's crown
// are always drawn, even when the underlying face has been exchanged.
function partition(g,regions){
  const indices=g.index.array,masked=[]
  let count=0
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    if(regions.some(([start,end])=>a>=start&&a<end))masked.push(a,b,c)
    else {indices[count++]=a;indices[count++]=b;indices[count++]=c}
  }
  indices.set(masked,count)
  g.index.needsUpdate=true
  return count
}

// Radial fibres, a narrow pupil, dark limbal ring and reflected highlights.
// The same texture lights the eye as the original battle signal rises.
function iris(shape){
  const size=96,pixels=new Uint8Array(size*size*4)
  const color=new T.Color(shape===513?0xff310c:shape===753?0x6adfff:0xffaf24).toArray()
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=(i+.5)/size*2-1,y=(j+.5)/size*2-1,r=hypot(x,y)
    const pupil=smoothstep(hypot(4.2*x,y),.42,.55)
    const t=atan2(y,x),grain=.76+.18*sin(t*37+sin(r*24))+.12*sin(t*59+r*5)
    const value=(.03+grain*pupil)*(1-smoothstep(r,.49,.64))
    const glint=1-smoothstep(hypot(x+.17,y-.18),.023,.113)
    const offset=(i+j*size)*4
    for(let k=0;k<3;k++)
      pixels[offset+k]=min(255,255*(.006+glint+color[k]*value))
    pixels[offset+3]=255
  }
  const map=new T.DataTexture(pixels,size,size)
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

function tailor(file,shape){
  const thief=shape===513,stone=shape===753
  const eyes=file.parts.filter(p=>p.slot==='eyes').map(p=>
    new T.Box3().setFromBufferAttribute(p.geometry.attributes.position).getCenter(new T.Vector3()))
  const center=eyes[0].clone().lerp(eyes[1],.5)
  const across=eyes[0].clone().sub(eyes[1]).normalize()
  const forward=across.clone().cross(new T.Vector3(0,1,0)).normalize()
  const up=forward.clone().cross(across)
  const target=thief?new T.Vector3(0,.117,.148):new T.Vector3(0,.145,.137)
  const pupil=iris(shape),pieces=[]
  const p=new T.Vector3(),posed=new T.Vector3(),deltaPoint=new T.Vector3()
  // Narrow the nape into the original neck and tuck human ears inside
  // the larger pointed ones. Lift the outer eye corners and carve a hooked
  // bridge. Apply the same deformation to every expression's endpoint.
  function sculpt(point,out){
    p.copy(point).sub(center)
    const x=p.dot(across)*1000,y=p.dot(up)*1000,z=p.dot(forward)*1000
    const w=abs(x),front=smoothstep(z,-68,-4)
    const neck=1-smoothstep(y,thief?-161:-149,thief?-98:-91)
    const cheek=exp(-((w-48)**2/460+(y+28)**2/490))*front
    const nose=exp(-(x*x/221+(y+38)**2/540))*smoothstep(z,14,39)
    const eye=exp(-((w-31)**2/560+y*y/410))*front
    const slant=(w-30)*.27*exp(-((w-34)**2/1000+y*y/1250))*front
    const tuck=smoothstep(w,61,98)*(1-smoothstep(z,-54,-24))
    const width=thief?1.88+.16*eye+.23*cheek:1.66+.08*eye+.16*cheek
    const jaw=1-smoothstep(y,-128,-42)
    const u=x*width*(1-.29*tuck)*(1-.28*jaw)
    const v=(y+slant+eye*y*(thief?.61:.31))*(thief?1.25:1.45)-nose*(thief?19:8)
    const d=z*(thief?1.41:1.38)+nose*(thief?25:12)+4*cheek
    return out.set(u*(1-.51*neck),lerp(v,thief?-133:-200,neck),
      lerp(d,thief?-150:-128,neck)).multiplyScalar(.001)
  }
  for(const {slot,geometry,material} of file.parts){
    if(!['face','eyes','teeth','brows','lashes'].includes(slot))continue
    const g=geometry.clone(),surface=material.clone()
    g.deleteAttribute('skinIndex')
    g.deleteAttribute('skinWeight')
    const {position,uv,color}=g.attributes,base=new T.Vector3()
    const morph=g.morphAttributes.position
    const eye=slot==='eyes'
    let origin
    if(slot==='brows'){
      // The cast brows use pairs of vertices along each strand. Thicken
      // the hair around its own centre line for the monster proportions.
      const v=new T.Vector3()
      for(let i=0;i<position.count;i+=2){
        p.fromBufferAttribute(position,i)
        v.fromBufferAttribute(position,i+1).sub(p).multiplyScalar(2.6)
        position.setXYZ(i,p.x-v.x,p.y-v.y,p.z-v.z)
        p.fromBufferAttribute(position,i+1).add(v)
        position.setXYZ(i+1,p.x,p.y,p.z)
      }
    }
    if(eye){
      origin=new T.Box3().setFromBufferAttribute(position).getCenter(new T.Vector3())
      surface.map=surface.emissiveMap=pupil
      surface.emissive.set(0xffffff)
      surface.roughness=.19
    }else if(slot==='face'){
      surface.roughness=stone?.88:.66
      if(stone)surface.map=null
      if(thief)surface.color.setRGB(.46,1.94,.34)
    }else if(slot==='brows')surface.color.setHex(stone?0x65564f:thief?0x454a2d:0x793829)
    for(let i=0;i<position.count;i++){
      base.fromBufferAttribute(position,i)
      sculpt(base,posed)
      const x=abs(p.dot(across)*1000),y=p.dot(up)*1000,z=p.dot(forward)*1000
      if(eye){
        p.copy(base).sub(origin)
        uv.setXY(i,.5+p.dot(across)/.028,.5+p.dot(up)/.028)
      }else if(slot==='face'){
        const shade=1-.46*exp(-((x-30)**2/397+(y-1)**2/257))*smoothstep(z,-30,0)
        const arc=1-((x-34)/27)**2
        const hair=exp(-((y-(thief?8:10)-arc*8)**2)/23)*smoothstep(z,-4,15)*smoothstep(arc,0,.54)
        const k=color.getX(i)*shade*(1-.67*hair)
        if(thief){
          const marks=sin(1.22*x+.17*y)+sin(.75*y+.34*z)+sin(.63*z-.85*x)
          const tone=k*(1-.48*smoothstep(marks,1.55,2.68))
          color.setXYZ(i,tone,tone,tone)
        }else if(stone){
          const vein=sin(.14*y+.05*z+sin(.18*x+.24*z))
          const fleck=k*(.88-.11*smoothstep(vein,.82,.98)+.036*sin(.6*x+.79*z))
          color.setXYZ(i,fleck*.54,fleck*.443,fleck*.356)
        }else color.setXYZ(i,k*.95,k*.67,k*.56)
      }
      for(const delta of morph){
        deltaPoint.fromBufferAttribute(delta,i)
        if(!deltaPoint.lengthSq())continue
        deltaPoint.add(base)
        sculpt(deltaPoint,deltaPoint).sub(posed)
        delta.setXYZ(i,deltaPoint.x,deltaPoint.y,deltaPoint.z)
      }
      if(slot==='brows')posed.z+=.0018
      position.setXYZ(i,posed.x,posed.y,posed.z)
    }
    g.computeVertexNormals()
    pieces.push({slot,geometry:g,material:surface})
  }
  return {target,pieces,users:0,dispose(){
    for(const piece of pieces){piece.geometry.dispose();piece.material.dispose()}
    pupil.dispose()
  }}
}

export function fitCrest(model,obj,head,regions,signal,jaw){
  const look=jaw?'gremlin':obj.shape===532?'harpie':'stone-harpie'
  if(obj.remains||useOriginalModel(look))return model
  if(typeof createImageBitmap!=='function'||typeof DecompressionStream!=='function')return model
  const {shape}=obj,data=model.userData,body=model.children[0].geometry
  data.monsterId=look
  const {animate,dispose}=data
  let ticket,ready,design,retired=false,count
  const meshes=[]
  function pose(){
    const light=signal.value.x
    const bite=jaw?jaw.rotation.x:0,cry=min(1,signal.strike??0)
    // The fitted canine roots are nearer the corners of the lips than
    // the original jaw hinge. Match their travel to the jaw morph.
    if(jaw)jaw.rotation.x=bite*.26
    for(const mesh of meshes){
      const m=mesh.morphTargetInfluences
      m[0]=jaw?bite*1.86:shape===532?.18+cry:0
      m[1]=jaw?-.16:-.13-.83*cry
      m[2]=max(0,1-light)
      m[3]=jaw?1.35:-.43-.38*cry
      if(mesh.userData.iris)mesh.material.emissiveIntensity=light*(jaw?.82+.62*signal.value.y:shape===753?1.48:.74)
    }
  }
  function release(){
    body.setDrawRange(0,Infinity)
    for(const mesh of meshes){
      mesh.removeFromParent()
      if(mesh.userData.iris)mesh.material.dispose()
    }
    meshes.length=0
    if(design&&--design.users===0){
      design.dispose()
      designs.delete(shape)
    }
    ticket?.release()
    ticket=ready=design=undefined
  }
  function request(){
    if(retired)return Promise.resolve(false)
    if(ready)return ready
    const lease=ticket=acquireCast(jaw?'npc-135':'npc-005')
    ready=lease.ready.then(file=>{
      if(!file||ticket!==lease)return false
      if(!designs.has(shape))designs.set(shape,tailor(file,shape))
      design=designs.get(shape)
      design.users++
      for(const {slot,geometry,material} of design.pieces){
        const eyes=slot==='eyes'
        const mesh=new T.Mesh(geometry,eyes?material.clone():material)
        mesh.userData.iris=eyes
        mesh.name='Monster '+slot
        mesh.castShadow=mesh.receiveShadow=true
        mesh.position.copy(design.target)
        head.add(mesh)
        meshes.push(mesh)
      }
      count??=partition(body,regions)
      body.setDrawRange(0,count)
      pose()
      return true
    }).catch(err=>{
      if(ticket===lease)release()
      console.warn('Unable to fit monster face',shape,err)
      return false
    })
    return ready
  }
  data.animate=(time,walking,speech,frame,framed,ctx)=>{
    animate(time,walking,speech,frame,framed,ctx)
    const range=monsterDistance(framed,ctx)
    if(range>21){
      if(ticket)release()
    }else if(design)pose()
    else if(!ticket&&range<=16)request()
  }
  Object.defineProperty(data,'monsterReady',{get:request})
  data.dispose=()=>{retired=true;release();dispose()}
  if(obj.fallVariant!=null)request()
  return model
}
