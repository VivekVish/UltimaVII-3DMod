import {Vector3,MathUtils} from 'three'
import {firelight} from '../firelight.js'
import {burns,shocks} from './anatomy.js'

const v=(...args)=>new Vector3(...args)
const {cos,sin,PI,exp,min,max}=Math
const {clamp,smoothstep}=MathUtils
const blue=[.06,.33,1],white=[.55,.91,1],amber=[1,.26,.012]

// Sample the posed anatomy in shot coordinates. Delays measure how far
// ignition or a discharge must travel from the point of entry.
function conduction(stage,{model,rig},shot){
  const bones=model.children[0].skeleton?.bones
  const local=(joint,p=v())=>stage.worldToLocal(joint.localToWorld(p))
  if(rig?.bisected){
    const points=rig.bisected()
    if(points?.length===2)return {points,paths:[[0,1]],delay:[0,0]}
  }
  if(rig){
    const {root,back,head,limbs,tailored}=rig
    const chest=local(back).lerp(local(head),.57)
    const trunk=[chest,local(root),local(head,v(0,.094,0))]
    const mantle=limbs.map(({side,arm,elbow,hip,knee,foot})=>{
      const wrist=elbow.children.find(c=>c.isBone)
      const hand=wrist?local(wrist,v(0,-.065,0)):local(elbow,tailored?v(side*.10,-.262,.012):v(0,-.32,.08))
      return [local(arm),local(elbow),hand,local(hip),local(knee),local(foot)]
    })
    return {points:[...trunk,...mantle.flat()],
      paths:[[0,2],[0,1,6,7,8],[1,12,13,14],[0,3,4,5],[0,9,10,11]],
      delay:[0,.09,.09,.05,.12,.18,.13,.205,.28,.057,.126,.185,.13,.211,.29]}
  }
  if(shot.family==='gazer'&&bones?.length>=29){
    const points=[local(bones[3]),local(bones[0])]
    const paths=[[0,1]],delay=[0,.04]
    for(let i=4;i<29;i+=5){
      const n=points.length
      for(const k of [i,i+1,i+2,i+3,i+4])points.push(local(bones[k]))
      delay.push(.07,.12,.18,.095,.16)
      paths.push([0,n,n+1,n+2],[1,n+3,n+4])
    }
    return {points,delay,paths}
  }
  // Use widely spaced joints on the other rigs, including wing tips and
  // necks. Ignore anchors once a creature has actually disappeared.
  const front=v(shot.distance-shot.radius,shot.height,0)
  const nodes=(bones??[]).map(b=>local(b)).filter(p=>p.y>=-.05&&p.distanceTo(model.position)<5)
  const center=nodes.reduce((a,b)=>b.distanceToSquared(front)<a.distanceToSquared(front)?b:a,
    local(model,v(0,shot.height,0)))
  const points=[center],paths=[],delay=[0]
  for(const p of nodes){
    if(points.length>=12)break
    let near=0
    for(let i=1;i<points.length;i++)if(points[i].distanceToSquared(p)<points[near].distanceToSquared(p))near=i
    const d=points[near].distanceTo(p)
    if(d<.13||d>2.6)continue
    paths.push([near,points.length])
    delay.push(min(.39,delay[near]+.21*d))
    points.push(p)
  }
  return {points,paths,delay}
}

export function elements(stage,shot,foe,vertex,streak){
  const fire=burns(shot),electric=shocks(shot)
  if(!foe||!fire&&!electric)return
  const flames=[]
  function kindle(i,p,h,t,heat){
    if(!flames[i]){
      // The hearth shader grows turbulent tongues along world up. Only
      // their roots follow the local rotation of a collapsing body.
      const f=firelight({x:0,y:0,z:0,width:.15,height:1,depth:.14,heat:1},true)
      f.name='Ignition '+i
      f.children[0].geometry.instanceCount=i===0?9:5
      stage.add(f)
      flames[i]=f
    }
    const f=flames[i]
    f.visible=heat>.01
    f.children[0].material.uniforms.span.value.set(.31*h,h,.3*h)
    f.position.copy(p)
    f.position.y=max(.024,p.y-.098*h)
    f.userData.update(t+i*1.048,heat)
  }
  const eyeDir=v(),side=v()
  function fork(a,b,seed,power,width,eye,branches=true){
    const d=a.distanceTo(b)
    if(d<.012||power<.005)return
    const count=branches?9:4
    let last=a
    for(let i=1;i<=count;i++){
      const u=i/count,k=seed+i*13.117
      const jag=min(.138,d*.235)*sin(u*PI)
      const p=a.clone().lerp(b,u).addScaledVector(v(sin(k*2.1),cos(k*4),sin(k*5.7)),jag)
      p.y=max(.012,p.y)
      side.subVectors(p,last).cross(eyeDir.subVectors(eye,p)).setLength(width)
      // A continuous hot core with a softer blue sheath down both sides.
      for(const r of [-1,1]){
        const l=last.clone().addScaledVector(side,r*3.7),q=p.clone().addScaledVector(side,r*3.7)
        vertex(last,blue,power);vertex(l,blue,0);vertex(q,blue,0)
        vertex(last,blue,power);vertex(q,blue,0);vertex(p,blue,power)
      }
      streak(last,p,width,white,power*4.6)
      streak(p,last,width,white,power*4.6)
      if(branches&&i===5&&sin(seed)>.14){
        const to=p.clone().addScaledVector(v(sin(k),cos(k*1.6),sin(k*.9)),min(.19,d*.43))
        fork(p,to,k,power*.64,width*.52,eye,false)
      }
      last=p
    }
  }
  function update(age,eye){
    for(const f of flames)if(f)f.visible=false
    if(age<0||!foe.model.visible||foe.model.scale.y<.04||shot.family==='golem'&&age>.23)return
    const {points,paths,delay}=conduction(stage,foe,shot)
    const center=points[0],toward=eye.clone().sub(center).normalize()
    const light=center.clone().addScaledVector(toward,.23)
    if(fire){
      const scale=clamp(shot.height,.55,1.42)*(shot.weapon===701?.77:1)
      const peak=.96-.27*smoothstep(age,.77,1.78)
      for(let i=0;i<points.length;i++){
        const t=age-delay[i]*1.87
        if(t<0)continue
        const p=points[i].clone().addScaledVector(toward,i===0?.14:.063)
        const h=scale*(i===0?.96:i<3?.62:.33+.19*(.5+.5*sin(45*i)))
        const rise=smoothstep(t,0,.16)
        kindle(i,p,h*rise,age,peak*rise)
        for(let j=0;j<3;j++){
          const k=i*7+j*33.56,u=(t*(1.3+.33*cos(k))+j*.321)%1
          const drift=v(.15*cos(k)+.14*sin(age*5+k),h+.16,.22*sin(k))
          const tip=p.clone().addScaledVector(drift,u)
          streak(tip.clone().addScaledVector(drift,-.067),tip,.008,amber,3.2*rise*(1-u))
        }
      }
      return {light,intensity:(2.6+.44*sin(age*23)+.25*sin(age*47))*peak}
    }
    // A last arc bridges the two halves as the waist opens.
    const split=shot.combo==='thunder'
    const fade=split?1-smoothstep(age,1.19,1.74):1-smoothstep(age,.71,1.36)
    if(!fade)return
    const pulse=exp(-((age-.09)**2)*258)+exp(-((age-.32)**2)*230)+exp(-((age-.56)**2)*188)
      +(split?exp(-((age-1.08)**2)*52):0)
    const power=(.69+.72*pulse)*fade,seed=Math.floor(age*21)*13.72
    // Bring the charge to the visible skin surface, including the far
    // arm on a three-quarter view. Depth testing still hides rear arcs.
    const contacts=points.map((p,i)=>p.clone().addScaledVector(toward,
      !foe.rig?min(.27,shot.radius*.57):i<3?.208:.115))
    let index=0
    for(const path of paths)for(let j=1;j<path.length;j++){
      const a=path[j-1],b=path[j]
      const travel=smoothstep(age,delay[a],max(delay[a]+.02,delay[b]))
      const live=power*(.67+.24*sin(index*3.2+seed))
      fork(contacts[a],contacts[a].clone().lerp(contacts[b],travel),seed+index++*75,live,.012,eye)
    }
    if(age>.18){
      for(const i of foe.rig?[5,11,8,14]:[0,1]){
        if(!contacts[i])continue
        const p=contacts[i],k=i+Math.floor(age*8)*77
        if(p.y<.89||pulse>.35){
          const ground=v(p.x+.36*cos(k),.016,p.z+.45*sin(k))
          fork(p,ground,seed+i,power*.75,.009,eye)
        }
      }
    }
    return {light,intensity:(1.27+3.7*pulse)*fade}
  }
  function arc(start,end,age,eye){
    fork(start,end,Math.floor(age*19)*8,1-smoothstep(age,.04,.31),.018,eye)
  }
  return {update,arc,takeFlames:()=>flames.splice(0).filter(Boolean),dispose(){
    for(const f of flames)if(f){
      f.removeFromParent()
      for(const mesh of f.children){mesh.geometry.dispose();mesh.material.dispose()}
    }
  }}
}
