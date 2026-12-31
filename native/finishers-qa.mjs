// Exercise the live renderer, including cleanup between different weapons
// and creatures. Optional frame capture uses two seconds per performance.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {createView} from '../dist/first-person/view.js'
import {architectureReady} from '../dist/first-person/arch-materials.js'
import {strikes} from '../dist/first-person/finishers/strikes.js'
import {repertoire,weaponFamily} from '../dist/first-person/finishers/library.js'

const cases=[
  ['spin',547,448],['bash',551,528,543],['sweep',559,461],
  ['hammer',623,1015],['bolt',598,511],['brand',707,504],
  ['sword',547,865],['storm',629,337],['cleave',601,533],
  ['throw',594,514],['uppercut',707,226],['fire',630,529],
  ['reap',707,528],['punch',0,490],['stab',594,513],
  ['bow',597,494],['smash',590,952],['impale',589,381],
  ['spin',707,528],['sword',707,523]
]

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
  let index=0,count=0,scene,state,times,name,feedback
  const capture=process.env.U7_FINISHER_REEL==='1'
  return {async step(){
    if(!scene){
      if(index===cases.length)return 'done'
      const [kind,weapon,shape,shield=0]=cases[index]
      const cue=strikes[kind]
      name=String(index).padStart(2,'0')+'-'+kind
      const victim={...actor,id:index+5,npc:-1,party:0,hostile:1,human:+[448,461,490].includes(shape),
        shape,x:x+cue.distance+.25,outfit:[]}
      state={x,y,z,radius,cells,objects:[...grove,victim],map:0,ready:1,combat:1,hp:30,maxHp:30,
        skipLift:16,day:3,hour:index%3===2?17:14,minute:35,weather:0,inside:0,dungeon:0,mana:19,
        maxMana:22,stamina:100,outfit:{3:weapon,8:shield},weapon,hero:{...actor}}
      view.rebuild(state,null,12+index)
      view.restorePose({yaw:Math.PI/2,pitch:-.12,thirdPerson:index%2===0},state)
      view.updatePeople(state)
      view.render(state,12+index,.05,{},0)
      const ranged=!!cue.release
      feedback=[]
      scene=view.finisher(state,{victim,weapon,shield,ranged},key=>feedback.push(key),(kill,body)=>{
        assert.ok(repertoire(weaponFamily(weapon,ranged),body,kill.shield).includes(kind),kind)
        return kind
      })
      assert.ok(scene,name)
      times=capture?Array.from({length:48},(_,i)=>i/16):
        [0,cue.first??.53,cue.hit-.07,cue.hit+.055,cue.hit+.38,2.8]
      count=0
    }
    if(count===times.length){
      scene.dispose()
      assert.equal(feedback.at(-1),'hit')
      view.render(state,12.1+index,.05,{},0)
      scene=null
      index++
      return
    }
    const t=times[count]
    assert.ok(scene.render(t),name+' '+t)
    const mark=name+'-'+String(count++).padStart(3,'0')
    if(capture||count===4||count===5)return mark
  }}
}
