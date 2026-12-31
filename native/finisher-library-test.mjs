import test from 'node:test'
import assert from 'node:assert/strict'
import {anatomy} from '../dist/first-person/finishers/anatomy.js'
import {cadence,repertoire,sequence,weaponFamily} from '../dist/first-person/finishers/library.js'
import {playback,skipInput} from '../dist/first-person/finishers/playback.js'
import {strikes} from '../dist/first-person/finishers/strike-keys.js'

function sample(serial,revision=1){
  return {ready:1,revision,killSerial:serial,
    kill:{serial,age:0,weapon:707,victim:{hostile:1,shape:448}}}
}

test('first and later close-ups require 10–20 hostile kills shared by the party',()=>{
  for(let n=10;n<=20;n++){
    const clock=cadence(()=>(n-10+.5)/11)
    clock.observe(sample(0),true)
    for(const start of [0,n]){
      assert.equal(clock.remaining,n)
      assert.equal(clock.observe(sample(start+n-2),true),undefined)
      assert.equal(clock.remaining,2)
      // Two party kills in one update can finish the countdown.
      const last=sample(start+n)
      last.kill.killer={npc:4,party:1}
      assert.equal(clock.observe(last,true),last.kill)
      clock.played()
      assert.equal(clock.observe(last,true),undefined)
      assert.equal(clock.remaining,n)
    }
  }
})

test('restoring a partial countdown preserves progress until a successful shot rerolls it',()=>{
  const rolls=[0,1-Number.EPSILON]
  const clock=cadence(()=>rolls.shift())
  assert.equal(clock.remaining,10)
  for(const n of [20,19,6,1,0]){
    clock.restore(n)
    assert.equal(clock.remaining,n)
  }
  clock.observe(sample(0),true)
  const next=sample(1)
  assert.equal(clock.observe(next,true),next.kill)
  clock.played()
  assert.equal(clock.remaining,20)
})

test('disabled kills and reloads leave the preference intact, stale or ineligible shots never replay',()=>{
  const clock=cadence(()=>0)
  clock.restore(2)
  for(const invalid of [-1,2.5,21,'10',null])clock.restore(invalid)
  clock.observe(sample(5),true)
  clock.observe(sample(20),false)
  clock.observe(sample(20),true)
  assert.equal(clock.remaining,2)
  clock.observe(sample(21),true)
  clock.observe({ready:0},true)
  clock.observe(sample(0,2),true)
  assert.equal(clock.remaining,1)
  let serial=0
  for(const invalid of [{age:900},{victim:{hostile:0}},{victim:{hostile:1,party:1}},{serial:0}]){
    const state=sample(++serial,2)
    Object.assign(state.kill,invalid)
    assert.equal(clock.observe(state,true),undefined)
    assert.equal(clock.observe(sample(serial,2),true),undefined)
  }
  assert.equal(clock.remaining,0)
  const next=sample(++serial,2)
  assert.equal(clock.observe(next,true),next.kill)
})

function session(render=()=>true){
  const pauses=[],saves=[]
  let disposed=0
  const player=playback({random:()=>0,pause:b=>pauses.push(b),save:()=>saves.push(player.remaining),
    stage:()=>({render,dispose(){disposed++}})})
  player.restore(2)
  player.observe(sample(0),true)
  return {player,pauses,saves,get disposed(){return disposed}}
}

test('failed first frame releases the game, the next valid movie runs once and returns the held sample',()=>{
  let ready=false
  const game=session(()=>ready)
  const {player,pauses,saves}=game
  assert.equal(player.observe(sample(1),true),false)
  assert.equal(player.observe(sample(10),true),false)
  assert.equal(player.active,false)
  ready=true
  assert.equal(player.observe(sample(10),true),false)
  const held=sample(11)
  assert.equal(player.observe(held,true),true)
  assert.equal(player.advance(1),undefined)
  assert.equal(player.advance(1),held)
  assert.equal(player.active,false)
  assert.equal(game.disposed,2)
  assert.deepEqual(pauses,[true,false,true,false])
  assert.deepEqual(saves,[1,0,10])
})

test('attack spam cannot dismiss or queue attacks during the entire shot',()=>{
  const {player}=session()
  const target=new EventTarget()
  skipInput(target,player)
  const send=type=>target.dispatchEvent(new Event(type,{cancelable:true}))
  const held=sample(2)
  assert.ok(player.observe(held,true))
  for(let i=0;i<19;i++){
    for(const event of ['pointerdown','mousedown','pointerup','mouseup','click','dblclick','auxclick','contextmenu'])
      assert.equal(send(event),false,event)
    assert.equal(player.advance(.1),undefined)
    assert.ok(player.active)
  }
  assert.equal(send('mousedown'),false)
  assert.equal(player.advance(.11),held)
  for(const type of ['pointerup','mouseup','click'])assert.equal(send(type),false)
  for(const type of ['pointerdown','mousedown','pointerup','mouseup','click'])assert.equal(send(type),true)
})

test('explicit skip and focus loss return the held sample, an obstructed shot rearms',()=>{
  for(const how of ['key','blur','obstruction']){
    const {player,pauses}=session(t=>how!=='obstruction'||!t)
    const target=new EventTarget()
    skipInput(target,player)
    const held=sample(2)
    assert.ok(player.observe(held,true))
    if(how==='key')player.skip()
    if(how==='blur')target.dispatchEvent(new Event('blur'))
    assert.equal(player.advance(1/60),held)
    assert.deepEqual(pauses,[true,false])
    assert.equal(player.observe(held,true),false)
    assert.equal(player.remaining,how==='obstruction'?0:10)
  }
})

test('the Black Sword has a varied repertoire across the full Black Gate shape range',()=>{
  const kill={weapon:707},type=weaponFamily(707,0)
  assert.equal(type,'black')
  const choose=sequence(()=>0)
  for(let shape=0;shape<1024;shape++){
    const rig=anatomy({shape})
    assert.ok(rig.height>0&&rig.radius>0)
    const moves=repertoire(type,rig,0)
    assert.ok(moves.includes('brand'),String(shape))
    assert.equal(moves.includes('spin'),rig.neck>0)
    assert.ok(moves.every(kind=>strikes[kind]))
    const first=choose(kill,rig),second=choose(kill,rig)
    assert.ok(moves.includes(first)&&moves.includes(second)&&first!==second)
  }
  for(const shape of [514,523,337,536,511,504,381,529,865,1015]){
    const moves=repertoire(type,anatomy({shape}),0)
    assert.ok(!moves.includes('spin')&&!moves.includes('sweep'),String(shape))
  }
  assert.equal(anatomy({shape:478,npc:66}).height,anatomy({shape:523}).height)
})

test('shield combinations require a shield, throws respect the actual attack mode',()=>{
  const human=anatomy({shape:448})
  for(const [weapon,family] of [[594,'knife'],[592,'pole'],[593,'axe'],[557,'hammer']]){
    assert.equal(weaponFamily(weapon,0),family)
    assert.equal(weaponFamily(weapon,1),'throw')
    const choose=sequence(()=>0)
    assert.notEqual(choose({weapon},human),'bash')
    assert.equal(choose({weapon,shield:543},human),'bash')
    assert.notEqual(choose({weapon,shield:543},human),'bash')
    assert.equal(choose({weapon,shield:543,ranged:1},human),'throw')
  }
})

// Complement the rig/contact tests with the actual selection path. A strike
// in the pose library needs a reachable combination of attacker and enemy.
test('every authored strike is selectable with compatible equipment and enemy anatomy',()=>{
  assert.deepEqual(repertoire(weaponFamily(0,false),anatomy({shape:448}),0),[])
  assert.ok(!repertoire('blade',anatomy({shape:471}),0).includes('sweep'))
  const covered=new Set()
  for(const [weapon,kind,shape=448,shield=0] of [
    [707,'brand'],[707,'spin'],[707,'reap'],[707,'sword',523],[707,'uppercut',337],
    [707,'sweep'],[707,'cleave',504],[707,'impale',381],[547,'bash',448,543],
    [594,'stab'],[590,'smash'],[623,'hammer'],[594,'throw'],
    [598,'bolt'],[597,'bow'],[629,'storm'],[630,'fire']
  ]){
    const rig=anatomy({shape}),cue=strikes[kind],ranged=!!cue.release
    const moves=repertoire(weaponFamily(weapon,ranged),rig,shield)
    assert.ok(moves.includes(kind),kind)
    const choose=sequence(()=>(moves.indexOf(kind)+.5)/moves.length)
    assert.equal(choose({weapon,ranged,shield},rig),kind)
    covered.add(kind)
  }
  assert.deepEqual(covered,new Set(Object.keys(strikes)))
})
