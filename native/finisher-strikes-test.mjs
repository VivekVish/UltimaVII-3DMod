import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {Window} from 'happy-dom'
import {registerModules} from './modules.mjs'

registerModules(resolve(import.meta.dirname,'../dist'))
const ui=new Window()
Object.assign(globalThis,{window:ui,self:ui,document:ui.document})
globalThis.fetch=async url=>new Response(readFileSync(new URL(url.url??url)))
globalThis.createImageBitmap=async()=>({width:1,height:1})
after(()=>ui.happyDOM.close())
const T=await import('./three.mjs')
const {createFighter,strikes}=await import('../dist/first-person/finishers/strikes.js')
const {createReaction}=await import('../dist/first-person/finishers/reactions.js')
const {effects}=await import('../dist/first-person/finishers/effects.js')
const {anatomy}=await import('../dist/first-person/finishers/anatomy.js')

const {comboCue,motionTime}=await import('../dist/first-person/finishers/combos.js')

const weapons={sword:599,hammer:600,spin:707,bash:599,sweep:707,cleave:601,stab:594,reap:707,
  lash:549,spike:578,musket:278,blowgun:563,sling:474,
  impale:592,brand:707,uppercut:599,smash:659,storm:629,fire:630,bolt:598,bow:597,throw:593}
function stage(kind,height,weapon=weapons[kind],female=false,explosive=false){
  const hero=Object.freeze({shape:female?989:721,npc:0,id:0,hp:30,frame:8,female})
  const shield=kind==='bash'?543:0
  const outfit=Object.freeze({0:542,3:weapon,4:580,5:575,6:585,8:shield,9:573})
  const state=Object.freeze({hero,hp:30,outfit})
  const group=new T.Group()
  // Exercise the real world-to-rig transforms, far from the origin.
  group.position.set(1201,4,1088)
  group.rotation.y=-.792
  const {hit,first,release,distance}=strikes[kind]
  const radius=.19
  const shot={kind,height,weapon,shield,explosive,...strikes[kind],distance:distance+radius,radius}
  const f=createFighter(group,state,shot)
  function dispose(){
    f.dispose()
    assert.equal(group.children.length,0,kind+' left a mesh in the world')
  }
  return {...f,dispose,group,hit,first,release,distance,radius,shot}
}
function checkContact(p,x,y,tolerance=.08){
  const target=new T.Vector3(x,y,0),edge=new T.Line3(p.hand,p.tip)
  const d=edge.closestPointToPoint(target,true,new T.Vector3()).distanceTo(target)
  assert.ok(d<tolerance,'missed '+x+','+y+' by '+d)
}

test('every strike uses the fitted rig, stays finite through recovery and cleans up on skip',()=>{
  assert.deepEqual(Object.keys(strikes).sort(),Object.keys(weapons).sort())
  let index=0
  for(const kind of Object.keys(weapons)){
    const f=stage(kind,1.34,undefined,++index%2===0)
    assert.ok(f.model.userData.atelier)
    for(let i=0;i<=72;i++){
      const t=i/24,p=f.update(t)
      for(const point of [p.tip,p.hand,p.off,p.axis,p.flight].filter(Boolean)){
        assert.ok(point.toArray().every(Number.isFinite),kind+' at '+t)
        assert.ok(point.length()<8,'world translation leaked into '+kind)
      }
      assert.ok(p.trail.every(sample=>t-sample.t<=.135))
    }
    f.dispose()
  }
})

test('captured footwork stays grounded at different sampling rates and settles after the cut',()=>{
  for(const [combo,kind,enemy,npc] of [
    ['inferno','cleave',461,4],['thunder','sword',533,0],['kneel','sword',461,4],
    [null,'sword',461,0]
  ]){
    const body=anatomy({shape:enemy}),weapon=599
    const hero={shape:npc?488:721,npc,id:1,hp:30,party:1,frame:0,outfit:{3:weapon}}
    const state={hero,hp:30,companion:!!npc,outfit:hero.outfit}
    const shot={...body,...strikes[kind],...comboCue(combo,body),kind,weapon,
      distance:strikes[kind].distance+body.radius}
    function feet(rate){
      const f=createFighter(new T.Group(),state,shot)
      const {rig,soles}=f.model.userData
      const ankles=[],point=new T.Vector3()
      try{
        for(let i=0;i<=3*rate;i++){
          const t=i/rate
          f.update(motionTime(shot,t))
          const mark=(combo??kind)+' at '+t
          assert.ok(Math.min(...soles.map(s=>s.y))<.02,mark+' lost support')
          assert.ok(soles.every(s=>s.y<.1),mark+' folded a leg')
          if(i%(rate/12)===0)for(const side of rig.sides){
            ankles.push(side.foot.getWorldPosition(point).y)
          }
        }
        assert.ok(soles.every(s=>s.y===0),'boots did not settle after '+kind)
        return ankles
      }finally{f.dispose()}
    }
    // The scene also samples between displayed frames to draw sword trails.
    assert.deepEqual(feet(120),feet(24))
  }
})

test('spin crosses the neck after a full turn, bash lands before the blade, sweep reaches both marks',()=>{
  const f=stage('spin',1.58)
  f.update(0)
  const start=f.model.rotation.y
  f.update(.81)
  assert.ok(Math.abs(f.model.rotation.y-start-Math.PI)<.5)
  checkContact(f.update(f.hit),f.distance,1.58)
  assert.ok(Math.abs(f.model.rotation.y-start-2*Math.PI)<.001)
  f.dispose()
  const bash=stage('bash',1.33)
  const p=bash.update(bash.first)
  assert.equal(p.shield.userData.shape,543)
  assert.ok(p.off.distanceTo(new T.Vector3(bash.distance,1.33,0))<.095)
  assert.ok(p.tip.x<p.off.x-.35)
  checkContact(bash.update(bash.hit),bash.distance,1.33)
  bash.dispose()
  const sweep=stage('sweep',1.32)
  checkContact(sweep.update(sweep.first),sweep.distance,.232)
  checkContact(sweep.update(sweep.hit),sweep.distance+sweep.radius+.12,.73)
  sweep.dispose()
})

test('the Black Sword and short knives follow both tiny and tall enemies',()=>{
  for(const [kind,weapon] of [['brand',707],['reap',707],['sword',707],['stab',594]]){
    for(const height of [.15,1.57]){
      const f=stage(kind,height,weapon,true)
      const p=f.update(f.hit)
      assert.equal(p.prop.userData.shape,weapon)
      if(weapon===707)assert.ok(p.prop.getObjectByName('Bound Ether Gem'))
      checkContact(p,f.distance,height)
      assert.ok(p.tip.y>=.04)
      f.dispose()
    }
  }
})

test('whips, torches and the striking shield reach from ground level to a tall troll',()=>{
  for(const [kind,weapon] of [['lash',549],['lash',622],['spike',578],['smash',595],['smash',701]]){
    for(const height of [.15,1.22,1.58]){
      const f=stage(kind,height,weapon)
      const p=f.update(f.hit)
      assert.equal(p.prop.userData.shape,weapon)
      checkContact(p,f.distance,height)
      if(kind==='lash'){
        const {position}=p.prop.geometry.attributes
        const tip=p.prop.userData.whip.tip
        const point=()=>f.group.worldToLocal(p.prop.localToWorld(new T.Vector3().fromBufferAttribute(position,tip)))
        assert.ok(point().distanceTo(p.tip)<.02)
        f.update(f.hit+.72)
        assert.ok(point().distanceTo(p.tip)>.45)
      }
      f.dispose()
    }
  }
})

test('the musket, blowgun and sling all track a low or airborne enemy',()=>{
  for(const kind of ['musket','blowgun','sling']){
    for(const height of [.15,1.58]){
      const f=stage(kind,height)
      f.update(0)
      const p=f.update((f.release+f.hit)*.5)
      assert.ok(p.flight.x>1&&p.flight.x<f.distance)
      const target=new T.Vector3(f.distance,height,0)
      assert.ok(f.update(f.hit).flight.distanceTo(target)<.06)
      f.dispose()
    }
  }
})

for(const [name,npc,shape,fitted] of [['Iolo',1,465,false],['Sentri',7,462,true]])
test(name+' keeps articulated sleeves and the selected face through recoil',async()=>{
  const {createPerson}=await import('../dist/first-person/people.js')
  const group=new T.Group(),weapon=278,kind='musket'
  const hero={id:50,shape,npc,hp:30,party:1,frame:0,outfit:{3:weapon}}
  const state={hero,hp:30,companion:true,outfit:hero.outfit}
  const shot={kind,weapon,...strikes[kind],height:1.22}
  const live=createPerson(hero)
  try{
    await live.userData.castReady
    assert.equal(!!live.getObjectByName('Cast face'),fitted)
    const f=createFighter(group,state,shot)
    try{
      f.update(0)
      const face=f.model.getObjectByName('Cast face')
      assert.equal(!!face,fitted)
      for(const t of [shot.release,shot.release+.12,shot.hit]){
        f.update(t)
        assert.equal(f.model.getObjectByName('Cast face'),face)
        assert.equal(f.model.userData.rig.portrait.layers.isEnabled(0),!fitted)
        assert.equal(f.model.getObjectByName('Cast body'),undefined)
        assert.ok(f.model.children[0].layers.isEnabled(0))
      }
    }finally{f.dispose()}
    assert.equal(group.children.length,0)
  }finally{live.userData.dispose()}
})

test('weapon effects follow the muzzle, lightning lash and burning torch',()=>{
  const eye=new T.Vector3(-1,1.3,2)
  for(const [kind,weapon] of [['musket',278],['lash',549],['lash',622],['smash',595],['smash',701]]){
    const f=stage(kind,1.22,weapon),fx=effects(f.group,f.shot)
    const t=f.release?f.release+.027:f.hit-.044
    const pose=f.update(t)
    const {light,hue,intensity}=fx.update(t,pose,eye)
    if(weapon===595||weapon===622)assert.equal(intensity,0)
    else{
      assert.ok(intensity>0)
      assert.equal(light,pose.muzzle??pose.tip)
      assert.equal(hue[2]>hue[0],weapon===549)
    }
    fx.dispose()
    f.dispose()
  }
})

test('burst arrows and Starburst explode at the target without leaving an embedded missile',()=>{
  const eye=new T.Vector3(-1,1.3,2)
  for(const [kind,weapon] of [['bow',597],['throw',565]]){
    const f=stage(kind,.61,weapon,false,true),fx=effects(f.group,f.shot)
    assert.ok(f.update(f.hit-.05).bolt.visible)
    const foe=new T.Group()
    const p=f.update(f.hit)
    f.pin(foe)
    const {intensity,hue}=fx.update(f.hit,p,eye)
    assert.ok(intensity>10&&hue[0]>hue[2])
    assert.equal(p.bolt.visible,false)
    assert.equal(f.update(f.hit+.3).bolt.visible,false)
    assert.equal(foe.children.length,0)
    fx.dispose()
    f.dispose()
  }
})

test('a two-handed sword uses the full blade with a closed support hand',()=>{
  const f=stage('sword',1.32,602)
  const p=f.update(f.hit)
  assert.ok(p.tip.distanceTo(p.hand)>.85)
  const grip=f.model.userData.rig.sides[1].fore.children.find(o=>o.userData.atelierSlot==='gloves')
  assert.equal(grip.morphTargetInfluences[0],1)
  checkContact(p,f.distance,1.32)
  f.dispose()
})

test('fast frames can cross release and embed a projectile on a moving victim',()=>{
  for(const kind of ['bow','bolt','throw']){
    const f=stage(kind,.87)
    f.update(0)
    const mid=f.update((f.release+f.hit)*.5)
    assert.ok(mid.flight.x>1&&mid.flight.x<f.distance)
    const p=f.update(f.hit)
    assert.ok(p.flight.distanceTo(new T.Vector3(f.distance,.87,0))<.15)
    const foe=new T.Group()
    f.group.add(foe)
    f.pin(foe)
    const delta=new T.Vector3(.133,-.42,.03)
    foe.position.copy(delta)
    const last=f.update(f.hit+.27)
    assert.ok(last.flight.distanceTo(p.flight.clone().add(delta))<1e-6)
    foe.removeFromParent()
    f.dispose()
    assert.equal(foe.children.length,0)
  }
})

test('a close spear hits point first and stays with the chest between fighter updates',()=>{
  const group=new T.Group()
  const enemy=528,weapon=592
  const shot={kind:'throw',weapon,enemy,...strikes.throw,...anatomy({shape:enemy})}
  shot.distance=2.9+shot.radius
  const state={hero:{shape:721,id:0,npc:0,hp:30},hp:30}
  const f=createFighter(group,state,shot)
  const foe=createReaction(group,{id:1,shape:enemy},shot)
  const p=f.update(shot.hit)
  foe.update(shot.hit)
  const target=new T.Vector3(2.9,shot.height,0)
  const tip=()=>p.bolt.localToWorld(new T.Vector3(0,p.prop.geometry.boundingBox.max.y,0))
  assert.ok(p.flight.distanceTo(target)<1e-5)
  assert.ok(tip().distanceTo(target)<.08)
  const back=foe.model.children[0].skeleton.bones[1]
  const local=back.worldToLocal(tip())
  f.pin(foe.model)
  for(const age of [.08,.33,.59,.78,1.2]){
    f.update(shot.hit+age)
    foe.update(shot.hit+age)
    assert.ok(back.worldToLocal(tip()).distanceTo(local)<1e-5)
  }
  f.dispose()
  assert.equal(p.bolt.parent,null)
  foe.dispose()
  assert.equal(group.children.length,0)
})

test('the rising blade follows the abdomen and chest rather than jumping to the final mark',()=>{
  for(const [weapon,height] of [[707,1.22],[599,1.34],[547,1.26]]){
    const f=stage('uppercut',height,weapon)
    for(const age of [-.11,-.07,-.03,0,.03,.06]){
      const p=f.update(f.hit+age)
      checkContact(p,f.distance,height-.32+.45*(age+.11)/.17)
    }
    f.dispose()
  }
})

test('the two sweep contacts travel in opposite directions through the legs and falling chest',()=>{
  for(const weapon of [547,602,707]){
    const f=stage('sweep',1.28,weapon)
    for(const [time,x,h,direction] of [[f.first,f.distance,.232,-1],[f.hit,f.distance+f.radius+.12,.73,1]]){
      const before=f.update(time-.04)
      checkContact(f.update(time),x,h)
      const after=f.update(time+.04)
      assert.ok((after.tip.z-before.tip.z)*direction>.08)
    }
    f.dispose()
  }
})

test('a closer lens can stage combat in a corridor, but a wall in front of the action still wins',async()=>{
  const {createFinisher}=await import('../dist/first-person/finishers/scene.js')
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,16/9)
  const state={x:10,y:10,z:0,hp:30,skipLift:16,hero:{shape:721,npc:0,frame:0,hp:30,z:0}}
  const victim={shape:461,x:11,y:10,z:0,id:89}
  const wall=(z,far)=>({o:{solid:true,z:0},box:new T.Box3(new T.Vector3(0,0,z),new T.Vector3(20,4,far))})
  const solids=[wall(6,7.35),wall(12.65,14)]
  let count=0
  const stage=()=>createFinisher({scene,camera,solids,foot:new T.Vector3(10,0,10),
    backdrop:new T.Group(),shadow:()=>new T.Group(),people:new Map(),draw(){
      assert.ok(camera.position.z>7.35&&camera.position.z<12.65)
      count++
    }},state,{victim,weapon:599},null,()=>'sword')
  const shot=stage()
  assert.ok(shot)
  for(let f=0;f<30;f++)assert.ok(shot.render(f*.1))
  shot.dispose()
  assert.equal(count,30)
  solids.push(wall(6,14))
  assert.equal(stage(),null)
  assert.equal(scene.children.length,0)
})
