// Run the gameplay camera against local scene snapshots. Record the
// world lens before rasterization so the test needs no save or GPU device.
import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {readFileSync,mkdtempDisposableSync} from 'node:fs'
import {registerModules} from './modules.mjs'
import {setupDom} from './dom.mjs'

const dist=resolve(import.meta.dirname,'../dist')
registerModules(dist)
const profile=mkdtempDisposableSync(resolve(tmpdir(),'u7-forge-camera-'))
const ui=setupDom({dist,saveDir:profile.path,width:256,height:144})
after(async()=>{
  await ui.happyDOM.close()
  profile.remove()
})
globalThis.requestAnimationFrame=()=>1
globalThis.ProgressEvent=ui.ProgressEvent
globalThis.fetch=async url=>new Response(readFileSync(new URL(url.url??url)))

let position,world
globalThis[Symbol.for('u7.dx12')]=canvas=>({
  domElement:canvas,shadowMap:{},
  getContext(){return {getExtension(){return {}},getParameter(){return 'software'}}},
  extensions:{has(){return false}},
  setSize(){},setPixelRatio(){},initTexture(){},setRenderTarget(){},getRenderTarget(){return null},
  render(scene,lens){
    if(lens.isPerspectiveCamera){
      position=lens.position.toArray()
      world=scene
    }
  }
})
const {createView}=await import('../dist/first-person/view.js')

test('wand targeting reaches distant blackrock but respects intervening walls and normal item reach',()=>{
  const view=createView(document.getElementById('world'),()=>10)
  const rock={id:1,shape:914,frame:0,name:'blackrock',x:1080,y:2183,z:0,w:2,d:1,h:1,movable:1}
  const state={x:1079,y:2214,z:0,objects:[rock],targeting:true,map:0,radius:34,
    cells:new Uint16Array(69*69).fill(10),skipLift:16,day:3,hour:12,minute:15,
    weather:0,inside:0,dungeon:0,hp:30,outfit:[]}
  view.rebuild(state)
  view.updatePeople(state)
  const aim=(props,yaw=0,pitch=-Math.atan2(1.5,31))=>{
    view.restorePose({yaw,pitch},state)
    return view.render({...state,...props},1,1/60,{},false)
  }
  const wand={blackrockRange:31}
  assert.equal(aim({}),null)
  assert.equal(aim(wand),rock)
  assert.equal(aim(wand,-.01),rock,'allow a small miss at long range')
  assert.equal(aim({blackrockRange:30}),null)
  const pitch=-Math.atan2(1.72,14)
  aim({},0,pitch)
  assert.equal(view.groundTarget(state),null)
  assert.deepEqual(view.groundTarget({...state,targetRange:16}),{dx:0,dy:-14})
  state.objects=[rock,{id:2,shape:161,name:'wall',x:1079,y:2199,z:0,w:1,d:1,h:5,solid:1,frame:0}]
  view.rebuild(state)
  assert.equal(aim(wand),null)
  view.reset()
})

test('object blasts follow their source, coalesce repeated hits and clear on restore',()=>{
  const view=createView(document.getElementById('world'),()=>10)
  const rock={id:1,shape:914,frame:0,name:'blackrock',x:1080,y:2204,z:2,w:2,d:1,h:1,movable:1}
  const keg={...rock,id:2,shape:704,x:1084,w:1,h:2,name:'powder keg'}
  const state={x:1079,y:2214,z:0,objects:[rock,keg],map:0,radius:16,
    cells:new Uint16Array(33*33).fill(10),skipLift:16,day:3,hour:12,minute:15,
    weather:0,inside:0,dungeon:0,hp:30,outfit:[]}
  view.rebuild(state)
  view.updatePeople(state)
  function frame(time){
    view.render(state,time,1/60,{},false)
    return world.children.filter(m=>m.visible&&m.name==='Explosion').map(m=>m.position.toArray())
  }
  frame(1)
  view.spark(4,1078,2204,2,1)
  view.spark(4,1084,2204,2,1) // floor below the middle of the keg
  assert.deepEqual(frame(1.1),[])
  for(const t of [1.2,1.24,1.28])view.spark(4,1080,2204,2,t)
  assert.deepEqual(frame(1.18),[])
  assert.deepEqual(frame(1.38),[[1079.5,1,2204]])
  assert.ok(view.mechanismsChanged(state.objects))
  view.rebuild(state)
  view.spark(4,1084,2204,3,1.8)
  assert.deepEqual(frame(2),[[1079.5,1,2204],[1084,1,2204]])
  view.reset()
  assert.equal(world.children.some(m=>m.visible&&m.name==='Explosion'),false)
})

test('spell aiming reaches the last ground tile and distant objects in clear sight',()=>{
  const view=createView(document.getElementById('world'),()=>10)
  const candle={id:1,shape:336,frame:0,name:'candle',x:1079,y:2188,z:0,w:1,d:1,h:1,movable:1}
  const state={x:1079,y:2214,z:0,objects:[candle],targeting:true,map:0,radius:34,
    cells:new Uint16Array(69*69).fill(10),skipLift:16,day:3,hour:12,minute:15,
    weather:0,inside:0,dungeon:0,hp:30,outfit:[],targetRange:24}
  view.rebuild(state)
  view.updatePeople(state)
  function aim(distance,height=0){
    view.restorePose({yaw:0,pitch:-Math.atan2(1.72-height,distance)},state)
    return view.render(state,1,1/60,{},false)
  }
  aim(24)
  assert.deepEqual(view.groundTarget(state),{dx:0,dy:-24})
  aim(25)
  assert.equal(view.groundTarget(state),null)
  assert.equal(aim(26,.25),null)
  state.targetRange=30
  assert.equal(aim(26,.25),candle)
  state.objects=[candle,{id:2,shape:161,name:'wall',x:1079,y:2199,z:0,w:1,d:1,h:5,solid:1,frame:0}]
  view.rebuild(state)
  assert.equal(aim(26,.25),null)
  aim(24)
  assert.equal(view.groundTarget(state),null)
  view.reset()
})

for(const thirdPerson of [true,false]){
  test('Erethian keeps the forge camera through page gaps and casting in '+(thirdPerson?'third':'first')+' person',async()=>{
    const view=createView(document.getElementById('world'),()=>10)
    const hero={shape:721,npc:0,id:0,actor:1,x:2192,y:1530,z:0,frame:0,hp:30,w:1,d:1,h:3}
    const mage={...hero,shape:154,npc:-1,id:1,y:1525,human:1,name:'Erethian'}
    const state={x:hero.x,y:hero.y,z:0,hero,objects:[mage],locked:true,map:0,radius:16,
      cells:new Uint16Array(33*33).fill(10),skipLift:16,day:3,hour:12,minute:15,
      weather:0,inside:1,dungeon:0,hp:30,outfit:[]}
    view.rebuild(state)
    view.updatePeople(state)
    if(thirdPerson)view.togglePerson()
    const page={face:286,line:'Watch the forge.',active:true,lineId:1}
    view.render(state,0,1/60,page,false)
    if(view.waitingForCast)assert.ok((await Promise.all(view.waitingForCast)).every(Boolean))
    function frame(t,active,lineId=1){
      position=null
      view.render(state,t,1/60,{...page,active,lineId},false)
      assert.ok(position)
      return {position,yaw:view.yaw,pitch:view.pitch,shoulder:view.shoulder}
    }
    const close=frame(0,true)
    assert.equal(close.shoulder,false)
    assert.deepEqual(frame(1/60,false),close,'one inactive tick between lines')
    assert.deepEqual(frame(2/60,true,2),close,'next line of the same speaker')

    mage.frame=15
    const wide=frame(.4,false,2)
    assert.notEqual(wide.yaw,close.yaw,'casting still opens the view onto the workshop')
    assert.equal(wide.shoulder,false,'the chase camera cannot displace the scripted wide shot')
    mage.frame=0
    assert.equal(frame(1,false,2).yaw,wide.yaw,'lowering his arms must not revive the held portrait')
    assert.equal(frame(1.1,true,3).yaw,close.yaw,'a new line returns to the speaker')

    // Briefly leave and re-enter the script while a portrait is held.
    mage.frame=15
    assert.equal(frame(1.12,false,3).yaw,wide.yaw)
    state.locked=false
    mage.frame=0
    frame(1.14,false,3)
    state.locked=true
    assert.equal(frame(1.16,false,3).yaw,close.yaw,'the previous cast must not carry into another scene')
    assert.equal(frame(2.5,false,3).shoulder,false,'the workshop outlasts the portrait hold')
    state.locked=false
    assert.equal(frame(3,false,3).shoulder,thirdPerson,'resume the selected camera once control returns')
    view.reset()
  })
}
