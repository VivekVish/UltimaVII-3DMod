import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {registerModules} from './modules.mjs'
import {setupDom} from './dom.mjs'

const dist=resolve(import.meta.dirname,'../dist')
registerModules(dist)
const saveDir=mkdtempSync(join(tmpdir(),'monster-remains-'))
const ui=setupDom({dist,saveDir,width:1280,height:720})
after(async()=>{await ui.happyDOM.close();rmdirSync(saveDir)})
await ui.titleArt
globalThis.fetch=async url=>new Response(readFileSync(new URL(url.url??url)))
const T=await import('./three.mjs')
const {createPerson}=await import('../dist/first-person/people.js')
const {fallenBody}=await import('../dist/first-person/arch-body.js')
const {animalRemains,fallVariant}=await import('../dist/first-person/arch-remains.js')
const {fallenBounds,keepFallenPoses}=await import('../dist/first-person/people-stance.js')

function grounded(figure,y){
  const box=fallenBounds(figure)
  assert.ok(Math.abs(box.min.y-y-.012)<.001,'floor contact '+box.min.y)
  assert.ok(box.max.y-y<1.2,'prone figure')
  return box
}

test('every anonymous body sheet keeps the selected look of its living creature',async t=>{
  let pairs=0,originals=0
  // Trolls, gremlins and stone golems keep their original articulated rigs.
  // The fourth original creature, the ghost, leaves no body sheet.
  for(const shape of [414,762,778,892])for(let frame=0;frame<32;frame++){
    const o={body:1,id:4123,shape,frame,x:32,y:42,z:4}
    const species=animalRemains(o)?.[0]
    if(!species)continue
    const live=createPerson({shape:species,id:species,npc:-1,hp:20,frame:0})
    const look=live.userData.monsterId
    const original=[513,533,1015].includes(species)
    live.userData.dispose()
    if(!look&&!original)continue
    pairs++
    const body=fallenBody(o,32,42)
    try{
      assert.equal(body.userData.monsterId,look,shape+'/'+frame)
      if(!original)assert.ok(await body.userData.monsterReady,look)
      const center=grounded(body,2).getCenter(new T.Vector3())
      assert.ok(Math.abs(center.x-32)<.001&&Math.abs(center.z-42)<.001,look)
      if(original){
        assert.equal(look,undefined)
        assert.equal(body.userData.monsterReady,undefined)
        assert.ok(body.userData.restingCreature&&body.children[0].isSkinnedMesh)
        assert.equal(body.getObjectByName('Monster face'),undefined)
        originals++
        continue
      }
      if(look==='skeleton')assert.equal(body.children[0].geometry.name,'Monster skeleton')
      else assert.ok(body.getObjectByName(look==='headless'?'Headless':look==='lich'?'Monster skull':'Monster face'),look)
    }finally{body.userData.dispose?.()}
  }
  assert.ok(pairs>=19)
  assert.equal(originals,5)
  t.diagnostic('Body frames checked: '+originals+' original, '+(pairs-originals)+' fitted')
})

test('a restored or reflected liche has empty sockets in every pose, while nearby liches keep their glow',async()=>{
  const live=createPerson({actor:1,id:3,hp:30,shape:354,npc:-1,frame:0})
  try{
    assert.ok(await live.userData.monsterReady)
    const robe=live.getObjectByName('Monster body').geometry,original=robe.attributes.position.array.slice()
    for(let x=0;x<6;x++){
      const body=fallenBody({shape:762,frame:x%2?40:8,x,y:0,z:0,body:1},0,0)
      try{
        assert.ok(await body.userData.monsterReady)
        assert.equal(body.getObjectByName('Monster sparks').visible,false)
        assert.equal(body.getObjectByName('Monster face'),undefined)
        assert.ok(body.getObjectByName('Monster skull'))
        assert.ok(body.getObjectByName('Monster mandible'))
        assert.notEqual(body.getObjectByName('Monster body').geometry,robe)
        assert.ok(!body.children[0].layers.isEnabled(0))
        grounded(body,0)
      }finally{body.userData.dispose()}
    }
    assert.ok(live.getObjectByName('Monster sparks').visible)
    assert.deepEqual(robe.attributes.position.array,original)
  }finally{live.userData.dispose()}
})

test('shared sheets respect a known identity, special plinths and a cancelled fit',async()=>{
  for(const [shape,frame,liveShape,liveNpc,name,variant] of [
    [762,8,354,-1,'lich'],[762,40,519,141,'horance'],[762,2,952,-1,'ferryman'],
    [778,4,380,107,'iskander'],[778,5,861,111,'gharl'],[892,4,805,274,'forskis'],
    [762,5,532,-1,'harpie','shrine']
  ]){
    const body=fallenBody({body:1,shape,frame,x:3,y:0,z:2,liveShape,liveNpc},0,0,variant)
    try{
      assert.equal(body.userData.monsterId,name)
      assert.ok(await body.userData.monsterReady)
      grounded(body,variant?0:1)
      if(name==='horance'){
        assert.ok(body.getObjectByName('Monster hood'))
        assert.ok(body.getObjectByName('Monster beard'))
        assert.equal(body.getObjectByName('Monster skull'),undefined)
        assert.equal(body.getObjectByName('Monster face').morphTargetInfluences[2],1)
      }
    }finally{body.userData.dispose()}
  }
  const removed=fallenBody({body:1,shape:762,frame:8,z:0},0,0)
  const pending=removed.userData.monsterReady
  removed.userData.dispose()
  assert.equal(await pending,false)
  assert.equal(removed.getObjectByName('Monster skull'),undefined)
})

test('a fresh kill keeps its fitted rig and ground contact through the handoff',async()=>{
  for(const [shape,frame] of [[354,8],[528,16],[514,6]]){
    const actor={actor:1,npc:-1,id:9,shape,frame:0,hp:12,x:7,y:8,z:2}
    const model=createPerson(actor),fallen=new Map()
    const people=new Map([[9,{model,o:{...actor,downed:true}}]])
    const body={body:1,id:15,shape:762,frame,fallenActor:9,x:7,y:8,z:2}
    model.position.set(7,1,8)
    try{
      keepFallenPoses([body],people,fallen,()=>assert.fail('premature release'))
      assert.equal(fallen.get(9).entry.model,model)
      const rig=shape===354?model.children[0]:model
      assert.ok(await rig.userData.monsterReady)
      model.userData.falling?.(1)
      grounded(model,1)
      if(shape===354)assert.equal(model.getObjectByName('Monster sparks').visible,false)
    }finally{model.userData.dispose()}
  }
})

test('the Black Gate opponents have distinct poses that survive a change of handle or tile',()=>{
  const variants=[291,298,300].map(npc=>{
    const pose=fallVariant({npc,id:9,x:7,y:8})
    assert.equal(fallVariant({liveNpc:npc,id:81,x:61,y:45}),pose)
    return pose
  })
  assert.equal(new Set(variants).size,3)
})

test('named opponents and wild gargoyles finish their fall across the live-to-loot transition',async()=>{
  for(const [npc,shape,sheet,frame] of [[291,506,892,19],[300,881,892,2],[298,805,892,4],[-1,274,414,2]]){
    const actor={actor:1,npc,id:9,shape,frame:0,hp:20,x:7,y:8,z:2}
    const model=createPerson(actor),fallen=new Map(),people=new Map([[9,{model,o:actor}]])
    const corpse={id:15,shape:sheet,body:1,frame:0,x:7,y:8,z:2,fallenActor:9,
      ...(npc>0?{liveNpc:npc,liveShape:shape}:{})}
    model.position.set(7,1,8)
    model.rotation.y=1.05
    model.userData.animate(1,true,0,1,false,{actor,distance:4,battle:{wind:.6}})
    const skin=model.children[0],bones=skin.skeleton.bones
    const start=bones[0].quaternion.clone(),yaw=model.quaternion.clone()
    const survey=body=>{
      const objects=[body]
      keepFallenPoses(objects,people,fallen,entry=>entry.model.userData.dispose())
      return objects[0]
    }
    try{
      for(const other of [{x:10},{z:4},{liveNpc:123},{fallenActor:8}]){
        assert.ok(!survey({...corpse,...other}).fallPose)
        assert.ok(people.has(9))
      }
      assert.ok(survey(corpse).fallPose)
      assert.equal(people.size,0)
      const pose=fallen.get(9)
      assert.equal(pose.entry.model,model)
      const {userData:data}=model
      assert.ok(data.falling)
      data.falling(0)
      const gargoyle=shape===805||shape===274
      const root=(gargoyle?skin:model.children[0].children[0]).skeleton.bones[0]
      assert.ok(root.quaternion.angleTo(start)<.001,'no first frame rotation '+npc)
      assert.ok(fallenBounds(model).max.y>2.35,'begins standing '+npc)
      const revealed={...corpse,frame}
      await data.monsterReady
      for(let i=1;i<=20;i++){
        if(i===5){
          assert.equal(survey(revealed).id,corpse.id)
          assert.equal(fallen.get(9),pose)
        }
        data.falling?.(1/30)
        assert.ok(model.quaternion.angleTo(yaw)<.001)
        const clearance=fallenBounds(model).min.y-1
        assert.ok(clearance>=-.001&&clearance<.02,'floor contact for '+npc+' at frame '+i)
        if(i===9){
          const pitch=root.quaternion.angleTo(start)
          assert.ok(pitch>.25&&pitch<1.45,'visible intermediate pose '+npc)
        }
      }
      assert.equal(data.falling,undefined)
      grounded(model,1)
      assert.ok(pose.box.max.y<2.2)
      assert.ok(!survey({...revealed,x:12}).fallPose)
      assert.equal(fallen.size,0)
    }finally{
      if(people.size||fallen.size)model.userData.dispose()
    }
  }
})
