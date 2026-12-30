// The live game supplies the original usecode, actors, speech and animations.
// No scene data, NPCs, flags or poses are modified by these camera paths.
import {createCinematicHistory} from './cinematic-history.js'
import {reunionCue,startReunion,reunionCamera} from './reunion.js'
const {hypot,abs,sin,cos,atan2,min}=Math
const lerp=(a,b,u)=>a+(b-a)*u
const ease=u=>u<=0?0:u>=1?1:u*u*(3-2*u)
const near=(o,x,y,r)=>o&&hypot(o.x-x,o.y-y)<=r
const mainland=s=>s&&s.map===0&&!s.dungeon&&!s.vision&&!s.ship&&!s.wizardEye&&!s.dead&&s.hp>0
const awake=o=>o?.actor&&o.human&&o.hp>0&&!o.asleep&&!o.downed&&!o.remains&&(o.frame&15)!==13
const norm=s=>(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()

// Only distinctive passages of 0417, 0425, 08d1 and 041a count. In
// particular, a costume purchase, an invitation and an ordinary greeting
// from a patrolling NPC all leave the camera alone.
const roles={
  throne:{npc:23,shapes:[466],x:935,y:1137,r:1,duration:7},
  lucy:{npc:37,shapes:[454],x:915,y:1367,r:11,duration:6.9},
  theatre:{npc:27,shapes:[468],x:811,y:1288,r:12,duration:7.7},
  batlin:{npc:26,shapes:[482,403],x:823,y:1315,r:11,duration:8}
}
// Only the first audience, introduction and induction are unique.
// Raymundo may offer a new performance beginning with another handoff.
const once={
  throne:flag=>flag(0x98)||flag(0x1e)||flag(0x30c)&&!flag(0x30d),
  lucy:flag=>flag(0xa6)||flag(0x83)||flag(0x84),
  batlin:flag=>flag(0x91)||flag(0x06)
}
function passage(d,statement){
  if(!d?.active||d.bark)return null
  if(reunionCue(d,statement))return 'reunion'
  const page=norm(d.line)
  if(!page)return null
  // The full line comes from the live script before pagination. A recording
  // can still be playing the previous line when a different page appears.
  const same=statement&&statement.face===d.face&&statement.lineId===d.lineId
  const full=same?norm(statement.text):''
  const text=full.includes(page)?full:page
  switch(d.face){
    case 23:
      if(/\byou see your old friend lord british\b|\bwelcome my friend he says embracing you\b|\btell me what brings thee to britannia\b/.test(text))return 'throne'
      break
    case 37:
      if(/\bhey everyone this here is the avatar\b|\beveryone in the blue boar laughs\b/.test(text))return 'lucy'
      break
    case 27:
      // 08d1 starts with the script handoff. The offer to audition and
      // the question about a missing costume are both earlier in 041b.
      if(/\braymundo hands you a script\b/.test(text))return 'theatre'
      if(/\bwith the staff in hand you try the lines\b/.test(text))return 'reading'
      break
    case 26:
      // Batlin gives the medallion and sets 0x91 AFTER the proclamation.
      if(/\bfighting a tremble of hesitation you take\b|\bmay the news spread far and wide that our newest member\b|\bthe other fellowship members cheer with pleasure\b/.test(text))return 'batlin'
  }
  return null
}

const discoveries={
  // 06a4 records entry. The renderer centres the 5 x 5 picture two
  // squares northwest of its south-east usecode hotspot.
  stables:{bit:0x3c,x:1072,y:2199,z:0,frame:0,duration:8.8},
  // 06c1 moves the workshop scene from lift 6 to the floor before
  // setting 0x194. The old picture high above the room is never valid.
  alagner:{bit:0x194,x:2234,y:1913,z:1,frame:3,duration:6.6}
}
function victim(objects,site){
  return objects?.find(o=>!o.actor&&o.shape===867&&o.frame===site.frame&&o.x===site.x&&o.y===site.y&&o.z===site.z)
}
function local(s,site){
  return mainland(s)&&s.z===0&&near(s,site.x-2,site.y-2,12)&&(!s.skipLift||s.skipLift>site.z)
}
export function needsSurvey(state,objects,flag){
  // Poll only a stale snapshot after a real usecode event. Regular
  // rendering refreshes the stables when entering through the front door.
  for(const site of Object.values(discoveries))
    if(local(state,site)&&flag?.(site.bit)&&!victim(objects,site))return true
  return false
}
function actorFor(c,id,who){
  const role=roles[id],speaker=c.actor
  if(!speaker||speaker.npc!==role.npc||!awake(speaker))return null
  // Never substitute a stale portrait or the fixed survey's copy for a
  // speaker missing from the current engine tick.
  const o=c.state.objects?.find(a=>a.id===speaker.id&&a.npc===role.npc)
  if(!awake(o)||o.shape!==speaker.shape||!role.shapes.includes(o.shape)||
      (who!=null&&o.id!==who)||!near(o,role.x,role.y,role.r)||
      !near(c.state,o.x,o.y,12.99)||!near(c.state,role.x,role.y,id==='throne'?13:15)||abs(o.z-c.state.z)>1||o.z>=c.state.skipLift)return null
  const entry=c.people?.get(o.id)
  if(!entry?.model?.position||entry.model.visible===false||entry.o?.npc!==o.npc||entry.o.id!==o.id||entry.walking||entry.sleeping)return null
  if(id==='theatre'&&(!c.state.hero||c.state.hero.asleep||!near(c.state,o.x,o.y,11)))return null
  if(id==='throne'){
    // Same relation as people-gait.findSeat. The seated sprite is one
    // square SOUTH of its chair. The neighbouring seat is shape 897.
    const chair=c.objects?.find(q=>q.shape===292&&q.frame===18&&q.x===935&&q.y===1136&&q.z===1)
    if(!chair||(o.frame&15)!==10||o.x!==chair.x||o.y!==chair.y+1||o.z!==chair.z)return null
    if(!entry.seat||entry.seat.id!==chair.id)return null
  }
  return entry
}
function head(entry){
  const model=entry.model,p=model.position
  return [p.x,p.y+(model.userData?.eyeHeight??((entry.o.frame&15)===10?1.28:1.66)),p.z]
}
function player(c){
  return [c.foot.x,c.foot.y+(c.hero?.model?.userData?.eyeHeight??1.66),c.foot.z]
}
function angle(a,b){
  return atan2(b[0]-a[0],b[2]-a[2])
}
function arc(p,theta,rise,radius,below,fov,subject){
  const [x,y,z]=p
  return {eye:[x+sin(theta)*radius,y+rise,z+cos(theta)*radius],
    target:[x,y-below,z],fov,...(subject==null?{}:{subject})}
}
// Use only people already participating in the scene. No substitute cast
// if the tavern is empty or the congregation has already left.
function observer(c,entry,id){
  let nearest,score=Infinity
  for(const item of c.people.values()){
    const o=item.o
    if(!awake(o)||o.id===entry.o.id||o.npc===0||o.z!==entry.o.z||
       !item.model?.position||item.model.visible===false||item.walking||item.sleeping)continue
    if(id==='batlin'&&(o.party||o.y<=entry.o.y||!near(o,823,1320,8)))continue
    if(id==='lucy'&&!near(o,915,1367,9))continue
    const d=hypot(o.x-entry.o.x,o.y-entry.o.y)
    if(d>1&&d<9&&d<score){nearest=o.id;score=d}
  }
  return nearest
}
function portrait(c,e,t,entry){
  const p=head(entry),u=ease(t/e.duration),who=e.who
  const theta=e.facing
  if(e.id==='throne'){
    // The dais faces south even if a script turns the seated sprite.
    const side=c.foot.x<935?1:-1
    if(t<2.85){
      const f=ease(t/2.85)
      return arc(p,side*lerp(.33,.23,f),lerp(.99,.47,f),lerp(5.85,4.43,f),.34,lerp(40,35,f),who)
    }
    const f=ease((t-2.85)/(e.duration-2.85))
    return arc(p,side*lerp(-.21,-.07,f),lerp(.16,.07,f),lerp(2.61,2.07,f),.16,lerp(29,26,f),who)
  }
  if(e.id==='theatre'){
    // 08d1 narrates the performance. Never teleport anyone to a mark.
    const hero=player(c),distance=hypot(p[0]-hero[0],p[2]-hero[2])
    if(distance<.8||distance>11||!c.state.hero||c.state.hero.asleep)return null
    const f=ease(t/4.7)
    return arc(hero,angle(hero,p)+lerp(.43,.21,f),lerp(.21,.08,f),
      min(distance+.52,lerp(3.62,2.18,f)),lerp(.42,.19,f),lerp(39,32,f))
  }
  const pub=e.id==='lucy'
  const crowd=e.listener==null?null:c.people.get(e.listener)
  const react=pub?/everyone in the blue boar laughs/.test(norm(c.dialogue.line)):
    /other fellowship members cheer/.test(norm(c.dialogue.line))
  if(react&&awake(crowd?.o)&&crowd.model?.position&&crowd.model.visible!==false&&!crowd.walking&&!crowd.sleeping&&
    crowd.o.z===entry.o.z&&near(crowd.o,entry.o.x,entry.o.y,9)){
    const q=head(crowd)
    return arc(q,angle(q,p)+.38-.17*u,.17,2.49-.24*u,.21,36,crowd.o.id)
  }
  if(pub)return arc(p,theta-.21+.41*u,.13+.11*u,1.95+.87*u,.19+.1*u,30+8*u,who)
  // The goblet, declaration and cheers are one event, never a generic
  // conversation with Batlin at the desk or the double at the Black Gate.
  return arc(p,theta+.39-.55*u,.61-.52*u,4.02-1.64*u,.42-.22*u,39-10*u,who)
}
function discovery(c,e,t,site){
  if(!local(c.state,site)||!c.flag?.(site.bit))return null
  const body=victim(c.objects,site)
  if(!body||body.id!==e.who||c.dialogue?.active)return null
  const stable=e.id==='stables',rear=stable&&c.objects.find(o=>o.shape===414&&o.frame===26&&o.x===1066&&o.y===2182&&o.z===0)
  const end=rear?5.8:e.duration
  if(rear&&t>=end){
    const u=ease((t-end)/(e.duration-end)),x=rear.x-1,y=rear.y-.8
    return {subject:rear.id,eye:[x+1.16-.61*u,1.37+.3*u,y+5.2-1.75*u],target:[x,1.06,y],fov:40-3*u}
  }
  const u=.3*t/end+.7*ease(t/end),x=body.x-2,z=body.y-2
  const sign=e.side
  return {subject:body.id,eye:[x+sign*lerp(1.42,.41,u),1.38+.84*u,z+lerp(stable?6.86:5.18,2.86,u)],
    target:[x+sign*.36*(1-u),lerp(1.08,.12,ease(u/.83)),z-.37+.49*u],fov:48-4*u}
}

export function stories(history=createCinematicHistory(),talks=[]){
  // Restore older saves too. The game's journal already records
  // the speaker and words even when the camera could not take the shot.
  for(const talk of talks??[])for(const line of talk.lines??[]){
    if(line.reply||![23,37,26].includes(line.face)||typeof line.text!=='string')continue
    const id=passage({active:true,face:line.face,line:line.text})
    if(once[id])history.firstOccurrence(id)
  }
  let previous=null,pending=null
  function observe(c){
    const {state:s,dialogue:d}=c,prior=previous
    const id=passage(d,c.statement)
    const now=previous={id,lineId:d?.lineId,elapsed:c.elapsed}
    // Observe the story even away from the room, while blocked or when
    // the speaker is missing. Only this occurrence may start its camera.
    const fresh=!!id&&prior&&id!==prior.id&&(!prior.id||d.lineId!==prior.lineId)
    let eligible=fresh&&!!roles[id]
    if(once[id]){
      const first=history.firstOccurrence(id)
      eligible=eligible&&first&&typeof c.flag==='function'&&!once[id](c.flag)
    }
    for(const [key,site] of Object.entries(discoveries)){
      now[key]=!!c.flag?.(site.bit)
      // Looking through an already discovered scene is ordinary gameplay.
      if(prior&&!prior[key]&&now[key]&&local(s,site))pending={key,remaining:1.5}
    }
    if(!prior||!mainland(s)||s.combat||c.intro||s.recovery||c.blocked||d?.lookAround){
      pending=null
      return null
    }
    if(pending){
      const site=discoveries[pending.key],key=pending.key
      // A capped animation delta can hide a long gap while the scene loads.
      const gap=now.elapsed-prior.elapsed
      pending.remaining-=Math.max(0,c.dt??0,Number.isFinite(gap)?gap:0)
      if(!now[key]||!local(s,site)||pending.remaining<0||d?.active)pending=null
      else{
        const body=victim(c.objects,site)
        if(body&&!s.locked&&!c.travelActive&&!c.autoWalk){
          pending=null
          return {id:key,duration:site.duration,who:body.id,side:c.foot.x<site.x-2?1:-1}
        }
      }
    }
    if(fresh&&id==='reunion')return startReunion(c)
    if(!eligible||d.choosing)return null
    const entry=actorFor(c,id)
    if(!entry)return null
    const e={id,duration:roles[id].duration,who:entry.o.id,allowDialogue:true,allowLocked:true}
    e.facing=(entry.o.frame&15)===10?entry.model.rotation?.y??0:angle(head(entry),player(c))
    if(id==='lucy'||id==='batlin')e.listener=observer(c,entry,id)
    return e
  }
  function shot(c,e,t){
    const s=c.state,d=c.dialogue
    if(!mainland(s)||s.combat||s.recovery||c.intro||d?.lookAround||!Number.isFinite(t)||t<0)return null
    if(discoveries[e.id])return discovery(c,e,t,discoveries[e.id])
    if(e.id==='reunion')return reunionCamera(c,e,t)
    if(!roles[e.id])return null
    const entry=actorFor(c,e.id,e.who)
    if(!entry)return null
    const current=passage(d,c.statement)
    if(!d?.active||d.choosing||current!==e.id&&!(current==='reading'&&e.id==='theatre'))return t>0?{finished:true}:null
    return portrait(c,e,t,entry)
  }
  return {observe,shot}
}
