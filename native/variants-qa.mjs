// main.mjs --test-variants. Exercise the real material factories in a fresh,
// silent profile without starting a campaign. Draw each batch so the recorder
// sees both the shader stages and their actual D3D12 pipeline descriptors.
import assert from 'node:assert/strict'
import * as T from 'three'
import {atmosphere} from '../dist/first-person/outdoors.js'
import {optics} from '../dist/first-person/optics.js'
import {moongates} from '../dist/first-person/moongates.js'
import {buildGround,animateWater} from '../dist/first-person/terrain.js'
import {buildTrees} from '../dist/first-person/trees.js'
import {skyLife} from '../dist/first-person/life.js'
import {buildArchitecture} from '../dist/first-person/architecture.js'
import {fadeScenery,drawCompanions} from '../dist/first-person/scenery-fade.js'
import {architectureReady,materials} from '../dist/first-person/arch-materials.js'
import {addCrops} from '../dist/first-person/arch-crops.js'
import {addCubeFields} from '../dist/first-person/arch-cube.js'
import {addSphereFields} from '../dist/first-person/arch-sphere.js'
import {addTetraFields} from '../dist/first-person/arch-tetrahedron.js'
import {addBlackGate} from '../dist/first-person/arch-black-gate.js'
import {createTimeBarrier,shrineSky} from '../dist/first-person/arch-shrine.js'
import {shrinePavement} from '../dist/first-person/arch-shrine-pavement.js'
import {buildFields} from '../dist/first-person/field-effects.js'
import {magicEffects} from '../dist/first-person/magic-effects.js'
import {createArms} from '../dist/first-person/arms.js'
import {lockFeedback} from '../dist/first-person/lock-feedback.js'
import {createGemVoice} from '../dist/first-person/ether-voice.js'
import {createBondVoice} from '../dist/first-person/bond-voice.js'
import {firelight,contactBurst} from '../dist/first-person/firelight.js'
import {quenchWater} from '../dist/first-person/quench-water.js'
import {carpetGround} from '../dist/first-person/carpet-ground.js'
import {createPerson} from '../dist/first-person/people.js'
import {fallenBody} from '../dist/first-person/arch-body.js'
import {createAvatar} from '../dist/first-person/avatar.js'
import {createConversationPortraits} from '../dist/first-person/conversation-portraits.js'

function land(){
  const radius=16,side=2*radius+1,cells=new Uint16Array(side*side)
  const surfaces=[22,17,18,24,10,5,0,23,134,12,3,14,147,0x8008]
  for(let i=0;i<cells.length;i++)cells[i]=surfaces[i%side%surfaces.length]
  return {x:800,y:1500,z:0,map:0,radius,cells,objects:[],skipLift:16,
    day:3,hour:12,minute:15,weather:0,inside:0,dungeon:0}
}

function buildings(){
  const group=new T.Group(),stock=materials()
  // Architecture batches supply colour and UV attributes even when only
  // a subset of their materials use them. Moving doors use instanced draws.
  const geometry=new T.BoxGeometry()
  geometry.setAttribute('color',new T.Float32BufferAttribute(
    new Float32Array(geometry.attributes.position.count*3).fill(1),3))
  for(const [name,material] of Object.entries(stock)){
    if(!material.isMaterial||material.isMeshDepthMaterial)continue
    const mesh=new T.Mesh(geometry,material)
    mesh.castShadow=!material.transparent
    mesh.receiveShadow=true
    mesh.customDepthMaterial=stock[name+'Depth']
    group.add(mesh)
    if(['wood','brass','shadow'].includes(name))
      group.add(new T.InstancedMesh(geometry,material,1))
  }
  addCrops(group,[[423,0,1,0,0,true],[302,2,3,0,0,true],[423,3,1,0,-2,false]])
  return group
}

function effects(scene){
  const group=new T.Group()
  const hat=new T.Mesh(new T.BoxGeometry(),materials().iron)
  const pool=quenchWater(hat,scene)
  group.add(new T.Mesh(new T.PlaneGeometry(),pool.material))
  group.add(firelight({x:1,y:2,z:3,depth:2,height:3,width:1,heat:3},false),
    contactBurst('steam'),contactBurst('sparks'))
  group.add(buildFields([895,900,902].map((shape,x)=>({shape,x,y:1,z:0,w:1,d:1,h:4}))))
  carpetGround(group,{matches:false})({x:0,y:0,z:0,carpet:true,w:8,d:9,ground:Array(72).fill(0)},5)
  group.userData.reflection=pool.update
  return group
}

function generators(){
  const group=new T.Group()
  for(const [build,objects] of [
    [addCubeFields,[[240,0],[240,6],[968,1],[239,0],[238,0],[241,0]]],
    [addSphereFields,[[236,0],[968,0],[231,0],[364,0,602,1290]]],
    [addTetraFields,[[244,0],[244,6],[179,0,2661,837],[968,2]]]
  ])for(const [shape,frame,x=0,y=0] of objects)build(group,{shape,frame,x,y,z:0})
  addBlackGate(group,[
    {shape:305,x:2601,y:2594,z:1,frame:0},
    {shape:869,x:2599,y:2584,z:0,frame:14},
    {shape:687,x:2600,y:2594,z:0,frame:0}
  ])
  const origin={x:0,y:0,z:0}
  group.add(createTimeBarrier(origin),shrineSky(origin),shrinePavement())
  return group
}

function actors(entries){
  const group=new T.Group()
  for(const entry of entries){
    const [shape,npc=-1]=Array.isArray(entry)?entry:[entry]
    group.add(createPerson({shape,npc,actor:1,id:group.children.length+1,frame:0,hp:37,
      w:shape===504?4:1,d:shape===504?4:1,h:shape===504?5:3,x:0,y:0,z:0}))
  }
  return group
}

function adventurers(state){
  const group=new T.Group(),companions=new Map(),foot=new T.Vector3(state.x,0,state.y)
  for(const [shape,npc] of [[465,1],[471,2],[460,3],[462,4],[485,10]]){
    const bow=npc===1
    const o={shape,npc,actor:1,party:1,id:npc,frame:0,hp:37,w:1,d:1,h:3,x:state.x,y:state.y,z:0,
      weapon:bow?597:599,shield:bow?0:543,outfit:{1:801,3:bow?597:599,8:bow?0:543,9:569,11:bow?722:0}}
    const model=createPerson(o)
    model.position.copy(foot)
    model.userData.animate(17,false,0,0,false,{actor:o,combat:true,hour:state.hour,distance:8})
    group.add(model)
    companions.set(npc,{model,o})
  }
  for(const female of [false,true]){
    const hero={shape:female?989:721,npc:0,female,actor:1,id:0,frame:0,hp:30,w:1,d:1,h:3,
      x:state.x,y:state.y,z:0}
    const avatar=createAvatar(hero,false)
    avatar.pose({...state,hero,hp:30,combat:1,weapon:599,shield:663,
      outfit:{0:female?638:0,1:801,3:599,8:663,9:569}},foot,0,17,.06,()=>[],0)
    group.add(avatar.model)
  }
  return {group,companions}
}

// The isolated, transparent dialogue portraits have a different light
// rig from the world. Exercise both the base and fitted faces, including
// the separate speaking mouth, and check the original rig stays intact.
async function conversationPortraits(){
  const draw=createConversationPortraits(),canvas=document.createElement('canvas')
  canvas.width=canvas.height=192
  const group=new T.Group()
  for(const [npc,shape] of [[0,721],[0,989],[1,465],[2,489],[4,488],[7,462],[11,319],
    [31,864],[142,317],[144,299],[153,446],[291,506],[301,403],[149,381],
    [99,226],[-1,479],[-1,504],[-1,375],[-1,1015],[-1,534],[-1,952]]){
    const actor={npc,shape,actor:1,id:npc,frame:0,female:shape===989,hp:30,party:npc>=0&&npc<=10,outfit:[]}
    const avatar=npc===0&&createAvatar(actor,true)
    const model=avatar?avatar.model:createPerson(actor)
    group.add(model)
    try{
      if(avatar)avatar.pose({hero:actor,hp:30,blocks:0,outfit:[]},new T.Vector3(),1,3,.016,()=>null,0)
      else {
        await (model.userData.castReady??model.userData.monsterReady)
        model.userData.animate(3,false,1,0,true,{actor,distance:2,delivery:{jaw:.25,mouth:.25}})
      }
      const face=shape===381?281:npc
      assert.ok(draw(canvas,model,actor,face),'Missing dialogue portrait '+shape)
      assert.equal(model.parent,group)
      assert.ok(canvas.getContext('2d').getImageData(96,96,1,1).data[3],'Empty dialogue portrait '+shape)
    }finally{
      group.remove(model)
      if(avatar)avatar.dispose()
      else model.userData.dispose()
    }
  }
}

function combat(state,camera,renderer){
  const group=new T.Group(),magic=magicEffects(group,camera,renderer,false)
  const {x,y}=state
  magic.update(state,16)
  magic.cast(25,16.6)
  magic.spark(3,x,y,2,16.6)
  magic.spark(12,x,y,2,16.6)
  for(const [id,weapon,item] of [[1,597,722],[2,598,723],[3,550,550],[4,553,0],[5,592,592]]){
    magic.flights.launch(16.8,state,id,weapon,item,0,x,y,2,x+3,y-4,3,true,false)
    magic.flights.advance(16.95,id,x+2,y-3,2,100,false)
  }
  magic.update(state,17)
  return group
}

// These close-ups use independent lights and draw directly to the screen.
function closeUps(renderer,scene,camera,state){
  const hands=createArms(renderer,scene,camera,false)
  for(const [weapon,ammo] of [[604,0],[597,722],[598,723],[555,0],[707,0]])
    hands.render({...state,combat:1,hp:30,attackMs:0,guard:0,blocks:0,ranged:+!!ammo,
      weapon,shield:ammo?0:543,outfit:{11:ammo}},17,.06,.7)
  const lock=lockFeedback(renderer)
  lock.show({opened:true},16.6)
  lock.draw(17,camera.aspect,false)
  createGemVoice(renderer).draw(true,state,camera.aspect,17,.5,true)
  createBondVoice(renderer).draw(true,{...state,outfit:{3:707}},camera.aspect,17,.5,true)
}

function vessels(state){
  const parts=[199,251,700,775,665,791,1017,405,680,150].map((shape,i)=>({
    shape,frame:0,x:state.x+i,y:state.y,z:0,w:2,d:2,h:3,aboard:1,name:'ship part'}))
  for(const [dx,dy,frame] of [[0,0,0],[1,0,3],[0,1,1],[1,1,2]])
    parts.push({shape:840,frame,x:state.x+dx,y:state.y+dy+3,z:5,w:1,d:1,h:1,aboard:1,name:'carpet'})
  const batch=buildArchitecture(parts,state)
  assert.ok(batch.getObjectByName('Architecture silk'),'Expected flying carpet')
  return batch
}

function room(x,y){
  return [
    {shape:355,name:'wall',x:x+2,y:y+5,z:0,w:4,d:1,h:5,frame:3,solid:1},
    {shape:890,name:'table',x:x+2,y:y+3,z:0,w:5,d:3,h:2,frame:0,solid:1},
    {shape:956,name:'roof',x:x+2,y:y+4,z:5,w:4,d:4,h:1,frame:0}
  ]
}

function* variants(scene,state,camera,renderer,weather){
  yield ['landscape',buildGround(state,false),{world:true}]
  const stock=buildings()
  yield ['architecture',stock]
  // Walking through walls and foliage uses a separate fragment shader.
  // Borrow the same meshes and maps for both passes.
  yield ['scenery cutaways',fadeScenery(stock)]
  const trees=[306,310,631,683,321,674,826].map((shape,i)=>({
    shape,name:shape===321?'reeds':'tree',x:state.x+i,y:state.y,z:0,w:2,d:2,h:6,frame:0}))
  yield ['woodland',fadeScenery(buildTrees(trees,state,false)),{world:true}]
  yield ['fire, magic and carpet',effects(scene)]
  yield ['spells and weapons',combat(state,camera,renderer),{world:true,closeUps:true}]
  const flight={...state,ship:{x:state.x,y:state.y,w:12,d:6,dir:0,z:18,carpet:true}}
  weather(camera,flight,17,[],{x:state.x,y:9,z:state.y,bearing:0,wake:0},false)
  yield ['ship and flying carpet',vessels(flight),{world:true}]
  yield ['generators and shrine',generators()]
  const monsters=actors([504,529,337,534,381,511,514,1015,230,533,528,532,[753,261]])
  for(const frame of [3,7])monsters.add(fallenBody(
    {id:31,shape:778,frame,x:0,y:0,z:0,body:1,container:1,w:5,d:7,h:1},0,0))
  yield ['creatures and spirits',monsters]
  yield ['close monsters',actors([337,354,[519,141],501,[380,107],513,514,528,532,533,
    [753,261],[861,111],[861,154],883,[805,274],952,1015])]
  const bodies=new T.Group()
  for(const [shape,frame] of [[762,8],[762,16],[762,4],[762,5],[762,6],[762,20],
      [778,4],[778,5],[414,1],[414,4],[414,11]]){
    bodies.add(fallenBody({body:1,shape,frame,x:0,y:0,z:0},0,0))
  }
  yield ['resting monsters',fadeScenery(bodies)]
  for(const figure of bodies.children)figure.userData.dispose()
  yield ['wildlife',actors([479,784,494,537,498,716,970,375,476,500,502,727,796,865,492,523,513])]
  yield ['portraits',actors([[382,151],[317,140],[299,143],[473,180],[475,186],[304,87],
    [466,23],[467,25],[617,24],[506,291],[469,5],[485,10],[451,12],[394,225],[403,26]])]
  // Record both the immediate distant actors above and the fitted clothes,
  // portrait morphs and spectral materials that arrive at conversation range.
  yield ['close cast',actors([[465,1],[864,31],[317,142],[299,144],[317,141],
    [317,146],[467,25],[506,291],[451,12],[720,225],[403,301],[458,138]])]
  const {group,companions}=adventurers(state)
  yield ['companions and avatars',group,{world:true}]
  yield ['companion cutaways',group,{world:true,companions}]
  const interior={...state,inside:1,y:camera.position.z}
  const objects=room(interior.x,interior.y)
  const house=fadeScenery(buildArchitecture(objects,interior))
  weather.survey(interior,objects)
  weather(camera,interior,17,house.userData.daylight)
  assert.ok(scene.getObjectByName('Window dust').visible,'Expected sunlit window')
  skyLife(scene,renderer,false)(camera,state,17,[new T.Vector3(state.x,3,state.y)])
  yield ['windows and chimney smoke',house,{world:true}]
}

export function createTest({window,engine}){
  assert.equal(engine.resume,false,'Variant recording requires a fresh profile')
  const {document}=window
  document.getElementById('title').hidden=true
  document.getElementById('hud').hidden=true
  const canvas=document.getElementById('world')
  const renderer=globalThis[Symbol.for('u7.dx12')](canvas,{canvas,antialias:true})
  renderer.setSize(480,270,false)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const state=land(),scene=new T.Scene(),camera=new T.PerspectiveCamera(65,16/9,.045,135)
  camera.position.set(state.x,2,state.y+8)
  camera.lookAt(state.x,1,state.y)
  camera.updateMatrixWorld()
  // The production sky supplies its PMREM mapping, the same directional
  // shadow light, hemisphere, lantern and five lamps. The gate adds lamp 7.
  const terrain=(x,y)=>x%32===0&&y%32===0?306:y<state.y?8:3
  // Exercise the mapped skyline even when the test coast has no rocks.
  const peak={name:'mountain',shape:180,frame:0,x:state.x,y:state.y-88,z:5,w:8,d:8,h:1}
  const weather=atmosphere(scene,false,terrain,{
    landscape:(x,y)=>room(x,y-64),
    mountains:(x,y,r)=>Math.max(Math.abs(x-peak.x),Math.abs(y-peak.y))<=r?[peak]:[]
  })
  weather.survey(state,[])
  moongates(scene)
  scene.getObjectByName('Sun').shadow.mapSize.set(512,512)
  const draw=optics(renderer,scene,camera,false)
  const groups=variants(scene,state,camera,renderer,weather),people=new Map()
  const start=performance.now()
  let count=0
  return {async step(){
    await architectureReady
    weather(camera,state,17,[])
    if(!scene.environment){
      assert.ok(performance.now()-start<30000,'Missing world environment map')
      return
    }
    const frame=groups.next()
    if(frame.done){
      assert.ok(count>50,'Expected production draw variants')
      await conversationPortraits()
      console.log('DirectX variant draws recorded',count,'objects',renderer.info.programs.length,'programs')
      return 'done'
    }
    const [name,batch,{world,closeUps:overlay,companions}={}]=frame.value
    if(name==='close monsters'){
      await Promise.all(batch.children.map(async actor=>{
        actor.userData.animate(1,false,0,0,false,{distance:3})
        if(actor.userData.monsterId)assert.equal(await actor.userData.monsterReady,true,'Missing fitted monster')
      }))
    }
    if(name==='resting monsters'){
      for(const {userData} of batch.children)if(userData.monsterId)assert.ok(await userData.monsterReady)
    }
    if(name==='close cast'||name==='companions and avatars'){
      await Promise.all(batch.children.map(async actor=>{
        if(actor.userData.castId)
          assert.equal(await actor.userData.castReady,true,'Unable to load '+actor.userData.castId)
      }))
    }
    if(!world)batch.position.set(state.x,0,state.y)
    // No camera path visits every chamber or triggers every effect. Include
    // optional parts even when the normal animation would hide them.
    batch.traverse(o=>{
      o.visible=true
      o.frustumCulled=false
      if(o.isMesh||o.isPoints||o.isSprite)count++
    })
    scene.add(batch)
    batch.userData.reflection?.(renderer,camera,17)
    animateWater(17,0,state)
    const drawWorld=()=>draw(0,1/60,companions??people)
    if(companions)drawCompanions(companions,camera,null,0,drawWorld)
    else drawWorld()
    if(overlay)closeUps(renderer,scene,camera,state)
    scene.remove(batch)
    console.log('Recorded',name,renderer.info.programs.length,'programs so far')
  }}
}
