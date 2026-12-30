const {sin,cos,atan2,hypot,min,max,PI}=Math
const coupleFace=n=>n===142||n===144
const holding=/holds on tightly|staring into one another|released their embrace/i

// 08d7 and 08ef can both initiate the reunion. Use the current statement
// when the first page breaks before the embrace. Later greetings describe
// the same pose but must never replay the entrance.
export function reunionCue(d,statement){
  if(!d?.active||d.bark||d.choosing||!coupleFace(d.face)||!d.line)return false
  const page=d.line.trim()
  const same=d.lineId!=null&&statement?.face===d.face&&statement.lineId===d.lineId
  const line=same&&statement.text?.includes(page)?statement.text:page
  return !!page&&/\bghostly embrace\b/i.test(line)
}

function couple(s){
  if(s.map||s.dungeon||s.ship||s.vision||s.combat)return
  const trent=s.objects.find(o=>o.actor&&o.npc===142&&o.shape===317)
  const rowena=s.objects.find(o=>o.actor&&o.npc===144&&o.shape===299)
  // The script leaves Rowena on her last escort tile. A completed save
  // can put her across the smithy or on the two-lift cage. Check that
  // both are here instead of assuming they were saved side by side.
  if(!trent||!rowena||Math.abs(rowena.z-trent.z)>2)return
  for(const o of [trent,rowena]){
    if(o.x<207||o.x>250||o.y<1560||o.y>1607||o.z>=s.skipLift)return
    if(!(o.hp>0)||o.hostile||o.asleep||o.downed||o.paralyzed||o.remains||(o.frame&15)===13)return
  }
  return {trent,rowena}
}

function ease(t){
  const u=max(0,min(t,1))
  return u*u*(3-2*u)
}

// The pose belongs to the actors. Neither a camera cut, F8, nor a switch
// of speaker should release it. Only bridge the pre-flag wait for this pair.
export function stageReunion(previous,s,d,statement,speaker,focus,dt,reduced){
  const opening=reunionCue(d,statement)
  // A fast click or a late survey may first reveal the couple mid-line.
  // Restore the hold there without starting the camera or the approach.
  const later=d.active&&!d.bark&&coupleFace(d.face)&&
    (holding.test(d.line)||/replacing Rowena['’]s ring|the two slowly turn/i.test(d.line))
  if(!s.reunited&&!opening&&!later&&!previous)return
  const actors=couple(s)
  if(!actors)return
  const {trent,rowena}=actors
  const same=previous?.trent.id===trent.id&&previous.rowena.id===rowena.id
  const speaking=speaker===trent||speaker===rowena
  const waiting=same&&previous.entering&&(d.active||focus||s.locked)
  if(!s.reunited&&!(speaking&&(opening||later||waiting)))return
  const framed=!!(focus&&speaking)
  const entering=!s.reunited
  const age=reduced?Infinity:same?previous.age+dt:entering&&opening?0:Infinity
  // Freeze the line between them in the world while the player walks
  // around. Pick the player's side on the cut into a new conversation.
  const yaw=same&&(!framed||previous.framed)?previous.yaw:atan2(s.x-trent.x,s.y-trent.y)
  const close=ease(age/.95)
  const squeeze=ease((age-.72)/.8)*(1-ease((age-2.34)/.85))
  const together=!framed||age<3.15||holding.test(d.line)
  const look=together?0:1
  const address=same&&!reduced?previous.address+(look-previous.address)*(1-Math.exp(-dt*4)):look
  const range=min(2.2,max(1.25,hypot(s.x-trent.x,s.y-trent.y)))
  return {trent,rowena,x:trent.x,y:trent.z*.5,z:trent.y,yaw,range,framed,entering,age,close,address,squeeze}
}

function visiblePair(c){
  const pair=couple(c.state)
  if(!pair||!c.focus)return
  for(const o of [pair.trent,pair.rowena]){
    const entry=c.people?.get(o.id)
    if(entry?.o?.npc!==o.npc||!entry.model?.visible||entry.sleeping)return
  }
  if(c.actor?.id!==pair.trent.id&&c.actor?.id!==pair.rowena.id)return
  return pair
}

export function startReunion(c){
  if(c.state.reunited)return null
  const pair=visiblePair(c)
  if(pair)return {id:'reunion',duration:5.4,allowDialogue:true,allowLocked:true,
    trent:pair.trent.id,rowena:pair.rowena.id}
  return null
}

export function reunionCamera(c,event,t){
  const {state:s,dialogue:d}=c
  if(d?.bark)return null
  if(d?.choosing||!d?.active&&!s.locked||d?.active&&!coupleFace(d.face))return {finished:true}
  const pair=visiblePair(c)
  if(!pair||pair.trent.id!==event.trent||pair.rowena.id!==event.rowena)return null
  // Start wide enough for both outstretched arms, follow the hands in,
  // then rise to their eyes and settle on the regular conversation axis.
  const {x,y,z}=pair.trent
  const approach=ease(t/2.8),turn=ease((t-2.8)/2.6)
  const angle=(c.reunion?.yaw??atan2(s.x-x,s.y-y))+.36*Math.sin(PI*t/event.duration)
  const distance=2.86-.98*approach+((c.reunion?.range??2.2)-1.88)*turn
  const height=z*.5
  const span=max(.97-.43*approach+.14*turn,(1.17-.45*approach+.08*turn)/(c.aspect||1.6))
  return {eye:[x+sin(angle)*distance,height+1.49+.31*approach-.08*turn,y+cos(angle)*distance],
    target:[x,height+1.31+.35*approach-.10*turn,y],
    fov:min(92,360/PI*Math.atan2(span,distance)),close:true}
}
