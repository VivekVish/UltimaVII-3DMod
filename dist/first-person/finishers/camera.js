import {Vector3,MathUtils} from 'three'

const {sin,cos,exp,max,min}=Math
const v=(...a)=>new Vector3(...a)
const ease=(a,b,t)=>MathUtils.smoothstep(t,a,b)

// The duel runs along +X. Cross the line only at the cut to the arrow
// camera. Both paths can be reflected when the near side is obstructed.
export function lens(shot,t,flight){
  const {kind,hit,release,distance,radius,height}=shot
  const age=t-hit,p=t/3,fall=ease(.14,1.1,age),cut=ease(-.53,.035,age)
  const edge=distance-radius
  let eye,look,fov,roll=0
  if(release){
    const sling=kind==='sling',musket=kind==='musket',barrel=musket||kind==='blowgun'
    if(t<release+.065&&sling){
      // Leave room above the shoulder for the pouch to circle the hand.
      eye=v(.75-.94*t,1.34+.23*t,2.3-.15*t)
      look=v(.21,1.34,.19)
      fov=49
      roll=.045*sin(6*t)
    }else if(t<release+.065&&barrel){
      const recoil=musket?ease(release,release+.06,t):0
      eye=v(.79-.7*t,1.32+.24*t,1.76-.27*t)
      look=v(.35,1.425+.067*recoil,.08)
      fov=42-6*t+2*recoil
      roll=-.045*recoil
    }else if(t<release+.065){
      eye=v(.43-1.38*t,1.26+.32*t,1.65-.62*t)
      look=v(.31,1.37,.14)
      fov=46-10*t
    }else{
      const u=ease(release,hit,t),r=ease(.02,.84,age)
      const pos=flight?.clone()??v(edge*u,1.4+(height-1.4)*u,0)
      pos.lerp(v(edge+.34,max(.43,height*.63),0),ease(-.13,.53,age))
      eye=pos.clone().add(v(-.66-.88*u,.156+.22*u+.86*r,.53+.4*u+1.57*r))
      look=pos.clone().add(v(.18+.18*u,.015-.135*r,-.03))
      fov=40+6*cut+2*r-((barrel||sling)?8*(1-cut):0)
      roll=-.115+.19*u-.068*r
    }
  }else{
    const magic=kind==='fire'||kind==='storm',spin=kind==='spin',sweep=kind==='sweep'
    const heavy=kind==='smash'||kind==='hammer'||kind==='cleave'
    const reach=magic?4.28:3.43
    const pivot=edge*.56+min(.72,radius*.43)
    const a=spin?-.89+1.87*p:kind==='bash'?.78-1.5*p:magic?-.96+1.23*p:-.87+1.47*p
    const orbit=reach+min(1.6,radius*.8)
    const y=sweep?.76+1.92*ease(.8,2.66,t):heavy?.64+.7*p+.95*fall:
      spin?1.22-.42*sin(3.14*p)+1.07*fall:1.18+.32*cos(4*p)+1.02*fall
    eye=v(pivot+orbit*sin(a),y,orbit*cos(a))
    const close=sweep?.48:spin?shot.neck:height
    const down=kind==='bash'?ease(.25,.68,t)-ease(.88,1.36,t):0
    const aim=1.12+.14*down+(max(.62,close)-1.12)*.74*cut
    look=v(pivot+.16*cut+.42*fall,aim+(max(.55,height*.52)-aim)*fall,0)
    fov=(magic?38:43)-(spin?6:9)*cut+9*fall+min(7,radius*2)
    roll=(heavy?.04:-.04)*(1-2*cut+fall)
    if(kind==='bash')roll+=.037*down
  }
  const kick=age>0?exp(-age*11)*(kind==='hammer'?.072:.032):0
  eye.x+=kick*sin(age*79)
  eye.y+=kick*sin(age*56)
  return {eye,look,fov,roll:roll+kick*.41*sin(age*64)}
}
