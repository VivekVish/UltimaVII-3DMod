import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {Window} from 'happy-dom'
import {registerModules} from './modules.mjs'

registerModules(resolve(import.meta.dirname,'../dist'))
const ui=new Window()
Object.assign(globalThis,{window:ui,self:ui,document:ui.document})
globalThis.fetch=async url=>new Response(readFileSync(new URL(url.url??url)))
globalThis.createImageBitmap=async()=>({width:1,height:1})
after(()=>ui.happyDOM.close())
const T=await import('./three.mjs')
const {createFinisher}=await import('../dist/first-person/finishers/scene.js')
const {keepFallenPoses}=await import('../dist/first-person/people-stance.js')
const {bodyHistory}=await import('../dist/first-person/finishers/body-history.js')
const {comboClock,comboOptions}=await import('../dist/first-person/finishers/combos.js')
const {playback}=await import('../dist/first-person/finishers/playback.js')

async function exercise(kind,weapon,shape,check,{skip=false,body=52,combo,assist}={}){
  const hero={shape:721,npc:0,id:1,hp:30,frame:0,x:1200,y:1390,z:4}
  const state={...hero,hero,skipLift:16,ready:true,revision:1,outfit:{3:weapon}}
  const victim={shape,id:25,npc:-1,x:1206,y:1398,z:4,w:1,d:1,hostile:1}
  const kill={weapon,victim,body,explosive:weapon===553||weapon===565,age:0,serial:1,victory:1}
  const clock=comboClock(()=>0)
  if(combo){
    clock.restore({left:1})
    kill.killer={...hero,party:1,weapon}
    const [npc,model,other,shield]=assist
    kill.assists=[{id:300+npc,npc,shape:model,party:1,weapon:other,shield,x:1207,y:1397,z:4}]
  }
  const scene=new T.Scene(),people=new Map(),fallen=new Map(),hits=[]
  const world={scene,started:clock.shown,camera:new T.PerspectiveCamera(55,1.7),people,
    foot:new T.Vector3(hero.x,2,hero.y),backdrop:new T.Group(),shadow:()=>new T.Group(),
    draw(){scene.updateMatrixWorld(true)},
    finish(id,pose){
      assert.equal(id,victim.id)
      if(pose){
        scene.add(pose.entry.model)
        fallen.set(id,pose)
      }
    }}
  const game=playback({random:()=>0,pause(){},
    stage:()=>{
      const duo=clock.options(state,kill)[0]
      assert.equal(duo?.combo,combo)
      return createFinisher(world,state,kill,key=>hits.push(key),()=>kind,duo)
    }})
  game.observe({...state,killSerial:0},true)
  const light={...state,killSerial:1,kill}
  assert.ok(game.observe(light,true))
  if(skip)game.skip()
  else for(let i=0;i<(combo?27:19);i++)assert.equal(game.advance(.1),undefined)
  assert.equal(game.advance(.11),light)
  assert.equal(clock.capture().left,combo?4:3)
  assert.equal(scene.children.length,body?1:0)
  if(skip)assert.deepEqual(hits,[])
  const pose=fallen.get(victim.id)
  const remove=entry=>{scene.remove(entry.model);entry.model.userData.dispose()}
  const survey=objects=>keepFallenPoses(objects,people,fallen,remove)
  try{
    if(pose){
      const model=pose.entry.model
      const actor=model.children[0].children[0]
      await actor.userData.castReady
      await actor.userData.monsterReady
      model.updateMatrixWorld(true)
      assert.ok(model.position.distanceTo(new T.Vector3(victim.x,2,victim.y))<1)
      assert.ok(pose.box.containsPoint(model.position),kind)
    }
    await check({pose,survey,fallen})
  }finally{
    survey([])
    assert.equal(scene.children.length,0)
  }
}

test('only the recorded body inherits the pose, even with a delayed frame or a larger loot footprint',async()=>{
  await exercise('musket',278,533,({pose,survey,fallen})=>{
    const body=Object.freeze({id:52,body:1,shape:778,frame:0,x:1209,y:1398,z:4,w:5,d:7})
    const pile=[{...body,id:53},body]
    survey(pile)
    assert.ok(!pile[0].fallPose)
    assert.equal(pile[1].fallenActor,25)
    assert.equal(pile[1].fallPose.tx,1206)
    const revealed={...body,frame:5}
    survey([revealed])
    assert.equal(fallen.get(25),pose)
    const channel=pose.entry.model.getObjectByName('Musket channel')
    assert.ok(channel)
    let released=0
    channel.geometry.addEventListener('dispose',()=>released++)
    survey([{...revealed,x:1210}])
    assert.equal(fallen.size,0)
    assert.equal(released,1)
  })
})

test('an early skip still seats the shield, splits the body or leaves fading fire without extra sound',async()=>{
  for(const [kind,weapon,shape,name] of [
    ['spike',578,461,'Spike puncture'],['throw',565,533,'Starburst debris'],['fire',553,461,'Ignition 0']
  ])await exercise(kind,weapon,shape,({pose})=>{
    const {model}=pose.entry
    assert.ok(model.getObjectByName(name),kind)
    if(kind==='fire'){
      for(let i=0;i<40;i++)model.userData.falling?.(.1)
      assert.equal(model.getObjectByName(name),undefined)
    }
  },{skip:true})
})

test('a bodyless death cannot create a replacement loot target',async()=>{
  await exercise('storm',629,511,({fallen})=>assert.equal(fallen.size,0),{body:0})
})

test('a return visit and a mod save restore the same wounds with new IDs and reject ambiguous piles',async()=>{
  for(const [kind,weapon,shape,mark] of [
    ['musket',278,533,'Musket channel'],['throw',565,533,'Starburst debris'],
    ['bow',597,461,'Embedded missile'],['spike',578,461,'Spike puncture'],['sword',599,461,null]
  ])await exercise(kind,weapon,shape,async({pose,fallen,survey})=>{
    const state={map:0,x:1200,y:1390,radius:40}
    const body={id:52,body:1,shape:shape===533?778:400,frame:shape===533?5:19,x:1207,y:1398,z:4}
    const history=bodyHistory(()=>new T.Group())
    const add=(id,value)=>fallen.set(id,value)
    const look=(here,...items)=>{
      history.survey(here,items,fallen,add)
      survey(items)
      return items
    }
    const before=pose.entry.model.position.clone()
    const head=model=>model.children[0].children[0].children[0].skeleton.bones[2].getWorldPosition(new T.Vector3())
    const original=head(pose.entry.model)
    look(state,body)
    const save=JSON.parse(JSON.stringify(history.capture()))
    look({...state,x:1100})
    assert.equal(fallen.size,0)
    for(const id of [121,775]){
      const [linked]=look(state,{...body,id})
      assert.equal(linked.fallenActor,-id)
      const {entry:{model}}=fallen.get(-id)
      const actor=model.children[0].children[0]
      await actor.userData.castReady
      await actor.userData.monsterReady
      assert.ok(model.position.distanceTo(before)<.001,kind)
      if(mark)assert.ok(model.getObjectByName(mark),kind)
      else{
        assert.ok(head(model).distanceTo(original)<.005)
        assert.ok(head(model).y<2.2)
      }
      survey([])
      history.restore(save)
    }
    look(state,body,{...body,id:999})
    assert.equal(fallen.size,0)
    assert.equal(history.capture(),undefined)
    history.restore(save)
    look(state,{...body,x:1212})
    assert.equal(fallen.size,0)
    assert.equal(history.capture(),undefined)
  })
})

test('victory rolls, failed staging and pending fourth or fifth combos have independent clocks',()=>{
  const state={z:0,ready:1,revision:1},killer={id:1,npc:0,party:1,z:0}
  const victim={id:12,npc:-1,hostile:1,z:0,shape:461}
  const friend={id:9,npc:3,party:1,z:0,weapon:599}
  const clock=comboClock(()=>.2)
  let roll=0,allow=true,serial=0
  const player=playback({random:()=>roll,pause(){},stage(s,k){
    if(!allow)return
    const duo=clock.options(s,k)[0]
    return {render(){clock.shown(duo?.combo);return true},dispose(){}}
  }})
  player.observe({...state,killSerial:serial},true)
  function next(assists=[friend],victory=1){
    const kill={killer,victim,weapon:599,assists,serial:++serial,age:1,victory}
    const sample={...state,kill,killSerial:serial}
    if(player.observe(sample,true)){player.skip();player.advance(0)}
    assert.equal(player.observe(sample,true),false)
  }
  next([],0)
  roll=.5
  next()
  roll=0
  allow=false
  next()
  assert.equal(clock.capture().left,4)
  allow=true
  next();next();next()
  assert.ok(clock.due)
  next([]);next([{...friend,weapon:474}])
  assert.ok(clock.due)
  assert.equal(clock.capture().last,undefined)
  const saved=JSON.parse(JSON.stringify(clock.capture()))
  clock.restore({left:5})
  clock.restore(saved)
  next()
  assert.deepEqual(clock.capture(),{left:4,last:'crosscut'})
  const fifth=comboClock(()=>.9)
  for(let i=0;i<4;i++){assert.equal(fifth.due,false);fifth.shown()}
  assert.ok(fifth.due)
  fifth.shown('eyes')
  assert.equal(fifth.capture().left,5)
})

test('exclude disabled, duplicate and unsuitable helpers and single-eyed targets',()=>{
  const killer={id:1,npc:0,party:1,z:0,weapon:597}
  const victim={id:15,hostile:1,z:0,shape:461}
  const archer={id:3,npc:1,party:1,z:0,weapon:598}
  const choices=(a,shape=461)=>comboOptions({z:0},{killer,victim:{...victim,shape},weapon:597,assists:[a,a],victory:1})
  assert.equal(choices(archer).length,1)
  for(const shape of [380,501,511,514,865])assert.equal(choices(archer,shape).length,0)
  for(const flag of [{hp:0},{incapacitated:1},{downed:1},{asleep:1},{party:0},{z:3},{npc:0},{id:1},{id:15},{ammo:554}])
    assert.equal(choices({...archer,...flag}).length,0)
})

test('each combo transfers one body, with embedded shafts or cuts intact after a skip and a reload',async()=>{
  for(const [combo,kind,weapon,shape,assist] of [
    ['crosscut','spin',599,461,[3,487,599]],['guard','stab',594,533,[4,488,599,545]],
    ['eyes','bow',597,533,[1,465,598]],['kneel','sword',599,461,[1,465,598]],
    ['inferno','cleave',599,461,[3,487,553]],['thunder','sword',599,533,[4,488,629]]
  ])for(const skip of [false,true])await exercise(kind,weapon,shape,async({pose,fallen,survey})=>{
    const state={map:0,x:1200,y:1390,radius:40}
    const body={id:52,body:1,shape:shape===533?778:400,frame:shape===533?5:19,x:1207,y:1398,z:4}
    const history=bodyHistory(()=>new T.Group())
    const add=(id,value)=>fallen.set(id,value)
    function inspect(pose){
      assert.equal(pose.finisher.combo,combo)
      assert.equal(fallen.size,1)
      const {model}=pose.entry
      const all=[]
      model.traverseVisible(m=>all.push(m.name))
      assert.equal(all.filter(n=>n==='Embedded missile').length,combo==='eyes'?2:combo==='kneel'?1:0,combo)
      if(combo==='eyes')assert.equal(all.filter(n=>n==='Eye puncture').length,2)
      if(combo==='inferno'||combo==='thunder')assert.equal(model.getObjectByName('Bisected body').children.length,2)
    }
    inspect(pose)
    history.survey(state,[body],fallen,add)
    const saved=JSON.parse(JSON.stringify(history.capture()))
    survey([])
    history.restore(saved)
    history.survey(state,[{...body,id:81}],fallen,add)
    const restored=fallen.get(-81)
    const actor=restored.entry.model.children[0].children[0]
    await actor.userData.castReady
    await actor.userData.monsterReady
    inspect(restored)
  },{combo,assist,skip})
})
