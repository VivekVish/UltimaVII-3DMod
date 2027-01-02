// node native/lighting-test.mjs. No campaign or game data required.
import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempDisposableSync,readFileSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {registerModules} from './modules.mjs'
import {setupDom} from './dom.mjs'
import {loadBinary} from './binaries.mjs'
import {weatherCycle} from '../dist/first-person/weather-cycle.js'

const dist=resolve(import.meta.dirname,'../dist'),side=256
registerModules(dist)
const profile=mkdtempDisposableSync(join(tmpdir(),'u7-light-'))
const ui=setupDom({dist,saveDir:profile.path,width:side,height:side})
after(async()=>{
  await ui.happyDOM.close()
  profile.remove()
})
globalThis.fetch=window.fetch=async input=>{
  const url=new URL(input.url??input)
  assert.equal(url.protocol,'file:')
  return new Response(await readFile(url))
}
globalThis.ProgressEvent=ui.ProgressEvent
const T=await import('./three.mjs')
const {atmosphere,hallLights}=await import('../dist/first-person/outdoors.js')
const {buildCrags}=await import('../dist/first-person/crags.js')
const {animateWater,buildGround,rainSurface}=await import('../dist/first-person/terrain.js')
const {reflectionEnabled}=await import('../dist/first-person/water.js')

function fixture(initial={},terrain,towns){
  const state={day:1,hour:12,minute:0,x:1200,y:1600,z:0,map:0,revision:1,
    inside:0,dungeon:0,weather:0,radius:48,objects:[],...initial}
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.045,135)
  const climate=weatherCycle(),weather=atmosphere(scene,false,terrain,towns)
  weather.survey(state,[])
  const {lantern}=weather
  const lamps=scene.children.filter(p=>p.isPointLight&&p!==lantern)
  const at=(x,z)=>new T.Vector3(state.x+x,1.72,state.y+z)
  camera.position.copy(at(0,0))
  function frame(t,points=[],windows=[],hull){
    state.sky=climate(state,t)
    const d=p=>p.distanceToSquared(camera.position)
    const near=points.filter(p=>d(p)<180).sort((a,b)=>d(a)-d(b))
    if(state.dungeon)hallLights(near,points,camera.position)
    weather(camera,state,t,near,hull,false,windows)
  }
  const intensity=p=>lamps.find(l=>l.position.equals(p)&&l.intensity>0)?.intensity??0
  return {state,scene,camera,at,frame,weather,lamps,intensity,lantern,backdrop:scene.userData.backdrop.userData}
}

test('Flame phase follows the same fixture through a re-sort and a fresh survey',()=>{
  const {at,camera,frame,intensity}=fixture()
  const a=at(-1,-3),b=at(1,-3)
  frame(1,[a,b])
  const power=intensity(a)
  assert.ok(power>3)
  camera.position.x+=.00001
  frame(1,[a.clone(),b.clone()])
  assert.equal(intensity(a),power)
  frame(1.5,[a,b])
  assert.notEqual(intensity(a),power)
})

test('Lamp cutoff fades, dungeon hall extension and a restored map keep their own light',()=>{
  const {at,state,camera,frame,intensity}=fixture()
  const p=at(0,-Math.sqrt(180))
  camera.position.z-=.01
  frame(1,[p])
  camera.position.z+=.02
  frame(1+1/60,[p])
  assert.ok(intensity(p)>3)
  frame(1.5,[p])
  assert.equal(intensity(p),0)
  state.dungeon=1
  frame(1.51,[p])
  assert.ok(intensity(p)>3)
  state.revision++
  frame(1.52)
  assert.equal(intensity(p),0)
})

test('Spells, wisps and ferry lamps keep their power and position while moving',()=>{
  const {at,frame,intensity,lamps}=fixture()
  // The projectile and ferry update existing vectors. A scripted shot
  // can supply a newly computed light every frame, even as ranks cross.
  const spell=(x,z)=>Object.assign(at(x,z),{spellTint:new T.Color(0xaacfff),spellPower:2})
  const blue=(x,z)=>Object.assign(at(x,z),{wispPower:3})
  const projectile=spell(-3,0),ferry=blue(1,1)
  for(let i=0;i<40;i++){
    projectile.x+=.22
    ferry.x-=.13
    const caster=spell(i*.05,-2),wisp=blue(.08*i,1.5)
    frame(i/60,[projectile,caster,ferry,wisp])
    for(const p of [caster,projectile])assert.equal(intensity(p),2.7)
    for(const p of [ferry,wisp])assert.equal(intensity(p),3)
    assert.equal(lamps.filter(l=>l.intensity>0).length,4)
  }
})

test('Only rooted Silverleaf crowns light the ground at night, using spare lamps',()=>{
  const objects=[[674,2],[683,0],[826,1],[683,3],[826,0,6],[181,0]].map(([shape,frame,z=0],i)=>
    ({shape,frame,z,x:1196+i*2,y:1598,w:2,d:2}))
  const {at,state,frame,lamps,intensity}=fixture({objects})
  frame(0)
  assert.ok(lamps.every(l=>!l.intensity))
  state.hour=0
  frame(1)
  const lit=lamps.filter(l=>l.intensity>0)
  assert.deepEqual(lit.map(l=>l.position.x).sort(),[1195.5,1197.5,1199.5])
  assert.ok(lit.every(l=>l.color.b>l.color.g&&l.color.g>l.color.r))
  const fixtures=lamps.map((_,i)=>at(i,4))
  frame(2,fixtures)
  assert.ok(fixtures.every(p=>intensity(p)>0))
})

test('The player lamp, sunlight through glass, haze and distant street follow the doorway together',()=>{
  const {at,state,scene,weather,frame,lantern,backdrop}=fixture()
  const window=at(0,1.84)
  window.windowNormal=new T.Vector3(0,0,-1)
  weather.survey(state,[{shape:345,x:1200,y:1603,z:0,w:1,d:1,h:6,solid:true}])
  const panes=scene.userData.interiorLight
  frame(1,[],[window])
  const outdoor=scene.environmentIntensity
  assert.equal(backdrop.visibility,1)
  assert.equal(lantern.intensity,0)
  state.inside=1
  frame(1.18,[window],[window])
  assert.ok(Math.abs(backdrop.visibility-.5)<.001)
  assert.equal(backdrop.edge,state.radius)
  assert.ok(scene.environmentIntensity>.06&&scene.environmentIntensity<outdoor)
  assert.ok(scene.fog.near>17&&scene.fog.near<24)
  assert.equal(panes.windowCount.value,1)
  const opening=panes.glazing.value[0].w
  assert.ok(opening>0)
  assert.ok(lantern.intensity>0&&lantern.intensity<1.5)
  frame(1.4,[window],[window])
  assert.equal(backdrop.visibility,0)
  assert.ok(Math.abs(lantern.intensity-1.5)<.001)
  assert.ok(panes.glazing.value[0].w>opening)
  state.inside=0
  frame(1.58,[],[window])
  assert.equal(panes.windowCount.value,1)
  assert.ok(Math.abs(panes.glazing.value[0].w-opening)<.001)
  frame(2,[],[window])
  assert.equal(panes.windowCount.value,0)
  assert.equal(backdrop.visibility,1)
  state.inside=1
  state.x+=90
  frame(2.01)
  assert.equal(backdrop.visibility,0)
})

test('Overhead light clears the Avatar throughout a doorway crossing and at night',()=>{
  const {state,weather,at,lantern}=fixture()
  const climate=weatherCycle(),camera=new T.OrthographicCamera()
  const eye=at(0,0),foot=eye.clone().setY(0)
  camera.position.copy(foot).add(new T.Vector3(9,10,9))
  camera.lookAt(foot.clone().setY(1))
  function step(t,power){
    state.sky=climate(state,t)
    weather(camera,state,t,[],null,false,[],foot,eye)
    assert.deepEqual(eye,at(0,0),'windows and fog still use the eye')
    assert.ok(lantern.position.y-eye.y>1.5,'keep the point light above the hair')
    assert.ok(lantern.position.distanceTo(eye)<3,'keep the light near the party')
    assert.ok(Math.abs(lantern.intensity-power)<.001)
  }
  step(1,0)
  state.inside=1
  step(1.18,1.6)
  step(1.36,3.2)
  state.inside=0
  step(1.54,1.6)
  step(1.72,0)
  state.hour=0
  step(2,1)
  state.inside=state.dungeon=1
  step(3,9.6)
})

test('Overhead torches and light spells never pull the lamp back through a visible head',()=>{
  const {state,weather,camera,at,lantern}=fixture({inside:1})
  const overhead=new T.OrthographicCamera(),eye=at(0,0),foot=eye.clone().setY(0)
  overhead.position.copy(foot).add(new T.Vector3(9,10,9))
  for(const [t,torch,magic] of [[1,0,0],[1.1,1,0],[3,1,0],[3.1,1,1],[5,1,1],[5.1,0,0],[8,0,0]]){
    state.torch=torch
    state.magicLight=magic
    weather(overhead,state,t,[],null,false,[],foot,eye)
    assert.ok(lantern.position.y-eye.y>1.5)
    if(torch)assert.ok(lantern.intensity>3.2)
  }
  for(const distance of [0,4]){
    camera.position.copy(at(0,distance))
    weather(camera,state,9+distance,[],null,false,[],foot)
    assert.deepEqual(lantern.position,camera.position,'restore eye and chase lighting')
  }
})

test('The survey edge cannot create a ring of surf across open water',()=>{
  const radius=16,side=radius*2+1,cells=new Uint16Array(side*side).fill(0x8008)
  const state={x:1000,y:1700,radius,cells,map:0,objects:[]}
  function mask(x,y){
    const {data,width}=rainSurface.groundIndex.value.image
    const i=4*((width/2+y)*width+width/2+x)
    return [data[i+2],data[i+3]]
  }
  buildGround(state,false)
  for(const x of [-radius,0,radius])for(const y of [-radius,0,radius])
    assert.deepEqual(mask(x,y),[255,255],'deep water at '+x+','+y)
  cells.fill(10,0,side)
  buildGround(state,false)
  assert.deepEqual(mask(0,1-radius),[208,31],'keep a surveyed beach shallow')
})

test('Water reflections fade with fog and the light at a doorway',()=>{
  for(const property of ['inside','fog']){
    const {state,frame}=fixture()
    function strength(t){
      frame(t)
      animateWater(t,0,state)
      return reflectionEnabled.value
    }
    assert.equal(strength(0),1)
    state[property]=1
    const duration=property==='inside'?.36:1.8
    assert.ok(Math.abs(strength(duration/2)-.5)<.001)
    assert.equal(strength(duration+.01),0)
    state[property]=0
    assert.equal(strength(duration*2+.02),1)
  }
})

test('Rain and fog do not drop the skyline or fog distance in one tick',()=>{
  for(const weather of [2,4]){
    const {state,scene,frame,backdrop}=fixture()
    frame(0)
    state.weather=weather
    let far=scene.fog.far
    for(let i=1;i<=155;i++){
      frame(i/60)
      assert.ok(Math.abs(scene.fog.far-far)<1)
      far=scene.fog.far
      if(i===10)assert.ok(backdrop.visibility>.85&&backdrop.visibility<1)
    }
    assert.equal(backdrop.visibility,0)
    assert.equal(scene.fog.far,weather===2?32:20)
  }
})

test('Aerial ground, trees, sea and towns fade through storms without changing carpet altitude',()=>{
  const towns={landscape:()=>[{shape:732,x:1200,y:1540,z:2,w:1,d:4,h:3,frame:0}]}
  const {frame,state,scene,camera}=fixture({ship:{carpet:true}},()=>10,towns)
  const hull={x:1200,y:18,z:1600}
  camera.position.set(1200,24,1615)
  const step=t=>frame(t,[],[],hull)
  step(0)
  const sky=scene.userData.backdrop
  const ground=sky.getObjectByName('Aerial landscape')
  const town=sky.getObjectByName('Distant buildings')
  const {landVisibility,flight}=town.material.uniforms
  assert.equal(landVisibility.value,1)
  state.weather=2
  let far=scene.fog.far
  for(let i=1;i<=145;i++){
    step(i/60)
    assert.ok(Math.abs(scene.fog.far-far)<1)
    far=scene.fog.far
    assert.equal(flight.value,1)
    if(i===72){
      assert.ok(town.visible&&ground.visible)
      assert.ok(Math.abs(landVisibility.value-.5)<.001)
      for(const mesh of [ground,...ground.children])
        assert.equal(mesh.material.uniforms.flight.value,landVisibility.value)
    }
  }
  assert.ok(!ground.visible&&!town.visible)
  state.weather=0
  step(5)
  assert.ok(ground.visible&&town.visible)
  assert.equal(landVisibility.value,1)
})

test('A carpet approaches the same summit across surveys and the foreground handoff',()=>{
  // The southeast anchor is exactly on a block corner. Only one block
  // may own it even though the mountain extends into all four.
  const peak={name:'mountain',x:1216,y:1408,shape:180,frame:0,z:5,w:8,d:8,h:1}
  const towns={landscape:()=>[],mountains:()=>[peak]}
  const {state,frame,scene,camera}=fixture({ship:{carpet:true},radius:52},()=>49,towns)
  const sky=scene.userData.backdrop
  const summit=geometry=>{
    const p=geometry.attributes.position
    let top=0
    for(let i=1;i<p.count;i++)if(p.getY(i)>p.getY(top))top=i
    return [p.getX(top),p.getY(top),p.getZ(top)]
  }
  const live=buildCrags([peak],false,[peak],state)
  const target=summit(live.geometry)
  let mesh,time=0
  for(const distance of [180,120,75,52,44,39,33,25,5]){
    state.y=peak.y+distance
    camera.position.set(state.x,30,state.y+17)
    frame(++time,[],[],{x:state.x,y:24,z:state.y})
    const range=sky.getObjectByName('Mapped mountains')
    assert.equal(range.children.length,1)
    mesh??=range.children[0]
    assert.equal(range.children[0],mesh)
    assert.deepEqual(summit(mesh.geometry),target)
    assert.equal(sky.userData.edge,44)
  }
  // A full plain of stone tiles must not generate an aerial mountain.
  const ground=sky.getObjectByName('Aerial landscape').geometry
  ground.computeBoundingBox()
  assert.ok(ground.boundingBox.max.y<1)
  let disposed=false
  mesh.geometry.addEventListener('dispose',()=>{disposed=true})
  state.y+=600
  camera.position.z=state.y+17
  frame(++time,[],[],{x:state.x,y:24,z:state.y})
  assert.ok(disposed)
  assert.equal(sky.getObjectByName('Mapped mountains').children.length,0)
  live.geometry.dispose()
})

test('DirectX keeps a fifth lamp from flashing across a wall as the sixth moves closer',async t=>{
  const {scene,camera,at,frame,lamps}=fixture({inside:1,hour:23})
  const player=loadBinary('player.node')
  const {installRenderer}=await import('./renderer.mjs')
  const deviceName=player.init(side,side,1,readFileSync(new URL('world.hlsl',import.meta.url),'utf8'))
  const device=installRenderer(player,{deviceName,onFrame(){}})
  const canvas=document.getElementById('world')
  canvas.width=canvas.height=side
  const renderer=new T.WebGLRenderer({canvas,antialias:false})
  t.after(()=>{renderer.dispose();player.close()})
  const wall=new T.Mesh(new T.PlaneGeometry(16,16),new T.MeshStandardMaterial({color:0xb6bfc6}))
  wall.position.copy(at(0,-4))
  scene.add(wall)
  const points=[at(-1,-3.2),at(1,-3.2),at(-2,1),at(-1,1),at(1,1),at(2,1)]
  function render(x,time){
    camera.position.x=1200+x
    frame(time,points)
    scene.environment=null
    renderer.render(scene,camera)
    device.display()
    return player.present(1)
  }
  assert.equal(lamps.length,5)
  render(-.000001,6)
  const a=render(-.000001,7),b=render(.000001,7+1/60),c=render(.000001,7.5)
  function change(pixels){
    let sum=0
    for(let i=0;i<a.length;i+=4)sum+=Math.abs(a[i]-pixels[i])
    return sum/(side*side)
  }
  assert.ok(change(c)>10,'The wall must visibly change when the handoff finishes')
  assert.ok(change(b)<change(c)*.2,'The new lamp must not replace a lit one in a single frame')
})
