function context(x,y,elapsed,objects,flags=[],options={}) {
  const foot={x,y:0,z:y}
  const state={ready:1,map:0,x,y,z:0,dungeon:1,inside:1,radius:52,hp:30,maxHp:30,
    hero:{id:1,npc:0,shape:721,hp:30},objects,...options}
  return {state,objects,flag:id=>flags.includes(id),cue:{},foot,elapsed,dt:1/30,
    fixed:{...state},dialogue:{active:false},actor:null,people:new Map(),hero:{model:{position:foot,visible:true}},
    autoWalk:false,travelActive:false,intro:0,focus:0}
}
const object=(shape,frame,x,y,z,id,w=1,d=1,h=1)=>({shape,frame,x,y,z,id,w,d,h,actor:0})
function well(cue,done,frame,t) {
  const ctx=context(168,1367,t,[object(748,frame,169,1365,0,31,5,5,2)],done?[419]:[],{dungeon:0})
  ctx.cue.well=cue
  return ctx
}
export function smithy(frame,t,talking=false) {
  const cage={...object(747,frame,226,1582,0,1392,2,6,2),solid:1,movable:1,name:'Soul Cage'}
  const o={...object(317,35,228,1580,0,991,1,1,4),npc:142,actor:1,human:1,party:0,solid:1,
    hp:20,maxHp:20,name:'Trent',acceptedRing:true,schedule:talking?15:29,facing:6}
  const c=context(229,1582,t,[cage,o],[0x1a8,0x1cf],{inside:0,dungeon:0,locked:+talking,dialog:+talking})
  c.people.set(o.id,{o,model:{visible:true,userData:{finishCage(){}}}})
  if(talking){
    c.actor=o
    c.dialogue={active:true,face:142,line:'There. It is done.',lineId:14,portraitFrame:1}
  }
  return c
}
// Exercise the dialogue and the separate release cue independently.
export function forsytheFrame(phase,t) {
  if(phase==='release')return well(1,true,0,t)
  const pages={
    before:[3,'Before the farewell'],
    reflect:[4,'Well then, this is it. More text.'],
    farewell:[5,'Well, at least in death'],
    vault:[6,'The souls of the well rush out']
  }
  const [lineId,line]=pages[phase]
  const o={...object(317,16,164,1365,0,147,1,1,3),npc:147,actor:1,human:1,hp:25,maxHp:25,
    party:1,name:'Forsythe',outfit:{},facing:4}
  const c=context(168,1367,t,[object(748,1,169,1365,0,31,5,5,2),o],
    [0x1bb,0x1a2],{dungeon:0,dialog:1,locked:1})
  c.cue.well=0
  c.people.set(o.id,{o,model:{position:{x:164,y:0,z:1365},rotation:{y:.25},visible:true}})
  c.actor=o
  c.dialogue={active:true,face:147,line,lineId}
  c.statement={face:147,lineId,text:line}
  return c
}
const machines={
  tetra:[3,244,2743,879,885,2,2664,831],
  sphere:[4,236,535,1119,1120,0,600,1255],
  cube:[5,240,1767,2781,2784,1,1855,2815]
}
function machine(id) {
  const [flag,shape,x,anchor,drop,frame,insideX,insideY]=machines[id]
  const before=context(insideX,insideY+1,0,[object(968,frame,insideX,insideY,0,24)])
  function live(t) {
    // 0803/05/07 wait eight 200 ms ticks, then 0806 advances all quarters.
    const stage=[1,4,7,10,13,14,15].filter(tick=>t>=(8+tick)/5).length
    const size=shape===240?6:8
    return context(x,drop+2,.48+t,[
      object(shape,stage,x,anchor,0,71,size,size,5),
      object(981,frame,x,drop,0,24)
    ],[flag])
  }
  return {before:[before],trigger:live(0),live,invalid:before}
}
function hall(frame,rows,t) {
  const objects=[object(788,frame,2577,2776,1,9)]
  for(const x of [2615,2619])objects.push(object(rows?876:935,rows?rows-1:0,x,2776,0,x,4,1,rows?5:0))
  return context(2580,2776,t,objects)
}
const sockets=[[2600,2588],[2593,2600],[2607,2600]]
function gate(mask,blocked,t,last=1) {
  const objects=[object(305,0,2601,2594,1,82,5,1,7)]
  if(blocked)objects.push(object(168,1,2606,2597,1,92,2,2,5))
  for(const [i,[x,y]] of sockets.entries()) {
    objects.push(object(577,i,x,y,1,60+i,1,1,2))
    if(mask&(1<<i))objects.push(object(981,i,x,y,3,70+i))
  }
  const [x,y]=sockets[last]
  return context(x,y+2,t,objects,[],{dungeon:0})
}

export const cases={
  soulcage:()=>({
    before:[smithy(2,3.7)],trigger:smithy(1,3.84),live:t=>smithy(1,3.84+t,t>=.2),invalid:smithy(0,5)
  }),
  well:()=>({
    before:[well(4,false,1,0),well(4,true,1,.35)],
    trigger:well(5,true,1,.46),live:t=>well(5,true,Number(t<.16),.46+t),invalid:well(5,false,1,6)
  }),
  tetra:()=>machine('tetra'),sphere:()=>machine('sphere'),cube:()=>machine('cube'),
  lever:()=>({
    before:[hall(2,5,0),hall(3,5,.23)],trigger:hall(3,4,.37),
    live:t=>hall(3,Math.max(0,4-Math.floor(t*6)),.37+t),invalid:hall(2,5,4)
  }),
  blackgate:()=>({
    before:[gate(5,true,0),gate(7,true,.18)],trigger:gate(7,false,.42),
    live:t=>gate(7,false,.42+t),invalid:gate(7,true,5)
  })
}
export {machine,machines,hall,gate,well,object}
