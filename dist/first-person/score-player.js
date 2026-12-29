import {readScore} from './score-reader.js'
import {sampleRate,releaseFrames} from './orchestra.js'

// Both players provide the same local asset loader and worker interface.
// Only the instrument bank comes from dist. The sequence comes from the
// checked game's in-memory filesystem, never from the sample library.
export function createScorePlayer(engine) {
  let worker,loading,closed=false,next=0
  let queue=Promise.resolve()
  const pending=new Map(),battle=new Map(),ends=new WeakMap()
  function close(reason=Error('Score player closed')){
    closed=true
    worker?.terminate()
    for(const job of pending.values())job.reject(reason)
    pending.clear()
    battle.clear()
  }
  function send(message,transfer=[]){
    return new Promise((resolve,reject)=>{
      if(closed)return reject(Error('Score player closed'))
      const id=++next
      const timer=setTimeout(()=>close(Error('Score worker timed out')),20000)
      const finish=fn=>value=>{
        clearTimeout(timer)
        pending.delete(id)
        fn(value)
      }
      const job={resolve:finish(resolve),reject:finish(reject)}
      pending.set(id,job)
      try{worker.postMessage({...message,id},transfer)}
      catch(error){job.reject(error)}
    })
  }
  async function load(){
    const response=await fetch(new URL('./orchestra/players.bin',import.meta.url))
    if(!response.ok)throw Error('Missing instrument samples')
    const bytes=await response.arrayBuffer()
    if(closed)return
    worker=new Worker(new URL('./score-worker.js',import.meta.url),{type:'module'})
    worker.onmessage=({data})=>{
      const job=pending.get(data.id)
      if(data.error)job?.reject(Error(data.error))
      else job?.resolve(data.channels)
    }
    worker.onerror=worker.onmessageerror=event=>{
      event.preventDefault?.()
      close(Error(event.message||'Score worker failed'))
    }
    await send({bytes},[bytes])
  }
  function prepare(){
    return loading??=load().catch(error=>{
      if(!closed)console.warn('Using recorded music.',error)
      close(error)
    })
  }
  function render(name,loop,active){
    // Only start the timeout when the worker is free. Requests superseded
    // by a new location or a closed movie can leave the queue cheaply.
    const result=queue.then(async()=>{
      if(closed||!active())return null
      const score=readScore(engine.FS,name)
      if(!score)return null
      await prepare()
      if(closed||!active())return null
      return send({score,name,loop})
    })
    // Retain only completion here. A long cue can exceed 100 MB of PCM.
    queue=result.then(()=>{},()=>{})
    return result
  }

  // The engine may interrupt either battle theme with a short fanfare.
  // Keep just these four ready to start immediately. Other cues live only
  // as long as their AudioBuffer is playing.
  async function warmBattle(){
    for(const name of ['15bg.ogg','09bg.ogg','11bg.ogg','12bg.ogg']){
      if(closed)return
      if(battle.has(name))continue
      const result=render(name,false,()=>true).catch(error=>{
        battle.delete(name)
        if(!closed)console.warn('Could not prepare '+name,error)
        return null
      })
      battle.set(name,result)
      await result
    }
  }
  async function buffer(ctx,name,loop,active=()=>true){
    if(closed||!name)return null
    try{
      const channels=await (!loop&&battle.get(name)||render(name,loop,active))
      if(!channels||closed||!active())return null
      const audio=ctx.createBuffer(2,channels[0].length,sampleRate)
      audio.copyToChannel(channels[0],0)
      audio.copyToChannel(channels[1],1)
      ends.set(audio,(channels[0].length-releaseFrames)/sampleRate)
      return audio
    }catch(error){
      if(!closed)console.warn('Using recording for '+name,error)
      return null
    }
  }
  return {prepare,warmBattle,buffer,loopEnd:audio=>ends.get(audio),close}
}
