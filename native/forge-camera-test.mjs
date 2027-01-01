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

let position,world,worldLens
globalThis[Symbol.for('u7.dx12')]=canvas=>({
  domElement:canvas,shadowMap:{},
  getContext(){return {getExtension(){return {}},getParameter(){return 'software'}}},
  extensions:{has(){return false}},
  setSize(){},setPixelRatio(){},initTexture(){},setRenderTarget(){},getRenderTarget(){return null},
  render(scene,lens){
    if(lens.isPerspectiveCamera||lens.isOrthographicCamera&&lens.far===135){
      worldLens=lens
      position=lens.position.toArray()
      world=scene
    }
  }
})
const {createView}=await import('../dist/first-person/view.js')
const {textileOutput}=await import('../dist/first-person/interaction.js')
const {Raycaster}=await import('./three.mjs')
const {finalBlow}=await import('../dist/first-person/cinematics/soul-cage.js')
const {hearthSound}=await import('../dist/first-person/hearth-sound.js')
const {questAppearances}=await import('../dist/first-person/people-descriptions.js')

async function smithy(t){
  const view=createView(document.getElementById('world'),()=>10)
  t.after(()=>view.reset())
  const trent={npc:142,id:991,shape:317,name:'Trent',x:228,y:1580,z:0,w:1,d:1,h:4,
    actor:1,human:1,solid:1,hp:20,schedule:29,facing:6,frame:35}
  const cage={id:1392,shape:747,frame:2,name:'Soul Cage',x:226,y:1582,z:0,w:2,d:6,h:2,solid:1}
  const state={x:232,y:1583,z:0,objects:[trent],map:0,radius:16,skipLift:16,
    cells:new Uint16Array(33*33).fill(10),day:3,hour:12,minute:15,weather:0,inside:0,dungeon:0,hp:30,outfit:[]}
  // The fast actor survey omits the cage between full scene refreshes.
  function refresh(){
    view.rebuild({...state,objects:[trent,cage]})
    view.updatePeople(state)
  }
  refresh()
  view.render(state,0,0,{},false)
  const model=world.children.find(m=>m.userData.castId==='npc-142')
  assert.ok(await model.userData.castReady)
  return {view,trent,cage,state,refresh,model}
}

test('the finishing stroke meets the lock and returns the rig, companions and lights after drawing',async t=>{
  const {view,trent,cage,state,refresh,model}=await smithy(t)
  cage.frame=1
  Object.assign(trent,{x:225,y:1583,schedule:15,acceptedRing:true})
  refresh()
  view.render(state,1,.1,{active:true,face:142,line:'There. It is done.',lineId:1},false)
  model.updateMatrixWorld(true)
  const hammer=model.getObjectByName('Trent hammer')
  const rig=()=>[model,hammer,...model.children[0].skeleton.bones].map(b=>b.matrixWorld.toArray())
  const lights=()=>world.children.filter(o=>o.isPointLight).map(o=>
    [...o.position.toArray(),...o.color.toArray(),o.intensity,o.distance])
  const before=rig(),lamps=lights()
  const friend={visible:true,position:{x:226,z:1581}}
  const people=new Map([[2,{o:{party:1},model:friend}]])
  const event={cage:cage.id,duration:7.05}
  for(const time of [.32,.6,1.7,5.6]){
    const lens=finalBlow({people},{model},event,time)
    const undo=lens.pose(null,world)
    assert.equal(friend.visible,false)
    const face=model.position.clone().set(-.684,.836,.429).applyMatrix4(hammer.matrixWorld)
    if(time===.32)assert.ok(face.y>1.95)
    if(time===.6){
      assert.ok(Math.hypot(face.x-225.5,face.y-1,face.z-1578.8)<.01)
      assert.ok(lens.impact)
    }
    undo()
    assert.equal(friend.visible,true)
    assert.deepEqual(rig(),before)
    assert.deepEqual(lights(),lamps)
  }
})

test('Trent hits the unfinished cage on the patrol clang and keeps working through dialogue',async t=>{
  const {view,trent,cage,state,refresh,model}=await smithy(t)
  let tick=0
  const clang={},sounds=[]
  const play=hearthSound({},buffer=>{assert.equal(buffer,clang);sounds.push(tick)})
  function draw(page={}){
    view.render(state,++tick/60,1/60,page,false)
    play(view.hearthSound,tick/60,clang)
  }
  draw()
  const body=model.getObjectByName('Cast body')
  const point=i=>body.getVertexPosition(i,model.position.clone()).applyMatrix4(body.matrixWorld)
  // Track the actual skin on both faces of the head, even if the mesh is reindexed.
  function nearest(x,y,z){
    const p=body.geometry.attributes.position
    let at,best=Infinity
    for(let i=0;i<p.count;i++){
      const d=Math.hypot(p.getX(i)-x,p.getY(i)-y,p.getZ(i)-z)
      if(d<best){best=d;at=i}
    }
    return at
  }
  const bottom=nearest(-.684,.836,.429),top=nearest(-.685,1.49,.427)
  function head(){
    model.updateMatrixWorld(true)
    const hit=point(bottom)
    assert.ok(Math.abs(hit.distanceTo(point(top))-.689)<.005,'rigid iron head')
    return hit
  }
  function impact(x,z){
    const p=head()
    assert.ok(Math.hypot(p.x-x,p.y-.93,p.z-z)<.08,'iron on iron at '+p.toArray())
  }
  for(let i=0;i<36;i++)draw()
  trent.frame=39
  draw()
  for(let i=0;i<26;i++)draw()
  assert.ok(head().y>1.95,'the ghost raises his hammer on frame 7')
  for(let i=0;i<13;i++)draw()
  impact(225.875,1581.26)
  assert.deepEqual(sounds,[],'Exult already played effect 45')
  const facing=model.rotation.y
  trent.frame=35
  for(let i=0;i<105;i++)draw()
  trent.frame=39
  draw()
  const start=tick
  for(let i=0;i<16;i++)draw()
  // The game holds the raised frame while waiting for clicks.
  state.locked=true
  const page={active:true,face:142,lineId:1,line:'"Greetings."'}
  for(let i=17;i<=185;i++){
    draw(i===37?{}:i>40?{...page,choosing:true}:page)
    if(i===26||i===170)assert.ok(head().y>1.95)
    if(view.hearthSound.event)impact(225.875,1581.26)
  }
  assert.ok(Math.abs(facing-model.rotation.y)<.001,'Trent keeps facing the cage')
  assert.equal(sounds.length,2)
  assert.ok(Math.abs(sounds[0]-start-39)<=1,'finish the interrupted swing')
  assert.equal(sounds[1]-sounds[0],144,'repeat every 2.4 seconds while choosing')
  state.locked=false
  for(let i=0;i<32;i++)draw()
  assert.equal(sounds.length,2,'the patrol takes over on leaving dialogue')
  Object.assign(trent,{x:225,y:1583,frame:3,facing:0})
  view.updatePeople(state)
  for(let i=0;i<114;i++)draw()
  trent.frame=7
  for(let i=0;i<40;i++)draw()
  impact(225.83,1582.34)
  assert.equal(sounds.length,2,'the other patrol stop also uses native audio')
  cage.frame=1
  refresh()
  for(let i=0;i<150;i++)draw(page)
  assert.equal(sounds.length,2,'no more strikes on the completed cage')
})

test('Trent looks up, keeps working through the sad recollection, and frees a hand for the ring',async t=>{
  const {view,state,model}=await smithy(t)
  state.locked=true
  const body=model.getObjectByName('Cast body'),original=body.geometry
  const [, ,trunk,head]=model.children[0].skeleton.bones
  const page={face:142,active:true,lineId:1,line:'He looks up from the cage.'}
  let tick=0
  const hits=[]
  function draw(n=1){
    for(let i=0;i<n;i++){
      view.render(state,++tick/60,1/60,page,false)
      model.updateMatrixWorld(true)
      if(view.hearthSound.event)hits.push(view.hearthSound.event.type)
    }
  }
  draw(65)
  assert.ok(head.rotation.y>.3&&head.rotation.x<.1,'eyes meet the visitor')
  const first='One hot tear slips from the ghost’s eye',second='and falls on the cage. It sizzles.'
  const start=tick
  const voice={statement:(first+' '+second).replace('’',"'").toLowerCase(),level:()=>0,
    directionAge:(_,fraction)=>(tick-start)/60-.5-5*fraction}
  Object.assign(page,{line:first,lineId:2,voice})
  draw(24)
  const face=model.getObjectByName('Cast face').morphTargetInfluences
  assert.equal(face[3],0,'wait for narration')
  draw(60)
  assert.ok(face[3]<0,'a brief frown conveys his grief')
  assert.equal(model.getObjectByName('Trent tear'),undefined)
  Object.assign(page,{line:second,lineId:3})
  draw(179)
  assert.deepEqual(hits,['hammer','hammer'],'only the regular strikes sound across page turns')
  hits.length=0
  Object.assign(page,{line:'He holds up one hand.',lineId:4,voice:null})
  draw(68)
  assert.ok(model.getObjectByName('Trent free glove').visible)
  assert.notEqual(body.geometry,original)
  Object.assign(page,{line:'Recognizing the ring, he takes it.',lineId:5})
  draw(80)
  assert.ok(model.getObjectByName('Rowena’s ring').visible)
  Object.assign(page,{line:'You let the ghost cry for a while.',lineId:6})
  draw(70)
  assert.ok(trunk.rotation.x>.55)
  assert.deepEqual(hits,[])
  Object.assign(page,{choosing:true})
  draw(90)
  assert.equal(body.geometry,original,'release temporary meshes on a skip')
  assert.deepEqual(hits,['hammer'],'resume work if the ring sequence is interrupted')
})

test('blue-eyed Trent faces the Avatar throughout dialogue and resumes his patrol afterwards',async t=>{
  const {view,state,trent,model}=await smithy(t)
  let tick=0,flag=false
  const page={active:true,face:142,lineId:1,portraitFrame:0,line:'"Greetings."'}
  const engine={_u7_fp_flag:n=>n===0x1a5&&flag}
  const fire=model.getObjectByName('Cast eyes').material.uniforms.fire
  const draw=(page={})=>{
    questAppearances(state.objects,engine,page)
    view.updatePeople(state)
    view.render(state,++tick/60,1/60,page,false)
    assert.equal(view.hearthSound.event,null)
  }
  state.locked=true
  for(let i=0;i<30;i++)draw(page)
  assert.ok(fire.value>0)
  const workCamera=position
  Object.assign(page,{lineId:2,line:'Recognizing the ring, he takes it.'})
  for(let i=0;i<73;i++)draw(page)
  const ring=model.getObjectByName('Rowena’s ring')
  assert.ok(ring.visible)
  // The portrait changes one line before the persistent flag is set.
  Object.assign(page,{portraitFrame:1,lineId:3,line:'His eyes are blue.'})
  draw(page)
  assert.equal(fire.value,0)
  assert.equal(ring.visible,false,'a skipped handoff ends on the cut')
  assert.notDeepEqual(position,workCamera)
  const checkPose=()=>{
    const yaw=Math.atan2(state.x-trent.x,state.y-trent.y)
    assert.ok(Math.cos(model.rotation.y-yaw)>.999,'face the Avatar')
    assert.ok(model.getObjectByName('Trent hammer').matrix.elements[13]<.35,'no raised hammer')
  }
  checkPose()
  flag=true
  trent.frame=39
  for(let i=0;i<200;i++){
    draw(i===12?{}:{...page,choosing:i>40})
    checkPose()
  }
  state.locked=false
  trent.frame=35
  for(let i=0;i<70;i++)draw()
  trent.frame=39
  for(let i=0;i<27;i++)draw()
  assert.ok(model.getObjectByName('Trent hammer').matrix.elements[13]>.7,'work continues outside dialogue')
  state.locked=true
  for(let i=0;i<180;i++)draw({...page,lineId:4,portraitFrame:0,line:'"Welcome back."'})
  checkPose()
  for(let i=0;i<75;i++)draw({...page,lineId:5,line:'He holds out his hand.'})
  assert.ok(model.getObjectByName('Trent iron bar').visible)
  for(let i=0;i<80;i++)draw({...page,lineId:6,line:'"He holds out his hand."'})
  assert.equal(model.getObjectByName('Trent free glove').visible,false,'ignore dialogue inside quotes')
  checkPose()
})

for(const first of [142,144])test('the embrace lasts across both speakers and free play, starting with '+first,async t=>{
  const {view,state,trent,model,refresh}=await smithy(t)
  const rowena={...trent,id:992,npc:144,name:'Rowena',shape:299,x:trent.x+10,y:trent.y+7,frame:0,schedule:15}
  state.x=trent.x+2
  state.y=trent.y+2
  Object.assign(trent,{acceptedRing:true,schedule:15,frame:0})
  state.objects.push(rowena)
  refresh()
  const wife=world.children.find(m=>m.userData.castId==='npc-144')
  assert.ok(await wife.userData.castReady)
  const dress=wife.getObjectByName('Cast body'),original=dress.geometry
  const body=model.getObjectByName('Cast body'),hammer=body.geometry
  const dist=()=>model.position.distanceTo(wife.position)
  let tick=0
  function draw(page={},n=1){
    let target
    while(n-->0)target=view.render(state,++tick/30,1/30,page,false)
    return target
  }
  state.locked=true
  const line={face:first,active:true,lineId:1,line:'Looking for his love.'}
  draw(line)
  assert.ok(dist()>2,'an escort or a search cannot start the embrace')
  const tiles=state.objects.map(o=>[o.x,o.y,o.z])
  Object.assign(line,{line:'They rush into a ghostly embrace.',lineId:2})
  draw(line)
  assert.ok(dist()>1,'start apart')
  draw(line,48)
  const held=model.position.clone(),other=wife.position.clone()
  function checkHand(){
    // Look straight at the pair, independent of the moving camera. Trent's
    // tunic should be just behind the fingers of Rowena's left hand.
    model.updateMatrixWorld(true)
    wife.updateMatrixWorld(true)
    const front=other.clone().sub(held).normalize()
    front.set(-front.z,0,front.x)
    const ray=new Raycaster(),point=front.clone()
    ray.ray.direction.copy(front).negate()
    const {position,skinIndex}=dress.geometry.attributes
    let gap=Infinity
    for(let i=0;i<position.count;i++){
      if(skinIndex.getY(i)!==17||position.getY(i)>.74)continue
      dress.getVertexPosition(i,point).applyMatrix4(dress.matrixWorld)
      ray.ray.origin.copy(point).add(front)
      const [hit]=ray.intersectObject(body,false)
      if(hit)gap=Math.min(gap,hit.distance-1)
    }
    assert.ok(gap>=0&&gap<.1,'left hand at the surface of his chest, gap '+gap)
  }
  function check(){
    assert.ok(model.visible&&wife.visible)
    assert.ok(held.distanceTo(model.position)<.001&&other.distanceTo(wife.position)<.001,'keep both marks')
    assert.notEqual(body.geometry,hammer)
    assert.ok(model.getObjectByName('Trent free glove').visible)
    assert.ok(model.getObjectByName('Trent outside glove').visible)
    assert.notEqual(dress.geometry,original)
    assert.deepEqual(state.objects.map(o=>[o.x,o.y,o.z]),tiles,'leave game positions intact')
  }
  assert.ok(dist()>.4&&dist()<.5)
  check()
  checkHand()
  draw({},4)
  check()
  const camera=position
  Object.assign(line,{face:first===142?144:142,line:'"Thank thee."',lineId:3})
  draw(line,90)
  check()
  checkHand()
  assert.deepEqual(position,camera,'no cut across the room with a new speaker')
  const head=model.children[0].skeleton.bones[3]
  assert.ok(head.rotation.y<-.55,'turn toward the player while still holding her')
  draw({...line,choosing:true},5)
  check()
  draw({...line,lookAround:true},2)
  check()
  state.reunited=true
  state.locked=false
  draw({},45)
  check()
  checkHand()
  assert.ok(head.rotation.y>0,'look back at each other')
  for(const [p,o] of [[held,trent],[other,rowena]]){
    view.restorePose({yaw:Math.atan2(p.x-state.x,state.y-p.z),pitch:-.05},state)
    assert.equal(draw()?.id,o.id,o.name+' can still be selected')
  }
  state.x-=7
  draw({},8)
  check()
  state.objects.pop()
  refresh()
  draw()
  assert.equal(body.geometry,hammer,'no phantom partner')
  assert.equal(model.getObjectByName('Trent outside glove').visible,false)
})

function isometricScene(t){
  const view=createView(document.getElementById('world'),()=>10)
  t.after(()=>view.reset())
  const hero={shape:721,npc:0,id:0,actor:1,human:1,x:1079,y:2214,z:0,frame:0,hp:30,w:1,d:1,h:3}
  const state={x:hero.x,y:hero.y,z:0,hero,objects:[],map:0,radius:16,skipLift:16,
    cells:new Uint16Array(33*33).fill(10),day:3,hour:12,minute:15,weather:0,inside:0,dungeon:0,hp:30,outfit:[]}
  view.rebuild(state)
  view.updatePeople(state)
  let tick=0
  const frame=(page={},zoom=false)=>view.render(state,++tick/60,1/60,page,false,zoom)
  frame()
  function pointAt(x,y,z){
    const p=worldLens.position.clone().set(x,z*.5,y).project(worldLens)
    view.look((p.x+1-view.reticle.x/50)*worldLens.aspect,1-p.y-view.reticle.y/50)
    frame()
  }
  return {view,state,frame,pointAt}
}

test('V cycles through all three views and an isometric save resumes after close-ups',t=>{
  const {view,state,frame}=isometricScene(t)
  assert.ok(worldLens.isPerspectiveCamera&&!view.shoulder)
  view.togglePerson()
  frame()
  assert.ok(worldLens.isPerspectiveCamera&&view.shoulder)
  const third=view.preview(true).pose
  view.togglePerson()
  frame()
  assert.ok(worldLens.isOrthographicCamera&&view.isometric&&view.reticle)
  view.zoomIsometric(-1)
  frame()
  const scale=worldLens.projectionMatrix.elements[5]
  const saved=view.preview(true).pose
  assert.equal(saved.isometric,true)
  view.zoomIsometric(1)
  view.togglePerson()
  frame()
  assert.ok(worldLens.isPerspectiveCamera&&!view.shoulder&&!view.isometric)
  assert.equal(view.reticle,null)
  view.restorePose(saved,state)
  frame()
  assert.ok(worldLens.isOrthographicCamera)
  assert.equal(worldLens.projectionMatrix.elements[5],scale,'restore the saved zoom')
  frame({},true)
  assert.ok(worldLens.isPerspectiveCamera&&view.isometric)
  assert.equal(view.reticle,null)
  frame()
  assert.ok(worldLens.isOrthographicCamera&&view.reticle)
  frame({active:true,face:0,line:'"Greetings."',lineId:1})
  assert.ok(worldLens.isOrthographicCamera&&view.conversationFaces?.avatar)
  assert.equal(view.conversationFaces.model,view.conversationFaces.avatar)
  frame()
  assert.ok(worldLens.isOrthographicCamera&&!view.conversationFaces)
  assert.equal(worldLens.projectionMatrix.elements[5],scale)
  view.restorePose(third,state)
  frame()
  assert.ok(worldLens.isPerspectiveCamera&&view.shoulder&&!view.isometric,'older third-person saves still work')
})

test('overhead exchanges follow the current speaker without moving the lens',async t=>{
  const {view,state,frame}=isometricScene(t)
  const iolo={...state.hero,name:'Iolo',npc:1,shape:465,id:1,x:state.x-2}
  const petre={...state.hero,name:'Petre',npc:11,shape:319,id:2,y:state.y-3}
  state.objects=[iolo,petre]
  state.locked=true
  view.rebuild(state)
  view.updatePeople(state)
  view.restorePose({yaw:1.2,pitch:-.12,isometric:true,isoScale:5},state)
  frame()
  const before=worldLens.matrixWorld.clone(),pose=view.pose
  let first
  for(const [actor,choosing] of [[iolo,false],[petre,false],[iolo,true]]){
    const page={active:true,face:actor.npc,line:'Greetings.',lineId:choosing?2:actor.npc,choosing}
    frame(page,true)
    if(view.waitingForCast){
      await Promise.all(view.waitingForCast)
      frame(page,true)
    }
    assert.ok(worldLens.isOrthographicCamera&&worldLens.matrixWorld.equals(before))
    assert.deepEqual(view.pose,pose)
    const {actor:who,model,avatar}=view.conversationFaces
    assert.equal(who.id,actor.id)
    assert.ok(model&&model!==avatar)
    if(!first)first=model
    assert.equal(first===model,actor===iolo)
    frame()
    assert.ok(worldLens.isOrthographicCamera&&worldLens.matrixWorld.equals(before))
    assert.equal(view.conversationFaces,null)
  }
})

test('isometric aim and zoom leave the three world axes equally foreshortened',t=>{
  const {view,state,frame}=isometricScene(t)
  view.restorePose({yaw:0,pitch:-.2,isometric:true},state)
  frame()
  const orientation=worldLens.quaternion.toArray(),heading=view.heading
  const initial={...view.reticle}
  const magnification=worldLens.projectionMatrix.elements[5]
  view.look(.12,.09)
  frame()
  assert.ok(view.reticle.x>initial.x&&view.reticle.y>initial.y)
  view.zoomIsometric(-1)
  frame()
  assert.ok(worldLens.projectionMatrix.elements[5]>magnification)
  assert.deepEqual(worldLens.quaternion.toArray(),orientation)
  assert.equal(view.heading,heading)
  assert.equal(worldLens.projectionMatrix.elements[11],0,'parallel sightlines')
  const origin=worldLens.position.clone().set(state.x,1,state.y)
  const center=origin.clone().project(worldLens)
  const axes=['x','y','z'].map(axis=>{
    const point=origin.clone()
    point[axis]++
    const delta=point.project(worldLens).sub(center)
    return Math.hypot(delta.x*worldLens.aspect,delta.y)
  })
  assert.ok(Math.max(...axes)-Math.min(...axes)<1e-8)
})

test('isometric arrow points from the feet and changes pace at three and five ground tiles',t=>{
  const {view,state,frame,pointAt}=isometricScene(t)
  view.restorePose({yaw:0,pitch:-.2,isometric:true},state)
  frame()
  // East projects down and right, 120 degrees clockwise from screen up.
  for(const [dx,pace] of [[2.9,-1],[3.1,0],[4.9,0],[5.1,1],[-2,-1]]){
    pointAt(state.x+dx,state.y,state.z)
    const angle=dx>0?2*Math.PI/3:-Math.PI/3
    for(const zoom of [0,-1]){
      if(zoom){view.zoomIsometric(zoom);frame()}
      assert.equal(view.reticle.pace,pace)
      assert.ok(Math.cos(view.reticle.angle-angle)>.99999)
    }
  }
})

test('isometric ground clicks resolve distant terrain, raised stairs and the landing under the reticle',t=>{
  const {view,state,frame,pointAt}=isometricScene(t)
  const stair={id:1,shape:385,name:'stairs',x:state.x-2,y:state.y+4,z:1,w:1,d:1,h:1,solid:1,frame:0}
  const landing={...stair,id:2,shape:189,name:'floor',x:stair.x-1,z:2,w:2,d:2}
  view.rebuild({...state,objects:[stair,landing]})
  assert.equal(view.walkTarget(state),null)
  view.restorePose({yaw:0,pitch:-.2,isometric:true},state)
  frame()
  pointAt(state.x,state.y,state.z)
  assert.equal(view.walkBearing,null,'holding the mouse over the Avatar stops movement')
  assert.equal(view.reticle.angle,null,'no arrow over the Avatar')
  assert.equal(view.walkTarget(state),null)
  for(const [dx,dy,z] of [[11,-2,0],[-2,4,2],[-4,3,3]]){
    const tile={x:state.x+dx,y:state.y+dy,z}
    pointAt(tile.x+.2,tile.y-.2,z)
    if(!z)assert.ok(Math.cos(view.walkBearing-Math.atan2(dx+.2,-dy+.2))>.99999,'steer towards the ground point')
    assert.deepEqual(view.walkTarget(state),tile)
    view.zoomIsometric(-1)
    frame()
    assert.deepEqual(view.walkTarget(state),tile,'zoom keeps the same ground destination')
  }
  frame({},true)
  assert.equal(view.walkTarget(state),null,'first-person zoom suspends mouse movement on the ground')
})

test('an isometric route selects an item on either side but cannot reach through a wall',t=>{
  const {view,state,frame}=isometricScene(t)
  const candle={id:1,shape:336,frame:0,name:'candle',x:state.x,y:state.y,z:0,w:1,d:1,h:1,movable:1}
  const wall={id:2,shape:161,name:'wall',x:state.x+2,y:state.y,z:0,w:1,d:1,h:5,solid:1,frame:0}
  view.restorePose({yaw:0,pitch:-.2,isometric:true},state)
  view.setFixedCamera(false)
  frame()
  function aim(dx,blocked=false){
    const target={...candle,x:state.x+dx}
    view.rebuild({...state,objects:blocked?[target,wall]:[target]})
    view.faceRoute(Math.sign(dx)*Math.PI/2-view.yaw,1/60,true,Math.abs(dx),state,null,false,false,.25,target.id)
    return frame()
  }
  assert.equal(aim(-4)?.id,candle.id)
  assert.equal(aim(4)?.id,candle.id)
  const spot=worldLens.position.clone().set(candle.x+4,.25,candle.y).project(worldLens)
  assert.ok(Math.abs(view.reticle.x-(50+50*spot.x))<.01&&Math.abs(view.reticle.y-(50-50*spot.y))<.01)
  view.zoomIsometric(-1)
  assert.equal(frame()?.id,candle.id,'zoom preserves the point under the reticle')
  assert.equal(view.walkTarget(state),null,'a click on an item remains an interaction')
  assert.equal(aim(4,true),null)
  assert.equal(view.walkTarget(state),null,'a blocked interaction must not become a walk')
  assert.equal(aim(7),null,'reach starts at the Avatar even for items nearer the camera')
  assert.equal(view.walkTarget(state),null,'an out-of-reach item is not empty ground')
})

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

const wheel={id:1,name:'spinning wheel',shape:651,frame:0,x:2680,y:1506,z:0,w:3,d:1,h:3,solid:1}
test('the wheel offers a loose spindle but only fresh thread counts as new work',()=>{
  const old={id:2,shape:654,x:2681,y:1507,z:0,movable:1}
  const stock=[{...old,id:3,theft:1},{...old,id:4,z:2},{...old,id:5,x:2680},{...old,id:6,shape:851}]
  assert.equal(textileOutput(wheel,stock),undefined)
  stock.push(old)
  const existing=new Set(stock.map(o=>o.id))
  assert.equal(textileOutput(wheel,stock),old)
  assert.equal(textileOutput(wheel,stock,existing),undefined)
  const spun={...old,id:7}
  stock.push(spun)
  assert.equal(textileOutput(wheel,stock,existing),spun)
})

for(const thirdPerson of [true,false]){
  test('turn from a sideways approach to the spinning wheel in '+(thirdPerson?'third':'first')+' person',t=>{
    const view=createView(document.getElementById('world'),()=>10)
    t.after(()=>view.reset())
    const chair={id:2,name:'chair',shape:873,frame:3,x:2682,y:1506,z:0,w:1,d:1,h:2,movable:1}
    const hero={id:0,shape:721,npc:0,actor:1,human:1,x:2681,y:1506,z:0,frame:42,facing:6,hp:30,w:1,d:1,h:3}
    const state={x:hero.x,y:hero.y,z:0,hero,objects:[wheel],map:0,radius:16,skipLift:16,
      cells:new Uint16Array(33*33).fill(10),day:3,hour:12,minute:15,weather:0,inside:1,dungeon:0,hp:30,outfit:[]}
    for(const seated of [true,false]){
      hero.frame=seated?42:0
      view.rebuild({...state,objects:seated?[wheel,chair]:[wheel]})
      view.updatePeople(state)
      view.restorePose({thirdPerson,yaw:0,pitch:-.35},state)
      let hit
      for(let i=0;i<18;i++){
        view.faceStation(wheel,state,.08)
        hit=view.render(state,(seated?0:2)+i*.08,.08,{},false)
      }
      assert.equal(hit?.id,wheel.id,seated?'seated':'standing')
      assert.equal(view.shoulder,thirdPerson)
      if(!thirdPerson){
        assert.ok(Math.abs(view.yaw+Math.PI/2)<.001)
        assert.ok(Math.abs(view.pitch-Math.atan2(.87-(seated?1.36:1.72),seated?2.86:2))<.001)
      }
    }
  })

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
