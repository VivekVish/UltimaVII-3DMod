const chair={id:71,x:935,y:1136,z:1,shape:292,frame:18,w:1,d:1,h:2,solid:1}
const talk={
  throne:[23,466,935,1137,1,26,935,1141,'You see your old friend Lord British'],
  lucy:[37,454,916,1366,0,16,917,1369,'Hey everyone. This here is the Avatar'],
  theatre:[27,468,809,1289,0,16,812,1288,'Raymundo hands you a script'],
  batlin:[26,482,824,1316,0,16,824,1320,'Fighting a tremble of hesitation you take']
}
const floor={
  stables:[0x3c,1072,2199,0,0,'christopherExamined'],
  alagner:[0x194,2234,1913,1,3,'alagnerExamined']
}
function base(x,y,objects,elapsed){
  const foot={x,y:0,z:y}
  const state={x,y,z:0,map:0,dungeon:0,inside:1,skipLift:5,ready:1,hp:30,maxHp:30,objects,
    hero:{id:1,npc:0,actor:1,human:1,shape:721,hp:30,x,y,z:0,frame:0}}
  return {state,objects,elapsed,dt:1/30,actor:null,people:new Map(),foot,hero:{model:{position:foot,visible:true}},
    intro:false,focus:false,flag:()=>false,cue:{},fixed:{...state,radius:48},dialogue:{active:false,lineId:0},
    autoWalk:false,travelActive:false}
}
function human(o){
  const seated=(o.frame&15)===10
  const position={x:o.x,y:o.z/2,z:o.y-(seated?.86:0)}
  return {o,model:{position,userData:{eyeHeight:seated?1.24:1.66},rotation:{y:0},visible:true}}
}
function exchange(id,t=0){
  const [npc,shape,x,y,z,frame,hx,hy,line]=talk[id]
  const o={id:100+npc,npc,shape,x,y,z,actor:1,human:1,hp:30,frame,party:0,h:3,w:1,d:1}
  const ctx=base(hx,hy,id==='throne'?[o,chair]:[o],.5+t)
  if(id==='batlin')o.schedule=28
  ctx.actor=o
  ctx.state.locked=1
  ctx.focus=true
  ctx.dialogue={active:true,face:npc,line,lineId:20,choosing:false}
  ctx.people.set(o.id,human(o))
  if(id==='throne')ctx.people.get(o.id).seat=chair
  return ctx
}
function scene(id,t=0,seen=true){
  const [bit,x,y,z,frame]=floor[id]
  const b={id:64,shape:867,x,y,z,frame,w:5,d:5,h:0,body:1}
  if(!seen&&id==='alagner')b.z=6
  const c=base(x-2,y+2,[b],.5+t)
  c.flag=n=>n===bit&&seen
  if(id==='stables')c.objects.push({id:75,x:1066,y:2182,z:0,shape:414,frame:26,body:1})
  return c
}
function dialogueCase(id){
  const before=exchange(id,-.5),invalid=exchange(id,1)
  before.dialogue.active=false
  before.state.locked=0
  before.focus=false
  if(id==='throne')invalid.actor.frame=16
  else invalid.actor.hp=0
  return {before:[before],trigger:exchange(id),live:t=>exchange(id,t),invalid}
}
function reunion(t=0){
  const ghost={actor:1,human:1,hp:20,frame:16,party:0,h:4,w:1,d:1,y:1582,z:0}
  const trent={...ghost,id:991,npc:142,shape:317,name:'Trent',x:230,acceptedRing:true}
  const rowena={...ghost,id:992,npc:144,shape:299,name:'Rowena',x:231}
  const c=base(230,1585,[trent,rowena],.5+t)
  for(const o of c.objects)c.people.set(o.id,human(o))
  const later=t>=1.5
  Object.assign(c.state,{locked:1,dialog:1,reunited:false})
  c.flag=n=>n===0x1a5||n===0x1a8
  c.actor=later?rowena:trent
  c.focus=true
  const face=c.actor.npc,lineId=later?21:20
  const line=later?'Then the two slowly turn to face you.':'The starcrossed lovers rush into each other’s ghostly embrace.'
  c.dialogue={active:true,face,line,lineId,choosing:false}
  c.statement={face,lineId,text:line}
  return c
}
function reunionCase(){
  const before=base(230,1585,[],0),invalid=reunion(1)
  invalid.objects[1].asleep=true
  return {before:[before],trigger:reunion(),live:reunion,invalid}
}
function floorCase(id){
  const invalid=scene(id,1)
  invalid.objects[0].z=6
  return {before:[scene(id,-.5,false)],trigger:scene(id),live:t=>scene(id,t),invalid}
}
export function awayFromThrone(){
  const c=exchange('throne')
  Object.assign(c.state,{x:967,y:1180})
  Object.assign(c.state.hero,{x:967,y:1180})
  Object.assign(c.foot,{x:967,z:1180})
  Object.assign(c.actor,{x:967,y:1178,z:0,frame:16})
  c.people.set(c.actor.id,human(c.actor))
  c.objects.pop()
  return c
}
export const cases={
  throne:()=>dialogueCase('throne'),lucy:()=>dialogueCase('lucy'),
  theatre:()=>dialogueCase('theatre'),batlin:()=>dialogueCase('batlin'),
  reunion:reunionCase,
  stables:()=>floorCase('stables'),alagner:()=>floorCase('alagner')
}
export {chair,talk,floor,scene,human}
