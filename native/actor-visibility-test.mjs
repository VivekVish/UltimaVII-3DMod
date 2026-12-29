// Read the first frame of each camera change on a hidden DX12 device.
import test,{before,after} from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {readFileSync} from 'node:fs'
import {loadBinary} from './binaries.mjs'
import {Window} from 'happy-dom'
import {registerModules} from './modules.mjs'

registerModules(resolve(import.meta.dirname,'../dist'))
const player=loadBinary('player.node')
const side=96
const ui=new Window({width:side,height:side})
Object.assign(globalThis,{window:ui,self:ui,document:ui.document})
const T=await import('./three.mjs')
const {installRenderer}=await import('./renderer.mjs')
const {drawCompanions,fadeScenery}=await import('../dist/first-person/scenery-fade.js')
let device,renderer
before(()=>{
  const deviceName=player.init(side,side,1,readFileSync(new URL('world.hlsl',import.meta.url),'utf8'))
  device=installRenderer(player,{deviceName,onFrame(){}})
  const canvas=document.createElement('canvas')
  canvas.id='world'
  canvas.width=canvas.height=side
  renderer=new T.WebGLRenderer({canvas,antialias:false})
  assert.ok(renderer.isDirectX12)
})
after(async()=>{
  renderer?.dispose()
  player.close()
  await ui.happyDOM.close()
})

function fixture(t){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.03,100)
  const surface=new T.MeshBasicMaterial({color:0xff0000})
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),surface)
  t.after(()=>{mesh.geometry.dispose();surface.dispose()})
  function draw(){
    renderer.render(scene,camera)
    device.display()
    const pixels=player.present(1)
    assert.equal(pixels.length,side*side*4)
    const center=side*(side+1)*2
    return [...pixels.subarray(center,center+3)]
  }
  return {scene,camera,surface,mesh,draw}
}

test('companion detail already fades on the first frame after a camera cut',t=>{
  const {scene,camera,surface,mesh,draw}=fixture(t)
  // Match the near strands and empty distant level on a companion's beard.
  const model=new T.Group(),detail=new T.LOD()
  detail.addLevel(mesh,0)
  detail.addLevel(new T.Group(),6)
  model.add(detail)
  scene.add(model)
  const o={party:true}
  function frame(z){
    camera.position.z=z
    camera.updateMatrixWorld()
    const pixel=drawCompanions([{model,o}],camera,null,0,draw)
    assert.equal(mesh.material,surface,'return the original finish to the actor')
    return pixel
  }
  assert.deepEqual(frame(5),[255,0,0])
  assert.deepEqual(frame(7),[0,0,0])
  assert.equal(mesh.visible,false)
  assert.deepEqual(frame(.12),[0,0,0],'newly visible strands should clear the lens immediately')
  assert.equal(mesh.visible,true)
  assert.deepEqual(frame(.12),[0,0,0])
  o.party=false
  assert.deepEqual(frame(.12),[255,0,0],'only the party gets the lens fade')
})

test('cutaway windows follow the daylight tint without a shader recompile',t=>{
  const {scene,camera,surface,mesh,draw}=fixture(t)
  scene.add(fadeScenery(mesh))
  camera.position.z=1
  assert.notEqual(mesh.material,surface)
  assert.deepEqual(draw(),[255,0,0])
  const version=mesh.material.version
  for(const tint of [0xff8937,0xb3d1ff,0xff8937]){
    surface.color.setHex(tint)
    assert.deepEqual(draw(),[tint>>16,tint>>8&255,tint&255])
    assert.equal(mesh.material.version,version)
  }
})
