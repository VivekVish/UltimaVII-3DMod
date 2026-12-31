import {Vector3,MathUtils} from 'three'
import {beheads,crushes,shocks} from './anatomy.js'

const {sin,cos,exp,max,min}=Math
const v=(...a)=>new Vector3(...a)
const ease=(a,b,t)=>MathUtils.smoothstep(t,a,b)

// The duel runs along +X. Cross the line only at the cut to the arrow
// camera. Both paths can be reflected when the near side is obstructed.
export function lens(shot,t,flight){
  if(shot.combo)return duoLens(shot,t)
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
    const close=sweep?.48:beheads(shot)?shot.neck:height
    const down=kind==='bash'?ease(.25,.68,t)-ease(.88,1.36,t):0
    const aim=1.12+.14*down+(max(.62,close)-1.12)*.74*cut
    look=v(pivot+.16*cut+.42*fall,aim+(max(.55,height*.52)-aim)*fall,0)
    fov=(magic?38:43)-(spin?6:9)*cut+9*fall+min(7,radius*2)
    roll=(heavy?.04:-.04)*(1-2*cut+fall)
    if(kind==='bash')roll+=.037*down
  }
  // Settle on the victim as the weapon clears. Stay on one side of
  // the line so the puncture, exit or break remains readable on withdrawal.
  const magic=kind==='fire'||shocks(shot)
  const crush=crushes(shot),pierce=kind==='spike',shotThrough=kind==='musket'
  const sever=beheads(shot)
  if(magic||crush||pierce||shotThrough||sever){
    const settle=ease(pierce||crush?-.31:-.08,shotThrough?.27:.43,age)
    const fall=ease(magic?.54:.19,magic?1.31:1.02,age)
    const shift=crush?-.36:sever?.29:.47*fall
    const x=distance+shift
    const y=crush?.37:sever?shot.neck+.085:height
    const targetY=y+(max(.25,y*.31)-y)*fall
    const span=min(1.6,max(0,radius-.3))
    const aim=v(x,targetY,0)
    const eyeX=crush?-1.9:pierce?-1.93:shotThrough?-2.49:sever?-.76:-1.8
    const eyeY=crush?1.68:pierce||shotThrough?height+.24+.84*fall:sever?1.57+.58*fall:height+.42+.83*fall
    const eyeZ=crush?1.53:pierce||shotThrough?1.37:sever?3.31:2.77
    eye.lerp(v(x+eyeX-span,eyeY,eyeZ+span),settle)
    look.lerp(aim,settle)
    fov+=((crush?29:pierce||shotThrough?30:sever?37:42)+4*fall-fov)*settle
  }
  if(shot.explosive&&shot.weapon===565){
    const pull=ease(-.1,.48,age)
    const center=v(distance+.2,max(.38,height-.54*fall),0)
    eye.lerp(center.clone().add(v(-2.24,1.06+fall,3.74)),pull)
    look.lerp(center,pull)
    fov+=6*pull
  }
  const kick=age>0?exp(-age*11)*(kind==='hammer'?.072:.032):0
  eye.x+=kick*sin(age*79)
  eye.y+=kick*sin(age*56)
  return {eye,look,fov,roll:roll+kick*.41*sin(age*64)}
}

// Start wide enough to read both roles. Cut from the loosed arrows
// to a head-on view between the two trajectories, then follow the fall.
function duoLens({combo,hit,distance:d,family,neck,height},t){
  const age=t-hit,fall=ease(.18,1.09,age),strike=ease(-.69,.035,age)
  const big=family==='troll',y=big?1.38:1.08
  if(combo==='eyes'){
    const z=-1.21
    if(t<.76){
      return {eye:v(-2.57+.52*t,1.95-.36*t,z+.21),look:v(1.6,1.33,z),
        fov:42-4*t,roll:-.036}
    }
    const near=ease(.76,1.46,t),back=ease(.08,.91,age)
    const h=big?1.99:neck?neck+.1:1.66
    const reach=3.6-2.22*near+1.38*back
    const look=v(d+.4*fall,h-(h-.42)*fall,0)
    const eye=v(d-reach,h+.055+.63*back,-.266*reach+.15*sin(3*t)+1.6*back)
    return {eye,look,fov:39-13*near+13*back,roll:.035-.055*back}
  }
  const spell=combo==='inferno'||combo==='thunder',kneel=combo==='kneel'
  const pose=combo==='guard',spin=combo==='crosscut'
  const swing=ease(.2,2.78,t)
  const radius=(spell?5.3:kneel?4.7:4.04)+(big?.8:0)
  const reach=radius-(spell?1.52:kneel?1.28:.85)*strike+.44*fall
  const azimuth=spin?-.72+1.32*swing:pose?-.18+.46*swing:
    combo==='inferno'?-.33-.57*ease(-.22,.74,age):-.48+.68*swing
  const offset=spell?.78:kneel?-.91:0
  const x=d+offset*(1-strike)+.22*fall
  const up=spin?.85:pose?1.4:kneel?1.57:1.19
  const rise=combo==='inferno'?1.14*ease(-.22,.53,age):0
  const eye=v(x+reach*sin(azimuth),up+.32*cos(3*t)+1.43*fall+rise,reach*cos(azimuth))
  const end=spin?neck+.01:kneel?neck:pose?height:combo==='thunder'?height+.14:y+.15
  const aim=y+(end-y)*strike
  const look=v(x,aim+(.46-aim)*fall,kneel?-1.12*(1-strike):spell?-.42*(1-strike):0)
  const kick=age>0?.055*exp(-age*12)*sin(age*70):0
  eye.y+=kick
  return {eye,look,fov:(spell?40:44)-(spin?12:pose?10:6)*strike+7*fall,roll:.048*sin(2.9*t)+kick}
}
