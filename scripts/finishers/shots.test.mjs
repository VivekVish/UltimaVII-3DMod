import assert from 'node:assert/strict'
import test from 'node:test'
import {createSelector,shots} from './shots.js'

function hit(id,serial){
  const {weapon,enemy}=shots[id]
  return {serial,weapon,victim:{shape:enemy,hostile:1},playerKill:true,confirmedDead:true,clearView:true}
}

test('each exact pairing can play by default, with a new roll for a later kill',()=>{
  for(const name of Object.keys(shots)){
    const rolls=[.2,.199]
    const s=createSelector({random:()=>rolls.shift()})
    assert.equal(s.enabled,true)
    assert.equal(s.select(hit(name,1),0),undefined)
    assert.equal(s.select(hit(name,1),10),undefined)
    assert.equal(s.select(hit(name,2),10),name)
    assert.deepEqual(rolls,[])
  }
})

test('the 45 second gap covers every weapon and consumes duplicate events',()=>{
  const s=createSelector({random:()=>0})
  assert.equal(s.select(hit('sword',1),0),'sword')
  assert.equal(s.select(hit('hammer',2),44.999),undefined)
  assert.equal(s.select(hit('hammer',2),45),undefined)
  assert.equal(s.select(hit('bolt',3),45),'bolt')
  assert.equal(s.select(hit('storm',4),90),'storm')
})

test('the switch suppresses playback without queuing missed kills',()=>{
  const s=createSelector({random:()=>0,enabled:false})
  assert.equal(s.select(hit('bolt',1),0),undefined)
  s.enabled=true
  assert.equal(s.select(hit('bolt',1),1),undefined)
  assert.equal(s.select(hit('storm',2),2),'storm')
  s.enabled=false
  assert.equal(s.select(hit('hammer',3),130),undefined)
})

test('unconfirmed or unsuitable events never roll',()=>{
  const s=createSelector({random:()=>assert.fail('unexpected roll')})
  let serial=0
  for(const skip of [{weapon:600},{confirmedDead:false},{clearView:false},{busy:true},{playerKill:false},{victim:null}]){
    assert.equal(s.select({...hit('sword',++serial),...skip},1),undefined)
  }
  for(const skip of [{hostile:0},{party:1},{asleep:true},{downed:true},{shape:1}]){
    const e=hit('sword',++serial)
    assert.equal(s.select({...e,victim:{...e.victim,...skip}},1),undefined)
  }
})
