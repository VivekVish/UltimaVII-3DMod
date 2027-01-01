// Exercise the live conversation camera, holding individual cast files at
// fetch. Check what is submitted to the renderer before any promises run.
import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {readFileSync,mkdtempDisposableSync} from 'node:fs'
import {registerModules} from './modules.mjs'
import {setupDom} from './dom.mjs'

const dist=resolve(import.meta.dirname,'../dist')
registerModules(dist)
const profile=mkdtempDisposableSync(resolve(tmpdir(),'u7-dialogue-cast-'))
const ui=setupDom({dist,saveDir:profile.path,width:256,height:144})
after(async()=>{
  await ui.happyDOM.close()
  profile.remove()
})
globalThis.requestAnimationFrame=()=>1
globalThis.ProgressEvent=ui.ProgressEvent
const pending=new Map()
globalThis.fetch=async input=>{
  const url=new URL(input.url??input)
  const gate=pending.get(url.pathname.split('/').at(-1))
  if(gate){
    gate.requests++
    if(!await gate.promise)return new Response(null,{status:404})
  }
  return new Response(readFileSync(url))
}

let world,frames
globalThis[Symbol.for('u7.dx12')]=canvas=>({
  domElement:canvas,shadowMap:{},
  getContext(){return {getExtension(){return {}},getParameter(){return 'software'}}},
  extensions:{has(){return false}},
  setSize(){},setPixelRatio(){},initTexture(){},setRenderTarget(){},getRenderTarget(){return null},
  getClearAlpha(){return 1},getClearColor(){},setClearColor(){},clearDepth(){},
  render(scene,lens){
    if(!lens.isPerspectiveCamera)return
    world=scene
    const frame={}
    for(const model of scene.children){
      const id=model.userData.castId??model.userData.monsterId
      if(!id)continue
      const parts=frame[id]=new Set()
      model.traverseVisible(mesh=>{
        if(!mesh.isMesh||!mesh.layers.test(lens.layers)||!mesh.geometry.drawRange.count||mesh.material.visible===false)return
        if(mesh===model.children[0])parts.add('original')
        if(mesh.name==='Cast face'||mesh.name==='Cast body')parts.add(mesh.name)
        if(mesh.name==='Monster face'||mesh.name==='Monster body')parts.add(mesh.name)
      })
    }
    frames.push(frame)
  }
})
const {createView}=await import('../dist/first-person/view.js')

function smithy(t){
  const view=createView(document.getElementById('world'),()=>10)
  t.after(()=>view.reset())
  const state={x:233,y:1592,z:0,objects:[],map:0,radius:30,
    cells:new Uint16Array(61*61).fill(10),skipLift:16,day:3,hour:12,minute:15,
    weather:0,inside:0,dungeon:0,hp:30,outfit:[]}
  let time=1
  function draw(page={}){
    frames=[]
    view.render(state,time+=1/60,1/60,page,false)
    return frames
  }
  view.rebuild(state)
  assert.equal(draw().length,1,'initial world')
  function place(npc,name,shape=317,monster){
    const id=monster??(npc<0?'shape-'+shape:'npc-'+npc),gate={...Promise.withResolvers(),requests:0}
    pending.set(id+'.bin',gate)
    t.after(()=>{pending.delete(id+'.bin');gate.resolve(true)})
    state.objects.push({npc,id:npc+500,shape,name,x:233+state.objects.length,y:1588,z:0,
      actor:1,human:monster?0:1,frame:0,facing:0,hp:30,w:1,d:1,h:3})
    view.updatePeople(state)
    const actor=world.children.find(m=>(m.userData.castId??m.userData.monsterId)===id)
    assert.ok(actor,name)
    return {gate,actor,id,page:{active:true,face:npc,line:'Greetings.',lineId:npc}}
  }
  return {state,draw,place,view}
}

function fitted(frames,...ids){
  assert.equal(frames.length,1,'a world frame must resume')
  for(const id of ids)assert.deepEqual(frames[0][id],new Set(['Cast body','Cast face']),id)
}

test('a paused walker turns toward the Avatar after the last stride and faces down the street again on departure',t=>{
  const {state,draw,place,view}=smithy(t)
  const {actor}=place(173,'Beverlea',454)
  const east=Math.PI/2
  function step(x,talkPause){
    state.objects=[{...state.objects[0],x,frame:48,facing:2,talkPause}]
    view.updatePeople(state)
  }
  step(state.x+1,1)
  for(let i=0;i<15;i++)draw()
  assert.ok(Math.abs(actor.rotation.y-east)<.05,'finish walking east before turning')
  for(let i=0;i<45;i++)draw()
  const toward=()=>Math.atan2(state.x-actor.position.x,state.y-actor.position.z)
  assert.ok(Math.abs(actor.rotation.y-toward())<.01,'face the Avatar diagonally')
  state.x+=2
  draw()
  assert.ok(actor.rotation.y<0,'ease into the turn')
  for(let i=0;i<30;i++)draw()
  assert.ok(Math.abs(actor.rotation.y-toward())<.01,'follow the Avatar during the pause')
  step(state.x,0)
  for(let i=0;i<45;i++)draw()
  assert.ok(Math.abs(actor.rotation.y-east)<.01,'resume the original heading')
})

test('Sherry stays easy to target at half size as she crosses the reticle and stops to talk',t=>{
  const {state,view}=smithy(t)
  const sherry={id:566,npc:66,shape:478,x:state.x,y:state.y-4,z:0,
    actor:1,human:1,hp:10,frame:0,facing:2,w:1,d:1,h:1}
  state.objects=[sherry]
  view.updatePeople(state)
  view.restorePose({yaw:0,pitch:Math.atan2(.65-1.72,4)},state)
  let time=1.1
  const render=(page={})=>view.render(state,time+=1/60,1/60,page,false)
  assert.equal(render(),sherry,'above the original half-tile target')
  const mouse=world.getObjectByName('Sherry')
  assert.deepEqual(mouse.children[0].scale.toArray(),[.95,.95,.95])
  assert.ok(mouse.userData.eyeHeight>.2&&mouse.userData.eyeHeight<.3)
  state.objects=[{...sherry,x:sherry.x+1}]
  view.updatePeople(state)
  assert.equal(render(),state.objects[0],'follow the rendered step during the crossing')
  for(let i=0;i<40;i++)render()
  assert.equal(render(),null,'the old position is clear again')
  state.hero={shape:721,npc:0,id:0,frame:0,hp:30,female:false}
  view.restorePose({yaw:0,pitch:Math.atan2(.4-1.9,4),thirdPerson:true},state)
  assert.equal(render(),state.objects[0],'aim over the right shoulder')
  const page={active:true,face:66,line:'Hello!',lineId:1}
  for(let i=0;i<30;i++)render(page)
  assert.ok(mouse.visible&&mouse.userData.eyeHeight>.325,'Sherry sits up to speak')
  assert.equal(mouse.userData.soles.filter(p=>p.y>.1).length,2,'only the forepaws lift')
})

test('the first dialogue frame shows the fitted speaker, including both spirits in a reunion',async t=>{
  const {state,draw,place}=smithy(t)
  const trent=place(142,'Trent')
  const first=draw(trent.page)
  assert.equal(trent.actor.children[0].layers.isEnabled(0),false,'mask the original immediately')
  assert.equal(trent.gate.requests,1,'the camera initiated the cold cast request')
  assert.deepEqual(first,[],'hold the previous frame instead of drawing the original or an empty portrait')
  assert.deepEqual(draw({...trent.page,active:false}),[],'a page gap still holds the speaker')
  trent.gate.resolve(true)
  assert.ok(await trent.actor.userData.castReady)
  fitted(draw(trent.page),trent.id)

  state.reunited=true
  const rowena=place(144,'Rowena',299)
  assert.deepEqual(draw(trent.page),[],'the second face must also be ready in a two-shot')
  assert.equal(rowena.gate.requests,1)
  rowena.gate.resolve(true)
  assert.ok(await rowena.actor.userData.castReady)
  fitted(draw(trent.page),trent.id,rowena.id)
  fitted(draw(rowena.page),trent.id,rowena.id)

  // Crossing both thresholds releases the rig's fitted meshes but keeps
  // the decoded model in memory. A cache hit can still cost one frame.
  state.reunited=false
  state.y+=23
  state.moving=true
  assert.ok(draw()[0][trent.id].has('original'),'the distance model still works outside dialogue')
  assert.equal(trent.actor.getObjectByName('Cast face'),undefined)
  state.y-=23
  state.moving=false
  const warm=draw(trent.page)
  if(warm.length)fitted(warm,trent.id)
  assert.ok(await trent.actor.userData.castReady)
  fitted(draw(trent.page),trent.id)
  assert.equal(trent.gate.requests,1,'warm re-entry used the cache')
})

test('a new speaker can take over while the previous face is still loading',async t=>{
  const {draw,place}=smithy(t)
  const caine=place(247,'Caine')
  assert.equal(draw()[0][caine.id].size,0,'no placeholder in the frame held at interaction range')
  assert.deepEqual(draw(caine.page),[])
  const guard=place(-1,'Guard',946)
  const page={...guard.page,face:258,targetId:499,multiple:true}
  assert.deepEqual(draw(page),[])
  guard.gate.resolve(true)
  assert.ok(await guard.actor.userData.castReady)
  const next=draw(page)
  fitted(next,guard.id)
  assert.equal(next[0][caine.id].size,0,'pending background actors stay out of the shot')
  caine.gate.resolve(true)
  assert.ok(await caine.actor.userData.castReady)
  fitted(draw(page),guard.id)
})

test('face 259 shows the original guard immediately during dialogue',t=>{
  const {draw,state,view}=smithy(t)
  state.objects.push({npc:-1,id:499,shape:806,name:'Guard',x:233,y:1588,z:0,
    actor:1,human:1,frame:0,facing:0,hp:30,w:1,d:1,h:3})
  view.updatePeople(state)
  const guard=world.children.find(m=>m.userData.talkingPortrait)
  assert.ok(guard)
  assert.equal(draw({active:true,face:259,targetId:499,multiple:true,line:'Halt!',lineId:1}).length,1)
  assert.equal(guard.userData.castId,undefined)
  assert.ok(guard.visible&&guard.children[0].layers.isEnabled(0))
})

test('a missing cast file releases the camera without revealing the old face',async t=>{
  const {draw,place}=smithy(t)
  const missing=place(147,'Forsythe')
  assert.deepEqual(draw(missing.page),[])
  assert.equal(missing.gate.requests,1)
  missing.gate.resolve(false)
  assert.equal(await missing.actor.userData.castReady,false)
  const frames=draw(missing.page)
  assert.equal(frames.length,1,'a failed request cannot block the world')
  assert.ok(!frames[0][missing.id]?.has('original'))
})

test('a creature speaking beyond the close-up range stays in the live dialogue shot',async t=>{
  const {state,draw,place}=smithy(t)
  const {actor,id,gate,page}=place(107,'Iskander',380,'iskander')
  state.y+=23
  assert.ok(draw()[0][id].has('original'))
  assert.equal(gate.requests,0,'no distant model requested before the line')
  assert.deepEqual(draw(page),[],'hold the shot while fitting the distant speaker')
  assert.equal(gate.requests,1)
  gate.resolve(true)
  assert.ok(await actor.userData.monsterReady)
  assert.deepEqual(draw(page)[0][id],new Set(['Monster body','Monster face']))
  state.y-=23
  assert.deepEqual(draw(page)[0][id],new Set(['Monster body','Monster face']))
  assert.equal(gate.requests,1)
})

test('a hostile cyclops remains visible while the fitted model loads in combat',async t=>{
  const {state,draw,place}=smithy(t)
  const {actor,id,gate}=place(-1,'Cyclops',501,'cyclops')
  state.combat=true
  state.objects[0].hostile=1
  assert.deepEqual(draw()[0][id],new Set(['original']))
  gate.resolve(true)
  assert.ok(await actor.userData.monsterReady)
  assert.deepEqual(draw()[0][id],new Set(['Monster body','Monster face']))
})

test('the remote Time Lord projects his original face and hood on the first frame',t=>{
  const {draw}=smithy(t)
  const page={active:true,face:284,freed:true,line:'Avatar!',lineId:284}
  assert.equal(draw(page).length,2,'the world and projection both render immediately')
  const lord=world.getObjectByName('Time Lord')
  assert.ok(lord)
  assert.equal(lord.userData.castId,undefined)
  assert.equal(lord.userData.castFit,undefined)
  const shown=new Set()
  lord.traverseVisible(mesh=>{if(mesh.isMesh&&mesh.layers.isEnabled(0))shown.add(mesh)})
  assert.ok(shown.has(lord.userData.rig.portrait))
  assert.ok(shown.has(lord.getObjectByName('Ivory hood')))
})
