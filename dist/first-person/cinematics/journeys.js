import {span} from '../bridge-control.js'

// Keep scalar samples, since the renderer
// mutates its vessel pose in place and may replace native object handles.
const {abs,cos,hypot,max,min,sin,round,PI}=Math
const smooth=(t,a=0,b=1)=>{const u=max(0,min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
const outer=s=>s&&!s.map&&!s.dungeon&&!s.wizardEye&&!s.vision&&!s.recovery
const range=(s,x,y)=>max(abs(s.x-x),abs(s.y-y))
const gateSite=s=>abs(s.x-1016)<=17?(abs(s.y-2097)<=17?2097:abs(s.y-2334)<=17?2334:0):0
const gateAt=(objects,y)=>objects.find(o=>!o.actor&&o.shape===272&&o.x===1017&&o.y===y)
const hinge=o=>o.y-(o.shape===870?7:0)
const distance=(s,o)=>range(s,o.x,o.y)
const winchFor=(w,o)=>!w.actor&&w.shape===950&&w.quality!=null&&w.quality===o.quality&&distance(w,o)<=15

// Portcullises are omitted from the fast snapshot. The winch and both
// moving bridge leaves are in the fast snapshot, even under script lock.
export function needsSurvey(s,objects=[],flag){
  if(!outer(s)||s.ship)return false
  const y=gateSite(s)
  if(y&&flag?.(0x57)){
    const bars=gateAt(objects,y)
    if(bars&&bars.z<4)return true
  }
  return (s.objects??objects).some(o=>span(o)&&distance(s,o)<=16&&
    (o.shape===515||o.frame>0)&&objects.some(w=>winchFor(w,o)&&distance(s,w)<=13))
}

function bridgeLeaves(ctx){
  // first-person.cc includes spans and winches within 18 tiles. An empty
  // movement sample rules out an old bridge in a stale scenery survey.
  const live=ctx.state.objects??ctx.objects??[]
  const spans=live.filter(o=>span(o)&&distance(ctx.state,o)<=17)
  const leaves=[]
  for(const deck of spans){
    const winch=live.find(o=>winchFor(o,deck))
    if(!winch||distance(ctx.state,winch)>15)continue
    leaves.push({x:deck.x,y:hinge(deck),z:deck.z,key:[deck.x,hinge(deck),deck.z,winch.quality].join('/'),
      winch:winch.id,closed:deck.shape===515&&!deck.frame,shape:deck.shape,id:deck.id})
  }
  return leaves
}
const canWalk=c=>outer(c.state)&&c.autoWalk&&!c.state.ship&&!c.state.inside&&!c.state.locked&&
  !c.state.combat&&!c.state.boarding&&!c.state.jump&&!c.state.z&&!c.dialogue?.active
// Native floor cells are row-major around the *survey* centre. A grass
// stripe between two dirt verges also counts as road, as in roadbed.js.
function roadAt(f,x,y){
  if(!f)return false
  function cell(a,b){
    if(f.cells){
      const r=f.radius,i=a-f.x+r,j=b-f.y+r
      if(i<0||j<0||i>2*r||j>2*r)return
      return f.cells[i+(2*r+1)*j]
    }
    const o=f.terrain?.find(o=>o.x===a&&o.y===b)
    if(!o?.water)return o?.shape
  }
  const lane=n=>n===23||n===24||n===25
  const ground=cell(x,y)
  if(lane(ground))return true
  if(ground!==4)return false
  for(const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]){
    let a=1,b=1
    while(a<=4&&!lane(cell(x-a*dx,y-a*dy)))a++
    while(b<=4&&!lane(cell(x+b*dx,y+b*dy)))b++
    if(a+b<=5)return true
  }
  return false
}
function runway(c,dx,dy){
  const {x,y}=c.state
  for(let i=1;i<=6;i++)if(!roadAt(c.fixed,round(x+dx*i),round(y+dy*i)))return false
  // Avoid starting the dolly beneath a roof or on an enclosed city lane.
  for(const o of c.objects??[]){
    if(o.actor||o.aboard||o.z>10||!o.roof&&(!o.solid||o.h<4))continue
    const a=o.x-x-(o.w-1)*.5,b=o.y-y-(o.d-1)*.5
    const pad=.5*max(o.w||1,o.d||1),along=a*dx+b*dy
    if(along>=-3-pad&&along<=6+pad&&abs(b*dx-a*dy)<2.05+pad)return false
  }
  return true
}
function pose(eye,target,fov,subject){return {eye,target,fov,subject}}
// Transform the original lenses into the moving subject's local frame.
// dir zero faces north. The live bearing already includes helm turns.
function point(p,dx,dy,forward,right,height){
  return [p.x+dx*forward-dy*right,p.y+height,p.z+dy*forward+dx*right]
}
// Pick the open-water side once per departure. At a stone quay a low
// camera on the opposite side can pass through the harbour wall.
function seaSide(ctx,course){
  const f=ctx.fixed
  if(!f?.cells)return 1
  const r=f.radius,side=2*r+1
  function water(sign){
    let n=0
    for(let i=6;i<=22;i+=2)for(let j=-10;j<=10;j+=3){
      const [u,,v]=point(ctx.hull,sin(course),-cos(course),j,sign*i,0)
      const col=round(u)-f.x+r,row=round(v)-f.y+r
      if(col<0||col>=side||row<0||row>=side)continue
      const cell=f.cells[col+row*side]
      if(cell!==65535&&(cell&32768))n++
    }
    return n
  }
  return water(-1)>water(1)+6?-1:1
}
function vesselShot(ctx,event,t){
  const s=ctx.state,v=s.ship,h=ctx.hull,carpet=event.id==='carpet'
  if(!v||!h||v.id!==event.vessel||!!v.carpet!==carpet||v.descending||v.blocked||
      s.checkGround||carpet&&v.z<=0||!Number.isFinite(h.y))return null
  const u=min(1,t/event.duration),actual=h.bearing??v.dir*PI/2
  // A helm reversal at departure may still be animating as the first
  // move lands. Let the bow finish turning before following new turns.
  const delta=actual-event.course
  const bearing=carpet?actual:event.course+Math.atan2(sin(delta),cos(delta))*smooth(t,.7,1.65)
  const at=(a,b,c)=>point(h,sin(bearing),-cos(bearing),a,b,c)
  const length=max(v.w,v.d),wide=min(v.w,v.d)
  if(carpet){
    const angle=1.08+1.32*u,k=smooth(t,3.4,event.duration)
    const r=max(12.4,.98*length+.25*wide)+2.8*sin(PI*u)+2.65*u
    return pose(at(r*cos(angle),r*sin(angle),3.85-2.2*sin(1.5*PI*u)+2.7*k),
      at(.72+.32*k,-.36*k,1.08),40+6*smooth(t,1,6),v.id)
  }
  const a=.39+1.82*u,r=max(15.55,.64*length+.25*wide)+4.76*smooth(t,0,4.5)+4.31*u
  return pose(at(r*cos(a),event.side*r*sin(a),.97+.064*sin(2.48*t)+1.15*u*u),
    at(4.3*(1-smooth(t,0,5))+.35-1.72*smooth(t,5,9),0,2.08+.97*smooth(t,0,3)),
    49-9*smooth(t,0,7),v.id)
}

// English usecode 0501/0502 delegates to 0326. Both watchmen speak
// through portrait 259. Resolve the actual NPC, since a winch can also
// invoke 0834 and set the same permission flag without a conversation.
function watchman(ctx,y){
  const d=ctx.dialogue
  if(!d?.active||d.face!==259||d.bark)return false
  const guard=ctx.actor??(d.targetId!=null&&ctx.state.objects?.find(o=>o.actor&&o.id===d.targetId))
  return guard?.npc===(y===2097?257:258)&&guard.z===0&&guard.hp>0&&!guard.asleep&&!guard.hostile&&
    range(guard,1017,y)<=10
}
function trinsic(){
  let last,permit
  return ctx=>{
    const s=ctx?.state,y=outer(s)&&!s.ship&&gateSite(s)
    const bars=y&&gateAt(ctx.objects??[],y)
    if(!bars||s.combat||s.targeting||s.gump||s.dead||ctx.blocked){
      last=permit=null
      return null
    }
    const now=ctx.elapsed,allowed=!!ctx.flag?.(0x57),speaking=watchman(ctx,y)
    const dialogue=ctx.dialogue?.active
    const prior=last?.y===y?last:null
    const heard=speaking?now:dialogue?null:prior?.heard
    last={y,z:bars.z,allowed,heard}
    if(!prior||!allowed||dialogue&&!speaking||bars.z<prior.z){
      permit=null
      return null
    }
    // The flag flips before the final line. The four scheduled 0607
    // increments may begin before or after it. A quick answer can leave
    // no talking frame between the flag change and the first lift.
    if(!prior.allowed&&prior.z===0&&heard!=null&&now-heard<=1.5)
      permit={start:now,heard:now}
    if(!permit)return null
    if(now-permit.start>8||now-permit.heard>2.5){
      permit=null
      return null
    }
    if(speaking)permit.heard=now
    // The native wait-depth snapshot can trail the JS dismissal by a frame.
    if(dialogue||s.dialog||bars.z<=0)return null
    permit=null
    return {id:'gate',duration:4.8,y,side:s.y>=y?1:-1,allowLocked:true}
  }
}

export function journeys(){
  const observeGate=trinsic()
  let leaves=[],previous,boarding,walk,prevMap
  function observe(ctx){
    const s=ctx.state
    if(!outer(s)||prevMap!==s.map){
      observeGate(null)
      previous=boarding=walk=null
      leaves=[]
      prevMap=s.map
      if(!outer(s))return null
    }
    const now=ctx.elapsed
    let event=observeGate(ctx)

    const next=s.ship?[]:bridgeLeaves(ctx)
    for(const part of next){
      if(event||part.closed||!leaves.some(p=>p.key===part.key&&p.closed))continue
      const pair=next.filter(o=>o.winch===part.winch&&o.y===part.y)
      const x=pair.reduce((a,b)=>a+b.x-1.5,0)/pair.length
      event={id:'bridge',duration:3.25,key:part.key,x,y:part.y,height:part.z*.5,allowLocked:true}
    }
    leaves=next

    const v=s.ship
    if(!v){
      previous={land:true,x:s.x,y:s.y}
      boarding=null
    }else{
      const x=v.x-(v.w-1)*.5,z=v.y-(v.d-1)*.5
      const same=previous?.id===v.id&&!!previous?.carpet===!!v.carpet
      if(!same){
        // A save restored aboard cannot start a fresh departure. Only
        // arm a new journey following a live transition from land.
        boarding=previous?.land&&range(previous,s.x,s.y)<24&&!v.descending?
          {x,z,alt:0}:null
      }
      if(v.descending)boarding=null
      if(boarding&&ctx.hull){
        const distance=hypot(x-boarding.x,z-boarding.z)
        if(distance>4)boarding=null
        else if(v.carpet&&v.z>0&&(s.boarding||same&&previous.alt===0)){
          event={id:'carpet',duration:9,vessel:v.id,allowLocked:true,course:v.dir*PI/2}
          boarding=null
        }else if(!v.carpet&&same&&distance>=.95&&!v.blocked&&!s.boarding){
          const course=v.dir*PI/2
          event={id:'ship',duration:9,vessel:v.id,course,side:seaSide(ctx,course)}
          boarding=null
        }
      }
      previous={id:v.id,carpet:v.carpet,alt:v.z}
    }
    if(!canWalk(ctx)||!roadAt(ctx.fixed,s.x,s.y))walk=null
    else if(!walk)walk={x:s.x,y:s.y,start:now,last:now,tiles:0}
    else{
      const dx=s.x-walk.x,dy=s.y-walk.y,step=hypot(dx,dy)
      if(step>3||now-walk.last>1.75||step>0&&walk.tiles&&(dx*walk.dx+dy*walk.dy)/step<.6)walk=null
      else if(step>0){
        Object.assign(walk,{x:s.x,y:s.y,dx:dx/step,dy:dy/step,last:now,tiles:walk.tiles+step})
        if(!event&&!walk.shown&&walk.tiles>=8&&now-walk.start>=3.5&&runway(ctx,walk.dx,walk.dy)){
          walk.shown=true
          event={id:'travel',duration:14,dx:walk.dx,dy:walk.dy}
        }
      }
    }
    return event
  }
  function shot(ctx,e,t){
    const s=ctx.state
    if(!outer(s)||s.combat||s.targeting||ctx.dialogue?.active)return null
    if(e.id==='ship'||e.id==='carpet')return vesselShot(ctx,e,t)
    if(s.ship)return null
    if(e.id==='gate'){
      const gate=gateAt(ctx.objects??[],e.y)
      if(!gate||!gate.z||!ctx.flag?.(0x57)||distance(s,gate)>17)return null
      const x=gate.x-1.5,z=gate.y,a=smooth(t,0,e.duration)
      return pose([x+e.side*(-.4+.54*a),1.04+.64*a,z+e.side*(4.42+5.18*a)],
        [x,1.34+.25*a,z-.45*e.side],51-9*a,gate.id)
    }
    if(e.id==='bridge'){
      const leaf=bridgeLeaves(ctx).find(o=>o.key===e.key)
      if(!leaf||leaf.closed)return null
      const a=smooth(t,0,e.duration)
      return pose([e.x+5.4-4.4*a,e.height+3.2+3.14*a,e.y+12.4+3.37*a],
        [e.x,e.height+1.56-.67*a,e.y+.42+1.95*a],48+a,leaf.id)
    }
    if(e.id!=='travel'||!canWalk(ctx)||!ctx.foot||!walk?.shown||ctx.elapsed-walk.last>1.75||
       walk.dx*e.dx+walk.dy*e.dy<.6||!roadAt(ctx.fixed,s.x,s.y))return null
    const at=(a,b,c)=>point(ctx.foot,e.dx,e.dy,a,b,c),id=s.hero?.id
    if(t<3.8){
      const f=t/3.8
      return pose(at(1.19+2.49*f,5.86-2.76*f,2.34-.84*f),at(-1.55+.87*f,0,1.05),31+4*f,id)
    }
    if(t<7.45){
      const f=(t-3.8)/3.65
      return pose(at(2.25-5.98*f,5.45,1.13),at(-2.54*f,0,1.04),36,id)
    }
    if(t<10.5){
      const f=(t-7.45)/3.05
      return pose(at(2.5-5.5*f,10.93,11.8+5.42*f),at(0,-2.9,0),47,id)
    }
    const f=(t-10.5)/3.5
    return pose(at(-7.49-2.81*f,4.38-5.22*f,.43+4.15*f*f),at(-1.73,-.08,1.14),37,id)
  }
  return {observe,shot}
}
