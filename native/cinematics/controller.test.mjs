import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cases,awayFromThrone,forsytheFrame} from './cases.mjs'
import {createDirector,clearView} from '../../dist/first-person/cinematics/controller.js'
import {sceneIds} from '../../dist/first-person/cinematics/cinematic-history.js'
assert.deepEqual(Object.keys(cases).sort(),[...sceneIds].sort())
function draw(d,c){
  d.beginFrame()
  const lens=d.plan(c)
  if(lens)d.drawn()
  d.presented()
  return lens
}
function prepare(f,d=createDirector()){
  for(const c of f.before)assert.equal(draw(d,c),null)
  return d
}
test('Cube cannot claim credit on a late arrival, stuck shell or lost geometry',()=>{
  const f=cases.cube()
  for(const mode of ['late','stuck','missing']){
    const d=prepare(f)
    const body={visible:true,userData:{cinematicFrame:mode==='late'?7:0}}
    const cubeShell=()=>body
    const first=draw(d,{...f.trigger,cubeShell})
    if(mode==='late')assert.equal(first,null)
    else{
      assert.ok(first)
      for(let i=1;i<=50 && d.active;i++){
        const t=i*.1
        const lens=draw(d,{...f.live(t),dt:.1,cubeShell:mode==='missing'?()=>null:cubeShell})
        if(lens)assert.equal(lens.pose,undefined)
      }
    }
    assert.equal(d.seen('cube'),false)
    assert.equal(d.active,false)
  }
})

for(const id of sceneIds){
  test(id+' • completes once and follows the save slot',()=>{
    const f=cases[id](),d=prepare(f)
    const earlier=d.capture({pose:{yaw:.18}})
    const p=draw(d,f.trigger)
    assert.ok(p)
    assert.equal(d.id,id)
    assert.equal(d.seen(id),false)
    let moved=false
    for(let i=1;i<=1000&&d.active;i++){
      const c=f.live(i/60)
      const q=draw(d,{...c,dt:1/60})
      assert.ok(q,'lost frame '+i)
      if(q.eye.some((v,k)=>Math.abs(v-p.eye[k])>.001))moved=true
    }
    assert.ok(moved)
    assert.equal(d.active,false)
    assert.equal(d.seen(id),true)
    const saved=d.capture({pose:{pitch:-.2},name:'A'})
    assert.deepEqual(saved.pose,{pitch:-.2,cinematics:{version:1,played:[id]}})
    d.restore(JSON.parse(JSON.stringify(saved)).pose)
    prepare(f,d)
    assert.equal(draw(d,f.trigger),null)
    d.restore(earlier.pose)
    prepare(f,d)
    assert.ok(draw(d,f.trigger))
    d.skip()
    assert.equal(draw(d,f.live(.1)),null)
    assert.ok(d.seen(id))
    d.restore()
    assert.equal(d.seen(id),false)
    assert.equal(draw(d,f.trigger),null,'loading partway through must not trigger')
  })
  test(id+' • fails closed before or during a shot',()=>{
    const f=cases[id]()
    for(const bad of [f.invalid,{...f.trigger,blocked:true},...[
      {combat:1},{wizardEye:1},{recovery:1},{targeting:1},{hp:0},{map:1},{vision:1},{deathBolt:0}
    ].map(changes=>({...f.trigger,state:{...f.trigger.state,...changes}}))]){
      const d=prepare(f)
      assert.ok(draw(d,f.trigger))
      assert.equal(draw(d,bad),null)
      assert.equal(d.active,false)
      assert.deepEqual(d.capture().pose.cinematics.played,[])
    }
    const d=prepare(f)
    assert.equal(draw(d,{...f.trigger,blocked:true}),null)
    assert.equal(draw(d,f.live(.1)),null)
    assert.equal(d.seen(id),false)
    d.restore()
    prepare(f,d)
    const p=draw(d,f.trigger)
    const box={min:{},max:{}}
    for(const [i,key] of ['x','y','z'].entries()){
      const m=(p.eye[i]+p.target[i])/2
      box.min[key]=m-.2
      box.max[key]=m+.2
    }
    const solids=[{o:{solid:1,z:0,id:-4},box}]
    assert.equal(clearView({...f.trigger,solids},p),false)
    assert.equal(draw(d,{...f.trigger,solids}),null)
    assert.equal(d.seen(id),false)
    d.restore()
    prepare(f,d)
    d.beginFrame()
    assert.ok(d.plan(f.trigger))
    d.drawn()
    d.beginFrame() // missed native presentation, no credit
    d.presented()
    assert.equal(d.active,false)
    assert.equal(d.seen(id),false)
  })
}
test('reunion uses the current narration and requires both spirits in the live survey',()=>{
  for(const scenario of ['split page','stale line','missing partner']){
    const f=cases.reunion(),d=prepare(f),c=f.trigger
    c.dialogue.line='The starcrossed lovers'
    if(scenario==='stale line')c.statement.lineId--
    if(scenario==='missing partner')c.state.objects=[c.actor]
    assert.equal(!!draw(d,c),scenario==='split page',scenario)
  }
})
test('Rowena can announce the embrace and F8 skips only the camera',()=>{
  const f=cases.reunion(),d=prepare(f),c=f.trigger
  c.actor=c.state.objects[1]
  c.dialogue.face=c.statement.face=144
  const original=structuredClone(c.dialogue)
  assert.ok(draw(d,c))
  d.skip()
  assert.equal(draw(d,c),null)
  assert.ok(d.seen('reunion'))
  assert.deepEqual(c.dialogue,original)
  assert.equal(c.state.reunited,false)
})
test('reunion holds through a page gap and speaker change, ending on choices or release',()=>{
  for(const choosing of [true,false]){
    const f=cases.reunion(),d=prepare(f)
    assert.ok(draw(d,f.trigger))
    const gap=f.live(.1)
    gap.dialogue={active:false}
    gap.state.dialog=0
    gap.statement=null
    assert.ok(draw(d,gap))
    assert.ok(draw(d,f.live(1.5)),'Rowena takes over before the quest flag changes')
    const end=f.live(1.6)
    end.dialogue.active=end.dialogue.choosing=choosing
    end.state.locked=end.state.dialog=+choosing
    assert.equal(draw(d,end),null)
    assert.ok(d.seen('reunion'))
  }
})
test('an already reunited couple cannot trigger the first embrace on a later visit',()=>{
  const f=cases.reunion(),d=prepare(f)
  const c=f.live(2)
  c.state.reunited=true
  c.flag=n=>n===0x1a6
  c.dialogue.line="They haven't released their embrace."
  c.statement.text=c.dialogue.line
  assert.equal(draw(d,c),null)
  c.dialogue.line=c.statement.text=f.trigger.dialogue.line
  assert.equal(draw(d,c),null)
  assert.equal(d.seen('reunion'),false)
})
test('first greeting elsewhere expires the audience even across save and reload',()=>{
  const f=cases.throne(),d=prepare(f)
  const before=d.capture().pose
  assert.equal(draw(d,awayFromThrone()),null)
  assert.equal(d.seen('throne'),false)
  const after=JSON.parse(JSON.stringify(d.capture().pose))
  assert.deepEqual(after.cinematics,{version:1,played:[],passed:['throne']})
  for(const reload of [false,true]){
    if(reload)d.restore(after)
    prepare(f,d)
    const later=f.live(1)
    later.dialogue.line='Yes, Avatar?'
    later.flag=n=>n===0x98
    assert.equal(draw(d,later),null)
    prepare(f,d)
    // Even an exact duplicate first line with a missing quest flag cannot
    // reuse the introduction that just happened away from the throne.
    assert.equal(draw(d,f.trigger),null)
    assert.equal(d.seen('throne'),false)
  }
  d.restore(before)
  prepare(f,d)
  assert.ok(draw(d,f.trigger))
})
test('standing up midway cancels the audience and later greetings cannot recover it',()=>{
  const f=cases.throne(),d=prepare(f)
  assert.ok(draw(d,f.trigger))
  const moved=f.live(.2)
  moved.actor.x+=5
  assert.equal(draw(d,moved),null)
  assert.equal(d.seen('throne'),false)
  prepare(f,d)
  assert.equal(draw(d,f.trigger),null)
  d.restore()
  prepare(f,d)
  assert.ok(draw(d,f.trigger))
  const menu=f.live(.5)
  menu.dialogue.choosing=true
  assert.equal(draw(d,menu),null)
  assert.equal(d.seen('throne'),true)
})
test('invalid frames take priority over skip and cannot start from stale events',()=>{
  const f=cases.gate(),d=prepare(f)
  assert.ok(draw(d,f.trigger))
  d.skip()
  assert.equal(draw(d,f.invalid),null)
  assert.equal(d.seen('gate'),false)
  d.restore()
  assert.equal(draw(d,f.live(4)),null)
})
test('the final narration waits for the vault and the well is credited only on release',()=>{
  const d=createDirector()
  let elapsed=0
  function page(name){
    const c=forsytheFrame(name,elapsed)
    c.dt=1/30
    elapsed+=c.dt
    return draw(d,c)
  }
  assert.equal(page('before'),null)
  for(const [name,n] of [['reflect',175],['farewell',156],['vault',90]]){
    for(let i=0;i<n;i++){
      const lens=page(name)
      assert.equal(typeof lens?.pose,'function')
      assert.equal(d.seen('well'),false)
      if(name==='vault'&&(i<46||i>49))assert.equal(d.vaulting,i<46)
    }
  }
  for(let i=0;i<134;i++){
    assert.ok(page('release'))
    assert.equal(d.seen('well'),false)
  }
  page('release')
  page('release')
  assert.ok(d.seen('well'))
  assert.equal(d.active,false)
  d.restore(d.capture().pose)
  page('before')
  assert.equal(page('reflect'),null)
})
test('reload invalidates a pending presentation',()=>{
  const f=cases.throne(),d=prepare(f)
  assert.ok(d.plan(f.trigger))
  d.drawn()
  d.restore({cinematics:{version:1,played:['gate']}})
  d.presented()
  assert.deepEqual(d.capture().pose.cinematics.played,['gate'])
})
