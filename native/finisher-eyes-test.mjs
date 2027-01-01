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
const {createFighter}=await import('../dist/first-person/finishers/strikes.js')
const {eyeTarget,pinEye,hasEyes,eyeWounds}=await import('../dist/first-person/finishers/eyes.js')

test('the paired shot requires two exposed eyes and a compatible skull',()=>{
  for(const shape of [533,528,861,461,448,247])assert.ok(hasEyes({shape}))
  for(const shape of [380,501,511,514,865,529,1015,337,7777])assert.ok(!hasEyes({shape}))
  assert.ok(!hasEyes({shape:462,npc:198}))
  assert.ok(!hasEyes({shape:519,npc:141,liberated:true}))
})

async function volleys(shape,early){
  const group=new Group()
  group.position.set(1460,3,2221)
  group.rotation.y=-1.217
  const victim={shape,id:42,hp:0,npc:-1,actor:1,frame:13}
  const shot={...strikes.bow,...anatomy(victim),combo:'eyes',kind:'bow',weapon:597,enemy:shape}
  const foe=createReaction(group,victim,shot)
  const {model,rig}=foe
  const impact=eyeWounds(model,rig,shot)
  const archers=[]
  function fire(side,kind,weapon){
    const local=new Group()
    local.rotation.y=.39*side
    local.position.set(shot.distance,0,0).add(new Vector3(-4.6,0,0).applyQuaternion(local.quaternion))
    group.add(local)
    const state={hero:{shape:721,npc:0,frame:8,hp:30},hp:30,outfit:{3:weapon}}
    const archer=createFighter(local,state,{...shot,kind,weapon})
    const target=eyeTarget(local,foe,side)
    archer.target.copy(target)
    const {bolt,flight}=archer.update(strikes[kind].hit)
    archers.push({archer,bolt,side,length:kind==='bow'?.517:.395})
    assert.ok(flight.distanceTo(target)<.0001)
    pinEye(foe,side,bolt)
    assert.equal(bolt.parent,rig.head)
  }
  async function fit(){
    await model.userData.castReady
    await model.userData.monsterReady
  }
  function check(){
    group.updateMatrixWorld(true)
    const marks=rig.head.children.filter(m=>m.name==='Eye puncture')
    assert.equal(marks.length,2)
    for(const {bolt,length,side} of archers){
      const socket=eyeTarget(group,foe,side)
      const point=group.worldToLocal(bolt.localToWorld(new Vector3(0,0,-length)))
      assert.ok(point.distanceTo(socket)<.0001,shape+' shaft drift')
      const wound=group.worldToLocal(marks[side>0?1:0].getWorldPosition(new Vector3()))
      assert.ok(point.distanceTo(wound)<.0001,shape+' wound drift')
    }
  }
  try{
    foe.update(0)
    if(!early)await fit()
    foe.update(shot.hit)
    group.updateMatrixWorld(true)
    const left=eyeTarget(group,foe,-1),right=eyeTarget(group,foe,1)
    assert.ok(left.z<right.z&&left.distanceTo(right)>.055)
    assert.ok(left.y>shot.height+.15)
    fire(-1,'bow',597)
    fire(1,'bolt',598)
    impact(0)
    check()
    if(early){
      // Mod saves keep the matrices even though the original props and
      // actor handles have gone. Refit those shafts on a newly fitted head.
      for(const {bolt} of archers){
        bolt.name='Embedded missile'
        delete bolt.userData.eyeSide
      }
      await fit()
    }
    for(const t of [.21,.51,.86,1.24,1.56]){
      foe.update(shot.hit+t)
      impact(t)
      check()
    }
    assert.ok(eyeTarget(group,foe,-1).y<left.y/3)
    if(shape===354||shape===519)assert.equal(model.getObjectByName('Monster sparks').visible,false)
  }finally{
    impact.dispose()
    assert.ok(!rig.head.getObjectByName('Eye puncture'))
    for(const {archer} of archers)archer.dispose()
    foe.dispose()
    assert.ok(group.children.every(child=>child.children.length===0))
  }
}

test('arrows and crossbow bolts stay in opposing sockets as the head rotates and falls',async()=>{
  for(const shape of [533,528,461,247,861,354])await volleys(shape,false)
})
test('a late fitted face or skull carries both missiles and their wounds',async()=>{
  for(const shape of [533,528,247,519])await volleys(shape,true)
})
