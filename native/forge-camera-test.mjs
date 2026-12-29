// Run the gameplay camera against a local workshop snapshot. Record the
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

let position
globalThis[Symbol.for('u7.dx12')]=canvas=>({
  domElement:canvas,shadowMap:{},
  getContext(){return {getExtension(){return {}},getParameter(){return 'software'}}},
  extensions:{has(){return false}},
  setSize(){},setPixelRatio(){},initTexture(){},setRenderTarget(){},getRenderTarget(){return null},
  render(scene,lens){
    if(lens.isPerspectiveCamera)position=lens.position.toArray()
  }
})
const {createView}=await import('../dist/first-person/view.js')

for(const thirdPerson of [true,false]){
  test('Erethian keeps the forge camera through page gaps and casting in '+(thirdPerson?'third':'first')+' person',()=>{
    const view=createView(document.getElementById('world'),()=>10)
    const hero={shape:721,npc:0,id:0,actor:1,x:2192,y:1530,z:0,frame:0,hp:30,w:1,d:1,h:3}
    const mage={...hero,shape:154,npc:-1,id:1,y:1525,human:1,name:'Erethian'}
    const state={x:hero.x,y:hero.y,z:0,hero,objects:[mage],locked:true,map:0,radius:16,
      cells:new Uint16Array(33*33).fill(10),skipLift:16,day:3,hour:12,minute:15,
      weather:0,inside:1,dungeon:0,hp:30,outfit:[]}
    view.rebuild(state)
    view.updatePeople(state)
    if(thirdPerson)view.togglePerson()
    function frame(t,active,lineId=1){
      position=null
      view.render(state,t,1/60,{face:286,line:'Watch the forge.',active,lineId},false)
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
