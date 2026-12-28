// Run the original scenery generators on Node worker threads. Only geometry
// and indexes cross this boundary. GPU work stays on the game thread.
import {Worker as Thread,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {fileURLToPath} from 'node:url'

const dist=new URL('../dist/',import.meta.url)
const entries=new Set(['arch-worker.js','town-worker.js'].map(file=>
  new URL('first-person/'+file,dist).href))

class SceneWorker {
  #worker
  constructor(url) {
    if(!entries.has(url.href))throw Error('Unknown scenery worker')
    this.#worker=new Thread(new URL(import.meta.url),{workerData:{entry:url.href}})
    this.#worker.on('message',data=>this.onmessage?.({data}))
    this.#worker.on('messageerror',error=>this.onmessageerror?.(error))
    this.#worker.on('error',error=>this.onerror?.({error,message:error.message,preventDefault(){}}))
    this.#worker.unref()
  }
  postMessage(data,buffers) {this.#worker.postMessage(data,buffers)}
  terminate() {return this.#worker.terminate()}
}

if(!isMainThread&&entries.has(workerData?.entry)){
  const {registerModules}=await import('./modules.mjs')
  registerModules(fileURLToPath(dist))
  globalThis.self={postMessage:(data,buffers)=>parentPort.postMessage(data,buffers)}
  await import(workerData.entry)
  parentPort.on('message',data=>self.onmessage({data}))
}

export function installWorkers() {
  globalThis.Worker=SceneWorker
}
