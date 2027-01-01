import {gateHeight} from '../black-gate-size.js'
import {liveBurst} from './cube-burst.js'
import {wellPerformance} from './forsythe.js'
import {finalBlow} from './soul-cage.js'

// Read-only camera directions for the late-game events. Coordinates in
// the survey use (x, y, lift). A camera tuple is [x, height, y] in world units.
const generators = [
  // 0803, 0805 and 0807 put the transformed prize on the floor, then
  // return the Avatar two tiles south of it. The shell changes later (0806).
  {id:'tetra', flag:3, shell:244, x:2743, y:879, prism:2, drop:885,
    wide:[2739.59,2.47,889.71], drift:[2744.89,3.79,891.57], aim:[2743.5,5.38,875], fov:55},
  {id:'sphere', flag:4, shell:236, x:535, y:1119, prism:0, drop:1120,
    wide:[534.42,1.96,1124.89], drift:[536.2,2.5,1125.55], aim:[535.5,3.45,1116.5], fov:66},
  {id:'cube', flag:5, shell:240, x:1767, y:2781, prism:1, drop:2784,
    wide:[1772.89,3.93,2794], drift:[1769.45,2.12,2795.1], aim:[1767.5,5.51,2778.5], fov:64}
]
const sockets = [[2600,2588],[2593,2600],[2607,2600]]
const near = (s,x,y,d) => Math.max(Math.abs(s.x-x),Math.abs(s.y-y))<=d
const here = (o,x,y,z) => !o.actor && o.x===x && o.y===y && o.z===z
const inWorld = s => s?.map===0 && !s.ship && !s.vision && !s.wizardEye && !s.recovery && !s.dead
const atWell = s => !s.dungeon && s.z===0 && near(s,169,1365,10)
const atSmithy = s => !s.dungeon && s.z<=2 && near(s,226,1580,13)
const findCage = objects => objects.find(o=>o.shape===747 && here(o,226,1582,0))
const forging = flag => flag(0x1cf) && flag(0x1a8)
const atLever = s => s.z<=1 && near(s,2577,2776,6)
const atGate = s => s.z<=2 && s.x>=2584 && s.x<=2615 && s.y>=2580 && s.y<=2611
const atGenerator = (s,d) => s.z<=1 && near(s,d.x,d.drop,10)
const findWell = objects => objects.find(o=>o.shape===748 && (o.frame===0 || o.frame===1) && here(o,169,1365,0))
const inChamber = o => o.x>=2584 && o.x<2616 && o.y>=2580 && o.y<2624
// 0303 checks for Batlin and the remaining field independently. A final
// prism can be seated while the confrontation is still in progress.
const isField = o => o.shape===168 && (inChamber(o) || near(o,2601,2594,12))
function defended(state,objects) {
  const guard=o=>o.actor && (o.shape===403 || inChamber(o) && (
    o.npc===26 || o.npc===301 || o.hostile && (o.npc===291 && o.shape===506 || (o.hp??1)>0 && near(o,state.x,state.y,5))))
  // Movement samples include actors between detailed scenery surveys.
  return objects.some(guard) || state.objects?.some(guard)
}
const canFrame = c => inWorld(c.state) && !c.state.combat && !c.intro &&
  !c.blocked && !c.dialogue?.choosing && !c.dialogue?.lookAround
const canWatch = c => canFrame(c) && !c.dialogue?.active
const maxDelay = 1.5
const findShell = (objects,d) => objects.find(o=>o.shape===d.shell && here(o,d.x,d.y,0))
const prize = (objects,d) => objects.find(o=>o.shape===981 && o.frame===d.prism && here(o,d.x,d.drop,0))
// 0806 sends a single seven-tick quake when it starts the shell scripts.
// Sound follows that cue even when combat or reduced motion blocks the shot.
export function generatorQuake(ticks,state,objects,flag) {
  if(ticks!==7 || !inWorld(state) || !objects)return false
  const d=generators.find(g=>atGenerator(state,g))
  return !!d && !!flag(d.flag) && findShell(objects,d)?.frame<7
}
const mix = (a,b,u) => a+(b-a)*u
const lerp = (a,b,u) => a.map((n,i)=>mix(n,b[i],u))
function ease(t,a,b) {
  const u=Math.max(0,Math.min(1,(t-a)/(b-a)))
  return u*u*(3-2*u)
}

function hall(objects) {
  const lever=objects.find(o=>o.shape===788 && here(o,2577,2776,1))
  if(!lever || (lever.frame!==2 && lever.frame!==3))return null
  const panels=[2615,2619].map(x=>objects.find(o=>here(o,x,2776,0) && (o.shape===876 || o.shape===935)))
  if(panels.some(o=>!o || o.shape===876 && !(o.frame>=0 && o.frame<=4)))return null
  // 0832 lowers five rows of metal, then exchanges the wall for a sill.
  // Copy the row counts so an in-place frame update also creates an edge.
  return {lever,panels,handle:lever.frame,rows:panels.map(o=>o.shape===935?0:o.frame+1)}
}

function gate(state,objects) {
  const portal=objects.find(o=>o.shape===305 && here(o,2601,2594,1))
  if(!portal || defended(state,objects))return null
  let mask=0
  const mounted=[]
  for(const [i,[x,y]] of sockets.entries()) {
    if(!objects.some(o=>o.shape===577 && o.frame===i && here(o,x,y,1)))return null
    mounted[i]=objects.find(o=>o.shape===981 && o.frame===i && here(o,x,y,3))
    if(mounted[i])mask|=1<<i
  }
  return {portal,mounted,mask,blocked:objects.some(isField) || !!state.objects?.some(isField)}
}

// The movement sample omits the well, the generators, the prism sockets
// and the remote shutters. Only request a new visual survey where needed.
export function needsSurvey(state,objects=[],flag) {
  if(!inWorld(state))return false
  if(atLever(state)) {
    const h=hall(objects)
    return !!h && (h.handle===2 || h.rows.some(rows=>rows>0))
  }
  if(atGate(state))return sockets.some(([x,y])=>near(state,x,y,6)) && objects.some(isField)
  if(atWell(state))return !!flag(0x1a3) && findWell(objects)?.frame===1
  if(atSmithy(state))return !!forging(flag) && findCage(objects)?.frame===2
  const d=generators.find(g=>atGenerator(state,g))
  if(!d || !flag(d.flag))return false
  const shell=findShell(objects,d)
  return !!shell && shell.frame<7
}

function view(eye,target,fov,object) {
  return {eye,target,fov,subject:object.id}
}

function wellView(bowl,t) {
  // Follow magic-effects.releaseSpirits for its 4.22 seconds, then settle
  // on the actual darkened pool. Stay inside the tower's low rafters.
  const rise=ease(t,0,2.32), rest=ease(t,2.28,4.25)
  return view([166.1+1.24*rise,1.43+.39*rise,1367.15+.21*rise],
    [167,1.02+.63*rise-1.02*rest,1363.12],46+7*rise,bowl)
}

// 0493:0068 is interactive. Speech can be muted, skipped or paginated,
// so follow the script text on screen, never the previous recording.
const normalize=text=>(text||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
function scriptLine({dialogue:d,statement},face) {
  if(!d?.active || d.face!==face || d.bark)return ''
  const page=normalize(d.line)
  if(!page)return ''
  const same=d.lineId!=null && statement?.lineId===d.lineId && statement.face===face
  const full=same?normalize(statement.text):''
  return full.includes(page)?full:page
}
function forsythePage(ctx) {
  const text=scriptLine(ctx,147)
  if(/^well then this is it\b/.test(text))return 'reflect'
  if(/^well at least in death\b/.test(text))return 'farewell'
  if(/^the souls of the well rush out\b/.test(text))return 'vault'
  return null
}

function smith(ctx) {
  const o=ctx.state.objects?.find(a=>a.actor && a.npc===142)
  if(!o || o.shape!==317 || o.party || o.z!==0 || o.z>=ctx.state.skipLift || !near(o,226,1580,10) ||
      !(o.hp>0) || o.hostile || o.asleep || o.downed || o.paralyzed ||
      (o.schedule!==29 && o.schedule!==15))return null
  if(ctx.dialogue?.active && (ctx.actor?.id!==o.id || !/^there it is done\b/.test(scriptLine(ctx,142))))return null
  const entry=ctx.people?.get(o.id)
  return entry?.o?.id===o.id && entry.o.npc===142 && !entry.sleeping && entry.model?.visible &&
    entry.model.userData?.finishCage ? entry : null
}

function forsythe(ctx,who) {
  // Read the live actor on each movement sample. The surveyed copy can
  // remain in a previous position or survive his departure from the party.
  const o=ctx.state.objects?.find(a=>a.actor && a.npc===147)
  if(!o || o.shape!==317 || !o.party || !(o.hp>0) || o.asleep || o.downed || o.paralyzed ||
    o.z!==0 || o.z>=ctx.state.skipLift || who!=null && o.id!==who ||
    ctx.dialogue?.active && (ctx.actor?.id!==o.id || ctx.actor.npc!==147))return null
  const entry=ctx.people?.get(o.id), p=entry?.model?.position
  if(!p || entry.o?.id!==o.id || entry.o.npc!==147 || entry.o.shape!==317 || entry.sleeping)return null
  const byRim=(x,y)=>{const r=Math.hypot(x-167,y-1363);return r>=2.45 && r<=5.4}
  return byRim(o.x,o.y) && byRim(p.x,p.z)?entry:null
}
const canSacrifice=(ctx,bowl)=>bowl?.frame===1 && ctx.flag(0x1bb) && ctx.flag(0x1a2) && !ctx.flag(0x1a3)
const releaseDuration=4.47
function changePhase(event,phase,t) {
  event.phase=phase
  event.since=t
  event.age=0
}
function performanceShot(ctx,e,t) {
  const {state:s,dialogue:d}=ctx
  if(!atWell(s) || d?.bark)return null
  const bowl=findWell(ctx.objects)
  if(!bowl || bowl.id!==e.bowl)return null
  const cue=ctx.cue?.well??0
  e.age=t-e.since
  // Only the renderer’s freeSouls cue starts the existing effects shot.
  // The final page can stay up indefinitely after the actor disappears.
  if(cue!==e.cue || e.phase==='release') {
    if(cue!==e.cue+1 || s.locked || d?.active || !ctx.flag(0x1a3))return null
    if(e.phase==='vault')changePhase(e,'release',t)
    if(e.phase!=='release')return null
    return e.age>=releaseDuration?{finished:true}:wellView(bowl,e.age)
  }
  if(d?.active) {
    const page=forsythePage(ctx)
    if(!page)return null
    if(page!==e.phase) {
      if(!(e.phase==='reflect' && page==='farewell' || e.phase==='farewell' && page==='vault'))return null
      changePhase(e,page,t)
    }
    e.gap=undefined
  }else{
    // Exult briefly drops input waits between pages. After the narration
    // 088b can remove the actor before the renderer releases the spirits.
    e.gap??=t
    if(t-e.gap>(e.phase==='vault'?maxDelay:.35))return null
    if(e.phase==='vault' && ctx.flag(0x1a3))return wellView(bowl,0)
    if(!s.locked && !s.dialog)return null
  }
  const entry=canSacrifice(ctx,bowl) && forsythe(ctx,e.who)
  return entry?wellPerformance(ctx,entry,e.phase,e.age):null
}

function shellView(ctx,d,shell,t,progress) {
  // The animation clock is owned by Exult. Hold the establishing view
  // until the current exterior mesh has actually started collapsing.
  const cube=d.id==='cube'
  const body=cube && ctx.cubeShell?.()
  // Reveal fragments only when the visible shell starts sinking.
  const stage=cube && ctx.cubeShell ? body?.userData?.cinematicFrame : shell.frame
  if(cube && (!Number.isInteger(stage) || stage<0 || stage>7 ||
      ctx.cubeShell && !body.visible ||
      t===0 && stage>=5 || t>=5.8 && stage!==7))return null
  if(stage>=(cube?5:6))progress.brokenAt??=t
  else if(progress.brokenAt!=null)return null
  const floor=prize(ctx.objects,d)
  // Start the Cube shot in motion during the eight ticks before the quake.
  const pan=cube?1-Math.max(0,1-t/4.5)**2:ease(t,0,4.5)
  // Wait for the large fragments to clear the lens before moving in.
  const lower=progress.brokenAt==null?0:cube?
    ease(t-progress.brokenAt,.26,2.5):ease(t,progress.brokenAt,progress.brokenAt+1.78)
  const landing=floor?[floor.x,.32,floor.y]:[d.x+.5,.51,d.y-1]
  // Leave the camera clear of the Avatar's return tile behind the prize.
  const end=[d.x+1.61,1.32,d.drop+2.19]
  const target=lerp(d.aim,landing,lower)
  // The sphere’s four native quadrants remain solid after the metal
  // collapses. Move the focal point to the near lip before tilting down.
  if(d.id==='sphere' && floor)target[2]=mix(d.aim[2],landing[2],ease(lower,0,.34))
  const lens=view(lerp(lerp(d.wide,d.drift,pan),end,lower),
    target,mix(d.fov,floor?39:51,lower),lower>.56 && floor || shell)
  if(cube && progress.brokenAt!=null)
    lens.pose=liveBurst(body,stage,t-progress.brokenAt)
  return lens
}

function hallView(h,t) {
  const pulled=ease(t,0,.52)
  if(t<.52)return view([2579.37-.49*pulled,1.29-.2*pulled,2776.91-.53*pulled],
    [2577.57,.87,2776],43,h.lever)
  const drift=ease(t,.52,3.15)
  return view([2614.52+1.09*drift,1.59+.26*drift,2783.9-1.04*drift],
    [2615.5,1.39-.41*drift,2775.97-1.15*drift],47-3*drift,h.panels[0])
}

function gateView(g,index,t) {
  // The last prism may be the northern sphere or either southern corner.
  // The middle of the approach is clear of the pillars and the dais lip.
  if(t<1.06 && index!=null) {
    const p=g.mounted[index], u=ease(t,0,1.06), side=index===1?-1:1
    return view([p.x+side*(.87-.55*u),2.36-.34*u,p.y+2.25+.16*u],
      [p.x,1.73,p.y],35,p)
  }
  const drift=ease(t,index==null?0:1.06,4.42)
  // Finish level with the actual centre of the opening in arch-black-gate.
  const centre=g.portal.z*.5+gateHeight/2
  return view([2600.97-1.97*drift,mix(3.34,centre,drift),2612.43-12.02*drift],
    [2599.71-.71*drift,mix(1.65,centre,drift),2595.4-1.4*drift],44-3*drift,g.portal)
}

export function rituals() {
  let lastCue, lastFlags, lastHall, lastGate, fitting, pending, leverAge, previousTime
  let lastReflect=false, performingCue, openCage
  const progress=new WeakMap()
  function observe(ctx) {
    const {state:s,objects=[],flag}=ctx
    const cue=ctx.cue?.well??0
    const flags=generators.map(d=>!!flag(d.flag))
    // dt is capped by the player. The world clock also catches a long
    // gap in observations (a menu, map change or suspended renderer).
    const now=Number.isFinite(ctx.elapsed)?ctx.elapsed:(previousTime??0)+(ctx.dt??0)
    const delta=Math.max(ctx.dt??0,now-(previousTime??now),0)
    const fresh=previousTime!=null && now>=previousTime && delta<=maxDelay
    previousTime=now
    const opening=forsythePage(ctx)==='reflect'
    const start=fresh && opening && !lastReflect
    lastReflect=opening
    // An interrupted performance must not reappear or earn credit on the
    // release cue. A missing actor at the start still allows release alone.
    const release=fresh && cue===lastCue+1 && performingCue!==lastCue
    const changed=fresh && generators.find((d,i)=>flags[i] && lastFlags?.[i]===false)
    lastCue=cue
    lastFlags=flags
    const available=canWatch(ctx)
    // 0617 sets both flags nearly four seconds before the cage closes.
    // The next tick can start Trent's line before the scenery survey.
    const cage=atSmithy(s) && inWorld(s) && findCage(objects)
    const previousCage=openCage
    openCage=cage?.frame===2 ? cage.id : null
    if(fresh && cage?.frame===1 && cage.id===previousCage && forging(flag) && canFrame(ctx)){
      const trent=smith(ctx)
      if(trent)return {id:'soulcage',duration:7.05,cage:cage.id,who:trent.o.id,allowDialogue:true}
    }
    const previousHall=fresh && lastHall, previousGate=fresh && lastGate
    lastHall=available && atLever(s)?hall(objects):null
    lastGate=available && atGate(s)?gate(s,objects):null
    if(!previousGate || !lastGate || lastGate.mask!==7)fitting=null
    if(!previousHall || !lastHall || lastHall.handle!==3)leverAge=undefined
    if(!fresh || !available) {
      pending=null
      if(start && canFrame(ctx) && atWell(s)) {
        const bowl=findWell(objects), entry=canSacrifice(ctx,bowl) && forsythe(ctx)
        if(entry)return {id:'well',performance:true,phase:'reflect',age:0,since:0,cue,
          who:entry.o.id,bowl:bowl.id,allowDialogue:true,allowLocked:true,duration:Infinity}
      }
      return null
    }
    // Flags are read every frame. The movement sample can still show the
    // enclosed prism for a few frames after Exult has returned the party.
    if(changed)pending={d:changed,age:0}
    if(pending) {
      const {d}=pending
      pending.age+=delta
      if(!flag(d.flag) || pending.age>maxDelay)pending=null
      else if(atGenerator(s,d) && findShell(objects,d) && prize(objects,d) &&
          (d.id!=='cube' || !ctx.cubeShell || ctx.cubeShell()?.visible)) {
        pending=null
        // Eight ticks before 0806, three seconds to break apart, then
        // follow the falling pieces down to the loose prism.
        return {id:d.id,duration:7,allowLocked:true}
      }
    }
    // game.js defers the release until the actual conversation has ended.
    // Reading the quest flag alone would replay the scene on loading a save.
    if(release && !s.locked && atWell(s) && flag(0x1a3)) {
      const bowl=findWell(objects)
      if(bowl)return {id:'well',duration:releaseDuration,bowl:bowl.id}
    }
    if(previousHall && lastHall && previousHall.handle===2 && lastHall.handle===3 &&
       previousHall.lever.id===lastHall.lever.id && previousHall.rows.every(n=>n===5))leverAge=0
    if(leverAge!=null) {
      // A click can precede the first moving row by one full survey.
      leverAge+=delta
      if(leverAge>maxDelay)leverAge=undefined
      else if(lastHall.rows.some(n=>n<5)){
        leverAge=undefined
        return {id:'lever',duration:3.24,lever:lastHall.lever.id,allowLocked:true}
      }
    }
    // 03d5 places one prism, then 082e removes the barrier. Surveys may
    // see both changes at once or a short interval apart. An already
    // complete dais on load, or an unrelated later field loss, is inert.
    if(previousGate?.blocked && lastGate?.mask===7 &&
       previousGate.portal.id===lastGate.portal.id) {
      if(previousGate.mask!==7) {
        const socket=[0,1,2].find(i=>previousGate.mask===(7^(1<<i)))
        if(socket!=null)fitting={socket,ids:lastGate.mounted.map(o=>o.id),age:0}
      }else if(fitting)fitting.age+=delta
      if(fitting && (fitting.age>maxDelay ||
         fitting.ids.some((id,i)=>lastGate.mounted[i].id!==id)))fitting=null
      if(fitting && !lastGate.blocked) {
        const {socket,ids}=fitting
        fitting=null
        return {id:'blackgate',duration:4.47,socket,ids,portal:lastGate.portal.id,allowLocked:true}
      }
    }else fitting=null
    return null
  }

  function shot(ctx,event,t) {
    const {state:s,objects=[],flag}=ctx
    if(!event || !canFrame(ctx) || !Number.isFinite(t) || t<0 || t>event.duration)return null
    if(event.id==='well' && event.performance) {
      const p=performanceShot(ctx,event,t)
      if(p)performingCue=event.cue
      return p
    }
    if(event.id==='soulcage'){
      const cage=atSmithy(s) && forging(flag) && findCage(ctx.objects)
      if(cage?.frame!==1 || cage.id!==event.cage || ctx.dialogue?.bark)return null
      const trent=smith(ctx)
      if(trent?.o.id!==event.who)return null
      // The script can end without a line if the party is out of earshot.
      if(!ctx.dialogue?.active && t>=3.16)return {finished:true}
      return finalBlow(ctx,trent,event,t)
    }
    if(ctx.dialogue?.active)return null
    if(event.id==='well') {
      const bowl=atWell(s) && flag(0x1a3) && findWell(objects)
      return !s.locked && bowl && bowl.id===event.bowl?wellView(bowl,t):null
    }
    if(event.id==='lever') {
      const h=atLever(s) && hall(objects)
      if(!h || h.lever.id!==event.lever || h.handle!==3 || h.rows.every(n=>n===5))return null
      return hallView(h,t)
    }
    if(event.id==='blackgate') {
      const g=atGate(s) && gate(s,objects)
      if(!g || g.blocked || g.mask!==7 || g.portal.id!==event.portal ||
         g.mounted.some((o,i)=>o.id!==event.ids?.[i]))return null
      return gateView(g,event.socket,t)
    }
    const d=generators.find(g=>g.id===event.id)
    const shell=d && atGenerator(s,d) && flag(d.flag) && findShell(objects,d)
    if(!shell)return null
    if(!progress.has(event))progress.set(event,{})
    return shellView(ctx,d,shell,t,progress.get(event))
  }
  return {observe,shot}
}
