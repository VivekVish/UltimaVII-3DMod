import * as THREE from 'three'
import { materials } from './arch-materials.js'
import { carpetSilk } from './arch-carpet.js'
import { retreatSilk } from './arch-retreat.js'
import { addOrrery } from './arch-orrery.js'
import { fallenBody } from './arch-body.js'
import { addMirrors } from './mirrors.js'
import { mirrorExpression } from './arch-mirror.js'
import { planArchitecture } from './arch-layout.js'
import { batchGeometry, construction } from './arch-geometry.js'
import { millPaddles } from './arch-town.js'
import {clockHands} from './arch-sage.js'
import {draftYaw,draftOffset} from './arch-carriages.js'
import {createHooved} from './people-hooves.js'
import {timeBarrier,createTimeBarrier,timeLordStatue,shrineDais,shrineSky} from './arch-shrine.js'
import {createTimeLord} from './arch-timelord.js'
import {addPrincipleHead} from './arch-principle-head.js'
import {addSphereFields} from './arch-sphere.js'
import {addCubeFields} from './arch-cube.js'
import {addBlackGate} from './arch-black-gate.js'
import {addTetraFields} from './arch-tetrahedron.js'
import {falseWall,illusionWall} from './arch-deceit.js'
import {millSpray} from './life.js'
import {addCrops} from './arch-crops.js'
import { isInamo, isChristopher, stablePlacement } from './stable-layout.js'
import { createChristopher } from './christopher.js'
import { createInamo } from './inamo.js'
import { stableStains, wallStains } from './stable-stains.js'

function body(o, x, z, variant) {
  if (isChristopher(o) || isInamo(o)) {
    const figure=isChristopher(o)?createChristopher():createInamo()
    if(isInamo(o)) figure.add(wallStains())
    figure.position.set(x,o.z*.5,z)
    return figure
  }
  return fallenBody(o,x,z,variant)
}

export function addGeometry(group,batches) {
  const arcadion=[]
  for (const batch of batches) {
    const {finish}=batch
    const finishMaterial=finish==='silk'?carpetSilk():finish==='retreatSilk'?retreatSilk():materials()[finish]
    const mesh = new THREE.Mesh(batchGeometry(batch), finishMaterial)
    if(batch.arcadion)arcadion.push(mirrorExpression(mesh,finish))
    if (finish==='cloth') mesh.customDepthMaterial=materials().clothDepth
    if (finish==='pennant') mesh.customDepthMaterial=materials().pennantDepth
    mesh.name = 'Architecture ' + finish
    mesh.castShadow = mesh.receiveShadow = !mesh.material.transparent && !mesh.material.isMeshBasicMaterial
    group.add(mesh)
  }
  if(arcadion.length)group.userData.arcadion=cue=>{for(const pose of arcadion)pose(cue)}
}

// The worker builds the timber. Paint the lettering on the main thread so
// it uses browser fonts, and keep only textures still in the streamed area.
const lettering=new Map()
function paintLetters(text,aspect) {
  const canvas=document.createElement('canvas')
  canvas.width=768
  canvas.height=Math.round(canvas.width/aspect)
  const c=canvas.getContext('2d')
  c.font='bold 100px Georgia,serif'
  c.textAlign='center'
  c.textBaseline='middle'
  c.lineJoin='round'
  c.lineWidth=6
  c.strokeStyle='#271608'
  c.fillStyle='#ffebbb'
  const lines=[text]
  // Balance two lines when a long single line would waste most of the height.
  if(c.measureText(text).width>174*aspect&&text.includes(' ')) {
    let split=0,best=Infinity
    for(let i=0;i<text.length;i++)if(text[i]===' ') {
      const longest=Math.max(c.measureText(text.slice(0,i)).width,c.measureText(text.slice(i+1)).width)
      if(longest<best){best=longest;split=i}
    }
    lines.splice(0,1,text.slice(0,split),text.slice(split+1))
  }
  const scale=Math.min((canvas.width-12)/Math.max(...lines.map(s=>c.measureText(s).width)),canvas.height/(103*lines.length))
  c.translate(canvas.width*.5,canvas.height*.5)
  c.scale(scale,scale)
  lines.forEach((line,i)=>{
    const y=(i-(lines.length-1)/2)*99+4
    c.strokeText(line,0,y)
    c.fillText(line,0,y)
  })
  const map=new THREE.CanvasTexture(canvas)
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  return new THREE.MeshLambertMaterial({map,transparent:true,depthWrite:false,
    emissive:0x827051,emissiveMap:map})
}

function addLetters(group,signs) {
  const used=new Set()
  for(const {text,cx,cy,cz,vertical,back,face=1,width,height} of signs) {
    const w=width-.395,h=height-.104,key=[text,w,h].join(':')
    used.add(key)
    if(!lettering.has(key))lettering.set(key,paintLetters(text,w/h))
    for(const side of back?[1,-1]:[face]) {
      const plane=new THREE.Mesh(new THREE.PlaneGeometry(w,h),lettering.get(key))
      plane.name=text
      plane.rotation.y=vertical?side*Math.PI/2:side>0?0:Math.PI
      plane.position.set(cx,cy,cz)
      plane.translateZ(.131)
      group.add(plane)
    }
  }
  for(const [key,material] of lettering)if(!used.has(key)) {
    material.map.dispose()
    material.dispose()
    lettering.delete(key)
  }
}

// The unicorn in the hall is a carving. Bake the same animal that appears
// in the wild once, with its mane and horn fixed in place.
let unicornStone
function unicornStatue(o){
  if(!unicornStone){
    const model=createHooved({shape:375,id:375,frame:0})
    const skin=model.children[0],p=new THREE.Vector3()
    model.updateMatrixWorld(true)
    const g=new THREE.BufferGeometry(),pos=skin.geometry.attributes.position.clone()
    const uv=new THREE.BufferAttribute(new Float32Array(pos.count*2),2)
    const color=skin.geometry.attributes.color.clone()
    for(let i=0;i<pos.count;i++){
      skin.getVertexPosition(i,p).applyMatrix4(skin.matrixWorld)
      pos.setXYZ(i,p.x,p.y,p.z)
      uv.setXY(i,p.x+p.z,p.y)
      const value=.46+.38*color.getY(i)
      color.setXYZ(i,value,value*.973,value*.917)
    }
    g.setIndex(skin.geometry.index.clone())
    g.setAttribute('position',pos)
    g.setAttribute('uv',uv)
    g.setAttribute('color',color)
    g.computeVertexNormals()
    unicornStone=g
    model.userData.dispose()
  }
  const figure=new THREE.Mesh(unicornStone.clone(),materials().terfinStone)
  figure.name='Unicorn statue'
  figure.position.set(o.x-(o.w-1)*.5,o.z*.5+.201,o.y-(o.d-1)*.5)
  figure.rotation.y=o.frame&32?.53:-1.04
  figure.castShadow=figure.receiveShadow=true
  return figure
}

function assemble({batches,figures,lights,daylight,stains,chimneys,mills,signs,crops,mirrors},objects,state,previous) {
  const group = new THREE.Group()
  group.name = 'Exult buildings and furnishings'
  group.userData.lights=lights.map(([x,y,z,power])=>{
    const point=new THREE.Vector3(x,y,z)
    if(power)point.wispPower=power
    return point
  })
  group.userData.daylight=daylight.map(([x,y,z,nx,nz])=>{
    const light=new THREE.Vector3(x,y,z)
    light.windowNormal=new THREE.Vector3(nx,0,nz)
    return light
  })
  group.userData.chimneys=chimneys.map(p=>new THREE.Vector3(...p))
  group.userData.wheels=mills.map(([x,y,z,d])=>{
    const wheel=new THREE.Group(),b=construction()
    millPaddles(b,d)
    addGeometry(wheel,b.finish())
    wheel.position.set(x,y,z)
    wheel.userData.spray=millSpray(group,x,z,d)
    group.add(wheel)
    return wheel
  })
  addGeometry(group,batches)
  if(mirrors.length)addMirrors(group,mirrors)
  for(const o of objects) {
    addSphereFields(group,o)
    addCubeFields(group,o)
    addTetraFields(group,o)
    if(falseWall(o)&&o.frame!==8)group.add(illusionWall(o,materials().stone))
    if(shrineDais(o))group.add(shrineSky(o))
    if(o.shape===854)addPrincipleHead(group,o)
    if(o.shape===486&&(o.frame&31)===5&&!o.actor)group.add(unicornStatue(o))
    if(timeBarrier(o))group.add(createTimeBarrier(o))
    if(timeLordStatue(o)) {
      group.userData.timeLord=createTimeLord(o,state)
      group.add(group.userData.timeLord)
    }
  }
  let hands
  for(const o of objects)if((o.shape===695||o.shape===252)&&!o.actor) {
    hands??=clockHands()
    const dial=new THREE.Mesh(hands.geometry,materials().iron)
    dial.name='Clock hands'
    dial.rotation.y=o.shape===252?Math.PI/2:0
    dial.position.set(o.x,o.z*.5+1.549,o.y)
    dial.translateZ(.297)
    group.add(dial)
  }
  if(hands) {
    group.userData.tickClocks=hands.tick
    hands.tick(state?.hour,state?.minute)
  }
  // Draft horses belong to the cart, so the NPC pass never sees them.
  for(const o of objects)if(o.shape===796&&!o.actor){
    const horse=createHooved({...o,id:o.x+31*o.y})
    horse.position.set(o.x-1.5,o.z*.5,o.y-1.5)
    horse.rotation.y=draftYaw(o.frame)
    horse.translateX(draftOffset(o.frame))
    group.add(horse)
    group.userData.team??=[]
    group.userData.team.push(horse)
  }
  addOrrery(group,objects)
  addBlackGate(group,objects)
  if(crops?.length)addCrops(group,crops)
  addLetters(group,signs)
  for (const args of figures) {
    // Rebuilding a street shouldn't refit every portrait and costume.
    // Keep unchanged rigs in the visible layer until installation, so a
    // discarded worker result can never take a body out of the scene.
    const [o,x,z,variant]=args
    const key=[o.id,o.shape,o.frame,o.liveNpc,o.liveShape,x,o.z,z,variant].join('/')
    const existing=previous?.userData.resting?.get(key)
    const figure=existing??body(...args)
    if(!existing)group.add(figure)
    if(figure.userData.dispose)(group.userData.resting??=new Map()).set(key,figure)
  }
  const victims=figures.map(([o])=>o).filter(stablePlacement)
  if (stains.length || victims.length) group.add(stableStains(stains,victims))
  return group
}

export function buildArchitecture(objects,state,previous) {
  return assemble(planArchitecture(objects,state),objects,state,previous)
}

// Keep the existing buildings on screen until their replacement is ready.
// Teleports and the initial view are immediate. A late reply from an old
// location must never replace the scene after a load or map transition.
export function streamArchitecture(install,current) {
  let worker, revision=0, queued
  if (typeof Worker!=='undefined') {
    worker=new Worker(new URL('./arch-worker.js',import.meta.url),{type:'module'})
    worker.onmessage=({data})=>{
      if (data.revision!==revision) return
      const {objects,center}=queued
      queued=null
      install(assemble(data,objects,center,current?.()))
    }
    worker.onerror=event=>{
      console.warn('Building scenery on the main thread',event.message)
      worker.terminate()
      worker=null
      if (queued) install(buildArchitecture(queued.objects,queued.center,current?.()))
      queued=null
    }
  }
  return (objects,state,immediate)=>{
    revision++
    queued=null
    if (immediate || !worker) return install(buildArchitecture(objects,state,immediate?null:current?.()))
    queued={objects,center:{x:state.x,y:state.y,hour:state.hour,minute:state.minute},revision}
    worker.postMessage(queued)
  }
}
