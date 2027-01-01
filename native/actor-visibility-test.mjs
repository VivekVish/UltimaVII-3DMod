// Read the first frame of each camera change on a hidden DX12 device.
import test,{before,after} from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {readFileSync} from 'node:fs'
import {loadBinary} from './binaries.mjs'
import {Window} from 'happy-dom'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {registerModules} from './modules.mjs'

registerModules(resolve(import.meta.dirname,'../dist'))
const player=loadBinary('player.node')
const side=192
const ui=new Window({width:side,height:side})
Object.assign(globalThis,{window:ui,self:ui,document:ui.document})
globalThis.fetch=async url=>new Response(readFileSync(new URL(url.url??url)))
globalThis.createImageBitmap=async (blob,{resizeWidth,resizeHeight}={})=>{
  const source=await loadImage(Buffer.from(await blob.arrayBuffer()))
  const canvas=createCanvas(resizeWidth||source.width,resizeHeight||source.height)
  canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height)
  return canvas
}
const T=await import('./three.mjs')
const {installRenderer}=await import('./renderer.mjs')
const {drawCompanions,fadeScenery,updateSceneryFade}=await import('../dist/first-person/scenery-fade.js')
const {createAvatar}=await import('../dist/first-person/avatar.js')
let device,renderer
before(()=>{
  const deviceName=player.init(side,side,1,readFileSync(new URL('world.hlsl',import.meta.url),'utf8'))
  device=installRenderer(player,{deviceName,onFrame(){}})
  const canvas=document.createElement('canvas')
  canvas.id='world'
  canvas.width=canvas.height=side
  renderer=new T.WebGLRenderer({canvas,antialias:false})
  assert.ok(renderer.isDirectX12)
})
after(async()=>{
  renderer?.dispose()
  player.close()
  await ui.happyDOM.close()
})

function fixture(t){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.03,100)
  const surface=new T.MeshBasicMaterial({color:0xff0000})
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),surface)
  t.after(()=>{mesh.geometry.dispose();surface.dispose()})
  function draw(){
    renderer.render(scene,camera)
    device.display()
    const pixels=player.present(1)
    assert.equal(pixels.length,side*side*4)
    const center=side*(side+1)*2
    return [...pixels.subarray(center,center+3)]
  }
  return {scene,camera,surface,mesh,draw}
}

test('companion detail already fades on the first frame after a camera cut',t=>{
  const {scene,camera,surface,mesh,draw}=fixture(t)
  // Match the near strands and empty distant level on a companion's beard.
  const model=new T.Group(),detail=new T.LOD()
  detail.addLevel(mesh,0)
  detail.addLevel(new T.Group(),6)
  model.add(detail)
  scene.add(model)
  const o={party:true}
  function frame(z){
    camera.position.z=z
    camera.updateMatrixWorld()
    const pixel=drawCompanions([{model,o}],camera,null,0,draw)
    assert.equal(mesh.material,surface,'return the original finish to the actor')
    return pixel
  }
  assert.deepEqual(frame(5),[255,0,0])
  assert.deepEqual(frame(7),[0,0,0])
  assert.equal(mesh.visible,false)
  assert.deepEqual(frame(.12),[0,0,0],'newly visible strands should clear the lens immediately')
  assert.equal(mesh.visible,true)
  assert.deepEqual(frame(.12),[0,0,0])
  o.party=false
  assert.deepEqual(frame(.12),[255,0,0],'only the party gets the lens fade')
})

test('overhead roofs open at the same lift across the view and return outside',t=>{
  const {scene,mesh,surface}=fixture(t)
  const camera=new T.OrthographicCamera(-16,16,16,-16,.05,100)
  camera.position.set(1000,24,2000)
  camera.up.set(0,0,-1)
  const foot=new T.Vector3(1000,0,2000)
  camera.lookAt(foot)
  camera.updateMatrixWorld()
  t.after(()=>updateSceneryFade(camera,null))
  function patch(x,y,natural=false){
    const m=new T.Mesh(mesh.geometry,surface)
    m.rotation.x=-Math.PI/2
    m.position.set(foot.x+x,y,foot.z)
    scene.add(fadeScenery(m,natural))
  }
  // Different buildings and a tree share one finish. The fourth patch
  // is the underside of an upper floor at lift four.
  patch(-14,3)
  patch(0,3)
  patch(14,3,true)
  patch(10,1.994)
  patch(-10,1.2)
  function visible(state){
    updateSceneryFade(camera,state&&foot,state)
    renderer.render(scene,camera)
    device.display()
    const pixels=player.present(1)
    return [-14,0,14,10,-10].map(x=>pixels[4*(side*side/2+side*(.5+x/32))]===255)
  }
  const outside={inside:false,skipLift:255},inside={inside:true,skipLift:5}
  const intact=[true,true,true,true,true]
  assert.deepEqual(visible(outside),intact)
  assert.deepEqual(visible(inside),[false,false,true,true,true])
  foot.y=1
  assert.deepEqual(visible(inside),[false,false,true,true,true],'a jump does not lift the roof')
  foot.y=0
  assert.deepEqual(visible({...inside,skipLift:4}),[false,false,true,false,true])
  assert.deepEqual(visible({...inside,dungeon:true}),[true,false,true,true,true],'local cave opening')
  assert.deepEqual(visible(inside),[false,false,true,true,true])
  assert.deepEqual(visible(null),intact,'a separate camera pass sees the complete scene')
  assert.deepEqual(visible(inside),[false,false,true,true,true])
  assert.deepEqual(visible(outside),intact,'exit restores every roof on the first frame')
})

test('cutaway windows follow the daylight tint without a shader recompile',t=>{
  const {scene,camera,surface,mesh,draw}=fixture(t)
  scene.add(fadeScenery(mesh))
  camera.position.z=1
  assert.notEqual(mesh.material,surface)
  assert.deepEqual(draw(),[255,0,0])
  const version=mesh.material.version
  for(const tint of [0xff8937,0xb3d1ff,0xff8937]){
    surface.color.setHex(tint)
    assert.deepEqual(draw(),[tint>>16,tint>>8&255,tint&255])
    assert.equal(mesh.material.version,version)
  }
})

function traveller(t,female=false){
  const hero={shape:female?989:721,npc:0,id:0,frame:0,hp:30,actor:1,female,x:0,y:0,z:0,w:1,d:1,h:3}
  const avatar=createAvatar(hero,false),foot=new T.Vector3()
  t.after(()=>avatar.dispose())
  const {model}=avatar
  assert.ok(model.userData.atelier)
  const {trunk}=model.userData.rig
  const cape=trunk.children.find(m=>m.userData.atelierSlot==='cape')
  let elapsed=0
  function step(outfit,speed=0,frames=1){
    for(let i=0;i<frames;i++){
      foot.z+=speed/60
      elapsed+=1/60
      avatar.pose({hero,hp:30,outfit},foot,0,elapsed,1/60,()=>[],0)
    }
    model.updateMatrixWorld(true)
    return trunk.children.filter(m=>m.userData.style)
  }
  return {trunk,cape,step}
}

test('swapping a shield between hands preserves its shape on the travelling Avatar',t=>{
  const {step}=traveller(t)
  for(const shape of [543,545,572,578,609,663]){
    const [left]=step({8:shape})
    const count=left.geometry.attributes.position.count
    const [right]=step({3:shape})
    assert.equal(right.userData.style,'crest','shield '+shape)
    assert.equal(right.geometry.attributes.position.count,count)
  }
  const [a,b]=step({3:663,8:663})
  const bounds=m=>new T.Box3().setFromObject(m)
  assert.ok(!bounds(a).intersectsBox(bounds(b)),'paired shields have separate places on the back')
})

test('walking and changing equipment keep the cloak beneath stowed gear',t=>{
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-.62,.62,.62,-.62,.01,6)
  const red=new T.MeshBasicMaterial({color:0xff0000,side:T.DoubleSide})
  const blue=new T.MeshBasicMaterial({color:0x0000ff,side:T.DoubleSide})
  t.after(()=>{red.dispose();blue.dispose()})
  function show(source,material){
    const mesh=new T.Mesh(source.geometry,material)
    mesh.matrixAutoUpdate=false
    mesh.matrix.copy(source.matrixWorld)
    scene.add(mesh)
  }
  function pixels(){
    renderer.render(scene,camera)
    device.display()
    const frame=player.present(1)
    let visible=0
    for(let i=0;i<frame.length;i+=4)if(frame[i]>245)visible++
    return visible
  }
  for(const female of [false,true]){
    const {trunk,cape,step}=traveller(t,female)
    for(const outfit of [{8:543},{1:801},{1:802},{3:598}]){
      step({},7,42)
      const free=cape.rotation.x
      const [held]=step(outfit,7)
      const item=held??trunk.getObjectByName('Travel pack')
      for(const frames of [0,32]){
        step(outfit,7,frames)
        // Compare identical rear views with and without cloth, isolating
        // these two animated meshes from all lighting and shadow changes.
        camera.position.set(0,.16,-1.45).applyMatrix4(trunk.matrixWorld)
        camera.lookAt(new T.Vector3(0,.16,0).applyMatrix4(trunk.matrixWorld))
        scene.clear()
        show(item,red)
        const bare=pixels()
        assert.ok(bare>50)
        show(cape,blue)
        assert.ok(pixels()>=bare*.98,'cloak pierced '+JSON.stringify(outfit))
        assert.ok(cape.rotation.x>0&&cape.rotation.x<free,'part of the cloth can still lift')
      }
    }
  }
})
