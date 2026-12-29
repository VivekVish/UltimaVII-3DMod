import test from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {registerModules} from './modules.mjs'

registerModules(resolve(import.meta.dirname,'../dist'))
const T=await import('./three.mjs')
const {battlePose}=await import('../dist/first-person/people-combat.js')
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
