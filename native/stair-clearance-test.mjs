import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../dist/first-person/lib/three.module.min.js'
import {planArchitecture} from '../dist/first-person/arch-layout.js'
import {batchGeometry} from '../dist/first-person/arch-geometry.js'
import {createChase} from '../dist/first-person/chase.js'

const piece=(shape,x,y,z,w,d,h)=>({shape,x,y,z,w,d,h,solid:1,frame:0,name:''})

// A full floor module or a one-tile strip can cover just the lowest
// tread. Check the moving head at the edge as well as both tile centers.
test('the Avatar clears the overhang on the way up and down without moving the floor above',()=>{
  for(const [first,second,deck] of [
    [piece(426,430,1068,0,3,1,1),piece(427,430,1067,0,3,1,2),piece(1014,431,1071,5,4,4,1)],
    [piece(385,320,308,0,1,3,1),piece(386,321,308,0,1,3,2),piece(369,320,308,5,1,4,1)],
    [piece(385,351,308,0,1,3,1),piece(386,350,308,0,1,3,2),piece(369,351,308,5,1,4,1)]
  ]){
    const dx=second.x-first.x,dz=second.y-first.y
    const objects=[first,second,deck]
    const {batches}=planArchitecture(objects,{x:first.x,y:first.y,z:1,map:0,radius:52,objects})
    const material=new T.MeshBasicMaterial({side:T.DoubleSide})
    const meshes=batches.map(b=>new T.Mesh(batchGeometry(b),material))
    for(let lane=0;lane<3;lane++){
      const x=first.x-lane*Math.abs(dz),z=first.y-lane*Math.abs(dx)
      const ray=new T.Raycaster(new T.Vector3(x,4,z),new T.Vector3(0,-1,0))
      assert.ok(Math.abs(ray.intersectObjects(meshes)[0].point.y-2.994)<.001)
      ray.ray.direction.y=1
      for(const t of [0,.25,.49,.5,.65,.75,1]){
        // Allow for the back of the head as its center leaves the slab.
        ray.ray.origin.set(x+dx*(t-.26),2,z+dz*(t-.26))
        const ceiling=ray.intersectObjects(meshes)[0]?.point.y??Infinity
        assert.ok(ceiling>(1+t)/2+1.87,`Low ceiling at ${x},${z}, stride ${t}`)
      }
    }
    for(const m of meshes)m.geometry.dispose()
    material.dispose()
  }
})

test('the moving shoulder camera clears a stairwell but still retracts under a regular low floor',()=>{
  const stair=piece(426,430,1068,0,3,1,1),deck=piece(1014,431,1071,5,4,4,1)
  const chase=createChase()
  function distance(step){
    chase.reset()
    chase.rebuild([step,deck])
    return chase.pose({x:429,y:1.72+.75,z:1067.5},0,0).distance
  }
  assert.ok(distance(stair)>3)
  assert.equal(distance({...stair,x:427}),0)
  assert.equal(distance({...stair,z:6}),0)
})
