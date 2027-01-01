// Exercise the live renderer, including cleanup between different weapons
// and creatures. Optional frame capture uses two seconds per performance.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {createView} from '../dist/first-person/view.js'
import {architectureReady} from '../dist/first-person/arch-materials.js'
import {strikes} from '../dist/first-person/finishers/strikes.js'
import {burns,shocks} from '../dist/first-person/finishers/anatomy.js'
import {repertoire,weaponFamily} from '../dist/first-person/finishers/library.js'

const cases=[
  ['spin',547,448],['bash',551,528,543],['sweep',559,461],
  ['hammer',623,1015],['bolt',598,511],['brand',707,504],
  ['sword',547,865],['storm',629,337],['cleave',601,533],
  ['throw',594,514],['uppercut',707,226],['fire',630,529],
  ['reap',707,528],['sword',599,490,0,7,488],['stab',594,513],
  ['bow',597,494],['smash',590,952],['impale',589,381],
  ['spin',707,528],['sword',707,523],
  ['uppercut',707,461],['sweep',602,528],['sword',599,448,545,4,488],
  ['bolt',598,528,0,1,465],['sword',599,448],['bow',597,448,0,3,487],
  ['cleave',601,461],['hammer',600,461],['reap',602,448],
  ['stab',594,448,0,2,489],['sweep',599,461,0,8,459],
  ['sword',599,448,0,5,469],['bow',597,448,0,10,485],
  ['lash',622,461],['lash',549,528,0,4,488],['spike',578,533],
  ['smash',595,523],['smash',701,448],['musket',278,533],
  ['blowgun',563,513],['sling',474,511,0,1,465],['throw',623,528],
  ['fire',553,501],['throw',565,865],['bow',597,533,0,0,0,554],
  ['fire',553,461],['storm',629,511],['sword',599,461,0,3,487],['spike',578,461],
  ['smash',596,865],['storm',629,461],['throw',565,533],['musket',278,461],
  // Make the next successful shot a combo. Each loadout permits one
  // choreography, including two companions with no Avatar on camera.
  ['stab',594,533,0,0,0,0,'guard',[4,488,599,545]],
  ['spin',599,461,0,3,487,0,'crosscut',[4,488,599]],
  ['bow',597,533,0,0,0,722,'eyes',[1,465,598]],
  ['cleave',599,461,0,4,488,0,'inferno',[0,721,553]],
  ['sword',599,533,0,0,0,0,'thunder',[3,487,629]],
  ['sword',599,461,0,4,488,0,'kneel',[1,465,598]],
  ['bolt',598,461,0,1,465,723,'eyes',[10,485,597]],
  ['sword',599,461,0,0,0,0,'thunder',[4,488,549]],
  ['cleave',599,528,0,3,487,0,'inferno',[0,721,630]]
]

// Representative Exult container shapes and offsets. These are wider
// than their actors and can appear before the old actor disappears.
const bodies={461:[400,19,3,4],528:[762,16,3,4],533:[778,5,5,7],865:[762,19,3,4]}

export async function createTest({window,sandbox,saveDir,engine}){
  assert.equal(resolve(saveDir),resolve(sandbox,'profile'))
  assert.equal(engine.resume,false)
  assert.deepEqual(new Set(cases.map(c=>c[0])),new Set(Object.keys(strikes)))
  const $=id=>window.document.getElementById(id)
  $('title').hidden=true
  $('hud').hidden=true
  const view=createView($('world'),()=>4)
  await architectureReady
  const x=1016,y=2097,z=0,radius=60,cells=new Uint16Array(121*121).fill(4)
  const grove=Array.from({length:106},(_,i)=>{
    const a=2.4*i,r=11+i%21
    return {id:i+100,x:x+Math.round(r*Math.sin(a)),y:y+Math.round(r*Math.cos(a)),
      z,w:1,h:9,d:1,shape:306,name:'tree',frame:i%4}
  })
  const actor={npc:0,id:1,shape:721,x,y,z,frame:0,actor:1,human:1,
    party:1,facing:0,w:1,h:3,d:1,maxHp:30,hp:30}
  let index=0,count=0,scene,state,times,name,feedback,impact,body
  const capture=process.env.U7_FINISHER_REEL==='1'
  return {async step(){
    if(!scene){
      if(index===cases.length)return 'done'
      const [kind,weapon,shape,shield=0,npc,killerShape,ammo,combo,assist]=cases[index]
      if(combo)view.restoreCombat({combos:{left:1}})
      const cue=strikes[kind]
      name=String(index).padStart(2,'0')+'-'+(combo??kind)
      const killer=npc?{...actor,id:300+npc,npc,shape:killerShape,x:x+2,y:y+2,weapon,shield,
        outfit:{3:weapon,8:shield}}:null
      const victim={...actor,id:index+5,npc:-1,party:0,hostile:1,human:+[448,461,490].includes(shape),
        shape,x:(killer?.x??x)+cue.distance+(npc ? .8 : .25),y:killer?.y??y,outfit:[]}
      const [other,model,held,guard=0]=assist??[]
      const partner=assist&&{...actor,id:other?300+other:1,npc:other,shape:model,x:victim.x+2,y:victim.y-1,
        weapon:held,shield:guard,outfit:{3:held,8:guard}}
      state={x,y,z,radius,cells,objects:[...grove,victim,...(killer?[killer]:[]),...(other?[partner]:[])],map:0,ready:1,combat:1,hp:30,maxHp:30,
        skipLift:16,day:3,hour:index%3===2?17:14,minute:35,weather:0,inside:0,dungeon:0,mana:19,
        maxMana:22,stamina:100,outfit:{3:weapon,8:shield,11:ammo},weapon,hero:{...actor}}
      view.rebuild(state,null,12+index)
      view.restorePose({yaw:Math.PI/2,pitch:-.12,thirdPerson:index%3===0,isometric:index%3===2},state)
      view.updatePeople(state)
      view.render(state,12+index,.05,{},0)
      const ranged=!!cue.release||kind==='fire'||kind==='storm'
      const explosive=weapon===553||weapon===565||ammo===554
      const shot={kind,weapon,explosive}
      impact=shocks(shot)?'shock':burns(shot)||explosive?'ignite':'hit'
      feedback=[]
      const form=bodies[shape]
      body=form&&{id:900+index,body:1,x:victim.x+(shape===533?3:0),y:victim.y,z,
        shape:form[0],frame:form[1],w:form[2],d:form[3],h:1}
      const event={victim,killer,weapon,shield,ranged,explosive,body:body?.id}
      if(combo){
        impact='hit'
        event.victory=1
        event.assists=[partner]
        event.killer??=actor
      }
      scene=view.finisher(state,event,key=>feedback.push(key),(kill,body)=>{
        assert.ok(repertoire(weaponFamily(weapon,ranged),body,kill.shield).includes(kind),kind)
        return kind
      })
      assert.ok(scene,name)
      assert.equal(scene.combo,combo,name)
      times=combo&&!capture?[0,.29,.67,.89,1.23,1.52,1.79,2.26,2.9]:capture?Array.from({length:48},(_,i)=>i/16):
        [0,cue.first??(cue.release?cue.release+.034:.53),cue.hit-.07,cue.hit+.055,cue.hit+.38,2.8]
      count=0
    }
    if(count===times.length){
      scene.settle()
      scene.dispose()
      assert.equal(feedback.at(-1),impact)
      const victim=state.objects[grove.length]
      state={...state,combat:0,objects:[...grove,{...victim,hp:0},...(body?[body]:[])]}
      view.rebuild(state,null,12.1+index)
      view.updatePeople(state)
      view.render(state,12.1+index,.05,{},0)
      scene=null
      index++
      if(body&&!capture)return name+'-remains'
      return
    }
    const t=times[count]
    assert.ok(scene.render(t),name+' '+t)
    assert.equal(!!view.reticle,index%3===2,'restore the player projection between finisher frames')
    const mark=name+'-'+String(count++).padStart(3,'0')
    if(capture||scene.combo||count===4||count===5||count===2&&['sweep','bolt','bow','musket','blowgun','sling','lash'].includes(cases[index][0]))return mark
  }}
}
