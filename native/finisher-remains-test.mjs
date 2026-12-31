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
const {playback}=await import('../dist/first-person/finishers/playback.js')

async function exercise(kind,weapon,shape,check,{skip=false,body=52}={}){
  const hero={shape:721,npc:0,id:1,hp:30,frame:0,x:1200,y:1390,z:4}
  const state={...hero,hero,skipLift:16,ready:true,revision:1,outfit:{3:weapon}}
  const victim={shape,id:25,npc:-1,x:1206,y:1398,z:4,w:1,d:1,hostile:1}
  const kill={weapon,victim,body,explosive:weapon===553||weapon===565,age:0,serial:1,victory:1}
  const scene=new T.Scene(),people=new Map(),fallen=new Map(),hits=[]
  const world={scene,camera:new T.PerspectiveCamera(55,1.7),people,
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
    stage:()=>createFinisher(world,state,kill,key=>hits.push(key),()=>kind)})
  game.observe({...state,killSerial:0},true)
  const light={...state,killSerial:1,kill}
  assert.ok(game.observe(light,true))
  if(skip)game.skip()
  else for(let i=0;i<19;i++)assert.equal(game.advance(.1),undefined)
  assert.equal(game.advance(.11),light)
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
