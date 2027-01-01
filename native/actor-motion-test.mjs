import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {Window} from 'happy-dom'
import {registerModules} from './modules.mjs'
import {conversationMotion} from '../dist/first-person/conversation-motion.js'
import {wellPerformance} from '../dist/first-person/cinematics/forsythe.js'
import {forsytheFrame} from './cinematics/rituals-fixtures.mjs'
import {gait} from '../dist/first-person/people-gait.js'
import {humanCapture} from '../dist/first-person/people-mocap.js'
import {motion} from '../dist/first-person/people-motion.js'

// Load the fitted skeletons and equipment without starting a game or
// decoding the portrait textures. Measurements use the actual bones.
registerModules(resolve(import.meta.dirname,'../dist'))
const ui=new Window()
Object.assign(globalThis,{window:ui,self:ui,document:ui.document})
globalThis.fetch=async url=>new Response(readFileSync(new URL(url.url??url)))
globalThis.createImageBitmap=async()=>({width:1,height:1})
after(()=>ui.happyDOM.close())
const T=await import('./three.mjs')
const {createAvatar}=await import('../dist/first-person/avatar.js')

function traveller(t,female=false){
  const hero={shape:female?989:721,npc:0,id:0,frame:0,hp:30,female}
  const avatar=createAvatar(hero,false),foot=new T.Vector3()
  t.after(()=>avatar.dispose())
  assert.ok(avatar.model.userData.atelier)
  const state={hero,hp:30,weapon:707,shield:543,outfit:{3:707,8:543},blocks:0}
  let time=0
  function step(frames=1,speed=0){
    for(let i=0;i<frames;i++){
      foot.z+=speed/60
      avatar.pose(state,foot,Math.PI,time+=1/60,1/60,()=>null,0)
    }
    avatar.model.updateMatrixWorld(true)
  }
  return {avatar,step,state,...avatar.model.userData.rig}
}

test('steady steps plant the boot and a diagonal sprint keeps a readable cadence',()=>{
  for(const fps of [30,60,120]){
    const steps=gait(0,1,.383,.383)
    let last,planted,contacts=0,cycles=0
    for(let i=0;i<4*fps;i++){
      const speed=i<2*fps?5:10*Math.SQRT2
      const g=steps(i/fps,true,{travel:speed/fps})
      const leg=g.legs[0]
      if(i>fps&&i<2*fps&&leg.y===0&&planted!=null){
        assert.ok(Math.abs(leg.forward-planted+speed/fps)<.001)
        contacts++
      }
      if(i>=2*fps&&g.swing>0&&last<=0)cycles++
      last=g.swing
      planted=leg.y===0?leg.forward:null
    }
    assert.ok(contacts>0&&cycles>=4&&cycles<=5)
    const rest=steps(4,false,{travel:0,warp:true})
    assert.ok(rest.legs.every(leg=>Math.abs(leg.y)+Math.abs(leg.forward)<1e-8))
    assert.equal(rest.twist,0)
  }
})

test('captured strides change the airborne foot but preserve contact, cadence and stair clearance',()=>{
  for(const fps of [30,60,120]){
    const capture=humanCapture(3,{})
    const original=gait(3,1,.383,.383),fitted=gait(3,1,.383,.383)
    let contacts=0,changed=0
    const move={position:{x:0,y:0,z:0},yaw:0}
    for(let i=0;i<4*fps;i++){
      move.travel=(i<fps?2:i<2*fps?5:10)/fps
      move.position.z+=move.travel
      if(i>=3*fps)move.surfaces=[{x:0,z:move.position.z+.4,y:.25,halfW:1,halfD:.3}]
      const t=i/fps
      const base=original(t,true,move),g=fitted(t,true,move,null,null,capture(t,true))
      assert.equal(g.phase,base.phase)
      for(let j=0;j<2;j++){
        const a=base.legs[j],b=g.legs[j]
        assert.ok(Number.isFinite(b.thigh+b.shin+b.foot))
        if(move.surfaces||!a.arc){
          assert.equal(b.forward,a.forward)
          assert.equal(b.y,a.y)
          assert.equal(b.roll,a.roll)
          if(!move.surfaces)contacts++
          else assert.equal(b.shin,a.shin)
        }else if(Math.abs(a.roll-b.roll)>.1)changed++
      }
    }
    assert.ok(changed>fps/2&&contacts>fps/2)
  }
})

test('idle and stride tracks loop smoothly and a change of action fades the capture',()=>{
  for(const [seed,style] of [[1,{}],[2,{watch:true}],[3,{age:1}]]){
    const capture=humanCapture(seed,style)
    const rest={weight:0,phase:0,run:0}
    let previous,min=Infinity,max=-Infinity
    for(let i=0;i<16*60;i++){
      const pitch=capture(i/60,true)(rest).pitch
      if(previous!=null)assert.ok(Math.abs(pitch-previous)<.01)
      previous=pitch
      min=Math.min(min,pitch)
      max=Math.max(max,pitch)
    }
    assert.ok(max-min>.01)
    for(const run of [0,1]){
      const pose=phase=>capture(16,true)({weight:1,phase,run})
      const before=pose(.99999).arms[0].bend
      assert.ok(Math.abs(before-pose(0).arms[0].bend)<.001)
    }
    const fading=capture(16.05,false)(rest).mix
    assert.ok(fading>0&&fading<1)
    assert.equal(capture(16.14,false),null)
    assert.equal(capture(17,true)(rest).mix,1)
    assert.equal(capture(17,false,true),null)
  }
})

test('both Avatars keep planted feet at idle and flex the elbows for a sprint',t=>{
  for(const female of [false,true]){
    const {sides,step,root,state}=traveller(t,female)
    const ankles=()=>sides.map(({foot})=>foot.getWorldPosition(new T.Vector3()))
    step()
    const feet=ankles(),start=root.position.x
    let shift=0
    for(let i=0;i<300;i++){
      step()
      shift=Math.max(shift,Math.abs(root.position.x-start))
      ankles().forEach((v,j)=>assert.ok(v.distanceTo(feet[j])<1e-6))
    }
    assert.ok(shift>.005)
    step(120,10)
    const angles=sides.map(({fore})=>fore.rotation.x)
    assert.ok(angles.every(angle=>angle < -1))
    state.combat=1
    step(1,10)
    sides.forEach(({fore},i)=>assert.ok(Math.abs(fore.rotation.x-angles[i])<.32))
  }
})

test('marching leaves the polearm hand fixed and dialogue takes over from the walking pose',async t=>{
  const {createPerson}=await import('../dist/first-person/people.js')
  const actor={npc:14,id:14,shape:720,actor:1,human:1,frame:0,hp:30}
  const guard=createPerson(actor)
  t.after(()=>guard.userData.dispose())
  assert.ok(await guard.userData.castReady)
  const bones=guard.children[0].skeleton.bones
  const move={travel:3.5/60},context={actor,move,distance:12,watch:0}
  let min=Infinity,max=-Infinity
  for(let i=0;i<180;i++){
    guard.userData.animate(i/60,true,0,0,false,context)
    for(const joint of [4,5])assert.ok(bones[joint].quaternion.angleTo(new T.Quaternion())<1e-6)
    min=Math.min(min,bones[10].rotation.x)
    max=Math.max(max,bones[10].rotation.x)
  }
  assert.ok(max-min>.3)
  move.travel=0
  const pose=gesture=>{
    context.delivery={handGesture:gesture}
    for(let i=0;i<30;i++)guard.userData.animate(time+=1/60,false,1,0,true,context)
    return bones[10].rotation.x
  }
  let time=3
  const rest=pose(0)
  assert.ok(pose(1)<rest-.35)
  assert.ok(Math.abs(pose(0)-rest)<.03)
})

test('a retreat reverses the stride and sidestepping keeps feet on their own side',()=>{
  const walk=gait(1,1,.383,.383),back=gait(1,1,.383,.383),side=gait(1,1,.383,.383)
  let spread=0
  for(let i=0;i<90;i++){
    const step=bearing=>({travel:3.75/60,bearing})
    const a=walk(i/60,true,step(0)),b=back(i/60,true,step(Math.PI))
    const c=side(i/60,true,step(Math.PI/2))
    assert.ok(Math.abs(a.legs[0].forward+b.legs[0].forward)<1e-6)
    assert.ok(c.legs[0].side<.11&&c.legs[1].side>-.11)
    spread=Math.max(spread,c.legs[1].side-c.legs[0].side)
  }
  assert.ok(spread>.5)
})

test('turns ease into the new heading without pulling combat aim sideways',()=>{
  const actor=motion(1),move={heading:Math.PI/2,yaw:0}
  const frame=(t,combat=false)=>actor(t,true,0,0,false,{move,combat}).bank
  assert.equal(frame(0,true),0)
  const corner=frame(.05)
  assert.ok(corner>0&&corner<1)
  move.yaw=move.heading
  assert.ok(frame(.15)<corner&&frame(.3)<.025)
})

test('a knockout in bed keeps the sleeping figure instead of starting a standing fall',async t=>{
  const {createPerson}=await import('../dist/first-person/people.js')
  const actor={id:1,npc:116,shape:265,hp:16,frame:45,asleep:1,schedule:14}
  const model=createPerson(actor),sleeper=model.children[0]
  t.after(()=>model.userData.dispose())
  const pose=(time,inBed)=>model.userData.animate(time,false,0,actor.frame,false,{actor,inBed})
  pose(0,true)
  Object.assign(actor,{hp:-2,downed:1,schedule:0})
  pose(.1,true)
  assert.ok(model.children[0]===sleeper)
  assert.equal(model.userData.falling,undefined)
  pose(.2,false)
  assert.ok(model.children[0]!==sleeper,'a knockout on the floor still uses the fallen figure')
})

test('speakers rest between brief gestures across page turns and during choices',async t=>{
  const {createPerson}=await import('../dist/first-person/people.js')
  // Speaker, shape and gesturing forearm on each skeleton. The Skara Brae
  // spirits keep both hands free for their scripted actions.
  for(const [npc,shape,fore] of [[11,319,10],[151,382,10],[65,473,20],[101,479,19],
    [111,861,7],[143,299,17]]){
    const actor={id:npc,npc,shape,frame:0,hp:30,actor:1}
    const model=createPerson(actor),conversation=conversationMotion()
    t.after(()=>model.userData.dispose())
    const elbow=model.children[0].skeleton.bones[fore]
    let volume,rest,raised=false,gestures=0,moving=0
    const voice={level:()=>volume}
    const dialogue={active:true,face:npc,line:'"Listen."',voice}
    for(let i=0;i<36*30;i++){
      const time=i/30
      dialogue.lineId=Math.floor(Math.min(time,25)/2)
      dialogue.choosing=time>=25
      volume=time<1?0:i%6<3?1:.25
      const delivery=conversation(dialogue,{objects:[actor]},time)
      model.userData.animate(time,false,delivery.speech,0,true,{actor,delivery})
      rest??=elbow.rotation.x
      const up=Math.abs(elbow.rotation.x-rest)>.1
      if(up&&!raised)gestures++
      if(up)moving++
      raised=up
      if(time<2||time>27)assert.ok(!raised,'resting arm for '+npc)
    }
    if(npc===143)assert.equal(gestures,0)
    else assert.ok(gestures>=2&&gestures<=4,'occasional gestures for '+npc)
    assert.ok(moving<5*30,'at least 80% of the conversation at rest for '+npc)
  }
})

test('both wing membranes reach the back when a gargoyle turns to speak',async t=>{
  const {createPerson}=await import('../dist/first-person/people.js')
  for(const [npc,shape] of [[180,473],[65,473],[181,274],[187,475]]){
    const actor={id:npc,npc,shape,actor:1,frame:0,hp:30}
    const model=createPerson(actor),mesh=model.children[0]
    t.after(()=>model.userData.dispose())
    if(model.userData.monsterReady)await model.userData.monsterReady
    const {index,attributes:{layer}}=mesh.geometry
    const web=Array.from(index.array).filter(i=>layer.getX(i)===5)
    assert.equal(web.length===0,shape===475)
    if(!web.length)continue
    const points=new Map([...new Set(web)].map(i=>[i,new T.Vector3()]))
    const ray=new T.Ray(),hit=new T.Vector3()
    function covered(x,y){
      ray.origin.set(x,y,2)
      for(let i=0;i<web.length;i+=3)
        if(ray.intersectTriangle(points.get(web[i]),points.get(web[i+1]),points.get(web[i+2]),false,hit))return true
      return false
    }
    // Look through the area below each leading edge. A web attached
    // only to the fingers leaves open air here as the wrist unfolds.
    for(let i=0;i<=45;i++){
      model.userData.animate(i/15,false,i>12?.9:0,0,i>3,{actor,distance:2})
      if(i%5)continue
      model.updateMatrixWorld(true)
      for(const [j,p] of points)mesh.getVertexPosition(j,p)
      for(const side of [-1,1])for(const x of [.33,.46,.57])for(const y of [1.28,1.4,1.5])
        assert.ok(covered(side*x,y),npc+' wing gap at '+[i,side*x,y])
    }
  }
})

test('scripted actions and short calls keep their own timing',()=>{
  const conversation=conversationMotion(),state={objects:[]}
  const dialogue={face:11,active:true,lineId:1,line:'He shrugs. "Listen."',voice:{level:()=>1}}
  let shrug=false
  for(let i=0;i<600;i++){
    if(i===300)Object.assign(dialogue,{active:false,bark:true,lineId:2,barkText:'Hello!'})
    const cue=conversation(dialogue,state,i/30)
    if(cue.shrug)shrug=true
    assert.equal(cue.handGesture,undefined)
  }
  assert.ok(shrug)
})

test('Forsythe dips slightly to his hand and holds steady through the farewell',async t=>{
  const {createPerson}=await import('../dist/first-person/people.js')
  const ctx=forsytheFrame('reflect',0),o=ctx.actor,model=createPerson(o)
  t.after(()=>model.userData.dispose())
  assert.ok(await model.userData.castReady)
  model.position.set(o.x,0,o.y)
  const head=model.children[0].skeleton.bones[3],forward=new T.Vector3()
  let start,previous,travel=0
  for(let i=0;i<480;i++){
    const time=i/30,phase=time<8?'reflect':'farewell'
    model.userData.animate(time,false,1,o.frame,true,{actor:o})
    const undo=wellPerformance(ctx,{o,model},phase,time%8).pose(T)
    const pitch=-Math.asin(head.getWorldDirection(forward).y)
    undo()
    start??=pitch
    if(previous!=null)travel+=Math.abs(pitch-previous)
    previous=pitch
    if(i===30)assert.ok(pitch-start>.03&&pitch-start<.13,'small dip into the chin scratch')
  }
  // Count the whole path so even small repeated nods on a held page register.
  assert.ok(travel<.25,'one dip and a slow turn toward the well')
})

test('Caine sweeps both hands once on the narrated cue and rests through speech',async t=>{
  const {createPerson}=await import('../dist/first-person/people.js')
  const actor={id:247,npc:247,shape:317,frame:0,hp:30,name:'Caine',actor:1}
  const model=createPerson(actor),conversation=conversationMotion()
  t.after(()=>model.userData.dispose())
  assert.ok(await model.userData.castReady)
  // Follow the fingertips outside the robe. Checking only the bones misses
  // a hand or cuff still attached to the waist on the fitted model.
  const body=model.getObjectByName('Cast body'),p=body.geometry.attributes.position
  const hands=[-1,1].map(side=>{
    let tip
    for(let i=0;i<p.count;i++)
      if(side*p.getX(i)>.34&&(tip==null||p.getY(i)<p.getY(tip)))tip=i
    assert.ok(p.getY(tip)<.8)
    return {tip,sweeps:0}
  })
  const first='"Oh," he gasps, "look." He moves his hands in a'
  const second='sweeping gesture. "There."'
  let time=0
  const voice={statement:(first+' '+second).toLowerCase(),level:()=>time<4||time>7?1:0,
    directionAge:run=>time-(run===0?1:4)}
  const dialogue={active:true,face:247,line:first,lineId:1,voice}
  const point=new T.Vector3()
  for(let i=0;i<=600;i++){
    time=i/60
    // Turning the page during the sweep keeps the same narration clock.
    if(i===300)Object.assign(dialogue,{line:second,lineId:2})
    const delivery=conversation(dialogue,{objects:[actor]},time)
    model.userData.animate(time,false,delivery.speech,0,true,{actor,delivery})
    model.updateMatrixWorld(true)
    for(const hand of hands){
      body.getVertexPosition(hand.tip,point)
      hand.rest??=point.clone()
      if(time<4||time>7)assert.ok(point.distanceTo(hand.rest)<.04)
      const wide=point.y>1.2&&Math.abs(point.x)>.55
      if(wide&&!hand.open)hand.sweeps++
      hand.open=wide
    }
  }
  assert.deepEqual(hands.map(hand=>hand.sweeps),[1,1])
})

test('the front boot steps into guard first and a block rocks the hips back',t=>{
  const {state,step,root,avatar}=traveller(t)
  step()
  state.combat=1
  step(2)
  const [rear,front]=avatar.model.userData.soles
  assert.ok(front.y>.01&&rear.y===0)
  step(3)
  assert.ok(front.y===0&&rear.y>.01)
  state.guard=1
  step(45)
  const brace=root.position.z
  state.blocks++
  step(5)
  assert.ok(root.position.z<brace-.07)
  step(20)
  assert.ok(Math.abs(root.position.z-brace)<.001)
})

test('both fitted figures clear the other boot and counter-rotate their shoulders',t=>{
  for(const female of [false,true]){
    const {step,root,trunk}=traveller(t,female)
    const boots=root.parent.children.filter(o=>o.userData.atelierSlot==='boots'&&!o.name.includes('trim'))
    step(60,5)
    let opposing=0
    for(let i=0;i<45;i++){
      step(1,5)
      const [left,right]=boots.map(o=>new T.Box3().setFromObject(o,true))
      assert.ok(left.max.x<right.min.x)
      if(root.rotation.y*(root.rotation.y+trunk.rotation.y)<0)opposing++
    }
    assert.ok(opposing>35)
  }
})

test('a sword stroke shifts weight over fixed boots, sweeps through and recovers',t=>{
  const {step,state,root,sides}=traveller(t)
  Object.assign(state,{combat:1,attackDuration:520,impactMs:145,swing:1})
  step(60)
  const ankles=()=>sides.map(({foot})=>foot.getWorldPosition(new T.Vector3()))
  const planted=ankles()
  const blade=sides[0].fore.children.find(o=>o.userData.shape===707)
  function sample(ms){
    state.attackMs=520-ms
    state.strike=ms>=145?1:0
    step()
    ankles().forEach((v,i)=>assert.ok(v.distanceTo(planted[i])<1e-6))
    return {tip:blade.localToWorld(new T.Vector3(0,.84,0)),hip:root.position.z}
  }
  const wind=sample(42),hit=sample(145),follow=sample(228),rest=sample(520)
  assert.ok(wind.hip<0&&hit.hip>.1&&Math.abs(rest.hip)<.001)
  assert.ok(hit.tip.z>1.25&&Math.abs(hit.tip.x)<.2)
  assert.ok(follow.tip.x>hit.tip.x+.25&&follow.tip.y<hit.tip.y-.15)
  assert.ok(rest.tip.z<hit.tip.z-.5)
})

test('a jump tucks the knees, extends before landing and absorbs the impact',t=>{
  const {step,state,root,sides}=traveller(t)
  step()
  const height=root.position.y
  state.jump=1
  step(17)
  assert.ok(sides.every(s=>s.shin.rotation.x>1))
  step(23)
  assert.ok(sides.every(s=>s.shin.rotation.x<.05))
  state.jump=0
  step(6)
  assert.ok(root.position.y<height-.09)
  step(20)
  assert.ok(Math.abs(root.position.y-height)<.001)
})
