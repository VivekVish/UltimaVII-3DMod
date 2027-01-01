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

const {detonate}=await import('../dist/first-person/finishers/detonate.js')
test('Starburst breaks articulated targets into independent pieces on a translated floor',async()=>{
  for(const shape of [533,461,865,511,528,504,529,491]){
    const stage=new Group()
    stage.position.set(1643,8,2231)
    stage.rotation.y=-1.013
    const body=anatomy({shape}),cue=strikes.throw
    const shot={...body,...cue,kind:'throw',distance:body.radius+cue.distance,weapon:565,explosive:true,enemy:shape}
    const foe=createReaction(stage,{shape,id:4,npc:-1},shot)
    const {model}=foe
    foe.update(0)
    await model.userData.castReady
    await model.userData.monsterReady
    const skin=model.children[0],source=skin.geometry
    // The fitted skeleton swaps to a second shared mesh with dark eye
    // sockets on defeat. Check the exact source for both states.
    let defeated=source
    if(shape===528){
      foe.update(shot.hit+1)
      defeated=skin.geometry
      assert.notEqual(defeated,source)
      foe.update(0)
      assert.equal(skin.geometry,source)
    }
    const bones=skin.skeleton?.bones.length>1?skin.skeleton.bones:null
    const prior=source.index?.array.slice()
    const skipped=detonate(stage,model,shot)
    skipped(-.22)
    skipped.dispose()
    assert.equal(stage.children.length,1)
    const move=detonate(stage,model,shot)
    const pile=stage.getObjectByName('Starburst debris')
    function frame(age){
      foe.update(shot.hit+age)
      move(age)
      stage.updateMatrixWorld(true)
      stage.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
    }
    const points=()=>bones?.map(b=>stage.worldToLocal(b.getWorldPosition(new Vector3())))
    frame(-.04)
    assert.equal(pile.children.length,0)
    frame(0)
    const initial=points()
    frame(.065)
    assert.ok(pile.children.length>12)
    frame(.31)
    const mid=points()
    if(bones){
      const spread=a=>Math.max(...a.flatMap(p=>a.map(q=>q.distanceTo(p))))
      assert.ok(spread(mid)>spread(initial),String(shape))
      assert.notEqual(skin.geometry,source)
    }else assert.equal(model.visible,false)
    frame(.72)
    frame(1.44)
    if(bones)assert.ok(points().every(p=>p.y>=-.01),String(shape))
    assert.ok(pile.children.every(m=>m.position.y>-.05&&m.position.y<1.55))
    assert.deepEqual(source.index?.array,prior)
    move.dispose()
    move.dispose()
    assert.equal(skin.geometry,defeated)
    if(shape===528)foe.update(0)
    assert.equal(skin.geometry,source)
    assert.equal(pile.parent,null)
    foe.dispose()
    assert.equal(stage.children.length,0)
  }
})
