// The hidden native host renders controlled events without starting a campaign.
// The two save checks instead start a disposable adventure and play through
// Trinsic's opening exchange using the native controls.
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {cases,forsytheFrame} from './cinematics/cases.mjs'
import {sceneIds} from '../dist/first-person/cinematics/cinematic-history.js'
import {createView} from '../dist/first-person/view.js'
import {architectureReady} from '../dist/first-person/arch-materials.js'
import {locationData,shipParts,carpetParts} from './cinematic-world.mjs'

const synthetic=new Set(['ship','carpet','bridge','travel'])
const drop={gate:[272],soulcage:[747],well:[748],stables:[867,414],alagner:[867],lever:[788,876,935],
  tetra:[244],cube:[240],sphere:[236],blackgate:[168,305,577,981]}
const actor=(s,o)=>({npc:0,id:1,shape:721,x:s.x,y:s.y,z:s.z,frame:0,actor:1,human:1,
  party:1,outfit:{},facing:0,w:1,h:3,d:1,maxHp:30,hp:30,...o})
function area(id,c,region){
  const s=c.state
  if(synthetic.has(id)){
    const radius=60,side=2*radius+1
    const cells=new Uint16Array(side*side).fill(id==='ship'?32770:4)
    if(id==='travel')for(let i=0;i<side;i++)for(let j=radius-2;j<=radius+2;j++)cells[i+j*side]=24
    return {x:s.x,y:s.y,objects:[],radius,cells}
  }
  const map=region(s.x,s.y,id==='cube'?52:id==='lever'?50:29)
  map.objects=map.objects.filter(o=>!drop[id]?.includes(o.shape)&&!(id==='throne'&&o.shape===292&&o.frame===18&&o.x===935&&o.y===1136))
  for(const o of map.objects)o.id+=100000
  return map
}
function scene(id,c,map){
  const s={skipLift:16,day:3,hour:15,minute:35,weather:0,inside:0,dungeon:0,mana:19,maxMana:22,
    stamina:100,outfit:[],...map,...c.state}
  s.hero=s.ship?null:actor(s,s.hero)
  s.objects=[...map.objects,...s.objects.map(o=>o.actor?actor(s,o):{name:'',w:1,d:1,h:1,frame:0,...o})]
  if(s.ship){
    const v=s.ship={...s.ship},x=v.x-(v.w-1)/2,y=v.y-(v.d-1)/2
    v.captain=actor(s,{x:x+1.5,y:y+(v.carpet?1.5:-7.5),z:v.z+1,frame:v.carpet?10:0,aboard:1})
    for(const [k,p] of (v.carpet?carpetParts():shipParts()).entries())
      s.objects.push({...p,x:x+p.x+.5,y:y+p.y+(v.carpet?.5:0),z:v.z+p.z,id:3000+k,aboard:1})
  }
  return s
}
export async function createTest(options){
  const {window,sandbox,saveDir,engine,cinematics:d,mode}=options
  assert.ok(sandbox&&saveDir&&resolve(saveDir)===resolve(sandbox,'profile'),'A private native test profile is required')
  assert.equal(engine.resume,false,'Expected an empty test profile')
  assert.ok(d,'The native host must pass the live camera director')
  if(mode==='smoke'||mode==='walk'){
    const {campaignTest}=await import('./cinematic-smoke.mjs')
    return campaignTest(options)
  }
  assert.equal(mode,'qa')
  const {region,read}=locationData(engine.FS)
  window.document.getElementById('title').hidden=true
  window.document.getElementById('hud').hidden=true
  let id,f,map,count,signature,dt=.12
  const terrain=(x,y)=>synthetic.has(id)?(id==='ship'?32770:4):read.packed(x,y)&1023
  // Inspect only this view. The director still receives its presentation
  // callbacks through main.mjs, just as during normal play.
  const observed=Object.create(d,{plan:{value:inspect},failed:{value:error=>{throw error}}})
  const view=createView(window.document.getElementById('world'),terrain,undefined,undefined,undefined,observed)
  await architectureReady
  const queue=[...sceneIds],failed=[]
  assert.deepEqual(Object.keys(cases).sort(),[...sceneIds].sort())
  let last,clock=12,cubeBody,cubeSolids
  function inspect(c){
    last=c
    const lens=d.plan(c)
    if(!lens)return lens
    if(id==='ship'||id==='carpet'){
      // These wide views can clip the sky if the dome stays on the player.
      lens.pose=(_T,scene)=>{
        const backdrop=scene.userData.backdrop
        return ()=>assert.deepEqual(backdrop.position.toArray(),lens.eye)
      }
    }
    if(id!=='cube')return lens
    const body=c.cubeShell(),stage=body.userData.cinematicFrame
    assert.equal(stage,c.objects.find(o=>o.shape===240).frame)
    if(!count){cubeBody=body;cubeSolids=c.solids}
    assert.ok(c.solids===cubeSolids,'Cracking the Cube rebuilt the room')
    if(stage<5)assert.ok(body===cubeBody,'Cracking the Cube replaced the intact mesh')
    assert.equal(!!lens.pose,stage>=5)
    if(stage<5)return lens
    const pose=lens.pose
    lens.pose=(T,scene,materials)=>{
      const original=scene.children.slice()
      const lamps=()=>original.filter(o=>o.isPointLight).map(o=>
        [...o.position.toArray(),...o.color.toArray(),o.intensity,o.distance,o.decay])
      const lightState=lamps()
      const undo=pose(T,scene,materials)
      assert.equal(body.visible,stage===7)
      assert.deepEqual(body.scale.toArray(),[1,1,1])
      assert.ok(scene.getObjectByName('Cube shatter')?.children.some(o=>o.visible))
      return ()=>{
        undo()
        assert.equal(body.visible,true)
        assert.deepEqual(lamps(),lightState)
        assert.equal(original.length,scene.children.length)
        assert.ok(original.every((o,i)=>scene.children[i]===o))
      }
    }
    return lens
  }
  return {async step(){
    if(id&&d.seen(id)){
      console.log('PASS',id,count,'frames')
      assert.ok(count>15)
      id=null
    }
    if(!id){
      if(!queue.length){
        assert.deepEqual(failed,[])
        console.log('Renderer passed',sceneIds.length,'scenes')
        return 'done'
      }
      id=queue.shift()
      console.log('Testing',id)
      f=cases[id]()
      if(id==='well'){
        f={before:[forsytheFrame('before',0)],trigger:forsytheFrame('reflect',.1),
          live:t=>forsytheFrame(t<5.9?'reflect':t<11.1?'farewell':t<13?'vault':'release',t+.1)}
      }
      map=area(id,f.trigger,region)
      signature=null
      count=0
      d.restore()
      view.reset()
      for(const c of f.before)assert.equal(d.plan({...c,elapsed:clock+c.elapsed-f.trigger.elapsed}),null)
    }
    const t=count*dt,c=count?f.live(t):f.trigger
    const s=scene(id,c,map)
    const context={autoWalk:c.autoWalk,travelActive:c.travelActive,flag:c.flag,statement:c.statement,blocked:false}
    if(id==='cube'){
      // Draw the vault and a moving bridge before the return. The live
      // flag can change while the camera still has the interior sample.
      if(!count){
        const inside=f.before[0],room=area(id,inside,region)
        room.objects=room.objects.filter(o=>o.shape!==968)
        const before=scene(id,inside,room)
        before.z=1
        view.rebuild(before,[{x:before.x,y:before.y,kind:'open'}],clock-.04)
        view.updatePeople(before)
        view.render(before,clock-.02,.02,{},0,false,0,undefined,undefined,context)
        assert.equal(d.active,false)
      }
      const {frame}=s.objects.find(o=>o.shape===240)
      s.objects=s.objects.map(o=>o.shape>=238&&o.shape<=241?{...o,frame}:o)
    }
    if(id==='soulcage'&&!count){
      // Start with the actual open mesh and the smith fitted from the
      // earlier exchange. Let the normal scenery update install the rails.
      const before=scene(id,f.before[0],map)
      view.rebuild(before,null,clock)
      view.updatePeople(before)
      view.render(before,clock-.1,.1,{},0,false,0,undefined,undefined,context)
      assert.ok(await last.people.get(991).model.userData.castReady)
    }
    const stamp=JSON.stringify(c.objects.map(o=>[o.shape,o.frame,o.z]))
    if(stamp!==signature){
      view.rebuild({...s,x:map.x,y:map.y},null,clock)
      signature=stamp
    }
    if(!count)view.restorePose({yaw:0,pitch:-.12,thirdPerson:true},s)
    view.updatePeople(s)
    Object.assign(d.cue,c.cue)
    // A controlled cut can introduce a speaker on the very first tick.
    // Count the shot from its first submitted frame, after fitting.
    async function render(time,step,page){
      view.render(s,time,step,page,0,false,0,undefined,undefined,context)
      if(view.waitingForCast){
        assert.ok((await Promise.all(view.waitingForCast)).every(Boolean),'Failed to fit speaker in '+id)
        view.render(s,time,step,page,0,false,0,undefined,undefined,context)
      }
    }
    if(id==='well'&&!count){
      // Forsythe has already been beside the player throughout the previous
      // exchange. Finish fitting the same actor before the close-up.
      await render(clock-.01,.01,f.before[0].dialogue)
      await last.people.get(147).model.userData.castReady
    }
    last=null
    await render(clock,dt,c.dialogue)
    clock+=dt
    if(id==='well'&&d.seen(id)){
      assert.ok(count>=146&&count<=149,'only after the complete release')
      assert.equal(d.active,false)
      return
    }
    if(d.id!==id||count>180){
      console.error('FAILED',id,count,'actor',last?.actor?.npc,'blocked',last?.blocked,'frame',last?.actor?.frame,
        'chair',last?.people.get(last.actor?.id)?.seat?.id,'foot',last?.foot,'face',last?.dialogue?.face)
      failed.push(id)
      id=null
      return
    }
    assert.equal(d.frames,count)
    count++
    if(count===5||count===24||['tetra','sphere','cube'].includes(id)&&[32,36,38,41,55].includes(count)||
      id==='well'&&[11,94,99,103,110].includes(count)||
      id==='reunion'&&[1,15,40].includes(count)||
      id==='soulcage'&&[3,6,7,28,46].includes(count))return id+'-'+count
  }}
}
