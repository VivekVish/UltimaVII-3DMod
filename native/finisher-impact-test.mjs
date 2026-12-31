import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {Window} from 'happy-dom'
import {registerModules} from './modules.mjs'
import {anatomy} from '../dist/first-person/finishers/anatomy.js'
import {strikes} from '../dist/first-person/finishers/strike-keys.js'

registerModules(resolve(import.meta.dirname,'../dist'))
const ui=new Window()
Object.assign(globalThis,{window:ui,self:ui,document:ui.document})
globalThis.fetch=async url=>new Response(readFileSync(new URL(url.url??url)))
globalThis.createImageBitmap=async()=>({width:1,height:1})
after(()=>ui.happyDOM.close())
const {Group,Vector3,Raycaster}=await import('./three.mjs')
const {createReaction}=await import('../dist/first-person/finishers/reactions.js')
const {bore}=await import('../dist/first-person/finishers/bore.js')
const {impacts}=await import('../dist/first-person/finishers/impacts.js')
const {effects}=await import('../dist/first-person/finishers/effects.js')

async function exercise(shape,attack,check){
  const stage=new Group()
  stage.rotation.y=-.78
  stage.position.set(1215,7,490)
  const victim=Object.freeze({shape,id:78,hp:0,frame:13})
  const shot={...attack,enemy:shape,...strikes[attack.kind],...anatomy(victim)}
  shot.distance+=shot.radius
  const target=createReaction(stage,victim,shot)
  const {model,rig}=target
  function frame(age){
    target.update(age+shot.hit)
    stage.updateMatrixWorld(true)
  }
  const at=bone=>stage.worldToLocal(bone.getWorldPosition(new Vector3()))
  try{
    frame(-shot.hit)
    await model.userData.castReady
    await model.userData.monsterReady
    frame(0)
    check({model,rig,frame,at,shot,stage})
  }finally{
    target.dispose()
    assert.equal(stage.children.length,0)
  }
}

test('a burning fighter raises a hand, clutches the chest, then collapses',async()=>{
  for(const shape of [461,528,533,1009])await exercise(shape,{kind:'fire',weapon:553,explosive:true},({rig,frame,at})=>{
    const {head,back,limbs}=rig
    const palm=i=>limbs[i].elbow.localToWorld(new Vector3(0,-.3,.05))
    frame(.16)
    assert.ok(palm(1).y>head.getWorldPosition(new Vector3()).y)
    frame(.48)
    const hand=back.worldToLocal(palm(0))
    assert.ok(Math.abs(hand.x)<.24&&hand.y>.2&&hand.y<.55&&hand.z>.12&&hand.z<.4)
    assert.ok(at(head).y>1)
    frame(1.64)
    assert.ok(at(head).y<.43)
  })
})

test('shock locks the arms for three jolts before the body and the gazer fall',async()=>{
  for(const weapon of [549,629])await exercise(461,{kind:weapon===549?'lash':'storm',weapon},({rig,frame,at})=>{
    for(const age of [.09,.32,.56]){
      frame(age-.075)
      const height=at(rig.root).y
      frame(age)
      assert.ok(at(rig.root).y>height+.02)
      assert.ok(rig.limbs[1].arm.rotation.z>1.16)
    }
    frame(1.61)
    assert.ok(at(rig.head).y<.4)
  })
  await exercise(511,{kind:'storm',weapon:629},({model,frame,at})=>{
    const [core,,,,stem]=model.children[0].skeleton.bones
    frame(.10)
    const locked=stem.rotation.x
    frame(.23)
    assert.ok(locked>stem.rotation.x+.17)
    frame(.62)
    assert.ok(at(core).y>1)
    for(let t=.67;t<1.7;t+=.06)frame(t)
    assert.ok(at(core).y<.36)
  })
})

test('shield spike seats on the fitted chest until the withdrawal',async()=>{
  for(const shape of [461,528,533,1009])await exercise(shape,{kind:'spike',weapon:578},({shot,stage,rig,frame})=>{
    const impact=new Vector3(shot.distance-shot.radius,shot.height,0)
    const gap=()=>stage.worldToLocal(rig.back.localToWorld(rig.chest.clone())).distanceTo(impact)
    assert.ok(gap()<1e-5)
    frame(.13)
    assert.ok(gap()<1e-5)
    frame(.57)
    assert.ok(gap()>.18)
  })
})

test('musket punches a clear channel through the moving torso and restores shared clothing',async()=>{
  for(const shape of [461,448,533,929,952,1009])await exercise(shape,{kind:'musket',weapon:278},({stage,model,rig,shot,frame})=>{
    const originals=new Map()
    model.traverse(mesh=>{if(mesh.isMesh)originals.set(mesh,mesh.geometry)})
    function intersections(entry,exit){
      const a=stage.localToWorld(entry.clone()),b=stage.localToWorld(exit.clone())
      const length=a.distanceTo(b),dir=b.sub(a).normalize()
      return new Raycaster(a.addScaledVector(dir,-.065),dir,0,length+.13).intersectObject(model,true)
    }
    const a=new Vector3(shot.distance-.53,shot.height,0),b=a.clone().add(new Vector3(1.06,0,0))
    const impact=bore(stage,model,rig,shot)
    try{
      assert.equal(impact(-.01),undefined)
      assert.ok(intersections(a,b).length>0)
      for(const age of [0,.09,.26,.53,.85,1.42]){
        frame(age)
        const {entry,exit}=impact(age)
        stage.updateMatrixWorld(true)
        assert.ok(entry.distanceTo(exit)>.13)
        assert.ok(model.getObjectByName('Musket channel'))
        assert.equal(intersections(entry,exit).length,0,shape+' at '+age)
      }
    }finally{impact.dispose()}
    assert.equal(model.getObjectByName('Musket channel'),undefined)
    for(const [mesh,g] of originals)assert.equal(mesh.geometry,g)
  })
})


function watchDisposal(mesh){
  const pending=new Set([mesh.geometry,mesh.material])
  for(const resource of pending)resource.addEventListener('dispose',()=>pending.delete(resource))
  return ()=>assert.equal(pending.size,0,mesh.name)
}

test('the spike tears the tunic, the sword releases the head, and a hammer breaks the spider shell',async()=>{
  for(const [kind,shape] of [['spike',461],['sword',461],['hammer',865]]){
    await exercise(shape,{kind},({stage,rig,model,shot,frame,at})=>{
      const socket=rig?.head.position.clone()
      const hit=impacts(stage,{rig,model},shot)
      const chips=stage.getObjectByName(shape===865?'Broken carapace':'Impact droplets')
      const disposed=[watchDisposal(chips)]
      try{
        hit(-.01)
        assert.equal(chips.visible,false)
        hit(0)
        if(kind==='spike'){
          const tear=model.getObjectByName('Spike puncture')
          disposed.push(watchDisposal(tear))
          assert.equal(tear.parent,rig.back)
          assert.ok(tear.position.distanceTo(rig.chest)<1e-5)
          assert.equal(tear.scale.x,0)
          frame(.19)
          hit(.19)
          tear.geometry.computeBoundingBox()
          assert.ok(tear.scale.x===1&&tear.geometry.boundingBox.max.z>.01)
        }
        frame(.46)
        hit(.46)
        chips.geometry.computeBoundingBox()
        const bounds=chips.geometry.boundingBox
        assert.ok(chips.visible&&bounds.max.z-bounds.min.z>.4)
        if(kind==='sword'){
          frame(.93)
          hit(.93)
          assert.ok(at(rig.head).y<.32&&rig.head.position.distanceTo(socket)>.3)
        }
        if(shape===865){
          const [,face,abdomen]=model.children[0].skeleton.bones
          assert.ok(face.scale.y<.3&&at(face).y<.14)
          assert.ok(abdomen.scale.y*face.scale.y>.75)
        }
      }finally{hit.dispose()}
      for(const check of disposed)check()
      assert.equal(model.getObjectByName('Spike puncture'),undefined)
    })
  }
})

test('fire spreads from chest to limbs and follows the fallen body, lightning reaches the extremities then fades',async()=>{
  for(const [kind,shape] of [['fire',533],['storm',461],['storm',511]]){
    await exercise(shape,{kind},({stage,shot,model,rig,at,frame})=>{
      const fx=effects(stage,shot,{rig,model})
      const stream=stage.children.at(-1)
      const disposed=[watchDisposal(stream)]
      const eye=new Vector3(0,1,2),pose={trail:[],tip:new Vector3(1,1,0)}
      const render=age=>{
        frame(age)
        fx.update(age+shot.hit,pose,eye)
        const {drawRange,attributes:{position}}=stream.geometry
        assert.ok(drawRange.count<=position.count)
        return Array.from({length:drawRange.count},(_,i)=>new Vector3().fromBufferAttribute(position,i))
      }
      try{
        if(kind==='fire'){
          const flames=()=>stage.children.filter(f=>f.visible&&f.name.startsWith('Ignition '))
          render(.05)
          assert.equal(flames().length,1)
          const chest=flames()[0],height=chest.position.y
          render(.69)
          assert.ok(flames().length>=10)
          for(const f of flames()){
            const mesh=f.children[0]
            assert.ok(mesh.geometry.instanceCount>0&&mesh.material.uniforms.heat.value>0)
            disposed.push(watchDisposal(mesh))
          }
          render(1.62)
          assert.ok(chest.visible&&chest.position.y<height-.5)
        }else{
          const points=render(.56)
          const joints=rig?rig.limbs.flatMap(l=>[l.elbow,l.foot]):
            [6,11,16,21,26].map(i=>model.children[0].skeleton.bones[i])
          for(const joint of joints){
            const p=at(joint)
            assert.ok(points.some(q=>q.distanceTo(p)<(rig?.15:.25)))
          }
          assert.equal(render(1.45).length,0)
        }
      }finally{fx.dispose()}
      for(const check of disposed)check()
    })
  }
})
