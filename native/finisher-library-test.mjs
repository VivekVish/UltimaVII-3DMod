import test from 'node:test'
import assert from 'node:assert/strict'
import {anatomy} from '../dist/first-person/finishers/anatomy.js'
import {victoryRoll,repertoire,sequence,weaponFamily} from '../dist/first-person/finishers/library.js'
import {playback,skipInput} from '../dist/first-person/finishers/playback.js'
import {strikes} from '../dist/first-person/finishers/strike-keys.js'

function sample(serial,revision=1){
  return {ready:1,revision,killSerial:serial,
    kill:{serial,age:0,victory:1,weapon:707,victim:{hostile:1,shape:448}}}
}

test('only the victory kill rolls once, even when several party kills arrive together',()=>{
  const select=victoryRoll()
  const rolls=[.5,.499999,.99,0]
  const observe=state=>select(state,true,()=>rolls.shift())
  observe(sample(0))
  const mid=sample(1)
  mid.kill.victory=0
  assert.equal(observe(mid),undefined)
  assert.equal(rolls.length,4)
  const lost=sample(2)
  assert.equal(observe(lost),undefined)
  assert.equal(observe(lost),undefined)
  const ally=sample(5)
  ally.kill.killer={npc:4,party:1}
  assert.equal(observe(ally),ally.kill)
  assert.equal(observe(ally),undefined)
  assert.equal(observe(sample(6)),undefined)
  const avatar=sample(7)
  assert.equal(observe(avatar),avatar.kill)
  assert.equal(rolls.length,0)
})

test('disabled, stale and ineligible kills and restored snapshots consume no rolls',()=>{
  const select=victoryRoll()
  const observe=(state,enabled=true)=>select(state,enabled,()=>assert.fail('unexpected roll'))
  observe(sample(5))
  observe(sample(20),false)
  observe(sample(20))
  observe({ready:0})
  observe(sample(2,2))
  observe(sample(1,2))
  let serial=1
  for(const invalid of [{victory:undefined},{age:900},{victim:{hostile:0}},{victim:{hostile:1,party:1}},{serial:0}]){
    const state=sample(++serial,2)
    Object.assign(state.kill,invalid)
    observe(state)
    observe(sample(serial,2))
  }
  const next=sample(++serial,2)
  assert.equal(select(next,true,()=>0),next.kill)
})

function session(render=()=>true,random=()=>0){
  const pauses=[]
  let disposed=0
  const player=playback({random,pause:b=>pauses.push(b),
    stage:()=>({render,dispose(){disposed++}})})
  player.observe(sample(0),true)
  return {player,pauses,get disposed(){return disposed}}
}

test('failed first frame releases the game, the next valid movie runs once and returns the held sample',()=>{
  let ready=false
  const rolls=[0,.8,.2]
  const game=session(()=>ready,()=>rolls.shift())
  const {player,pauses}=game
  assert.equal(player.observe(sample(1),true),false)
  assert.equal(player.active,false)
  ready=true
  assert.equal(player.observe(sample(1),true),false)
  assert.equal(player.observe(sample(2),true),false)
  const held=sample(3)
  assert.equal(player.observe(held,true),true)
  assert.equal(player.advance(1),undefined)
  assert.equal(player.advance(1),held)
  assert.equal(player.active,false)
  assert.equal(game.disposed,2)
  assert.deepEqual(pauses,[true,false,true,false])
  assert.equal(rolls.length,0)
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

test('skip, focus loss and obstruction all release the world without retrying the kill',()=>{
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

test('every Black Gate hand weapon has a strike for every enemy, with or without a shield',()=>{
  // The 60 one- and two-handed weapon entries, including both torch states.
  const weapons=[278,474,547,548,549,550,551,552,553,555,557,559,561,562,563,564,565,567,578,
    589,590,591,592,593,594,595,596,597,598,599,600,601,602,603,604,605,606,608,614,615,
    618,620,622,623,624,625,626,629,630,635,636,637,647,659,698,701,707,782,792,885]
  assert.equal(new Set(weapons).size,60)
  for(const weapon of weapons)for(const ranged of [false,true]){
    const type=weaponFamily(weapon,ranged)
    assert.ok(type,'unmapped weapon '+weapon)
    for(let shape=0;shape<1024;shape++)for(const shield of [0,543]){
      const moves=repertoire(type,anatomy({shape}),shield)
      assert.ok(moves.length&&moves.every(kind=>strikes[kind]),weapon+' vs '+shape)
    }
  }
})

test('shield combinations require a shield, throws respect the actual attack mode',()=>{
  const human=anatomy({shape:448})
  for(const [weapon,family] of [[594,'knife'],[592,'pole'],[593,'axe'],[557,'hammer'],[623,'hammer']]){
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
    [598,'bolt'],[597,'bow'],[629,'storm'],[630,'fire'],
    [549,'lash'],[578,'spike'],[278,'musket'],[474,'sling'],[563,'blowgun']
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
