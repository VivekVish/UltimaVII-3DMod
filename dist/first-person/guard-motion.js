import {pivot,retreat,slip,block} from './guard-motion-data.js'

// The gait solver plants the boots beneath each captured weight shift.
// Only a confirmed block starts the high shield reaction.
function add(p,clip,u,weight,side=1){
  const x=Math.min(1,u)*(clip.length/6-1)
  const i=Math.floor(x)*6,j=Math.min(i+6,clip.length-6)
  const b=(x-Math.floor(x))*weight*.001,a=weight*.001-b
  p.lean+=a*clip[i]+b*clip[j]
  p.roll+=side*(a*clip[i+1]+b*clip[j+1])
  p.turn+=side*(a*clip[i+2]+b*clip[j+2])
  p.drop+=a*clip[i+3]+b*clip[j+3]
  p.shield+=a*clip[i+4]+b*clip[j+4]
  p.sword+=a*clip[i+5]+b*clip[j+5]
}

export function guardMotion(){
  const pose={}
  let last,yaw,back=0,phase=0,pivotStart=-Infinity,mirror=1,slipStart=-Infinity,lateral=0
  return (time,move,weight,impact=Infinity)=>{
    const dt=time-last,delta=(move?.yaw??0)-yaw
    last=time
    yaw=move?.yaw??0
    if(!weight||!move||move.warp||!(dt>=0&&dt<=.2)){
      back=phase=lateral=0
      pivotStart=slipStart=-Infinity
      return
    }
    const travel=move.travel||0,bearing=move.bearing||0
    const turn=Math.atan2(Math.sin(delta),Math.cos(delta))
    if(!travel&&time-pivotStart>=.45&&Math.abs(turn)>.035&&Math.abs(turn)>2.7*dt){
      pivotStart=time
      mirror=turn<0?1:-1
    }
    const side=travel&&Math.sin(bearing)
    if(Math.abs(side)>.75&&!lateral){
      slipStart=time
      lateral=Math.sign(side)
    }
    const pivotAge=time-pivotStart,slipAge=time-slipStart
    if(Math.abs(side)<.45&&slipAge>.51)lateral=0
    const reverse=travel?Math.max(0,-Math.cos(bearing)):0
    back+=(reverse-back)*(1-Math.exp(-dt*18))
    phase=(phase+travel*reverse*.5)%1
    if(pivotAge>=.45&&slipAge>=.51&&back<.005&&!(impact>=0&&impact<.38))return
    const p=pose
    p.lean=p.roll=p.turn=p.drop=p.shield=p.sword=0
    if(pivotAge<.45){
      const u=pivotAge/.45
      add(p,pivot,u,weight*Math.sin(Math.PI*u),mirror)
    }
    if(slipAge<.51){
      const u=slipAge/.51
      const slipWeight=weight*Math.sin(Math.PI*u)
      add(p,slip,u,.42*slipWeight,lateral)
      // The captured guard starts higher than the travelling shield.
      // Keep its rim up as the fighter ducks behind it.
      p.shield+=(lateral>0?.36:.21)*slipWeight
    }
    if(back>.005){
      add(p,retreat,phase,weight*back*.85)
      p.shield+=.14*weight*back
    }
    if(impact>=0&&impact<.38){
      // The ordinary guard is already partway into the lift. Follow the
      // block's rise and release, not the low starting hand or the riposte.
      const u=impact/.38
      add(p,block,.16+.79*u,weight*.63*Math.sin(Math.PI*u))
    }
    p.shield=Math.min(.41,p.shield)
    return p
  }
}

export function braceTorso(p,trunk,head){
  trunk.rotation.x+=p.lean
  trunk.rotation.y+=p.turn
  trunk.rotation.z+=p.roll
  head.rotation.x-=.68*p.lean
  head.rotation.y-=.72*p.turn
  head.rotation.z-=.5*p.roll
}
