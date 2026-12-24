import {planArchitecture} from './arch-layout.js'
import {batchGeometry} from './arch-geometry.js'

self.onmessage=({data:{objects,center,revision}})=>{
  const plan=planArchitecture(objects,center)
  const buffers=[]
  for (const batch of plan.batches) {
    // Three scans the entire vertex buffer twice to get the culling
    // sphere. Do that here before handing the buffers to the renderer.
    const geometry=batchGeometry(batch)
    geometry.computeBoundingSphere()
    batch.boundingSphere=geometry.boundingSphere
    buffers.push(batch.indexData.buffer,batch.vertexData.buffer)
  }
  self.postMessage({...plan,revision},buffers)
}
