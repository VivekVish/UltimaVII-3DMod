import test from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate as flush} from 'node:timers/promises'
import {createMusic} from '../dist/first-person/music.js'
import {createScorePlayer} from '../dist/first-person/score-player.js'

function device(){
  const sources=[],gains=[],decoded=[]
  const ctx={
    currentTime:0,destination:{},sources,gains,decoded,
    createBufferSource(){
      const source={
        connect(){},disconnect(){},stop(){this.stopped=true},
        start(time,offset){this.time=time;this.offset=offset}
      }
      sources.push(source)
      return source
    },
    createGain(){
      const node={context:ctx,connect(){},disconnect(){},gain:{
        cancelScheduledValues(){},
        setTargetAtTime(target){this.value=target}
      }}
      gains.push(node)
      return node
    },
    async decodeAudioData(bytes){
      decoded.push([...new Uint8Array(bytes)])
      return {duration:12}
    }
  }
  return ctx
}

test('combat to fanfare keeps the audio clock, mix and independent pause reasons',async()=>{
  const ctx=device()
  const score={
    async buffer(_,name){return {name,duration:12}},
    loopEnd:()=>10
  }
  const music=createMusic(()=>ctx,score)
  const bytes=new Uint8Array(1)
  music.play(bytes,false,80,'11bg.ogg')
  await flush()
  assert.equal(ctx.sources.length,0)
  music.ready()
  assert.equal(ctx.sources[0].buffer.name,'11bg.ogg')
  assert.equal(music.length(),12000)
  music.repeat(true)
  assert.equal(ctx.sources[0].loop,true)
  assert.equal(ctx.sources[0].loopEnd,10)
  assert.equal(music.length(),10000)
  ctx.currentTime=11.5
  assert.equal(music.position(),1500)
  music.pause(true,'inventory')
  music.pause(true)
  assert.equal(ctx.sources[0].stopped,true)
  ctx.currentTime=23
  music.pause(false,'inventory')
  assert.equal(ctx.sources.length,1)
  music.pause(false)
  assert.equal(ctx.sources[1].offset,1.5)
  music.repeat(false)
  assert.equal(ctx.sources[1].loop,false)
  assert.equal(music.length(),12000)
  music.duck(true)
  music.play(bytes,false,60,'15bg.ogg')
  await flush()
  assert.equal(ctx.sources[1].stopped,true)
  assert.equal(ctx.sources[2].buffer.name,'15bg.ogg')
  assert.equal(ctx.gains[1].gain.value,.1)
  music.volume(80)
  assert.equal(ctx.gains[2].gain.value,204/256)
  music.duck(false)
  assert.equal(ctx.gains[1].gain.value,1)
  ctx.sources[2].onended()
  assert.equal(music.playing(),false)
  assert.equal(music.position(),-1)
  assert.deepEqual(ctx.decoded,[])
})

test('a replaced cue cannot start or fall back after victory',async()=>{
  const ctx=device()
  const pending=Promise.withResolvers()
  const music=createMusic(()=>ctx,{
    buffer:(_,name)=>name==='12bg.ogg'?pending.promise:{name,duration:4}
  })
  music.ready()
  music.play(new Uint8Array(2),false,65,'12bg.ogg')
  music.play(new Uint8Array(2),false,65,'09bg.ogg')
  pending.resolve(null)
  await flush()
  assert.equal(ctx.sources.length,1)
  assert.equal(ctx.sources[0].buffer.name,'09bg.ogg')
  assert.deepEqual(ctx.decoded,[])
  music.stop()
  assert.equal(ctx.sources[0].stopped,true)
})

test('recorded fallback owns its bytes after the game frees the original memory',async()=>{
  const ctx=device()
  const music=createMusic(()=>ctx,{async buffer(){return null}})
  music.ready()
  const memory=new Uint8Array([0,1,2,3,4])
  music.play(memory.subarray(1,4),true,80,'04bg.ogg')
  memory.fill(0)
  await flush()
  assert.deepEqual(ctx.decoded,[[1,2,3]])
  assert.equal(ctx.sources[0].loopEnd,12)
  assert.equal(music.length(),12000)
})

test('a missing bank leaves combat and victory recordings playable offline',async t=>{
  const requests=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:404}))
  const warning=t.mock.method(console,'warn',()=>{})
  const ctx=device()
  const score=createScorePlayer({})
  const music=createMusic(()=>ctx,score)
  await score.prepare()
  await score.warmBattle()
  music.ready()
  for(const name of ['11bg.ogg','15bg.ogg']){
    assert.equal(music.play(new Uint8Array([1]),false,60,name),true)
    await flush()
    assert.equal(music.playing(),true)
  }
  assert.equal(requests.mock.callCount(),1)
  assert.equal(warning.mock.callCount(),1)
  assert.deepEqual(ctx.decoded,[[1],[1]])
  music.close()
})
