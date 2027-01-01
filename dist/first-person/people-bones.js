import * as T from 'three'
import {monsterDistance} from './people-monsters.js'

// scripts/prepare-skeleton.py sculpts the MetaHuman skull and the rest of the
// bones in the bind pose of shape 528. Each visible bone moves rigidly with
// one joint. The jaw and its lower arch can open without bending the enamel.
async function skeletonAsset(){
  const res=await fetch(new URL('./monsters/skeleton.bin',import.meta.url))
  if(!res.ok)throw Error('Skeleton mesh unavailable')
  const stream=res.body.pipeThrough(new DecompressionStream('gzip'))
  const bytes=await new Response(stream).arrayBuffer()
  const [magic,count,start,end]=new Uint32Array(bytes,0,4)
  if(magic!==0x314c4b53||count>65535||!count||start>=end||end>count||
     bytes.byteLength<=16+10*count||(bytes.byteLength-16-10*count)%6)
    throw Error('Invalid skeleton mesh')
  const point=new Int16Array(bytes,16,3*count)
  const tint=new Uint8Array(bytes,16+6*count,3*count)
  const joint=new Uint8Array(bytes,16+9*count,count)
  const triangles=new Uint16Array(bytes,16+10*count)
  if(triangles.some(i=>i>=count)||joint.some(i=>i>=16))throw Error('Invalid skeleton binding')
  const indices=new Uint16Array(count*4),weights=new Float32Array(count*4)
  for(let i=0;i<count;i++){
    indices[4*i]=joint[i]
    weights[4*i]=1
  }
  const g=new T.BufferGeometry()
  g.setIndex(new T.BufferAttribute(triangles,1))
  g.setAttribute('position',new T.BufferAttribute(Float32Array.from(point,x=>x/16000),3))
  g.setAttribute('color',new T.BufferAttribute(Float32Array.from(tint,x=>x/255),3))
  g.setAttribute('skinIndex',new T.BufferAttribute(indices,4))
  g.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
  g.computeVertexNormals()
  g.computeBoundingSphere()
  g.name='Monster skeleton'
  return {geometry:g,start,end,users:0}
}

// A crowd shares the detailed mesh. Only the dead need a second colour
// buffer, since one collapsing skeleton must not darken every other gaze.
let shared
export function fitBones(group,mesh,eyes,obj){
  if(obj.remains||typeof DecompressionStream!=='function')return
  const data=group.userData,{animate,dispose}=data
  const coarse=mesh.geometry,embers=eyes.slice()
  let retired=false,ready,detail,fallen=obj.fallVariant!=null
  data.monsterId='skeleton'
  function show(){
    if(!detail)return
    if(fallen&&!detail.cold){
      detail.cold=detail.geometry.clone()
      const color=detail.cold.attributes.color
      for(let i=detail.start;i<detail.end;i++)color.setXYZ(i,.009,.006,.004)
    }
    eyes.length=0
    mesh.geometry=fallen?detail.cold:detail.geometry
  }
  function request(){
    if(retired)return Promise.resolve(false)
    if(ready)return ready
    shared??=skeletonAsset().catch(error=>{
      console.warn('Using original skeleton',error)
      shared=null
      return null
    })
    const ticket=ready=shared.then(file=>{
      if(ready!==ticket||!file)return false
      detail=file
      detail.users++
      show()
      return true
    })
    return ready
  }
  function release(){
    mesh.geometry=coarse
    eyes.splice(0,eyes.length,...embers)
    if(detail&&--detail.users===0){
      detail.geometry.dispose()
      detail.cold?.dispose()
    }
    ready=detail=undefined
  }
  data.animate=(t,walking,speech,frame,framed,ctx)=>{
    const cold=(ctx?.actor??obj).fallVariant!=null||!!ctx?.defeated
    if(cold!==fallen){
      fallen=cold
      show()
    }
    const distance=monsterDistance(framed,ctx)
    if(distance>21&&ready)release()
    if(distance<=16&&!ready)request()
    animate(t,walking,speech,frame,framed,ctx)
  }
  Object.defineProperty(data,'monsterReady',{get:request})
  data.dispose=()=>{
    retired=true
    release()
    dispose()
  }
  if(fallen)request()
}
