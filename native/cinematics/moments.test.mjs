import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cases} from './cases.mjs'
import {createDirector} from '../../dist/first-person/cinematics/controller.js'

function attempt(d,f,trigger=f.trigger){
  for(const c of f.before)assert.equal(d.plan(c),null)
  const p=d.plan(trigger)
  if(p){d.drawn();d.presented()}
  return p
}

for(const [id,flags] of Object.entries({throne:[0x98,0x1e,0x30c],batlin:[0x91,6],lucy:[0xa6,0x83,0x84]})){
  test(id+' • a completed game branch outweighs a duplicate line or empty camera history',()=>{
    for(const bit of flags){
      const d=createDirector(),f=cases[id]()
      const duplicate={...f.trigger,flag:n=>n===bit}
      assert.equal(attempt(d,f,duplicate),null)
      assert.equal(d.seen(id),false)
    }
  })
  test(id+' • original save journal supplies history without camera metadata',()=>{
    const f=cases[id](),d=createDirector(),p=f.trigger.dialogue
    const line={face:p.face,text:p.line}
    d.restore(undefined,[{lines:[line]}])
    assert.equal(attempt(d,f),null)
    assert.equal(d.seen(id),false)
    d.restore(undefined,[{lines:[{...line,reply:true},{...line,face:42}]}])
    assert.ok(attempt(d,f),'quoted or unrelated words are not the original speaker')
  })
  test(id+' • a blocked introduction cannot start on a later page or another visit',()=>{
    const d=createDirector(),f=cases[id]()
    assert.equal(attempt(d,f,{...f.trigger,blocked:true}),null)
    const c=f.live(.8)
    c.dialogue.lineId++
    assert.equal(d.plan(c),null)
    assert.equal(attempt(d,f),null)
    const slot=d.capture().pose
    assert.deepEqual(slot.cinematics.played,[])
    assert.deepEqual(slot.cinematics.passed,[id])
    d.restore(slot)
    assert.equal(attempt(d,f),null)
    d.restore()
    assert.ok(attempt(d,f))
  })
}
test('the live script must belong to this speaker and page, even with voice playback lag',()=>{
  for(const change of [{face:37},{lineId:19},{}]){
    const d=createDirector(),f=cases.throne(),c=f.trigger
    const {face,lineId,line}=c.dialogue
    c.statement={face,lineId,text:line,...change}
    c.dialogue.voice={statement:line}
    c.dialogue.line='You see your old friend'
    assert.equal(!!attempt(d,f),Object.keys(change).length===0)
  }
})
test('a genuinely new audition can qualify after a missed performance, never the middle of the old reading',()=>{
  const f=cases.theatre(),d=createDirector()
  assert.equal(attempt(d,f,{...f.trigger,blocked:true}),null)
  const next=f.live(1)
  next.dialogue.line='With the staff in hand you try the lines.'
  next.dialogue.lineId++
  assert.equal(d.plan(next),null)
  assert.ok(attempt(d,f))
  assert.ok(d.plan(next))
})
test('late inspection of either body stays on the normal camera after a missed discovery',()=>{
  for(const id of ['stables','alagner']){
    const d=createDirector(),f=cases[id]()
    assert.equal(attempt(d,f,{...f.trigger,blocked:true}),null)
    for(let i=1;i<6;i++){
      const c=f.live(i)
      c.cue={alagnerExamined:i,christopherExamined:i}
      assert.equal(d.plan(c),null)
    }
    assert.equal(d.seen(id),false)
  }
})
test('a missed first flight stays past on landing, saving and taking off again',()=>{
  const d=createDirector(),f=cases.carpet()
  assert.equal(attempt(d,f,{...f.trigger,blocked:true}),null)
  d.restore(d.capture().pose)
  assert.equal(attempt(d,f),null)
  assert.equal(d.seen('carpet'),false)
  d.restore(undefined,[],{x:1234,y:567})
  assert.equal(attempt(d,f),null,'older journal records a previous landing')
  d.restore()
  assert.equal(d.plan(f.live(5)),null)
  assert.equal(attempt(d,f),null)
  d.restore()
  assert.ok(attempt(d,f))
})
