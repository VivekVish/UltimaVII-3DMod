import {planArchitecture} from './arch-layout.js'

self.onmessage=({data:{objects,center,revision}})=>{
  const plan=planArchitecture(objects,center)
  const buffers=[]
  for (const {indexData,vertexData} of plan.batches)
    buffers.push(indexData.buffer,vertexData.buffer)
  self.postMessage({...plan,revision},buffers)
}
