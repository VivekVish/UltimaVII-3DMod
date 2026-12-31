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
const {Group,Vector3}=await import('./three.mjs')
const {createReaction}=await import('../dist/first-person/finishers/reactions.js')

async function perform(shape,kind,measure,npc=-1){
  // Passing a frozen death-event snapshot also exercises revival for the
  // opening pose, independent of the live body's frame and HP.
  const victim=Object.freeze({shape,npc,id:7,hp:0,frame:13,asleep:true,fallVariant:1})
  const body=anatomy(victim),cue=strikes[kind]
  const shot={kind,...body,...cue,distance:body.radius+cue.distance,black:true,weapon:707}
  const stage=new Group(),reaction=createReaction(stage,victim,shot)
  const {model}=reaction
  function frame(t){
    reaction.update(t)
    stage.updateMatrixWorld(true)
    stage.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),String(shape)))
  }
  try{
    frame(0)
    await model.userData.castReady
    if(shape!==1015)await model.userData.monsterReady
    await measure({stage,model,shot,frame,bones:model.children[0].skeleton?.bones})
  }finally{
    reaction.dispose()
    reaction.dispose()
    assert.equal(stage.children.length,0)
  }
}

test('Black Sword strike animates all creature rigs and a generic opponent',async()=>{
  const shapes=[226,230,274,299,317,337,354,375,380,381,382,394,446,462,471,
    473,475,476,477,478,479,480,491,492,493,494,495,496,498,499,500,501,502,
    504,505,509,510,511,513,514,517,519,521,523,524,525,528,529,530,532,533,
    534,536,537,661,706,716,720,727,753,784,796,805,811,844,865,883,952,970,1009,1015]
  const sample=({frame,model,shot})=>{
    frame(shot.hit)
    assert.ok(model.visible)
    for(let t=shot.hit+.05;t<3;t+=.08)frame(t)
    frame(3)
    if(shot.family==='slime')assert.ok(model.scale.y*model.children[0].scale.y<.21)
    if(shot.family==='spider')assert.ok(model.position.x>shot.distance+.25)
  }
  for(const shape of shapes)await perform(shape,'brand',sample)
  await perform(478,'brand',sample,66)
})

test('a spinning cut releases the original skull or helmet and leaves shared skins intact',async()=>{
  for(const shape of [528,720,446,1009])await perform(shape,'spin',({stage,model,frame,shot,bones})=>{
    stage.position.set(54,8,-19)
    stage.rotation.y=1.7
    const head=bones[shape===1009?3:2]
    const center=()=>stage.worldToLocal(head.localToWorld(new Vector3(0,.143,0)))
    const outfit=model.getObjectByName('Fitted wardrobe')
    const source=(outfit?.children[0]??model.children[0]).geometry
    const before=source.attributes.skinWeight.array.slice()
    frame(shot.hit)
    const start=center()
    frame(shot.hit+.2)
    assert.ok(center().y>start.y+.1)
    frame(shot.hit+.716)
    assert.ok(center().distanceTo(start)>.72)
    frame(3)
    const landed=center()
    assert.ok(Math.abs(landed.y-.17)<.025)
    assert.ok(landed.distanceTo(stage.worldToLocal(head.parent.getWorldPosition(new Vector3())))>.72)
    assert.deepEqual(source.attributes.skinWeight.array,before)
    if(outfit?.children.length)assert.notEqual(outfit.children[0].geometry,source)
  })
})

test('shield staggers before the thrust, swept bodies meet the second blow on the floor',async()=>{
  for(const shape of [446,528,533,1009]){
    const chest=bones=>bones[shape===1009?2:1].getWorldPosition(new Vector3())
      .lerp(bones[shape===1009?3:2].getWorldPosition(new Vector3()),.48)
    await perform(shape,'bash',({frame,shot,bones})=>{
      frame(shot.first)
      const start=chest(bones)
      frame(shot.first+.147)
      assert.ok(chest(bones).x>start.x+.32)
      frame(shot.hit)
      assert.ok(chest(bones).y>1)
      frame(3)
      assert.ok(chest(bones).y<.45)
    })
    await perform(shape,'sweep',({frame,shot,bones})=>{
      frame(shot.first)
      const heel=bones[shape===1009?10:shape===528||shape===533?6:8]
      frame(shot.first+.29)
      assert.ok(heel.getWorldPosition(new Vector3()).y>.3)
      frame(shot.hit)
      const at=chest(bones)
      assert.ok(at.y<.42&&Math.abs(at.x-shot.distance-.28)<.085)
      frame(shot.hit+.062)
      assert.ok(chest(bones).y<at.y)
    })
  }
})

test('the golem fractures into independently falling stones on the local floor',async()=>{
  await perform(1015,'hammer',({stage,model,frame,shot})=>{
    stage.position.set(100,3,-94)
    stage.rotation.y=-1.72
    const rubble=stage.getObjectByName('Broken granite')
    frame(shot.hit+.1)
    assert.equal(rubble.visible,false)
    frame(shot.hit+.25)
    assert.equal(model.children[0].visible,false)
    assert.ok(rubble.visible&&rubble.children.length>=24)
    const peak=()=>Math.max(...rubble.children.map(o=>o.position.y))
    assert.ok(peak()>1.5)
    frame(3)
    assert.ok(peak()<1)
    for(const block of rubble.children){
      assert.ok(Math.abs(block.position.x-shot.distance)<3)
      assert.ok(block.position.y>0&&Math.abs(block.position.z)<3)
    }
  })
})
