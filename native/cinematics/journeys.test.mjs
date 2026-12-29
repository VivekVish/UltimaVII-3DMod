import {test} from 'node:test'
import {journeys,needsSurvey} from '../../dist/first-person/cinematics/journeys.js'
import assert from 'node:assert/strict'
import {cases,gate,answer,bridge,boat,context,walk} from './journeys-fixtures.mjs'

for(const [name,sample] of Object.entries(cases))test(name+' fires on the action and follows live motion',()=>{
  const {before,trigger,live,invalid}=sample()
  const lens=journeys()
  assert.equal(journeys().observe(trigger),null,'loading does not reproduce an edge')
  for(const c of before)assert.equal(lens.observe(c),null)
  const e=lens.observe(trigger)
  assert.equal(e?.id,name)
  for(let i=0;i<=e.duration*30;i++){
    const t=i/30,ctx=live(t)
    assert.equal(lens.observe(ctx),null)
    const frame=lens.shot(ctx,e,t)
    assert.ok(frame)
    assert.ok([...frame.eye,...frame.target,frame.fov].every(Number.isFinite))
    assert.ok(frame.fov>=20&&frame.fov<90)
  }
  assert.equal(lens.shot(invalid,e,1),null)
})
test('permission and physical movement must both be present',()=>{
  const lens=journeys()
  for(const ctx of [gate(0,0,false),gate(1,.3,false),gate(5,.5),gate(5,.8)])assert.equal(lens.observe(ctx),null)
  const south=journeys()
  assert.equal(south.observe(answer(0,0,false,2334)),null)
  const speaking=answer(4,.3,true,2334)
  assert.equal(south.observe(speaking),null)
  assert.equal(south.observe(gate(4,.9,true,2334)).id,'gate')
})
test('loaded permission, a later reopening or a winch cannot replay the password scene',()=>{
  for(const seq of [
    [answer(0,0,true),answer(1,.3,true),gate(4,1)],
    [gate(0,0,false),gate(1,.3,true),gate(4,1)],
    [answer(0,0,false,2097,258),answer(1,.3,true,2097,258),gate(4,1)],
    [answer(0,0,false,2334,257),answer(1,.3,true,2334,257),gate(4,1,true,2334)],
    [answer(0,0,false),gate(1,6),gate(4,7)],
    [answer(0,0,false),answer(0,.1,true),gate(0,1),gate(1,5)]
  ]){
    const lens=journeys()
    for(const c of seq)assert.equal(lens.observe(c),null)
  }
  const lens=journeys(),c=cases.gate()
  for(const tick of c.before)lens.observe(tick)
  assert.equal(lens.observe(c.trigger)?.id,'gate')
  for(const tick of [gate(4,1),gate(0,2),answer(0,2.1,true),gate(1,3)])assert.equal(lens.observe(tick),null)
})
test('do not wait indefinitely or carry the guard cue into a different conversation or gate',()=>{
  for(const interruption of [
    answer(4,9,true),
    {...answer(2,.4,true),dialogue:{active:true,face:37}},
    {...answer(2,.4,true),blocked:true},
    {...gate(2,.4),state:{...gate(2,.4).state,combat:1}},
    gate(2,.4,true,2334),context(1015,2125,.4),gate(0,.4)
  ]){
    const lens=journeys()
    for(const c of [answer(0,0,false),answer(1,.25,true),interruption,gate(4,10)])assert.equal(lens.observe(c),null)
  }
})
test('prompt dismissal and simultaneous grant/lift are valid at both gates',()=>{
  for(const y of [2097,2334]){
    const lens=journeys()
    const talking=answer(0,0,false,y)
    talking.actor=null
    assert.equal(lens.observe(talking),null)
    assert.equal(lens.observe(gate(1,.28,true,y)).id,'gate')
  }
})
test('a bark or a watchman missing from the live sample cannot grant permission',()=>{
  for(const change of [c=>c.dialogue.bark=true,c=>{c.actor=null;c.state.objects=[]}]){
    const lens=journeys(),guard=answer(0,0,false)
    change(guard)
    assert.equal(lens.observe(guard),null)
    assert.equal(lens.observe(gate(1,.28)),null)
  }
})
test('a stale native dialog bit on the dismissal frame leaves the fresh lift eligible',()=>{
  const lens=journeys(),stale=gate(2,.4)
  stale.state.dialog=1
  for(const tick of [answer(0,0,false),answer(1,.26,true),stale])assert.equal(lens.observe(tick),null)
  assert.equal(lens.observe(gate(2,.44))?.id,'gate')
})
test('survey refresh is requested at the permitted gate and linked winches',()=>{
  for(const c of [gate(0,0),bridge(515,0,0)])assert.equal(needsSurvey(c.state,c.objects,c.flag),true)
  for(const c of [gate(0,0,false),gate(4,0),gate(5,0),bridge(870,0,0),walk(1)])assert.equal(needsSurvey(c.state,c.objects,c.flag),false)
})
test('a failed crank or raising the bridge does not start a shot',()=>{
  const lens=journeys()
  for(const c of [bridge(870,0,0),bridge(870,1,.1),bridge(515,1,.2),bridge(515,0,.3),bridge(515,0,.5)])assert.equal(lens.observe(c),null)
  assert.equal(lens.observe(bridge(870,0,1)).id,'bridge','one poll may skip the transition frames')
})
test('the light bridge snapshot wins over stale fixed props',()=>{
  const lens=journeys(),a=bridge(515,0,0),b=bridge(515,1,.1)
  lens.observe(a)
  b.objects=a.objects
  assert.equal(lens.observe(b)?.id,'bridge')
})
test('a stale survey alone cannot start or sustain a moving bridge',()=>{
  const lens=journeys(),f=cases.bridge(),stale=f.live(.6)
  stale.state.objects=[]
  lens.observe(f.before[0])
  assert.equal(lens.observe(stale),null)
  lens.observe(f.before[0])
  const event=lens.observe(f.trigger)
  assert.equal(lens.shot(stale,event,.6),null)
})
test('restoring mid-journey, turning the ship or landing do not replay departure',()=>{
  const afloat=journeys(),air=journeys()
  for(const c of [boat(false,0,0),boat(false,.2,0,1),boat(false,.4,0,2)])assert.equal(afloat.observe(c),null)
  for(const c of [boat(true,0,10),boat(true,.2,9,0,true),boat(true,.4,3,0,true)])assert.equal(air.observe(c),null)
  const sail=journeys()
  sail.observe(context(1018,823,0))
  sail.observe(boat(false,.1,0))
  const turn=boat(false,.3,0)
  Object.assign(turn.state.ship,{dir:1,w:22,d:6,x:1028,y:822})
  assert.equal(sail.observe(turn),null)
})
test('standing still, grazing a road, walking indoors or next to walls cannot start travel',()=>{
  for(const mode of ['still','side','indoors','walls','manual']){
    const lens=journeys()
    for(let i=0;i<15;i++){
      const c=walk(i)
      if(mode==='still')c.state.x=1350
      if(mode==='side')c.state.y+=8
      if(mode==='indoors')c.state.inside=1
      if(mode==='walls')c.objects.push({x:c.state.x+3,y:c.state.y+1,z:0,w:1,d:1,h:6,solid:1})
      if(mode==='manual')c.autoWalk=false
      assert.equal(lens.observe(c),null)
    }
  }
})

test('the gate dolly stays below the two-unit opening in the upper walkway',()=>{
  const c=cases.gate(),lens=journeys()
  for(const tick of c.before)lens.observe(tick)
  const e=lens.observe(c.trigger)
  for(const t of [0,1,3,e.duration]){
    const p=lens.shot(c.live(t),e,t)
    assert.ok(p.eye[1]<1.9&&p.target[1]<1.9)
  }
})
test('a departure faces the clear side of the harbour and does not flip midshot',()=>{
  const c=cases.ship(),lens=journeys()
  for(const tick of c.before)lens.observe(tick)
  const cells=new Uint16Array(97*97)
  for(let i=0;i<cells.length;i++)if(i%97<47)cells[i]=0x8008
  c.trigger.fixed={x:1018,y:823,radius:48,cells}
  const e=lens.observe(c.trigger)
  for(const t of [0,1,3,6,e.duration]){
    const frame=c.live(t)
    assert.ok(lens.shot(frame,e,t).eye[0]<frame.hull.x)
  }
})
