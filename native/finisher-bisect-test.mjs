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
const {comboCue}=await import('../dist/first-person/finishers/combos.js')
const {Group}=await import('./three.mjs')
const {fallenBounds}=await import('../dist/first-person/people-stance.js')
const {createReaction}=await import('../dist/first-person/finishers/reactions.js')
const {impacts}=await import('../dist/first-person/finishers/impacts.js')

async function perform(shape,combo,skip=false){
  const stage=new Group()
  stage.rotation.y=-.87
  stage.position.set(1304,11,852)
  const victim=Object.freeze({shape,id:19,npc:-1,hp:0,frame:13})
  const form=anatomy(victim),kind=combo==='inferno'?'cleave':'sword'
  const shot={...form,...strikes[kind],...comboCue(combo,form),kind,weapon:599,enemy:shape}
  shot.distance+=shot.radius
  const foe=createReaction(stage,victim,shot)
  const {model,rig}=foe
  const cut=impacts(stage,foe,shot)
  const parts=()=>model.getObjectByName('Bisected body')
  function update(age){
    foe.update(shot.hit+age)
    cut(age)
    stage.updateMatrixWorld(true)
  }
  async function fit(){
    await model.userData.castReady
    await model.userData.monsterReady
  }
  try{
    update(-.04)
    assert.ok(!parts())
    if(!skip)await fit()
    update(0)
    if(skip){
      update(1.5)
      await fit()
      update(1.5)
    }
    const halves=parts().children
    assert.equal(halves.length,2)
    const axis=combo==='inferno'?'z':'y'
    const edge=[]
    let released=0
    for(const [i,half] of halves.entries()){
      const cap=half.getObjectByName('Exposed section')
      assert.ok(cap.geometry.index.count>0)
      cap.geometry.addEventListener('dispose',()=>released++)
      let limit=i?Infinity:-Infinity
      for(const mesh of half.children){
        if(mesh===cap)continue
        assert.ok(!mesh.isSkinnedMesh)
        const {index,attributes:{position}}=mesh.geometry
        for(const j of index.array){
          const x=axis==='z'?position.getZ(j):position.getY(j)
          limit=i?Math.min(limit,x):Math.max(limit,x)
        }
      }
      edge.push(limit)
    }
    // Both halves use the same cut plane and none of the original
    // sleeve, skin or face triangles span it.
    assert.ok(Number.isFinite(edge[0])&&Math.abs(edge[0]-edge[1])<.0001)
    assert.ok(Math.abs(edge[0]-(axis==='y'?shot.height:0))<.14)
    for(const age of skip?[1.5]:[.25,.53,.9,1.42]){
      update(age)
      for(const half of halves){
        const box=fallenBounds(half)
        assert.ok(!box.isEmpty()&&box.min.y>=stage.position.y-.001)
        if(age>=1.42)assert.ok(box.min.y<stage.position.y+.024)
      }
    }
    const [a,b]=rig.bisected()
    assert.ok(a.distanceTo(b)>.9)
    const after=halves.map(h=>h.matrix.clone())
    update(1.5)
    assert.ok(halves.every((h,i)=>h.matrix.equals(after[i])))
    cut.dispose()
    assert.equal(released,2)
    assert.ok(!parts()&&!rig.bisected)
    return [a,b]
  }finally{
    cut.dispose()
    foe.dispose()
    assert.equal(stage.children.length,0)
  }
}

test('the sword actually separates skin, clothes and bone on either plane and grounds both pieces',async()=>{
  for(const shape of [461,533,528,501]){
    for(const combo of ['inferno','thunder'])await perform(shape,combo)
  }
})

test('an early skip still splits the late-fitted troll and human costumes',async()=>{
  for(const shape of [461,533]){
    for(const combo of ['inferno','thunder']){
      const full=await perform(shape,combo)
      const skipped=await perform(shape,combo,true)
      assert.ok(full.every((p,i)=>p.distanceTo(skipped[i])<.002))
    }
  }
})
