// Exercise the actual draw-packet adapter and shipped geometry workers
// without opening a window or reading game data.
import test from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {registerModules} from './modules.mjs'
import {installWorkers} from './scene-worker.mjs'

registerModules(resolve(import.meta.dirname,'../dist'))
const T=await import('three')
const {installScene}=await import('./scene.mjs')
function fixture(){
  const meshes=new Map(),textures=new Map()
  const device={
    mesh(id,v,i){
      assert.ok(v.every(Number.isFinite))
      assert.ok(i.every(index=>index<v.length/12))
      meshes.set(id,{vertices:v.slice(),indices:i.slice()})
    },
    texture(id,w,h,data){assert.equal(data.length,w*h*4);textures.set(id,data.slice())},
    freeMesh(id){meshes.delete(id)},freeTexture(id){textures.delete(id)},
    scene(params,draws,instances){
      assert.equal(params.length,80)
      assert.ok(params.every(Number.isFinite))
      assert.ok(draws.every(Number.isFinite))
      assert.ok(instances.every(Number.isFinite))
      for(let i=0;i<draws.length;i+=24){
        assert.ok(draws[i+4]+draws[i+5]<=meshes.get(draws[i]).indices.length)
        assert.ok(draws[i+2]+draws[i+3]<=instances.length/20)
        if(draws[i+1])assert.ok(textures.has(draws[i+1]))
      }
      this.packet={params,draws:draws.slice(),instances:instances.slice()}
    }
  }
  installScene(device)
  return {device,meshes,textures,renderer:globalThis[Symbol.for('u7.dx12')]({}),
    scene:new T.Scene(),camera:new T.PerspectiveCamera(60,1,.1,100)}
}

test('DX12 scene projects depth into [0,1], culls and reuses geometry and alpha maps',()=>{
  const {device,scene,camera,renderer,meshes,textures}=fixture()
  const tex=data=>{
    const texture=new T.DataTexture(new Uint8Array(data),1,1)
    texture.colorSpace=T.SRGBColorSpace
    return texture
  }
  const map=tex([22,33,44,255]),alphaMap=tex([0,178,0,255])
  const material=new T.MeshStandardMaterial({map,alphaMap,alphaTest:.45})
  const o=new T.InstancedMesh(new T.PlaneGeometry(),material,2)
  o.setMatrixAt(0,new T.Matrix4().makeTranslation(0,0,-4))
  o.setMatrixAt(1,new T.Matrix4().makeTranslation(0,0,4))
  o.setColorAt(0,new T.Color(.5,.25,.125))
  scene.add(o)
  renderer.render(scene,camera)
  const {params,draws,instances}=device.packet
  assert.equal(draws.length,24)
  assert.equal(draws[3],1)
  assert.deepEqual([...instances.slice(-4)],[.5,.25,.125,1])
  assert.deepEqual([...textures.get(draws[1])],[22,33,44,178])
  const vp=new T.Matrix4().fromArray(params)
  assert.ok(Math.abs(new T.Vector3(0,0,-camera.near).applyMatrix4(vp).z)<1e-6)
  assert.ok(Math.abs(new T.Vector3(0,0,-camera.far).applyMatrix4(vp).z-1)<1e-6)
  const previous=meshes.get(draws[0])
  renderer.render(scene,camera)
  assert.equal(meshes.get(draws[0]),previous)
  scene.remove(o)
  for(let i=0;i<80;i++)renderer.render(scene,camera)
  assert.equal(meshes.size,0)
  assert.equal(textures.size,0)
})

test('DX12 static batches refresh visibility, colors and transforms independently',()=>{
  const {device,scene,camera,renderer,meshes}=fixture()
  const o=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshStandardMaterial(),40)
  const front=new T.Matrix4().makeTranslation(0,0,-4)
  const back=new T.Matrix4().makeTranslation(0,0,4)
  for(let i=0;i<40;i++)o.setMatrixAt(i,front)
  scene.add(o)
  const render=()=>{
    renderer.render(scene,camera)
    return device.packet.instances.length/20
  }
  assert.equal(render(),40)
  const uploaded=meshes.get(device.packet.draws[0])
  assert.equal(render(),40)
  for(let i=0;i<17;i++)o.setMatrixAt(i,back)
  o.instanceMatrix.needsUpdate=true
  assert.equal(render(),23)
  camera.rotation.y=Math.PI
  assert.equal(render(),17)
  o.setColorAt(0,new T.Color(.5,.25,.125))
  o.instanceColor.needsUpdate=true
  assert.equal(render(),17)
  assert.deepEqual([...device.packet.instances.slice(16,20)],[.5,.25,.125,1])
  o.castShadow=true
  assert.equal(render(),40)
  o.position.z=7
  assert.equal(render(),40)
  assert.equal(device.packet.instances[14],11)
  assert.equal(meshes.get(device.packet.draws[0]),uploaded)
})

test('DX12 CPU animation matches morphs and skinning at the edge of the world map',()=>{
  const {scene,camera,renderer,meshes}=fixture()
  const g=new T.PlaneGeometry()
  g.morphTargetsRelative=true
  g.morphAttributes.position=[new T.Float32BufferAttribute([0,.1,0,0,.2,0,0,.3,0,0,.4,0],3)]
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(Array(4).fill([0,1,0,0]).flat(),4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(Array(4).fill([.25,.75,0,0]).flat(),4))
  const actor=new T.SkinnedMesh(g,new T.MeshStandardMaterial())
  const root=new T.Bone(),jaw=new T.Bone()
  actor.add(root);root.add(jaw)
  actor.bind(new T.Skeleton([root,jaw]))
  camera.position.set(3043,0,3004)
  actor.position.set(3043,0,3000)
  actor.scale.set(1.2,1.1,1.4)
  actor.rotation.y=.23
  actor.morphTargetInfluences[0]=.52
  scene.add(actor)
  for(const angle of [0,.2,.4]){
    jaw.rotation.z=angle
    renderer.render(scene,camera)
    const data=[...meshes.values()][0].vertices
    for(let i=0;i<4;i++){
      const expected=actor.getVertexPosition(i,new T.Vector3())
      const actual=new T.Vector3().fromArray(data,12*i)
      assert.ok(expected.distanceTo(actual)<1e-5)
    }
  }
  const uploaded=[...meshes.values()][0]
  renderer.render(scene,camera)
  assert.equal([...meshes.values()][0],uploaded)
  actor.morphTargetInfluences[0]=.3
  renderer.render(scene,camera)
  assert.notEqual([...meshes.values()][0],uploaded)
})

test('Native geometry workers process both scenery queues on separate threads',{timeout:15000},async t=>{
  installWorkers()
  const responses=await Promise.all(['arch','town'].map(name=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('../dist/first-person/'+name+'-worker.js',import.meta.url))
    t.after(()=>worker.terminate())
    worker.onmessage=({data})=>resolve(data)
    worker.onerror=event=>reject(event.error)
    worker.postMessage({revision:6,fixtures:[],objects:[],center:{x:0,y:0,hour:9,minute:0}})
  })))
  for(const reply of responses)assert.equal(reply.revision,6)
  assert.ok(Array.isArray(responses[0].batches))
  assert.equal(responses[1].mesh,null)
})
