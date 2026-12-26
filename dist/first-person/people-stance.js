// Ground contact for large creatures. Rig coordinates are in tiles here.
import * as T from 'three'

const {sin,cos,PI,sqrt,max}=Math
const {clamp,lerp}=T.MathUtils

// A sleep spell can put a healthy creature down. Use the same resting
// posture as a knockout, leaving combat eligibility to the engine.
export const isProne=actor=>actor.hp<=0||!!actor.asleep

// Anchor a foot in world space during stance. Each swing seeks a point
// half a stance ahead along the actual direction of travel.
export function stepFoot(leg,phase,pace,dt,move,turn,travel,distance,stride){
  const {anchor,rest}=leg
  const step=clamp((phase-.54)/.46,0,1),arc=sin(step*PI)**2*pace
  if(move?.warp){anchor.copy(rest);leg.swing=0}
  else if(distance>.0001){
    const bearing=(move?.heading??move?.yaw??0)-(move?.yaw??0)
    const dx=travel*sin(bearing),dz=travel*cos(bearing)
    const c=cos(turn),sn=sin(turn)
    const x=c*anchor.x-sn*anchor.z-dx,z=sn*anchor.x+c*anchor.z-dz
    const swing=step*step*(3-2*step)
    const follow=swing<leg.swing?1:clamp((swing-leg.swing)/max(.001,1-leg.swing),0,1)
    const stepAhead=stride*.27/distance
    anchor.x=rest.x+clamp(lerp(x-rest.x,dx*stepAhead,follow),-.29*stride,.29*stride)
    anchor.z=rest.z+clamp(lerp(z-rest.z,dz*stepAhead,follow),-.345*stride,.345*stride)
    leg.swing=swing
  }else if(arc>.02)anchor.lerp(rest,1-Math.exp(-dt*11))
  leg.foot.position.copy(anchor)
  leg.foot.rotation.x=.21*arc*sin(2*PI*step)
  return arc
}

// Each long bone runs along local -Y. Solve the hinge in the chosen
// bending plane and let both links stretch a little at full reach.
export function legSolver(){
  const down=new T.Vector3(0,-1,0),axis=new T.Vector3()
  const knee=new T.Vector3(),bend=new T.Vector3()
  function connect(link,a,b,length){
    link.position.copy(a)
    axis.subVectors(b,a)
    link.scale.y=axis.length()/length
    link.quaternion.setFromUnitVectors(down,axis.normalize())
  }
  return ({thigh,shin},hip,ankle,a,b,x,z,clearance=0)=>{
    axis.subVectors(ankle,hip)
    const span=max(.001,axis.length())
    const along=(span*span+a*a-b*b)/(2*span)
    const lift=sqrt(max(Math.min(.016,(a*.21)**2),a*a-along*along))
    axis.normalize()
    bend.set(x,0,z)
    bend.addScaledVector(axis,-bend.dot(axis)).normalize()
    knee.copy(hip).addScaledVector(axis,along).addScaledVector(bend,lift)
    knee.y=max(knee.y,clearance)
    connect(thigh,hip,knee,a)
    connect(shin,knee,ankle,b)
  }
}
