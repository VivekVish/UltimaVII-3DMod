import assert from 'node:assert/strict'
import test from 'node:test'
import {resolve} from 'node:path'
import {registerModules} from './modules.mjs'

registerModules(resolve(import.meta.dirname,'../dist'))
const T=await import('./three.mjs')
const {addBlackGate}=await import('../dist/first-person/arch-black-gate.js')
const {moongates}=await import('../dist/first-person/moongates.js')
const {buildGate}=await import('../dist/first-person/ending-gate.js')
const {createShards}=await import('../dist/first-person/ending-shards.js')

function opening(scene,floor) {
  const face=scene.getObjectByName('Black Gate opening')
  const box=new T.Box3().setFromObject(face)
  const size=box.getSize(new T.Vector3())
  assert.ok(Math.abs(size.x/size.y-95/131)<1e-6)
  assert.ok(Math.abs(box.min.y-floor)<1e-6)
  return box
}

test('The Black Gate keeps the original film proportions before and after the barrier falls',()=>{
  const gate={shape:305,frame:0,x:2601,y:2594,z:1}
  for(const objects of [[gate,{shape:168,frame:0,x:2600,y:2600,z:1}],[gate]]){
    const scene=new T.Group()
    addBlackGate(scene,objects)
    const box=opening(scene,.5)
    assert.equal(box.max.y,4)
    assert.equal(box.getCenter(new T.Vector3()).x,2599)
  }
})

test('Permanent and Orb gates share the film aspect within their four-tile footprints',()=>{
  const scene=new T.Scene()
  scene.fog=new T.Fog(0,12,40)
  const gates=moongates(scene)
  for(const shape of [776,777,157,779]){
    const sideways=shape===157
    const o={id:shape,shape,frame:0,w:sideways?1:4,d:sideways?4:1,h:5,x:20,y:28,z:2}
    const state={objects:[o],skipLift:16}
    gates.survey(state.objects)
    for(const t of [0,.3])gates.update(state,new T.Vector3(22,2,32),t)
    scene.updateMatrixWorld()
    const face=scene.getObjectByName('Moongate opening')
    const box=new T.Box3().setFromObject(face)
    const size=box.getSize(new T.Vector3())
    assert.ok(Math.abs((sideways?size.z:size.x)/size.y-95/131)<1e-6)
    assert.ok((sideways?size.x:size.z)<1e-6)
    assert.equal(box.min.y,1)
    assert.equal(box.max.y,3.5)
    const center=box.getCenter(new T.Vector3())
    assert.equal(center.x,sideways?20:18.5)
    assert.equal(center.z,sideways?26.5:28)
  }
})

test('A player sees a red threshold, a blue arrival and no gate on another map',()=>{
  const scene=new T.Scene()
  scene.fog=new T.Fog(0,12,40)
  const gates=moongates(scene),eye=new T.Vector3(20,1.5,23)
  const gate={slot:1,serial:4,phase:1,x:20,y:23,z:0,map:0,ms:340}
  const state={objects:[],map:0,hero:{guest:1},skipLift:16,moongates:[gate]}
  gates.update(state,eye,1)
  const root=scene.getObjectByName('Moongate')
  const hue=scene.getObjectByName('Moongate opening').material.uniforms.hue.value
  assert.ok(root.visible&&root.position.z<eye.z&&hue.r>hue.b)
  gates.update({...state,map:1},eye,1.1)
  assert.equal(root.visible,false)
  gate.phase=2
  gate.ms=60
  gates.update(state,eye,1.4)
  assert.ok(root.visible&&hue.b>hue.r)
  gates.update(state,eye,2.4)
  assert.equal(root.visible,false)
  gates.update({...state,moongates:[]},eye,2.5)
  assert.equal(root.visible,false)
})

test('The ending fragments cover the same opening on the impact frame',()=>{
  const scene=new T.Scene()
  buildGate(scene)
  const box=opening(scene,0)
  // A single flash on the film's centre line locates the first fracture.
  const frame=new Uint8Array(320*200),palette=new Uint8Array(768)
  frame[105*320+159]=1
  palette.set([255,255,255],3)
  const shatter=createShards(scene,{frames:Array(4).fill(frame),palettes:Array(4).fill(palette),width:320})
  shatter(0)
  const geometry=scene.getObjectByName('Obsidian fragments').geometry
  geometry.computeBoundingBox()
  for(const side of ['min','max'])for(const axis of ['x','y'])
    assert.ok(Math.abs(geometry.boundingBox[side][axis]-box[side][axis])<.001)
})
