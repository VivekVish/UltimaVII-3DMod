import {test} from 'node:test'
import {rituals,needsSurvey,generatorQuake} from '../../dist/first-person/cinematics/rituals.js'
import {moveAt} from '../../dist/first-person/cinematics/forsythe.js'
import assert from 'node:assert/strict'
import {cases,machine,machines,hall,gate,well,object,forsytheFrame,smithy} from './rituals-fixtures.mjs'

test('Trent waits for the same cage to close, even if the survey catches his speech first',()=>{
  const d=rituals(),open=smithy(2,0)
  const survey=c=>needsSurvey(c.state,c.objects,c.flag)
  assert.equal(survey(open),true)
  assert.equal(survey({...open,flag:id=>id===0x1a8}),false)
  // The fixed survey holds the cage while only the actor moves.
  open.state.objects=[open.objects[1]]
  for(let i=0;i<40;i++)assert.equal(d.observe({...open,elapsed:i/10}),null)
  const c=smithy(1,4,true)
  c.state.objects=[c.actor]
  assert.equal(survey(c),false)
  c.statement={face:142,lineId:14,text:c.dialogue.line+' A second page.'}
  c.dialogue.line='A second page.'
  const event=d.observe(c)
  assert.equal(event.id,'soulcage')
  let strikes=0
  for(let i=0;i<40;i++){
    const lens=d.shot(c,event,i*.12)
    if(lens.impact)strikes++
    assert.equal(typeof lens.pose,'function')
  }
  assert.equal(strikes,1)
  c.statement.lineId++
  assert.equal(d.shot(c,event,2),null,'ignore a previous line')
})

test('empowering, swapping or revisiting the cage cannot stand in for completion',()=>{
  for(const change of [
    c=>{c.objects[0].frame=0},c=>{c.objects[0].id++},c=>{c.objects[0].x++},
    c=>{c.flag=id=>id===0x1cf},c=>{c.state.objects=[]},c=>{c.people.clear()},
    c=>{c.actor.asleep=true},c=>{c.dialogue.line='Greetings.'},c=>{c.actor.npc=144}
  ]){
    const d=rituals(),c=smithy(1,.1,true)
    d.observe(smithy(2,0))
    change(c)
    assert.equal(d.observe(c),null)
    assert.equal(d.observe(smithy(1,.2,true)),null)
  }
})

test('without the handoff line, the shot ends on the finished cage',()=>{
  const d=rituals()
  d.observe(smithy(2,0))
  const c=smithy(1,.1),event=d.observe(c)
  assert.ok(d.shot(c,event,3).eye)
  assert.deepEqual(d.shot(c,event,3.2),{finished:true})
})

for(const [id,fixture] of Object.entries(cases))test(id+' requires a real edge and keeps a valid subject at 30 fps',()=>{
  const {before,trigger,live,invalid}=fixture()
  const lens=rituals()
  assert.equal(rituals().observe(trigger),null,'no replay on cold load')
  for(const ctx of before)assert.equal(lens.observe(ctx),null)
  const event=lens.observe(trigger)
  assert.equal(event?.id,id)
  for(let i=0;i<=event.duration*30;i++){
    const t=i/30,ctx=live(t)
    assert.equal(lens.observe(ctx),null,'sustained conditions must not retrigger')
    const frame=lens.shot(ctx,event,t)
    assert.ok(frame)
    assert.ok([...frame.eye,...frame.target,frame.fov].every(Number.isFinite))
    assert.ok(frame.fov>=20 && frame.fov<=80)
    assert.ok(ctx.objects.some(o=>o.id===frame.subject))
    assert.ok(Math.abs(ctx.state.x-frame.eye[0])<ctx.fixed.radius && Math.abs(ctx.state.y-frame.eye[2])<ctx.fixed.radius)
  }
  assert.equal(lens.shot(invalid,event,1),null)
  assert.equal(lens.shot({...trigger,objects:[]},event,1),null)
  for(const skip of [{map:1},{vision:1},{ship:{}},{wizardEye:1},{dead:1},{x:800,y:800}])
    assert.equal(lens.shot({...trigger,state:{...trigger.state,...skip}},event,1),null)
})
test('a live generator flag can precede the movement sample that returns the party',()=>{
  for(const id of Object.keys(machines)){
    const {before,trigger,live}=machine(id)
    const inside={...before[0],elapsed:.43,flag:trigger.flag}
    const d=rituals()
    d.observe(before[0])
    assert.equal(d.observe(inside),null)
    assert.equal(d.observe({...inside,elapsed:.46}),null)
    assert.equal(d.observe(trigger)?.id,id)
    assert.equal(d.observe(live(.1)),null)
    const late=rituals()
    late.observe(before[0])
    late.observe(inside)
    assert.equal(late.observe(live(2)),null)
  }
})
test('the Cube camera is already moving before the first quake',()=>{
  const {before,trigger,live}=machine('cube'),d=rituals()
  d.observe(before[0])
  const e=d.observe(trigger)
  const start=d.shot(trigger,e,0),next=d.shot(live(.1),e,.1)
  assert.ok(start.eye[0]-next.eye[0]>.1)
  assert.equal(next.pose,undefined)
})
test('Cube burst follows the visible mesh and never repeats on a ruined shell',()=>{
  const f=machine('cube'),d=rituals()
  const body={visible:true,userData:{cinematicFrame:4}}
  const cubeShell=()=>body
  d.observe(f.before[0])
  assert.equal(d.observe({...f.trigger,cubeShell:()=>null}),null)
  const e=d.observe({...f.live(.08),cubeShell})
  assert.equal(e.id,'cube')
  assert.equal(d.shot({...f.live(.08),cubeShell},e,0).pose,undefined)
  assert.equal(d.shot({...f.live(1.67),cubeShell},e,1.59).pose,undefined)
  body.userData.cinematicFrame=5
  assert.equal(typeof d.shot({...f.live(1.7),cubeShell},e,1.62).pose,'function')
  body.userData.cinematicFrame=3
  assert.equal(d.shot({...f.live(1.85),cubeShell},e,1.77),null)
  body.userData.cinematicFrame=7
  assert.equal(d.shot({...f.live(2),cubeShell},{...e},0),null)
  body.visible=false
  assert.equal(d.shot({...f.live(2),cubeShell},e,2),null)
})

test('only the live generator quake gets the collapse sound, even without a cinematic',()=>{
  for(const id of Object.keys(machines)){
    const {state,objects,flag}=machine(id).live(1.6)
    const match=(s,items=objects)=>generatorQuake(7,s,items,flag)
    assert.ok(match(state))
    assert.ok(match({...state,combat:1,locked:1},[objects[0]]),'the prism can already be in the pack')
    assert.ok(!match(state,[]))
    assert.ok(!match(state,machine(id).live(5).objects),'ordinary quake at a ruin')
    assert.ok(!generatorQuake(2,state,objects,flag))
    assert.ok(!generatorQuake(7,state,objects,()=>false))
    for(const change of [{map:1},{vision:1},{wizardEye:1},{x:800,y:800}])
      assert.ok(!match({...state,...change}))
  }
})

test('generators wait for a real loose prism after transfer and reject wrong prizes',()=>{
  for(const id of Object.keys(machines)){
    const {before,trigger,live}=machine(id), lens=rituals()
    lens.observe(before[0])
    const [shell,p]=trigger.objects
    assert.equal(lens.observe({...trigger,objects:[]}),null)
    for(const change of [{x:p.x+1},{z:1},{frame:5},{shape:968},{actor:1}]){
      assert.equal(lens.observe({...trigger,objects:[shell,{...p,...change}]}),null)
    }
    const e=lens.observe(trigger)
    assert.equal(e.id,id)
    assert.equal(lens.shot(trigger,e,1.3).subject,shell.id)
    assert.equal(lens.shot(live(4),e,4).subject,shell.id)
    lens.shot(live(4.5),e,4.5)
    const end=live(6.9)
    assert.equal(lens.shot(end,e,6.9).subject,p.id)
    assert.equal(lens.shot({...end,objects:[end.objects[0]]},e,6.91).subject,shell.id)
    assert.equal(lens.shot({...end,flag:()=>false},e,6.91),null)
    const fresh=rituals()
    fresh.observe(before[0])
    assert.equal(fresh.observe({...trigger,flag:()=>false}),null)
    assert.equal(fresh.observe({...trigger,objects:[],dt:2}),null)
    assert.equal(fresh.observe(trigger),null)
  }
})
test('barrier loss requires three correct matches and follows any final pedestal',()=>{
  for(let last=0;last<3;last++){
    const lens=rituals()
    lens.observe(gate(7^(1<<last),true,0,last))
    const ctx=gate(7,false,.23,last), e=lens.observe(ctx)
    assert.equal(e?.socket,last)
    assert.equal(lens.shot(ctx,e,.21).subject,70+last)
    assert.equal(lens.shot(ctx,e,2.1).subject,82)
    const end=lens.shot(ctx,e,e.duration)
    assert.deepEqual(end.target,[2599,2.25,2594])
    assert.equal(end.eye[1],end.target[1])
  }
  for(const change of [{x:2594},{z:2},{frame:2},{actor:1}]){
    const lens=rituals(), partial=gate(7,false,.2)
    lens.observe(gate(5,true,0))
    Object.assign(partial.objects.find(o=>o.id===71),change)
    assert.equal(lens.observe(partial),null)
  }
})
test('well needs a fresh freeSouls cue and the outcome flag',()=>{
  const lens=rituals()
  for(const ctx of [well(0,false,1,0),well(1,false,1,.2),well(1,true,0,.41)])assert.equal(lens.observe(ctx),null)
  assert.equal(lens.observe(well(2,true,0,.65)).id,'well')
})
test('Forsythe braces at the rim, tucks through the apex and falls inside the well',()=>{
  for(const radius of [2.45,3.6,5.4]){
    const start=moveAt(0,radius),takeoff=moveAt(.475,radius),apex=moveAt(.89,radius),end=moveAt(1.56,radius)
    assert.equal(start.r,radius)
    assert.ok(moveAt(.36,radius).height<-.1)
    assert.ok(Math.abs(takeoff.r-2.67)<1e-6&&takeoff.brace>.9)
    assert.ok(apex.height>.65&&apex.tuck>.95&&apex.r<2)
    assert.ok(end.height<-1&&Math.abs(end.r)<.1&&!end.brace&&!end.tuck)
  }
})

function beginWell() {
  const d=rituals()
  d.observe(forsytheFrame('before',0))
  const c=forsytheFrame('reflect',.05),e=d.observe(c)
  assert.ok(e?.performance && e.allowDialogue && e.allowLocked)
  assert.equal(d.shot(c,e,0).subject,c.actor.id)
  return {d,e}
}
test('the live Forsythe performance follows pages, then the real release, at the player’s pace',()=>{
  const {d,e}=beginWell()
  for(const [phase,t,age] of [
    ['reflect',.4,.4],['reflect',32,32],['farewell',32.25,0],['farewell',42.25,10],
    ['vault',43,0],['vault',44,1],['vault',56,13],['release',56.25,0],['release',60.5,4.25]
  ]) {
    const c=forsytheFrame(phase,t+.05)
    if(phase==='reflect' && t>1) {
      c.dialogue.line='More text.'
      c.statement.lineId=++c.dialogue.lineId
    }
    assert.equal(d.observe(c),null,'no second cut on the actual native cue')
    const p=d.shot(c,e,t)
    assert.ok(p && [...p.eye,...p.target,p.fov].every(Number.isFinite))
    assert.equal(e.phase,phase)
    assert.equal(e.age,age)
    if(phase==='release')assert.deepEqual(p,d.shot(c,{id:'well',bowl:e.bowl,duration:4.47},age))
    else assert.equal(typeof p.pose,'function')
  }
  assert.deepEqual(d.shot(forsytheFrame('release',61),e,60.73),{finished:true})
})
test('a paginated statement can open on a short page, but a stale statement or voice cannot',()=>{
  for(const bad of ['lineId','face','line',null]){
    const d=rituals(),c=forsytheFrame('reflect',.03)
    d.observe(forsytheFrame('before',0))
    c.dialogue.line='Well then,'
    c.dialogue.voice={statement:c.statement.text}
    if(bad==='line')c.dialogue.line='Discuss the town.'
    else if(bad)c.statement[bad]++
    assert.equal(d.observe(c)?.performance,!bad||undefined)
  }
  const c=forsytheFrame('reflect',.04),d=rituals()
  delete c.statement
  assert.equal(d.observe(c),null,'cold load on this line')
  assert.equal(d.observe(c),null,'staying on this page')
  d.observe(forsytheFrame('before',.1))
  assert.equal(d.observe(forsytheFrame('reflect',.2)).id,'well')
})
test('no staged substitution for the sacrifice when speaker, site, party or quest is wrong',()=>{
  for(const change of [
    c=>c.people.clear(),c=>c.state.objects=[],c=>c.actor=null,c=>c.actor.npc++,
    c=>c.actor.party=0,c=>c.actor.z=1,c=>c.actor.hp=0,c=>c.actor.shape=318,
    c=>c.actor.x=167,c=>c.people.get(147).model.position.x=152,
    c=>c.objects[0].frame=0,c=>c.state.x=190,c=>c.state.dungeon=1,
    c=>c.flag=id=>id===0x1bb,c=>c.flag=id=>id===0x1a2,c=>c.flag=()=>true,
    c=>c.dialogue.face=146,c=>c.dialogue.bark=true,c=>c.dialogue.lookAround=true,
    c=>c.dialogue.choosing=true,c=>c.dialogue.line='Other statement'
  ]){
    const start=rituals(),bad=forsytheFrame('reflect',.1)
    change(bad)
    start.observe(forsytheFrame('before',0))
    assert.equal(start.observe(bad),null,change.toString())
    const {d,e}=beginWell()
    assert.equal(d.shot(bad,e,.05),null,change.toString())
  }
  const d=rituals(),noActor=forsytheFrame('reflect',.1)
  noActor.people.clear()
  for(const c of [forsytheFrame('before',0),noActor,forsytheFrame('farewell',.2),forsytheFrame('vault',.3)])
    assert.equal(d.observe(c),null)
  assert.equal(d.observe(forsytheFrame('release',.4)).duration,4.47)
})
test('skipping a statement or changing speaker interrupts without a second shot or credit',async()=>{
  const {createDirector}=await import('../../dist/first-person/cinematics/controller.js')
  for(const bad of ['vault','before','release','other']){
    const d=createDirector()
    const draw=c=>{
      d.beginFrame()
      const p=d.plan(c)
      if(p)d.drawn()
      d.presented()
      return p
    }
    assert.equal(draw(forsytheFrame('before',0)),null)
    assert.ok(draw(forsytheFrame('reflect',.1)))
    const c=forsytheFrame(bad==='other'?'farewell':bad,.2)
    if(bad==='other')c.dialogue.face=29
    assert.equal(draw(c),null)
    assert.equal(draw(forsytheFrame('release',.31)),null)
    assert.equal(d.active,false)
    assert.equal(d.seen('well'),false)
  }
})
test('brief input gaps preserve the shot, and a pending native cue never brings the actor back',()=>{
  const {d,e}=beginWell()
  const gap=forsytheFrame('reflect',.21)
  gap.dialogue.active=false
  gap.actor=null
  assert.ok(d.shot(gap,e,.2))
  assert.ok(d.shot(forsytheFrame('farewell',.31),e,.3))
  assert.ok(d.shot(forsytheFrame('vault',.41),e,.4))
  const pending=well(0,true,0,2.1)
  pending.state.locked=1
  assert.equal(d.shot(pending,e,2.1).pose,undefined)
  assert.equal(d.shot(forsytheFrame('release',2.2),e,2.2).pose,undefined)
  assert.equal(e.phase,'release')
  assert.equal(d.shot(forsytheFrame('vault',2.31),e,2.3),null)
})
test('lever requires both wall records and actual movement, including a single-poll opening',()=>{
  const lens=rituals(), pulled=hall(3,0,1)
  lens.observe(hall(2,5,0))
  assert.equal(lens.observe(pulled).id,'lever')
  for(const ctx of [hall(3,5,.25),hall(3,5,2),hall(2,5,3),hall(2,0,4),{...pulled,objects:pulled.objects.slice(0,2)}])
    assert.equal(lens.observe(ctx),null)
  const delayed=rituals()
  delayed.observe(hall(2,5,0))
  assert.equal(delayed.observe({...hall(3,5,.31),dt:2}),null)
  assert.equal(delayed.observe(pulled),null)
})
test('Batlin, an undefeated Hook or live defenders block the gate on either survey',()=>{
  const actors=[
    {actor:1,shape:403,hp:0,x:2594,y:2598},
    {actor:1,shape:482,npc:301,hp:15,x:2594,y:2598},
    {actor:1,shape:506,npc:291,hostile:1,asleep:1,hp:0,x:2610,y:2596},
    {actor:1,shape:805,hostile:1,hp:17,x:2594,y:2602}
  ]
  for(const actor of actors)for(const fast of [false,true]){
    const f=cases.blackgate(), d=rituals(), interrupted=rituals()
    f.before.forEach(c=>{d.observe(c);interrupted.observe(c)})
    const bad=f.live(.1)
    if(fast)bad.state.objects=[actor]
    else bad.objects=[...bad.objects,actor]
    assert.equal(d.observe(bad),null)
    assert.equal(d.observe(f.live(.25)),null,'leaving the room does not fit a new prism')
    const event=interrupted.observe(f.trigger)
    assert.equal(interrupted.shot(bad,event,.1),null)
  }
  const other=rituals()
  other.observe(gate(5,true,0))
  const done=gate(7,false,.23)
  done.state.objects=[{actor:1,shape:805,hp:0,hostile:1,x:2594,y:2602}]
  assert.equal(other.observe(done).id,'blackgate','an ordinary downed defender is not Hook')
})
test('a stale or incomplete fitting cannot unlock the camera',()=>{
  for(const sequence of [
    [gate(7,true,0),gate(7,false,.3)],
    [gate(1,true,0),gate(7,false,.2)],
    [gate(5,true,0),gate(7,true,.2),gate(7,false,100)],
    [gate(5,true,0),gate(7,true,.2),gate(7,true,1),gate(7,false,2)],
    [gate(5,true,0),gate(7,true,.2),{...gate(7,true,.3),blocked:true},gate(7,false,.4)],
    [gate(5,true,0),gate(7,true,.2),gate(7,false,.1)]
  ]){
    const d=rituals()
    for(const c of sequence)assert.equal(d.observe(c),null)
  }
  const f=cases.blackgate(),d=rituals()
  f.before.forEach(c=>d.observe(c))
  f.trigger.objects.find(o=>o.id===71).id=999
  assert.equal(d.observe(f.trigger),null)
})
test('any remaining chamber barrier and replacement prisms invalidate an open-gate view',()=>{
  const f=cases.blackgate(),d=rituals()
  f.before.forEach(c=>d.observe(c))
  const e=d.observe(f.trigger)
  const blocked=f.live(.7)
  blocked.objects.push(object(168,4,2611,2594,2,212))
  assert.equal(d.shot(blocked,e,.7),null)
  const changed=f.live(1.3)
  changed.objects.find(o=>o.id===72).id=801
  assert.equal(d.shot(changed,e,1.3),null)
})
test('the world clock expires earlier lever, well and generator observations despite capped dt',()=>{
  for(const id of ['soulcage','well','lever','sphere','tetra','cube']){
    const f=cases[id](),d=rituals()
    f.before.forEach(c=>d.observe(c))
    assert.equal(d.observe({...f.trigger,elapsed:100,dt:.016}),null,id)
    assert.equal(d.observe({...f.live(.1),elapsed:100.1}),null,id)
  }
  const f=cases.tetra(),d=rituals()
  d.observe(f.before[0])
  d.observe({...f.trigger,objects:[]})
  assert.equal(d.observe(f.live(3)),null,'a missing prize cannot start a late cutaway')
})
test('an interrupted release, replacement well or different switch cannot resume the shot',()=>{
  const f=cases.well(),d=rituals()
  f.before.forEach(c=>d.observe(c))
  const e=d.observe(f.trigger), replacement=f.live(.21)
  replacement.objects[0].id=888
  assert.equal(d.shot(replacement,e,.21),null)
  assert.equal(d.shot({...f.live(.2),dialogue:{active:true}},e,.2),null)
  const h=cases.lever(),m=rituals()
  h.before.forEach(c=>m.observe(c))
  const pulled=m.observe(h.trigger),different=h.live(.5)
  different.objects[0].id=999
  assert.equal(m.shot(different,pulled,.5),null)
})
test('detailed survey is scoped to locations and outstanding changes',()=>{
  const poll=c=>needsSurvey(c.state,c.objects,c.flag)
  for(const c of [well(0,true,1,0),hall(2,5,0),gate(5,true,0),machine('tetra').trigger])assert.equal(poll(c),true)
  assert.equal(poll(machine('sphere').live(3)),true,'keep sampling during the longer collapse')
  for(const c of [well(1,true,0,0),hall(3,0,1),gate(7,false,1),machine('sphere').live(5)])assert.equal(poll(c),false)
  assert.equal(needsSurvey({map:0,x:714,y:120,z:0},null,()=>assert.fail()),false)
})
