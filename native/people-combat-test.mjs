import test from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {registerModules} from './modules.mjs'

registerModules(resolve(import.meta.dirname,'../dist'))
const T=await import('./three.mjs')
const {battlePose,meleeStep}=await import('../dist/first-person/people-combat.js')
const {companionGear}=await import('../dist/first-person/people-gear.js')

test('melee waits for the native cue, drives through contact and settles',()=>{
  for(const fps of [30,60,120]){
    const o={id:1,hp:12,human:true,incomingMs:120,attackPhase:2,frame:6}
    const entry={o},state={combat:true}
    function advance(seconds){
      let pose
      for(let i=0;i<Math.round(seconds*fps);i++)pose=battlePose(entry,state,1/fps)
      return pose
    }
    assert.ok(advance(.1).wind<.65)
    assert.equal(advance(.4).thrust,0,'a paused warning cannot trigger a stroke')
    o.incomingMs=0
    assert.ok(advance(.1).thrust>.85)
    assert.equal(advance(.1).follow,0)
    delete o.incomingMs
    o.attackPhase=0
    assert.ok(advance(.1).follow>.9,'a held sprite frame should allow follow-through')
    assert.ok(advance(.4).thrust<.01)
    o.frame=3
    assert.equal(advance(.1),undefined)
  }
})

test('a companion reaches full extension on the final native hold',()=>{
  const o={id:2,hp:20,human:true,party:true}
  const entry={o}
  function tick(frame,attackPhase){
    o.frame=frame
    o.attackPhase=attackPhase
    let pose
    for(let i=0;i<12;i++)pose=battlePose(entry,{combat:true},1/60)
    return pose
  }
  assert.ok(tick(3,1).wind>.7)
  assert.ok(tick(5,2).thrust<.1)
  assert.ok(tick(6,2).thrust<.25)
  assert.ok(tick(6,0).thrust>.95)
  assert.ok(tick(6,0).follow>.5)
})

test('only real damage or a new parry causes recoil, and smithing is not an attack',()=>{
  const o={id:8,hp:12,human:true,frame:6,schedule:13}
  const entry={o},state={combat:true}
  assert.equal(battlePose(entry,state,.05),undefined)
  o.schedule=0
  assert.equal(battlePose(entry,state,.1).flinch,0)
  state.counterTarget=o.id
  state.parries=1
  const recoil=battlePose(entry,state,1/60).flinch
  assert.ok(recoil>0&&recoil<1)
  const peak=battlePose(entry,state,.05).flinch
  assert.ok(peak>recoil)
  const next=battlePose(entry,state,.05)
  assert.ok(next.flinch<peak)
  assert.equal(next.follow,0)
  const fading=next.flinch
  entry.flinch=1
  assert.ok(battlePose(entry,state,.05).flinch>fading)
  for(const flags of [{incapacitated:1},{asleep:1},{hp:0}]){
    assert.equal(battlePose({o:{...o,...flags}}, {},.1),undefined)
  }
})

test('ranged and creature poses keep their native holds',()=>{
  for(const flags of [{human:true,ranged:1},{human:false}]){
    const entry={o:{...flags,id:1,hp:30,attackPhase:2,frame:9}}
    for(let i=0;i<12;i++)battlePose(entry,{},.05)
    const pose=battlePose(entry,{},.05)
    assert.ok(pose.thrust>.99)
    assert.equal(pose.follow,0)
  }
})

test('the sword passes across and down while both hands track their grips',t=>{
  function joint(parent,x,y,z){
    const bone=new T.Bone()
    bone.pivot=new T.Vector3(x,y,z)
    bone.position.copy(bone.pivot)
    if(parent){parent.add(bone);bone.position.sub(parent.pivot)}
    return bone
  }
  const trunk=joint(null,0,.08,0)
  const sides=[-1,1].map(k=>{
    const upper=joint(trunk,k*.222,.502,-.053)
    return {k,upper,fore:joint(upper,k*.335,.256,-.103)}
  })
  const gear=companionGear(trunk,sides,false,'farmer')
  t.after(()=>gear.dispose())
  const actor={id:1,hp:20,party:true,human:true,weapon:707,shield:543}
  const entry={o:actor}
  function sample(frame,frames){
    actor.frame=frame
    let tip
    for(let i=0;i<frames;i++){
      gear.pose({actor,battle:battlePose(entry,{combat:true},1/60)},0,0,false)
      for(const {k,fore} of sides){
        const item=trunk.getObjectByName(k<0?'Readied item':'Readied shield')
        const palm=fore.localToWorld(new T.Vector3(.402*k,-.104,.031).sub(fore.pivot))
        assert.ok(palm.distanceTo(item.getWorldPosition(new T.Vector3()))<1e-6)
        if(k<0)tip=item.localToWorld(new T.Vector3(0,.85,0))
      }
    }
    return tip
  }
  const raised=sample(4,12),extended=sample(6,7),swept=sample(3,6)
  assert.ok(extended.z>raised.z+.6)
  assert.ok(swept.x>extended.x+.2&&swept.y<extended.y-.2)
})

function duel(fps){
  const anchor=new T.Vector3(1076,0,2217)
  const model=new T.Group()
  model.position.copy(anchor)
  model.rotation.y=-Math.PI/2
  const sword=new T.Mesh(new T.BoxGeometry(.02,.85,.04).translate(0,.275,0))
  sword.name='Readied item'
  model.add(sword)
  const o={id:1,party:true,hp:28,weapon:599,meleeTarget:2,meleeMs:1000}
  const entry={anchor,model,o}
  const troll={o:{shape:533},model:new T.Group()}
  troll.model.position.set(1072.5,0,2213.5)
  const people=new Map([[2,troll]]),solids=[]
  function step(flags={}){
    const move={travel:0,...flags}
    const press=meleeStep(entry,people,solids,move,1/fps)
    if(press){
      assert.ok(Math.abs(press.position.distanceTo(model.position)-move.travel)<1e-6)
      assert.ok(move.travel<=9/fps+1e-6)
      model.position.copy(press.position)
      model.rotation.y=press.yaw
    }
    o.meleeMs=Math.max(0,o.meleeMs-1000/fps)
    return press
  }
  return {entry,model,anchor,troll,o,people,solids,step}
}

test('Dupre runs into sword reach on the diagonal of a two-tile troll, plants and recovers',()=>{
  for(const fps of [24,60,120]){
    const {entry,model,anchor,troll,o,people,step}=duel(fps)
    const tile=anchor.clone(),center=troll.model.position
    assert.ok(tile.distanceTo(center)>4.9)
    for(let i=0;i<fps;i++)step()
    assert.deepEqual(anchor,tile)
    const planted=model.position.clone()
    assert.ok(planted.distanceTo(center)>1.25)
    const edge=model.localToWorld(new T.Vector3(.13,1.15,1.19))
    assert.ok(edge.setY(0).distanceTo(center)<.32,'blade inside the torso on contact')
    delete o.meleeTarget
    for(let i=0;i<fps;i++)step()
    assert.deepEqual(model.position,planted,'hold ground between consecutive swings')
    o.meleeTarget=2
    step()
    delete o.meleeTarget
    people.delete(2)
    for(let i=0;i<fps*.2;i++)step()
    assert.deepEqual(model.position,planted,'no snap back on a lethal hit')
    for(let i=0;i<2*fps;i++)step()
    assert.equal(entry.press,undefined)
    assert.ok(model.position.distanceTo(tile)<.002)
  }
})

test('party steps stop at solid scenery and never follow a ranged, absent or upstairs target',()=>{
  const {entry,model,anchor,troll,o,people,solids,step}=duel(60)
  o.ranged=true
  assert.equal(step(),undefined)
  o.ranged=false
  o.meleeTarget=3
  assert.equal(step(),undefined)
  o.meleeTarget=2
  troll.model.position.y=1
  assert.equal(step(),undefined)
  troll.model.position.y=0
  assert.deepEqual(model.position,anchor)
  const box=new T.Box3(new T.Vector3(1074,-1,2210),new T.Vector3(1074.5,2,2220))
  solids.push({o:{solid:true},box})
  for(let i=0;i<60;i++)step()
  assert.ok(model.position.x>box.max.x+.2&&model.position.x<anchor.x)
  assert.equal(box.max.x,1074.5)
  assert.equal(step({warp:true}),undefined)
  assert.equal(entry.press,undefined)
})
