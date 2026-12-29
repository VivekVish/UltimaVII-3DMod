// Exercise the shipped Three materials and geometry workers on an isolated
// hidden device. Use actual output pixels for projection and animation tests.
import test,{before,after} from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {readFileSync} from 'node:fs'
import {loadBinary} from './binaries.mjs'
import {Window} from 'happy-dom'
import {registerModules} from './modules.mjs'
import {installWorkers} from './scene-worker.mjs'

registerModules(resolve(import.meta.dirname,'../dist'))
const player=loadBinary('player.node')
const side=256
const ui=new Window({width:side,height:side})
Object.assign(globalThis,{window:ui,self:ui,document:ui.document})
const T=await import('./three.mjs')
const {installRenderer}=await import('./renderer.mjs')
let device
before(()=>{
  const deviceName=player.init(side,side,1,readFileSync(new URL('world.hlsl',import.meta.url),'utf8'))
  device=installRenderer(player,{deviceName,onFrame(){}})
})
after(async()=>{
  player.close()
  await ui.happyDOM.close()
})

function fixture(t){
  const canvas=document.createElement('canvas')
  canvas.id='world'
  canvas.width=canvas.height=side
  const renderer=new T.WebGLRenderer({canvas,antialias:false})
  assert.ok(renderer.isDirectX12)
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-2,2,2,-2,.1,100)
  t.after(()=>renderer.dispose())
  function draw(view=camera){
    renderer.render(scene,view)
    device.display()
    const pixels=player.present(1)
    assert.equal(pixels.length,side*side*4)
    return (x,y)=>{
      const start=(y*side+x)*4
      return [...pixels.subarray(start,start+3)]
    }
  }
  return {draw,scene,camera,renderer}
}

test('DX12 material maps, alpha tests, front faces and near/far clipping',t=>{
  const {draw,camera,scene,renderer}=fixture(t)
  function texture(colors){
    const tex=new T.DataTexture(Uint8Array.from(colors.flat()),colors.length,1)
    tex.needsUpdate=true
    return tex
  }
  const map=texture([[22,33,44,255]])
  map.colorSpace=T.SRGBColorSpace
  const alphaMap=texture([[0,0,0,255],[0,178,0,255]])
  const geometry=new T.PlaneGeometry(2,2)
  const material=new T.MeshBasicMaterial({map,alphaMap,alphaTest:.45})
  const plane=new T.Mesh(geometry,material)
  scene.add(plane)
  const black=[0,0,0],lit=[22,33,44]
  plane.position.z=-4
  const pixel=draw()
  assert.deepEqual(pixel(96,128),black,'alpha map discards the left half')
  assert.deepEqual(pixel(160,128),lit)
  const memory={...renderer.info.memory}
  assert.deepEqual(draw()(160,128),lit)
  assert.deepEqual(renderer.info.memory,memory,'geometry and textures are reused')
  for(const [z,color] of [[.5,black],[-camera.near+.01,black],[-camera.near-.01,lit],
    [-camera.far+.1,lit],[-camera.far-.1,black]]){
    plane.position.z=z
    assert.deepEqual(draw()(160,128),color,'clip at z='+z)
  }
  plane.position.z=-4
  plane.rotation.y=Math.PI
  assert.deepEqual(draw()(96,128),black,'back face is culled')
  plane.position.x=20
  draw()
  assert.equal(renderer.info.render.calls,0,'object outside the frustum is culled')
  geometry.dispose()
  material.dispose()
  map.dispose()
  alphaMap.dispose()
  assert.equal(renderer.info.memory.geometries,0)
  assert.equal(renderer.info.memory.textures,0)
})

test('DX12 instanced transforms, colors, visibility and camera motion',t=>{
  const {draw,camera,scene,renderer}=fixture(t)
  const object=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial(),2)
  object.setMatrixAt(0,new T.Matrix4().makeTranslation(-1,0,-4))
  object.setMatrixAt(1,new T.Matrix4().makeTranslation(1,0,-4))
  object.setColorAt(0,new T.Color(1,0,0))
  object.setColorAt(1,new T.Color(0,1,0))
  scene.add(object)
  const first=draw()
  assert.equal(renderer.info.render.calls,1)
  assert.deepEqual(first(64,128),[255,0,0])
  assert.deepEqual(first(192,128),[0,255,0])
  object.setMatrixAt(0,new T.Matrix4().makeTranslation(-1,1,-4))
  object.instanceMatrix.needsUpdate=true
  object.setColorAt(1,new T.Color(0,0,1))
  object.instanceColor.needsUpdate=true
  const second=draw()
  assert.deepEqual(second(64,128),[0,0,0])
  assert.deepEqual(second(64,64),[255,0,0])
  assert.deepEqual(second(192,128),[0,0,255])
  camera.position.y=1
  object.position.x=.5
  assert.deepEqual(draw()(96,128),[255,0,0])
  object.visible=false
  assert.deepEqual(draw()(96,128),[0,0,0])
  assert.equal(renderer.info.render.calls,0)
})

test('GPU morphs and weighted skinning match projected vertices at the world edge',t=>{
  const {draw,camera,scene}=fixture(t)
  const geometry=new T.PlaneGeometry()
  geometry.morphTargetsRelative=true
  geometry.morphAttributes.position=[new T.Float32BufferAttribute(Array(4).fill([0,1,0]).flat(),3)]
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(Array(4).fill([0,1,0,0]).flat(),4))
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(Array(4).fill([.25,.75,0,0]).flat(),4))
  const map=new T.DataTexture(Uint8Array.of(255,0,0,255,0,255,0,255),2,1)
  map.needsUpdate=true
  const actor=new T.SkinnedMesh(geometry,new T.MeshBasicMaterial({map}))
  const root=new T.Bone(),jaw=new T.Bone()
  actor.add(root)
  root.add(jaw)
  actor.bind(new T.Skeleton([root,jaw]))
  camera.position.set(3043,0,3004)
  actor.position.set(3043,0,3000)
  actor.scale.set(1.2,1.1,1.4)
  actor.rotation.y=.23
  scene.add(actor)
  for(const [offset,morph] of [[0,0],[1,0],[1,.52],[-.8,.3]]){
    jaw.position.x=offset
    actor.morphTargetInfluences[0]=morph
    const pixel=draw()
    const bounds=new T.Box2()
    for(let i=0;i<4;i++){
      const v=actor.getVertexPosition(i,new T.Vector3()).applyMatrix4(actor.matrixWorld).project(camera)
      bounds.expandByPoint(new T.Vector2((1+v.x)*side/2,(1-v.y)*side/2))
    }
    const center=bounds.getCenter(new T.Vector2()).round()
    assert.deepEqual(pixel(center.x-12,center.y),[255,0,0],'left UV follows the joints')
    assert.deepEqual(pixel(center.x+12,center.y),[0,255,0],'right UV follows the joints')
    for(const axis of ['x','y']){
      const line=i=>axis==='x'?pixel(i,center.y):pixel(center.x,i)
      const lit=[]
      for(let i=0;i<side;i++)if(line(i).some(Boolean))lit.push(i)
      assert.ok(Math.abs(lit[0]-bounds.min[axis])<=1)
      assert.ok(Math.abs(lit.at(-1)+1-bounds.max[axis])<=1)
    }
  }
})

test('Distant stone and timber windows stay lit while approaching at dusk',async t=>{
  const {distantTowns}=await import('../dist/first-person/distant-towns.js')
  const {scene,draw}=fixture(t)
  const camera=new T.PerspectiveCamera(65,1,.045,135)
  const grey=new T.DataTexture(Uint8Array.of(128,128,128,255),1,1)
  grey.needsUpdate=true
  const uniforms={noiseTex:{value:grey},cloudTex:{value:grey},sun:{value:new T.Vector3(0,-1,0)},
    haze:{value:new T.Color(0)},day:{value:.25},time:{value:0},overcast:{value:0},flight:{value:0}}
  const x=1600,z=1300
  const update=distantTowns(scene,uniforms,{landscape:()=>[
    {shape:732,x,y:z+2,z:2,w:1,d:4,h:3,frame:0},
    {shape:349,x,y:z-6,z:0,w:1,d:4,h:5,frame:0}
  ]})
  // Sample each pane and a divider narrower than one pixel. The camera
  // moves in fractional steps while the survey stays on whole tiles.
  for(const range of [72,56.5,51.25,50,49.75,46,40.5,35]){
    camera.position.set(x-range,3,z+1)
    camera.lookAt(x,1.75,z)
    camera.updateMatrixWorld()
    update({x:Math.round(camera.position.x),y:z},true,false)
    const pixel=draw(camera)
    function red(y,across){
      const p=new T.Vector3(x-.43,y,across).project(camera)
      return pixel(Math.floor((1+p.x)*side/2),Math.floor((1-p.y)*side/2))[0]
    }
    for(let i=-2;i<=2;i++)assert.ok(red(1.75,z+.5+i*.644)>155,'Stone pane '+i+' at '+range)
    for(let i=-1.5;i<=1.5;i++)assert.ok(red(1.53,z-7.5+i*.52)>155,'Timber pane '+i+' at '+range)
    const bar=red(1.75,z+.5+.322)
    assert.ok(bar>90&&bar<red(1.75,z+.5)-5,'Filtered divider at '+range)
    assert.ok(red(.5,z-7.5)<90,'Wall below the timber window at '+range)
  }
  grey.dispose()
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
