import * as T from 'three'
import {v,sin,cos,PI,ease} from './stage.js'
import {createAvatar} from '../../dist/first-person/avatar.js'
import {arcArt,quiverArt} from '../../dist/first-person/arms-art.js'

// Hermite interpolation through the contact keys. Do not overshoot
// local extrema (especially the hammer's arrest against the stone).
function sample(keys,time){
  let i=0
  while(i<keys.length-2&&time>keys[i+1][0])i++
  const a=keys[i],b=keys[i+1],p=keys[i-1]||a,n=keys[i+2]||b
  const span=b[0]-a[0],u=T.MathUtils.clamp((time-a[0])/span,0,1)
  return a.slice(1).map((x,j)=>{
    j++
    const d=b[j]-x
    const l=(x-p[j])*d>0?(b[j]-p[j])*span/(b[0]-p[0]):0
    const r=(n[j]-b[j])*d>0?(n[j]-x)*span/(n[0]-a[0]):0
    return x+d*u*u*(3-2*u)+u*(1-u)*((1-u)*l-u*r)
  })
}

// Reach in the shoulder's parent frame, so width, stature and armour
// stay in the model's own coordinate system. Bend toward the elbow pole.
function reach(side,to,pole){
  const {upper,fore,k}=side
  const palm=v(k*.412,-.104,.031).sub(fore.pivot)
  const a=fore.position.length(),b=palm.length()
  const axis=upper.parent.worldToLocal(to.clone()).sub(upper.position)
  const d=T.MathUtils.clamp(axis.length(),Math.abs(a-b)+.001,a+b-.001)
  axis.normalize()
  const bend=upper.parent.worldToLocal(pole.clone()).sub(upper.position)
  bend.addScaledVector(axis,-axis.dot(bend)).normalize()
  const along=(d*d+a*a-b*b)/(2*d)
  const joint=bend.multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(axis,along)
  upper.quaternion.setFromUnitVectors(fore.position.clone().normalize(),joint.clone().normalize())
  const hand=axis.multiplyScalar(d).sub(joint).normalize().applyQuaternion(upper.quaternion.clone().invert())
  fore.quaternion.setFromUnitVectors(palm.normalize(),hand)
}
function align(object,axis,twist=0){
  const here=object.parent.getWorldQuaternion(new T.Quaternion()).invert()
  object.quaternion.setFromUnitVectors(v(0,1,0),axis).multiply(new T.Quaternion().setFromAxisAngle(v(0,1,0),twist)).premultiply(here)
}

// Seconds, forward and vertical weight shift, hip turn, chest pitch
// and turn, dominant hand xyz, weapon elevation and sweep (radians).
const keys={
  sword:[
    [0,0,.06,-.14,.09,-.35,.34,1.15,.39,1.14,.28],
    [.32,-.015,.078,-.18,.06,-.43,.32,1.34,.4,1.31,.34],
    [.72,-.108,.134,-.34,-.12,-.86,-.24,1.67,.58,2.17,.28],
    [.86,-.046,.125,-.16,.039,-.44,.08,1.65,.65,1.71,.36],
    [.99,.126,.16,.13,.34,.12,.64,1.21,.44,.1,.4],
    [1.06,.18,.191,.32,.51,.52,.79,.928,.16,-.425,-.2],
    [1.18,.195,.204,.37,.56,.72,.77,.815,.0,-.59,-.46],
    [1.46,.135,.17,.41,.47,1.1,.5,.8,-.41,-.61,-1.32],
    [1.84,.095,.145,.33,.396,.93,.525,.832,-.33,-.46,-1.18],
    [2.67,0,.065,-.12,.11,-.3,.38,1.08,.365,.11,.11],
    [3,0,.06,-.12,.09,-.34,.35,1.15,.38,.39,.21]
  ],
  hammer:[
    [0,0,.09,-.13,.13,-.15,.397,1.174,.134,1.04,.23],
    [.4,-.058,.127,-.17,.019,-.18,.367,1.501,.128,1.47,.25],
    [.811,-.082,.04,-.19,-.18,-.22,-.078,1.913,.058,2.81,.14],
    [.943,-.02,.072,-.09,-.06,-.1,.23,1.844,.082,2.12,.08],
    [1.038,.093,.101,-.04,.154,.002,.627,1.66,.074,.917,0],
    [1.1,.141,.125,.04,.218,.023,.655,1.414,.022,.118,-.018],
    [1.157,.136,.139,.04,.223,.043,.642,1.386,.022,.106,-.015],
    [1.276,.096,.133,0,.183,0,.578,1.438,.04,.305,.02],
    [1.552,.149,.181,.048,.376,.11,.692,1.103,.041,-.39,.087],
    [1.894,.153,.188,.084,.45,.16,.635,.888,.111,-.79,.097],
    [2.86,.018,.103,-.146,.13,-.15,.42,1.064,.144,.26,.29],
    [3,.012,.098,-.14,.13,-.16,.42,1.093,.147,.32,.3]
  ],
  bolt:[
    [0,0,.076,-.23,.11,-.46,.202,1.151,.232,-.17,-.035],
    [.52,.048,.092,-.29,.178,-.541,.246,1.412,.126,-.055,-.022],
    [.72,.057,.09,-.28,.177,-.55,.252,1.427,.128,-.058,-.023],
    [.807,.024,.109,-.32,.127,-.606,.176,1.449,.142,.013,-.023],
    [1.32,.048,.09,-.28,.159,-.539,.232,1.416,.133,-.056,-.022],
    [2.9,0,.072,-.16,.11,-.43,.25,1.13,.22,-.25,.027]
  ],
  storm:[
    [0,-.01,.06,-.1,.09,-.18,.41,1.25,.37,.89,.18],
    [.44,-.088,.089,-.24,-.065,-.56,.05,1.65,.52,1.327,.215],
    [.713,-.071,.062,-.297,-.107,-.515,.071,1.851,.509,1.716,.211],
    [.94,.112,.137,.253,.266,.493,.861,1.346,.142,.047,-.1],
    [1.025,.07,.109,.109,.153,.324,.674,1.427,.192,.124,-.147],
    [1.394,.124,.132,.277,.262,.56,.844,1.323,.091,.061,-.04],
    [1.633,.068,.121,.174,.173,.399,.702,1.422,.202,.4,.08],
    [2.34,.004,.081,-.045,.084,-.074,.495,1.232,.271,.31,.092],
    [3,0,.062,-.107,.064,-.214,.358,1.113,.375,.218,.21]
  ]
}

export function fighter(scene,id,shot){
  const hero={shape:721,npc:0,id:0,hp:30,frame:0,female:false}
  const actor=createAvatar(hero,false),model=actor.model
  const {sides,trunk,head}=model.userData.rig
  const [right,left]=sides
  const pos=v(shot.hero,-.026,0),weapon=shot.weapon
  const bow=id==='bolt',hammer=id==='hammer',sword=id==='sword'
  const state={hero,hp:30,combat:1,blocks:0,weapon,ranged:+(bow||id==='storm'),
    outfit:{0:542,3:weapon,4:580,5:575,6:585,9:573,11:bow?723:0}}
  scene.add(model)
  actor.pose(state,pos,PI/2,.1,.1,()=>null,0)
  actor.pose(state,pos,PI/2,.2,.1,()=>null,0)
  const prop=right.fore.children.find(o=>o.userData.shape===weapon)
  const item=bow?arcArt(weapon,false):prop
  const bolt=bow?quiverArt(723,false):null
  if(bow){
    prop.visible=false
    right.fore.add(item)
    item.position.copy(prop.position)
    item.castShadow=true
    scene.add(bolt)
  }
  const trail=[]
  function update(t,dt){
    const [advance,drop,twist,lean,turn,x,y,z,theta,phi]=sample(keys[id],t)
    const now=.5+t
    const move={travel:0,heading:PI/2,yaw:PI/2}
    const balance={stance:1,advance,drop,twist,shift:.18*advance}
    model.userData.animate(now,false,0,0,false,{actor:hero,move,combat:true,balance})
    trunk.rotation.set(lean,turn-twist,.036*sin(5*t)-.058*turn,'YXZ')
    head.rotation.set((sword?.46:hammer?-.12+.71*ease(1.5,2.33,t):bow?.1:0)-lean*.86,-.89*turn,.02)
    const goal=v(x,y,z).add(pos)
    const axis=v(cos(theta)*cos(phi),sin(theta),cos(theta)*sin(phi))
    const elbow=v(.045,.77,.76).add(pos)
    reach(right,goal,elbow)
    if(bow){
      const direction=new T.Quaternion().setFromUnitVectors(v(0,0,-1),axis)
      item.quaternion.copy(right.fore.getWorldQuaternion(new T.Quaternion()).invert()).multiply(direction)
      item.morphTargetInfluences[0]=1-ease(.72,.775,t)
    }else align(item,axis,hammer?.07:sword?.25:0)
    const hand=item.getWorldPosition(v())
    let support
    if(bow)support=item.localToWorld(v(0,.03,-.29))
    else if(hammer)support=item.localToWorld(v(0,.112,0))
    else support=v(.33-.45*advance-.23*turn,1.26-.23*lean+.07*sin(t*4),-.454-.07*turn).add(pos)
    reach(left,support,v(.093,.78,-.735).add(pos))
    const tip=bow?item.localToWorld(v(0,.116,-.552)):item.localToWorld(v(0,hammer?.63:sword?.703:.34,0))
    if(sword){
      trail.push({t,tip,base:hand.clone().lerp(tip,.18)})
      while(t-trail[0].t>.135)trail.shift()
    }
    return {tip,hand,axis,trail,bolt,prop:item}
  }
  return {update,model,dispose(){actor.dispose()}}
}
