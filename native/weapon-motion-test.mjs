import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {Window} from 'happy-dom'
import {registerModules} from './modules.mjs'
import {guardMotion} from '../dist/first-person/guard-motion.js'
import {conversationMotion} from '../dist/first-person/conversation-motion.js'

registerModules(resolve(import.meta.dirname,'../dist'))
const ui=new Window()
Object.assign(globalThis,{window:ui,self:ui,document:ui.document})
globalThis.fetch=async url=>new Response(readFileSync(new URL(url.url??url)))
globalThis.createImageBitmap=async()=>({width:1,height:1})
after(()=>ui.happyDOM.close())
const T=await import('./three.mjs')
const {weaponClips,weaponMotion}=await import('../dist/first-person/finishers/weapon-motion.js')
const {createAvatar}=await import('../dist/first-person/avatar.js')

test('weapon takes preserve their grip, forward contact and recovery without looping',()=>{
  assert.deepEqual(Object.keys(weaponClips).sort(),
    ['bow','diagonal','doublecut','lowsweep','sword7','sword8','sword9','turncut'])
  for(const [id,c] of Object.entries(weaponClips)){
    assert.deepEqual(weaponMotion(id,-1),weaponMotion(id,0))
    assert.deepEqual(weaponMotion(id,2),weaponMotion(id,1))
    assert.equal(weaponMotion(id,0).root.length(),0)
    assert.ok(c.hit>0&&c.hit<1&&weaponMotion(id,c.hit).axis.x>.94,id)
    let previous
    for(let i=0;i<=240;i++){
      const p=weaponMotion(id,i/240)
      for(const x of Object.values(p)){
        assert.ok(x.isVector3?x.toArray().every(Number.isFinite):Number.isFinite(x),id)
      }
      assert.ok(Math.abs(p.axis.length()-1)<1e-6)
      assert.ok(Math.abs(p.edge.length()-1)<1e-6)
      assert.ok(Math.abs(p.edge.dot(p.axis))<1e-6)
      if(previous){
        assert.ok(p.axis.angleTo(previous.axis)<.15,id)
        assert.ok(p.hand.distanceTo(previous.hand)<.06,id)
      }
      if(['diagonal','sword7','doublecut','lowsweep'].includes(id)){
        assert.ok(p.hand.clone().addScaledVector(p.axis,.082).distanceTo(p.off)<.004,id)
      }
      previous=p
    }
  }
})

test('the opposing cuts, upward drive, forward step and bow release survive resampling',()=>{
  for(const id of ['doublecut','lowsweep']){
    const {first,hit}=weaponClips[id]
    assert.ok(first<hit)
    for(const [t,sign] of [[first,1],[hit,-1]]){
      const p=weaponMotion(id,t)
      assert.ok(id==='lowsweep'?p.hand.y<.94:p.hand.y>1.4)
      assert.ok(weaponMotion(id,t-.07).axis.z*sign>.7)
      assert.ok(weaponMotion(id,t+.07).axis.z*sign<-.7)
    }
  }
  const rise=weaponClips.sword9.hit
  assert.ok(weaponMotion('sword9',rise+.07).hand.y-weaponMotion('sword9',rise-.07).hand.y>.6)
  const start=weaponMotion('turncut',0),strike=weaponMotion('turncut',weaponClips.turncut.hit)
  assert.ok(strike.root.x+strike.rightFoot.x-start.rightFoot.x>.18)
  const release=weaponClips.bow.hit
  const draw=u=>{const p=weaponMotion('bow',u);return p.hand.distanceTo(p.off)}
  assert.ok(draw(0)<.2&&draw(release)>1&&draw(release+.04)>draw(release))
})

test('only a detected turn or step drives the armed pose and warp clears it',()=>{
  const guard=guardMotion()
  const move={yaw:0,bearing:0,travel:0}
  guard(0,move,1)
  assert.equal(guard(.1,move,1),undefined)
  move.yaw=-.3
  guard(.15,move,1)
  assert.ok(guard(.3,move,1).roll<-.05)
  assert.equal(guard(.35,move,0),undefined)
  move.travel=.05
  move.bearing=Math.PI
  assert.ok(guard(.4,move,1).shield>.07)
  assert.equal(guard(.5,{...move,warp:true},1),undefined)
  for(const sign of [1,-1]){
    const side=guardMotion()
    move.bearing=sign*Math.PI/2
    for(let i=0;i<15;i++)side(i/60,move,1)
    assert.ok(side(.25,move,1).roll*sign<-.19)
    assert.equal(side(.26,move,0),undefined)
  }
})

test('a confirmed shield block raises the fitted rim and returns both hands to guard',t=>{
  const hero={shape:721,npc:0,id:0,frame:0,hp:30}
  const state={hero,hp:30,combat:1,weapon:707,shield:543,outfit:{3:707,8:543},blocks:0,guard:1}
  const avatar=createAvatar(hero,false),foot=new T.Vector3()
  t.after(()=>avatar.dispose())
  const shieldArm=avatar.model.userData.rig.sides[1]
  let time=0
  function step(n){
    for(let i=0;i<n;i++)avatar.pose(state,foot,Math.PI,time+=1/60,1/60,()=>null,0)
    avatar.model.updateMatrixWorld(true)
    const shield=shieldArm.fore.children.find(o=>o.userData.shape===543)
    const center=shield.getWorldPosition(new T.Vector3())
    const hands=avatar.palms().map(p=>p.clone())
    assert.ok(hands[1].distanceTo(center)<1e-5)
    assert.ok(avatar.model.position.equals(foot))
    return hands
  }
  const rest=step(60)
  assert.ok(Math.abs(step(24)[1].y-rest[1].y)<.03)
  state.blocks++
  assert.ok(step(12)[1].y>rest[1].y+.29)
  const recovered=step(24)
  for(const i of [0,1])assert.ok(rest[i].distanceTo(recovered[i])<.04)
})

test('free-handed speakers select a single gesture without changing the speech envelope',async t=>{
  const {createPerson}=await import('../dist/first-person/people.js')
  const actor={npc:11,id:11,shape:319,frame:0,hp:30,actor:1}
  const model=createPerson(actor),bones=model.children[0].skeleton.bones
  t.after(()=>model.userData.dispose())
  function pose(line,kind,flags={}){
    const talk=conversationMotion()
    const speaker={...actor,...flags},state={objects:[speaker]}
    const dialogue={active:true,face:11,lineId:1,line,voice:{level:()=>.8}}
    for(let i=0;i<150;i++){
      const time=i/30,delivery=talk(dialogue,state,time)
      model.userData.animate(time,false,delivery.speech,0,true,{actor:speaker,delivery})
      assert.equal(delivery.speech,.8)
      if(Math.abs(delivery.gesturePhase-.5)<.01){
        assert.equal(delivery.gesture,kind)
        const changed=talk({...dialogue,line:'Wait!',lineId:2},state,time+.05)
        assert.equal(changed.gesture,kind,'page turn interrupted gesture')
        return {right:bones[5].rotation.x,left:bones[10].rotation.x,open:bones[10].rotation.z}
      }
    }
    assert.fail('speaker never gestured')
  }
  assert.ok(pose('Welcome, Avatar.','welcome').open>.24)
  assert.ok(pose('Remember this!','emphasis').right<-.95)
  assert.ok(pose('Let me explain.','explain').left<-.68)
  assert.ok(pose('Remember this!','emphasis',{weapon:599}).right>-.32)
  assert.ok(pose('Remember this!','emphasis',{party:true}).right>-.32)
})
