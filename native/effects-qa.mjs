// main.mjs --test-effects uses a hidden window, a silent engine and a fresh
// profile. Keep the campaign on the title screen. Exercise the actual terrain,
// weather, mirror, gate and display passes at fixed simulation times.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import * as T from 'three'
import {buildGround,animateWater} from '../dist/first-person/terrain.js'
import {animateTrees,buildTrees,treeSections} from '../dist/first-person/trees.js'
import {atmosphere} from '../dist/first-person/outdoors.js'
import {weatherSnapshot} from '../dist/first-person/weather-cycle.js'
import {optics} from '../dist/first-person/optics.js'
import {hourglassVision} from '../dist/first-person/hourglass-vision.js'
import {useOriginalModel} from '../dist/first-person/model-selection.js'
import {moongates} from '../dist/first-person/moongates.js'
import {magicEffects} from '../dist/first-person/magic-effects.js'
import {addMirrors,visibleMirrors,reflectMirrors} from '../dist/first-person/mirrors.js'

// Like first-person-coast.test.mjs, give the production terrain builder a
// shore of water-flagged shape 8 cells and shape 10 sand. No saved map needed.
function beach(){
  const radius=28,side=2*radius+1,cells=new Uint16Array(side*side)
  for(let i=0;i<cells.length;i++)cells[i]=i<side*radius?0x8008:10
  return {x:2267,y:2238,z:0,map:0,radius,cells,objects:[],skipLift:16,
    day:3,hour:12,minute:15,weather:0,inside:0,dungeon:0}
}

function fixture(renderer,width,height){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,width/height,.045,135)
  const state=beach(),{x,y}=state,people=new Map()
  const weather=atmosphere(scene,false)
  weather.survey(state,[])
  const ground=buildGround(state,false)
  assert.ok(ground.children.some(o=>o.material?.customProgramCacheKey()==='water'))
  scene.add(ground)
  const rain=scene.getObjectByName('Precipitation'),splashes=scene.getObjectByName('Rain splashes')
  const gates=moongates(scene)
  const draw=optics(renderer,scene,camera,false)
  const gate={id:77,shape:777,w:3,d:1,h:6,x:x+1,y,z:0,frame:0}
  camera.position.set(x,2.1,y+3)
  camera.lookAt(x,0,y-5)
  camera.updateMatrixWorld()
  function light(hour=12,mode=0,flash=0){
    state.hour=hour
    state.weather=mode
    state.sky={...weatherSnapshot(state),flash}
    state.wetness=state.sky.wetness
    state.rain=state.sky.rain
    weather(camera,state,17,[])
    animateWater(17,state.rain,state)
  }
  function render(){
    camera.updateMatrixWorld()
    draw(0,1/60,people)
    assert.ok(scene.getObjectByName('Sun').shadow.map,'Missing directional shadow target')
  }
  async function* frames(){
    light()
    render()
    yield // let the HUD clear and any new material uploads complete
    light()
    render()
    yield 'coast'
    animateWater(18.4,0,state)
    render()
    yield 'waves'
    light(12,2)
    assert.equal(rain.geometry.instanceCount,5200)
    rain.visible=splashes.visible=false
    render()
    yield 'overcast'
    rain.visible=splashes.visible=true
    render()
    yield 'rain'
    light(12,2,.94)
    render()
    yield 'lightning'
    light(0)
    render()
    yield 'night'

    // Only the point sprites change between these two frames. The membrane,
    // contact wash, light, camera, weather and simulation time stay fixed.
    camera.position.set(x,1.5,y+4)
    camera.lookAt(x,1.5,y)
    light(0)
    gates.survey([gate])
    gates.update(state,camera.position,17)
    const group=scene.getObjectByName('Moongate')
    const motes=group.children.find(o=>o.isPoints)
    assert.ok(motes.visible)
    motes.visible=false
    render()
    yield 'gate'
    motes.visible=true
    render()
    yield 'gate-motes'

    // Orb travel can finish before the script advances to its open frames.
    // Verify both orientations, and reuse the pool for a second crossing.
    gates.survey([])
    const veil=group.getObjectByName('Moongate opening')
    for(const [shape,w,d] of [[779,4,1],[157,1,4]]){
      const orb={...gate,shape,w,d}
      const crossing={...state,objects:[orb]}
      gates.update(crossing,camera.position,18)
      assert.ok(veil.scale.y<.2)
      gates.update(crossing,camera.position,18.3)
      assert.equal(veil.scale.y,orb.h*.25)
      assert.ok(Math.abs(veil.scale.x/veil.scale.y-95/131)<1e-6)
      assert.equal(group.rotation.y,d>w?Math.PI/2:0)
      orb.frame=4
      gates.update(crossing,camera.position,18.5)
      orb.frame=3
      gates.update(crossing,camera.position,18.6)
      gates.update(crossing,camera.position,18.9)
      assert.ok(veil.scale.y>.2&&veil.scale.y<orb.h*.25)
      gates.update(state,camera.position,19)
    }

    // This red marker is behind the camera. Only a live off-axis reflection
    // can place it in the viewport. Moving it checks horizontal registration.
    group.visible=false
    ground.visible=rain.visible=splashes.visible=false
    scene.userData.backdrop.visible=false
    scene.background=new T.Color(0)
    scene.getObjectByName('Sun').intensity=0
    const mirror=new T.Group()
    addMirrors(mirror,[{center:[x,1.5,y],width:4,height:3}])
    scene.add(mirror)
    const marker=new T.Mesh(new T.SphereGeometry(.54,32,24),new T.MeshBasicMaterial({color:0xff0000}))
    scene.add(marker)
    for(const side of [-1,1]){
      marker.position.set(x+side*1.45,1.5,y+6)
      scene.updateMatrixWorld()
      const panes=visibleMirrors(mirror.userData.mirrors,camera)
      assert.equal(panes.length,1)
      reflectMirrors(renderer,scene,panes,people,false)
      render()
      yield side<0?'mirror-left':'mirror-right'
    }
    marker.visible=mirror.visible=false
    render()
    yield 'dark'
    // A small, over-range white source occupies about 26 pixels at 720p.
    // Any illumination well outside its bounds must come from the HDR pass.
    const glow=new T.Mesh(new T.PlaneGeometry(.18,.18),
      new T.MeshBasicMaterial({color:new T.Color(16,16,16)}))
    glow.position.set(x,1.5,y)
    scene.add(glow)
    render()
    yield 'glow'

    // A foreground subject should defocus the distant shore. Then overlay
    // the real animated hourglass projection without clearing that scene.
    glow.visible=false
    ground.visible=scene.userData.backdrop.visible=true
    camera.position.set(x,2.1,y+3)
    camera.lookAt(x,0,y-5)
    light()
    render()
    yield 'landscape'
    draw(1,1,people)
    yield 'focus'
    const vision=hourglassVision(renderer,false)
    try {
      vision.update(true,camera.aspect,0,false)
      // The original rig draws immediately. Only a fitted appearance
      // needs an asynchronous load before the pixel comparison below.
      if(useOriginalModel('time-lord'))assert.equal(vision.ready,undefined)
      else assert.ok(await vision.ready,'Failed to fit the Time Lord for the hourglass projection')
      vision.update(true,camera.aspect,1,true)
      yield 'vision'
    } finally {vision.clear()}

    // Freeze the eye and simulation while the streamed layer changes.
    // The same road, plants and cobbles are present in both surveys.
    scene.remove(ground)
    camera.fov=44
    camera.updateProjectionMatrix()
    camera.position.set(x,2.2,y)
    camera.lookAt(x,0,y-13)
    const radius=52,side=2*radius+1
    function street(offset){
      // Include a paved corner. Optional gravel can leave the survey
      // sooner than the grass it borders on two sides.
      const cells=Uint16Array.from({length:side*side},(_,i)=>
        i%side<radius&&Math.floor(i/side)+offset!==radius-12?3:24)
      return buildGround({...state,radius,cells,y:y+offset},false)
    }
    const first=street(8)
    scene.add(first)
    const images=first.children.flatMap(m=>Object.values(m.material).filter(v=>v?.isTexture))
    const start=performance.now()
    while(images.some(tex=>!tex.image)){
      assert.ok(performance.now()-start<15000,'Ground textures did not load')
      yield
    }
    state.radius=radius
    light()
    first.userData.updateGrass()
    camera.updateMatrixWorld()
    draw(0,10,people) // Fully release the previous focus before comparing pixels.
    yield
    render()
    yield 'street-before'
    scene.remove(first)
    const second=street(0)
    scene.add(second)
    second.userData.updateGrass()
    render()
    yield 'street-after'

    // Freeze the street and compare simultaneous blasts at the same age.
    const magic=magicEffects(scene,camera,renderer,false)
    magic.update(state,17)
    magic.transmute(16.4)
    assert.equal(magic.gesture(17).extend,1)
    assert.equal(magic.gesture(17.6),null)
    magic.clear()
    magic.update(state,17)
    magic.blast(914,x-3,y-12,0,17)
    magic.blast(704,x+3,y-12,0,17)
    for(const [t,name] of [[.28,'blasts'],[.97,'debris'],[3.4,'cleared']]){
      magic.update(state,17+t)
      assert.equal(scene.children.filter(o=>o.name==='Explosion'&&o.visible).length,t>3?0:2)
      render()
      yield name
    }
    // Inspect the field beyond the old 16-tile cutoff without moving
    // the Avatar. Both layers must actually contribute to the picture.
    camera.position.set(x-10,4,y-18)
    camera.lookAt(x-10,0,y-22)
    render()
    yield 'meadow'
    second.getObjectByName('flowers').visible=false
    render()
    yield 'meadow-no-flowers'
    for(const mesh of second.children)if(mesh.name==='Meadow grass')mesh.visible=false
    render()
    yield 'meadow-no-grass'
    camera.position.set(x,2.2,y)
    camera.lookAt(x,0,y-13)
    scene.remove(second)

    // Match the extended outdoor handoff even without a world atlas.
    // A single water sample can sit in front of three sky samples.
    for(const offset of [8,0]){
      const cells=new Uint16Array(side*side).fill(0x8008)
      const sea=buildGround({...state,radius,cells,y:y+offset},false)
      scene.add(sea)
      scene.userData.backdrop.userData.edge=radius-9
      render()
      yield offset?'sea-before':'sea-after'
      scene.remove(sea)
    }

    // Starting the next tree job must not rewind the visible canopy.
    // Even a cancelled job must leave the incoming layer's start intact.
    const grove=[306,631,453,328,310].map((shape,i)=>({
      name:'tree',shape,x:x+(i-2)*3,y:y-13,z:0,w:2,d:2,h:7,frame:0
    }))
    camera.lookAt(x,4,y-14)
    const last=buildTrees(grove,{...state,y:y+8},false)
    animateTrees(21,camera,null,false,last)
    const current=buildTrees(grove,state,false)
    scene.add(current)
    animateTrees(22,camera,null,false,current)
    animateTrees(23,camera,null,false,current)
    render()
    yield 'trees-before'
    const pending=treeSections(grove,{...state,y:y-8},false)
    pending.next()
    animateTrees(23,camera,null,false,current)
    render()
    yield 'trees-building'
    pending.return()
    const next=buildTrees(grove,{...state,y:y+8},false)
    scene.remove(current)
    scene.add(next)
    animateTrees(23,camera,null,false,next)
    render()
    yield 'trees-installed'
    animateTrees(23.25,camera,null,false,next)
    render()
    yield 'trees-partway'
    const repeat=buildTrees(grove,{...state,y:y+8},false)
    scene.remove(next)
    scene.add(repeat)
    animateTrees(23.25,camera,null,false,repeat)
    render()
    yield 'trees-rebuilt'
    animateTrees(24,camera,null,false,repeat)
    render()
    yield 'trees-settled'

    // The two trees share a seeded wood mesh. Keep the ordinary tree
    // first so it cannot silently lend its bark to the Silverleaf.
    scene.remove(repeat)
    const pair=[
      {...grove[1],x:x+5,y:y-10,shape:683,frame:3},
      {...grove[1],x:x-3,y:y-10,shape:674,frame:3,name:'silverleaf tree'}
    ]
    // Include the pine understory and fireflies found around Emp Village.
    const objects=[...pair,{...grove[0],x:x+10,w:3,d:3}]
    const floor=buildGround({...state,objects,cells:new Uint16Array(side*side).fill(3)},false)
    scene.add(buildTrees(objects,state,false),floor)
    camera.position.set(x+.5,2,y)
    camera.lookAt(x+.5,3,y-10.5)
    for(const hour of [12,0]){
      light(hour)
      scene.userData.backdrop.visible=false
      scene.background=new T.Color(0)
      render()
      yield hour?'silverleaf-day':'silverleaf-night'
    }
  }
  return frames()
}

async function inspect(directory,width,height){
  const canvas=createCanvas(width,height),ctx=canvas.getContext('2d')
  async function pixels(name){
    const image=await loadImage(join(directory,name+'.png'))
    assert.equal(image.width,width)
    assert.equal(image.height,height)
    ctx.drawImage(image,0,0)
    return ctx.getImageData(0,0,width,height).data
  }
  function brightness(data){
    let total=0
    for(let i=0;i<data.length;i+=4)total+=data[i]+data[i+1]+data[i+2]
    return total/(3*width*height)
  }
  function changed(a,b,threshold,region=()=>true){
    let count=0
    for(let i=0;i<a.length;i+=4){
      const delta=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])
      if(delta>threshold&&region((i/4)%width,Math.floor(i/4/width)))count++
    }
    return count
  }
  function redCenter(data){
    let sum=0,n=0
    for(let i=0;i<data.length;i+=4)if(data[i]>100&&data[i]>data[i+1]*2&&data[i]>data[i+2]*2){
      sum+=i/4%width
      n++
    }
    assert.ok(n>250,'Missing reflection of the red marker')
    return sum/n
  }
  const coast=await pixels('coast'),rain=await pixels('rain')
  // Check the four corners and both margins. A square or landscape
  // opening would also cover the corners but spill into the margins.
  const opening=await pixels('gate')
  const halfHeight=1.5*height/(8*Math.tan(65*Math.PI/360)),halfWidth=halfHeight*95/131
  function gateBlue(u,v){
    const i=4*(Math.round(height/2+v*halfHeight)*width+Math.round(width/2+u*halfWidth))
    return opening[i+2]>opening[i]+75
  }
  for(const side of [-1,1]){
    for(const v of [-.9,.9])assert.ok(gateBlue(side*.9,v),'Missing rectangular moongate corner')
    assert.ok(!gateBlue(side*1.16,0),'Moongate wider than the Black Gate proportions')
  }
  const trees=await pixels('trees-before')
  const street=await pixels('street-after'),blasts=await pixels('blasts')
  const meadow=await pixels('meadow-no-flowers')
  for(const time of ['day','night']){
    const frame=await pixels('silverleaf-'+time)
    let blue=0,white=0,ordinary=0
    for(let i=0;i<frame.length;i+=4){
      const r=frame[i],g=frame[i+1],b=frame[i+2],x=(i/4%width)/width,y=i/4/(width*height)
      if(b>165&&b>g+45&&b>r+80){
        if(x<.45)blue++
        if(x>.55)ordinary++
      }
      if(x>.2&&x<.245&&y>.7&&y<.8&&Math.min(r,g,b)>155&&Math.abs(r-b)<30)white++
    }
    assert.ok(blue>10000&&ordinary<500,'Only the Silverleaf should glow blue by '+time)
    if(time==='day')assert.ok(white>1000,'Silverleaf trunk lost its white bark')
  }
  let violet=0,orange=0
  for(let i=0;i<blasts.length;i+=4){
    const r=blasts[i],g=blasts[i+1],b=blasts[i+2]
    if((i/4)%width<width/2){
      if(b>street[i+2]+40&&b>g+32)violet++
    }else if(r>street[i]+40&&r>b+55)orange++
  }
  const metrics={
    street:changed(await pixels('street-before'),street,24,(_,y)=>y>height*.45),
    flowers:changed(await pixels('meadow'),meadow,24),
    grass:changed(await pixels('meadow-no-grass'),meadow,24),
    violet,orange,debris:changed(blasts,await pixels('debris'),45),
    cleared:changed(street,await pixels('cleared'),24),
    sea:changed(await pixels('sea-before'),await pixels('sea-after'),24),
    rebuilt:changed(await pixels('trees-partway'),await pixels('trees-rebuilt'),24),
    pending:changed(trees,await pixels('trees-building'),24),
    installed:changed(trees,await pixels('trees-installed'),24),
    settled:changed(trees,await pixels('trees-settled'),24),
    day:brightness(coast),night:brightness(await pixels('night')),
    waves:changed(coast,await pixels('waves'),9,(_,y)=>y>height*.38&&y<height*.56),
    rain:changed(rain,await pixels('overcast'),15),
    flash:brightness(await pixels('lightning'))-brightness(rain),
    motes:changed(await pixels('gate'),await pixels('gate-motes'),15),
    left:redCenter(await pixels('mirror-left')),right:redCenter(await pixels('mirror-right')),
    focus:changed(await pixels('landscape'),await pixels('focus'),24),
    vision:changed(await pixels('focus'),await pixels('vision'),45),
    glow:changed(await pixels('dark'),await pixels('glow'),9,(x,y)=>{
      const r=Math.hypot(x-width/2,y-height/2)
      return r>height*.04&&r<height*.1
    })
  }
  console.log('DirectX effects measurements',metrics)
  assert.ok(metrics.street<100,'Ground detail popped on a survey change')
  assert.ok(metrics.flowers>500&&metrics.grass>5000,'Missing distant flowers or grass')
  assert.ok(violet>500&&orange>500,'Missing blackrock or powder keg flash')
  assert.ok(metrics.debris>2000&&metrics.cleared<100,'Explosions did not animate and clear')
  assert.ok(metrics.sea<50,'A false shoreline shimmered at the survey edge')
  assert.ok(metrics.pending<100&&metrics.installed<100&&metrics.rebuilt<100,'Canopy popped during a streamed replacement')
  assert.ok(metrics.settled>1000,'Foliage never animated after the handoff')
  assert.ok(metrics.day>metrics.night+15,'Day/night lighting is frozen or blank')
  assert.ok(metrics.waves>1000,'Water failed to animate')
  assert.ok(metrics.rain>1000,'Rain and splashes did not contribute to the image')
  assert.ok(metrics.flash>2,'Lightning did not raise exposure')
  assert.ok(metrics.motes>40,'Missing moongate point sprites')
  assert.ok(metrics.left<width*.48&&metrics.right>width*.52,'Reflection is stale or reversed')
  assert.ok(metrics.glow>150,'Bright source produced no surrounding glow')
  assert.ok(metrics.focus>1000,'Foreground focus did not change the scenery')
  assert.ok(metrics.vision>30000,'Missing hourglass projection')
}

export function createTest({engine,window,sandbox}){
  assert.equal(engine.resume,false,'Effects checks require a fresh profile')
  const {document,innerWidth:width,innerHeight:height}=window
  document.getElementById('title').hidden=true
  document.getElementById('hud').hidden=true
  const canvas=document.getElementById('world')
  const renderer=globalThis[Symbol.for('u7.dx12')](canvas,{canvas,antialias:true})
  renderer.setSize(width,height,false)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const frames=fixture(renderer,width,height)
  return {async step(){
    const {done,value}=await frames.next()
    if(!done)return value
    await inspect(sandbox,width,height)
    console.log('DirectX effects checks passed')
    return 'done'
  }}
}
