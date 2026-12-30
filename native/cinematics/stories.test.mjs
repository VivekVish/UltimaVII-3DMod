import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stories,needsSurvey} from '../../dist/first-person/cinematics/stories.js'
import {stageReunion} from '../../dist/first-person/cinematics/reunion.js'
import {cases,chair,talk,floor,scene,human} from './stories-fixtures.mjs'

for(const [id,make] of Object.entries(cases))test(id+' needs an edge, tracks the scene and cancels on invalidation',()=>{
  const {before,trigger,live,invalid}=make(),lens=stories()
  assert.equal(stories().observe(trigger),null)
  for(const c of before)assert.equal(lens.observe(c),null)
  const e=lens.observe(trigger)
  assert.equal(e?.id,id)
  for(let i=0;i<=e.duration*30;i++){
    const t=i/30,c=live(t)
    assert.equal(lens.observe(c),null)
    const f=lens.shot(c,e,t)
    assert.ok([...f.eye,...f.target,f.fov].every(Number.isFinite))
    assert.ok(f.fov>=20&&f.fov<90)
  }
  assert.equal(lens.shot(invalid,e,1),null)
})
function attempt(id,change){
  const lens=stories(),{trigger,before}=cases[id]()
  before.forEach(lens.observe)
  change(trigger)
  return lens.observe(trigger)
}
test('a late page restores contact without a new entrance or a stale hold',()=>{
  const {trigger:c}=cases.reunion()
  const {state:s,dialogue:d,actor}=c
  d.line='Then the two slowly turn to face you.'
  const held=stageReunion(null,s,d,null,actor,true,.1,false)
  assert.equal(held.close,1)
  assert.equal(held.address,1)
  s.locked=0
  d.active=false
  assert.equal(stageReunion(held,s,d,null,actor,false,.1,false),undefined)
  assert.equal(stageReunion(null,s,d,null,actor,false,.1,false),undefined)
})
test('reloading after the reunion starts in the embrace without claiming another camera',()=>{
  const {trigger:c}=cases.reunion()
  const {state:s,dialogue:d,actor}=c
  const reduced=stageReunion(null,s,d,c.statement,actor,true,.1,true)
  assert.equal(reduced.close,1)
  assert.equal(reduced.squeeze,0)
  s.reunited=true
  s.locked=0
  // A dismissed escort can be ten tiles east and seven south, or
  // standing a couple of lifts higher than the smith.
  const [smith,wife]=s.objects
  Object.assign(wife,{x:smith.x+10,y:smith.y+7})
  const idle=stageReunion(null,s,{},null,null,false,.1,false)
  assert.equal(idle.close,1)
  assert.equal(idle.address,0)
  assert.equal(idle.framed,false)
  assert.equal(stageReunion(null,{...s,objects:[smith,{...wife,z:2}]},{},null,null,false,.1,false).y,0)
  const elsewhere=stageReunion(idle,s,{active:true,face:143},null,{npc:143},true,.1,false)
  assert.equal(elsewhere.framed,false)
  assert.equal(elsewhere.yaw,idle.yaw)
  for(const change of [{x:270},{z:4},{hostile:1},{hp:0},{asleep:true},{shape:317}]){
    const state={...s,objects:[idle.trent,{...idle.rowena,...change}]}
    assert.equal(stageReunion(idle,state,{},null,null,false,.1,false),undefined)
  }
})
test('only the correct seat, orientation, lift and posture qualify',()=>{
  for(const modify of [
    c=>c.objects.pop(), c=>{c.objects[1]={...chair,frame:22}},
    c=>{c.objects[1]={...chair,shape:897}}, c=>{c.actor.y--},
    c=>{c.actor.z=0}, c=>{c.actor.frame=16}, c=>{c.people.get(c.actor.id).seat={id:99}},
    c=>{c.people.get(c.actor.id).seat=null}, c=>{c.people.get(c.actor.id).model.visible=false},
    c=>{c.dialogue.line='Yes, Avatar?'}
  ])assert.equal(attempt('throne',modify),null)
  assert.equal(attempt('throne',c=>{c.dialogue.line='"Welcome, my friend," he says, embracing you.'}).id,'throne')
})
test('a costume, an invitation, unrelated speech or Batlin in the Gate chamber do not count',()=>{
  for(const [id,line] of [['theatre','Missing costume'],
     ['theatre','An invitation to audition'],['lucy','Drinks?'],
     ['batlin','Book of Fellowship questions']])
    assert.equal(attempt(id,c=>{c.dialogue.line=line}),null)
  assert.equal(attempt('batlin',c=>{c.actor.npc=301}),null)
  assert.equal(attempt('batlin',c=>{c.actor.x=2597;c.state.x=2598}),null)
  assert.equal(attempt('lucy',c=>{c.dialogue.choosing=true}),null)
  assert.equal(attempt('theatre',c=>{c.dialogue.bark=true}),null)
})
test('continue through matching lines and follow the live speaker; end when the player gets choices',()=>{
  const {before,trigger}=cases.lucy(),lens=stories()
  before.forEach(lens.observe)
  const event=lens.observe(trigger),f=lens.shot(trigger,event,1)
  const patron={...trigger.actor,npc:38,id:75,x:918}
  trigger.people.set(patron.id,human(patron))
  const live=trigger.people.get(trigger.actor.id)
  live.model.position.x+=.23
  assert.ok(Math.abs(lens.shot(trigger,event,1).target[0]-f.target[0]-.23)<1e-6)
  trigger.dialogue.line='Everyone in the Blue Boar laughs.'
  trigger.dialogue.lineId++
  assert.equal(lens.observe(trigger),null)
  assert.equal(lens.shot(trigger,event,1).subject,trigger.actor.id,'no unplanned cast change')
  trigger.dialogue.choosing=true
  assert.deepEqual(lens.shot(trigger,event,1),{finished:true})
})
test('a present patron can react, and departure falls back to Lucy',()=>{
  const {before,trigger}=cases.lucy(),lens=stories()
  before.forEach(lens.observe)
  const patron={...trigger.actor,npc:38,id:75,x:918}
  trigger.people.set(patron.id,human(patron))
  const event=lens.observe(trigger)
  trigger.dialogue.line='Everyone in the Blue Boar laughs.'
  assert.equal(lens.shot(trigger,event,1).subject,patron.id)
  trigger.people.get(patron.id).model.visible=false
  assert.equal(lens.shot(trigger,event,1).subject,trigger.actor.id)
  trigger.people.delete(patron.id)
  assert.equal(lens.shot(trigger,event,1).subject,trigger.actor.id)
})
test('the last dialogue tick still requires the original actor, seat and location',()=>{
  for(const id of Object.keys(talk)){
    const {before,trigger,live}=cases[id](),lens=stories()
    before.forEach(lens.observe)
    const e=lens.observe(trigger)
    for(const change of [c=>{c.actor=null},c=>c.people.clear(),c=>{c.state.objects=[]},
      c=>{c.state.x+=32},c=>{c.actor.asleep=true},c=>{c.state.z=9}]){
      const c=live(1)
      c.dialogue.active=false
      change(c)
      assert.equal(lens.shot(c,e,1),null)
    }
    const c=live(1)
    c.dialogue.active=false
    assert.deepEqual(lens.shot(c,e,1),{finished:true})
    if(id==='throne'){c.objects.pop();assert.equal(lens.shot(c,e,1),null)}
  }
})
test('the inspected body is the camera subject, including the rear stall',()=>{
  for(const id of Object.keys(floor)){
    const {before,trigger}=cases[id](),lens=stories()
    before.forEach(lens.observe)
    const e=lens.observe(trigger)
    assert.equal(lens.shot(trigger,e,3).subject,trigger.objects[0].id)
    if(id==='stables')assert.equal(lens.shot(trigger,e,7).subject,trigger.objects[1].id)
  }
})
test('the workshop must have moved from storage before cutting',()=>{
  const lens=stories(),{before,trigger}=cases.alagner()
  before.forEach(lens.observe)
  trigger.objects[0].z=6
  assert.ok(needsSurvey(trigger.state,trigger.objects,trigger.flag))
  assert.equal(lens.observe(trigger),null)
  trigger.objects[0].z=1
  assert.equal(needsSurvey(trigger.state,trigger.objects,trigger.flag),false)
  assert.equal(lens.observe(trigger).id,'alagner')
})
test('a blocked discovery or a long gap cannot queue a shot for a later survey',()=>{
  for(const blocked of [false,true]){
    const lens=stories(),{before,trigger,live}=cases.alagner()
    before.forEach(lens.observe)
    trigger.objects[0].z=6
    trigger.blocked=blocked
    assert.equal(lens.observe(trigger),null)
    assert.equal(lens.observe(live(blocked?.1:10)),null)
  }
})
test('a later inspection cannot replay a discovery after the quest advanced',()=>{
  for(const [id,[,,,,,cue]] of Object.entries(floor)){
    const lens=stories(),ctx=scene(id)
    assert.equal(lens.observe(ctx),null)
    ctx.state.y--
    assert.equal(lens.observe(ctx),null)
    ctx.cue[cue]=1
    assert.equal(lens.observe(ctx),null)
    ctx.cue[cue]++
    assert.equal(lens.observe(ctx),null)
  }
})
