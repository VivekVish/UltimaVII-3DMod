import {createCinematicHistory} from './cinematic-history.js'
import {journeys,needsSurvey as moving} from './journeys.js'
import {stories,needsSurvey as speaking} from './stories.js'
import {rituals,needsSurvey as magic} from './rituals.js'

// The controller only reads the world. A candidate must survive the same checks
// on every frame, including the frame that ends the shot.
function safe(c,e) {
  const s=c.state
  if(c.blocked||c.intro||s.ready===0||s.combat||s.recovery||s.dead||s.hp<=0||
    s.targeting||s.vision||s.wizardEye||s.jump||s.gump||s.loot||s.spellbook||s.checkGround||s.opening||
    s.deathBolt!=null||s.wallArrows!=null||s.incomingFire!=null||s.quake?.opening||
    c.dialogue?.lookAround||c.dialogue?.choosing&&!e.allowDialogue)return false
  if((s.dialog||c.dialogue?.active)&&!e.allowDialogue)return false
  if(s.boarding&&e.id!=='carpet')return false
  if(s.locked&&!e.allowLocked&&!(c.dialogue?.active&&e.allowDialogue))return false
  return true
}
function triplet(a){return Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)}
export function clearView(c,p) {
  if(!p||!triplet(p.eye)||!triplet(p.target)||!(p.fov>=18&&p.fov<=95))return false
  const d=p.target.map((n,i)=>n-p.eye[i])
  const length=Math.hypot(...d)
  if(length<.28||length>65||Math.hypot(d[0],d[2])<.01)return false
  if(Math.hypot(p.eye[0]-c.state.x,p.eye[2]-c.state.y)>52)return false
  // Test the central ray against the same solid scenery the player sees.
  // Leave a little space at the subject's feet for furniture and low floors.
  const keys=['x','y','z']
  for(const {o,box} of c.solids??[]) {
    if(!o?.solid||!box||o.aboard||o.z>=c.state.skipLift||p.subject!=null&&o.id===p.subject)continue
    let a=0,b=1-Math.min(.38,.56/length)
    for(let i=0;i<3&&a<=b;i++){
      const k=keys[i],u=box.min[k]-p.eye[i],v=box.max[k]-p.eye[i]
      if(Math.abs(d[i])<1e-8){if(u>0||v<0)a=2;continue}
      const lo=u/d[i],hi=v/d[i]
      a=Math.max(a,Math.min(lo,hi))
      b=Math.min(b,Math.max(lo,hi))
    }
    if(a<=b)return false
  }
  return true
}
export function createDirector() {
  const history=createCinematicHistory()
  let families,current,drawn,planned,cue,skip
  const warnings=new Set()
  function failed(error){
    cancel()
    if(!warnings.has(error.message)){
      warnings.add(error.message)
      console.warn('Cinematic camera unavailable',error)
    }
    return null
  }
  function cancel(){
    current?.token.cancel()
    current=drawn=planned=null
    skip=false
    return null
  }
  function restore(pose,talks,parkedCarpet){
    cancel()
    history.restore(pose)
    if(parkedCarpet)history.firstOccurrence('carpet')
    cue={well:0}
    families=[journeys(),stories(history,talks),rituals()]
  }
  restore()
  function commit(){
    current.token.started()
    current=null
    cancel()
  }
  function plan(c){
    try{
      if(!c.cue)c={...c,cue}
      // Observe even when blocked. Do not queue an old event for later.
      const candidates=[]
      for(const family of families){
        const event=family.observe(c)
        if(event&&(event.id!=='carpet'||history.firstOccurrence('carpet')))candidates.push({event,family})
      }
      // A flight already underway on load cannot become a first ascent later.
      if(c.state.ship?.carpet&&c.state.ship.z>0)history.firstOccurrence('carpet')
      if(!current){
        const valid=candidates.filter(({event})=>safe(c,event)&&!history.seen(event.id))
        if(valid.length!==1)return null
        const {event,family}=valid[0]
        const token=history.reserve(event.id)
        if(!token)return null
        current={event,family,token,time:0,frames:0,map:c.state.map}
      }
      const {event,family,time,frames,map}=current
      if(!safe(c,event)||c.state.map!==map)return cancel()
      const t=frames?time+Math.min(.15,Math.max(0,c.dt)):0
      const p=family.shot(c,event,Math.min(t,event.duration-.00001))
      if(p?.finished){
        if(frames)commit()
        else cancel()
        return null
      }
      if(!clearView(c,p))return cancel()
      if(skip&&frames){commit();return null}
      planned={current,t}
      return p
    }catch(error){return failed(error)}
  }
  return {
    get active(){return !!current},
    get vaulting(){const e=current?.event;return e?.phase==='vault'&&e.age<1.56&&!skip},
    get id(){return current?.event.id},
    get cue(){return cue},
    get frames(){return current?.frames??0},
    capture:history.capture,seen:history.seen,restore,cancel,failed,plan,
    survey(s,objects,flag){
      try{return moving(s,objects,flag)||speaking(s,objects,flag)||magic(s,objects,flag)}
      catch(error){failed(error);return false}
    },
    skip(){if(current?.frames)skip=true},
    beginFrame(){if(planned||drawn)cancel()},
    drawn(){drawn=planned;planned=null},
    presented(){
      if(drawn&&drawn.current===current){
        current.frames++
        current.time=drawn.t
        if(current.time>=current.event.duration)commit()
      }
      drawn=null
    }
  }
}
