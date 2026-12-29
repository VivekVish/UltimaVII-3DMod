import assert from 'node:assert/strict'
import test from 'node:test'
import {resolve} from 'node:path'
import {registerModules} from './modules.mjs'

registerModules(resolve(import.meta.dirname,'../dist'))
const T=await import('./three.mjs')
const {addBlackGate}=await import('../dist/first-person/arch-black-gate.js')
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
