const context=(x,y,elapsed,objects=[],props={})=>{
  const state={ready:1,x,y,z:0,map:0,inside:0,dungeon:0,hp:30,maxHp:30,hero:{npc:0,id:1,hp:30,shape:721},objects,...props}
  const foot={x,y:0,z:y}
  return {state,objects,elapsed,dt:1/30,foot,flag:()=>false,actor:null,people:new Map(),dialogue:{active:false},
    cue:{},intro:0,focus:0,hero:{model:{position:foot,visible:true}},fixed:{...state,radius:48},autoWalk:false,travelActive:false}
}
function gate(z,elapsed,permission=true,y=2097){
  const ctx=context(1016,y+(y===2097?6:-6),elapsed,[{id:27,x:1017,y,z,shape:272,w:4,d:1,h:5,solid:1}])
  ctx.flag=n=>n===0x57&&permission
  return ctx
}
function answer(z,elapsed,permission,y=2097,npc=y===2097?257:258){
  const c=gate(z,elapsed,permission,y)
  const guard={id:918,npc,shape:806,x:1014,y:y+(y===2097?5:-5),z:0,hp:24,actor:1}
  c.actor=guard
  c.dialogue={active:true,face:259,targetId:guard.id}
  c.state.dialog=1
  c.objects.push(guard)
  return c
}
function bridge(shape,frame,elapsed){
  const objects=[{shape:950,id:90,quality:4,x:933,y:1234,z:0,w:2,d:3,h:2}]
  for(const x of [935,939])objects.push({shape,frame,quality:4,id:x+shape,x,y:shape===515?1236:1243,z:0,w:4,d:shape===515?1:8,h:shape===515?7:1,solid:1})
  return context(934,1233,elapsed,objects,{locked:1})
}
function boat(carpet,elapsed,z,tile=0,descending=false){
  const dx=carpet?tile:0,dy=carpet?0:-tile
  const ship={id:34,carpet:+carpet,sail:35,dir:carpet?1:0,x:1020+dx,y:830+dy,z,
    w:carpet?12:6,d:carpet?6:22,descending,captain:{npc:0,id:1,hp:30,shape:721}}
  const boarding=carpet&&(z<10||descending)
  const ctx=context(1018+dx,823+dy,elapsed,[],{ship,hero:null,boarding,locked:boarding,moving:tile>0})
  ctx.hull={x:ship.x-(ship.w-1)*.5,y:z*.5,z:ship.y-(ship.d-1)*.5,bearing:ship.dir*Math.PI/2,wake:tile?.4:0}
  return ctx
}
const street=new Uint16Array(97*97).fill(4)
for(let i=0;i<97;i++)for(let j=46;j<=50;j++)street[i+97*j]=24
function walk(i){
  const ctx=context(1350+i,1600,i*.5,[],{moving:true})
  ctx.autoWalk=true
  ctx.fixed={...ctx.fixed,x:1362,y:1600,cells:street}
  return ctx
}
export const cases={
  gate:()=>({before:[answer(0,0,false),answer(0,.25,true)],trigger:gate(1,.45),
    live:t=>gate(Math.min(4,1+Math.floor(7*t)),t+.45),invalid:gate(0,3)}),
  bridge:()=>({before:[bridge(515,0,0)],trigger:bridge(515,1,.3),
    live:t=>bridge(870,+(t<.38),.3+t),invalid:bridge(515,0,4)}),
  ship:()=>({before:[context(1018,823,0),boat(false,.5,0)],trigger:boat(false,.75,0,1),
    live:t=>boat(false,.75+t,0,1+Math.floor(4*t)),invalid:context(1018,823,10)}),
  carpet:()=>({before:[context(1018,823,0),boat(true,.5,0)],trigger:boat(true,1,1),
    live:t=>boat(true,1+t,Math.min(10,1+Math.floor(t*4))),invalid:boat(true,7,9,0,true)}),
  travel:()=>({before:Array.from({length:8},(_,i)=>walk(i)),trigger:walk(8),
    live:t=>walk(8+Math.floor(t*2)),invalid:{...walk(12),autoWalk:false}})
}
export {gate,answer,bridge,boat,context,walk}
