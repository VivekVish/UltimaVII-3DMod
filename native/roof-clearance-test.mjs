import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../dist/first-person/lib/three.module.min.js'
import {planArchitecture} from '../dist/first-person/arch-layout.js'
import {batchGeometry} from '../dist/first-person/arch-geometry.js'

const piece=(shape,x,y,z,w,d,h=1)=>({shape,x,y,z,w,d,h,frame:0,name:'',solid:1})

test('raised deck stairs clear the eaves while the adjoining pitch and gutters stay intact',()=>{
  for(const [x,y,dx,dz,left,top,rows] of [
    [955,1471,0,1,947,1459,4],
    [955,1504,0,-1,947,1507,4],
    [943,1478,1,0,931,1459,16]
  ]){
    const objects=[]
    for(let i=0;i<4;i++)for(let j=0;j<rows;j++)objects.push(piece(170,left+i*4,top+j*4,5,4,4))
    if(dx)objects.push(piece(385,x,y+1,0,1,3),piece(367,947,1479,1,4,4))
    else for(const end of [955,959])objects.push(piece(367,end,dz>0?1475:1503,1,4,4))
    if(dz)objects.push(piece(426,956,y,0,3,1))

    const {batches}=planArchitecture(objects,{x,y,z:1,map:0,radius:52,objects})
    const material=new T.MeshBasicMaterial({side:T.DoubleSide})
    const meshes=batches.map(b=>new T.Mesh(batchGeometry(b),material))
    const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,1,0))
    function ceiling(lane,t){
      ray.ray.origin.set(x+lane*dz+t*dx,2,y+lane*dx+t*dz)
      return ray.intersectObjects(meshes)[0]?.point.y??Infinity
    }
    for(const lane of [-1,0,1])for(let i=0;i<=20;i++){
      const t=i/20
      // Include the back of a descending head as well as the center.
      for(const offset of [-.26,0,.26])
        assert.ok(ceiling(lane,t+offset)>(1+t)/2+1.87,`Low eave at ${x},${y}, lane ${lane}, stride ${t}`)
    }
    for(const lane of [-2,2]){
      assert.ok(ceiling(lane,.9)<2.5,'gutter beside the opening')
      assert.ok(ceiling(lane,.6)<2.5,'fascia beside the opening')
    }
    ray.ray.direction.y=-1
    ray.ray.origin.set(x-7.5*dx,10,y-7.5*dz)
    assert.ok(ray.intersectObjects(meshes)[0]?.point.y>7,'pitched ridge')
    for(const mesh of meshes)mesh.geometry.dispose()
    material.dispose()
  }
})
