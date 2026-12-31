import * as T from 'three'
import {beheads,crushes} from './anatomy.js'
import {fit} from './slash.js'
import {bore} from './bore.js'
import {bisect} from './bisect.js'
import {eyeWounds} from './eyes.js'
import {detonate} from './detonate.js'

const {sin,cos,PI,min,max}=Math
const {smoothstep}=T.MathUtils
const v=(...a)=>new T.Vector3(...a)

// Seat the puncture and the smaller cuts from the surrounding studs
// on the outer layer of the tunic. The folds stay attached to the ribs.
function puncture(model,{back,chest}){
  const points=[],indices=[],colors=[]
  const shades=[0x100309,0x290406,0x91171c,0xc03522,0x461112].map(hex=>new T.Color(hex))
  const line=[]
  for(let stud=0;stud<9;stud++){
    const cx=stud?.13*cos(stud*PI/4):0,cy=stud?.13*sin(stud*PI/4):0
    const size=stud?.019:.074
    const start=line.length
    for(let i=0;i<=24;i++){
      const a=2*PI*i/24
      const r=size*(1+.23*sin(7*a)+.09*cos(11*a))
      for(const [j,f] of [0,.52,.75,.84,1].entries()){
        const n=line.length
        line.push({x:chest.x+cx+r*f*cos(a),y:chest.y+cy+1.14*r*f*sin(a),z:0,u:n})
        if(n>start&&i&&j)indices.push(n-6,n-5,n,n-6,n,n-1)
        const c=shades[j]
        colors.push(c.r,c.g,c.b)
      }
    }
  }
  if(!fit(model,back,line))return
  for(const [n,p] of line.entries()){
    const lip=n%5===3
    points.push(p.x-chest.x,p.y-chest.y,p.z-chest.z+(lip?.027:.011))
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const tear=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  tear.position.copy(chest)
  tear.name='Spike puncture'
  back.add(tear)
  return tear
}

// Short jets and chips use solid geometry so they keep their colour
// against a bright sky. Each fragment has its own time of flight.
function scatter(stage,shot){
  const shell=crushes(shot),neck=beheads(shot),spike=shot.kind==='spike'
  const count=shell?64:neck?46:32
  const colors=shell?[0x624143,0x8aa22a,0x421923,0xbfc466]:[0x661016,0xaa1715,0x48080d,0x8c1411]
  const geometry=new T.BufferGeometry(),points=new T.BufferAttribute(new Float32Array(count*4*3),3)
  const shades=[],indices=[]
  const chips=Array.from({length:count},(_,i)=>{
    const n=i*4,k=i*2.4
    indices.push(n,n+2,n+1,n,n+1,n+3,n+1,n+2,n+3,n+2,n,n+3)
    for(const f of [.4,1,.7,1.38]){
      const color=new T.Color(colors[i%4]).multiplyScalar(f)
      shades.push(color.r,color.g,color.b)
    }
    const speed=.6+.58*cos(i*13.141)
    const velocity=shell?v(1.77*sin(k),.87+1.81*speed,2.13*cos(k)):
      spike?v(-1.16*speed,.24+sin(k),cos(k)*1.23):
      neck?v(.32+cos(k),1.2+1.47*speed,1.55*sin(k)):
      v(1.96+speed,.24+sin(k),cos(k)*1.32)
    return {velocity,delay:(shell?.043:spike?.137:.012)+.173*speed,
      radius:(shell?.018:.012)*(.59+speed),spin:i*17.13}
  })
  geometry.setAttribute('position',points.setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('color',new T.Float32BufferAttribute(shades,3))
  geometry.setIndex(indices)
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}))
  mesh.name=shell?'Broken carapace':'Impact droplets'
  mesh.frustumCulled=mesh.visible=false
  stage.add(mesh)
  const p=v(),up=v(0,1,0),across=v(),long=v(),rise=v()
  const update=(age,origin)=>{
    if(age<0)return
    mesh.visible=true
    for(const [i,chip] of chips.entries()){
      const {delay,velocity,radius,spin}=chip
      const time=age-delay
      if(time<0)continue
      chip.start??=origin.clone()
      const flight=(velocity.y+Math.sqrt(velocity.y**2+19.62*max(0,chip.start.y-radius)))/9.81
      const t=min(time,flight),landed=t<time
      p.copy(chip.start).addScaledVector(velocity,t)
      p.y=max(.009,p.y-4.905*t*t)
      const r=radius*(landed?.67:1)
      if(shell){
        const a=t*26+spin
        long.set(2*cos(a),landed?0:2*sin(a),sin(spin)).multiplyScalar(r)
      }else long.copy(velocity).addScaledVector(up,-9.81*t).setLength(landed?r:3.7*r)
      across.crossVectors(long,up).setLength(r)
      rise.crossVectors(across,long).setLength(r*(landed?.23:1))
      const j=i*4
      points.setXYZ(j,p.x+long.x,p.y+long.y,p.z+long.z)
      points.setXYZ(j+1,p.x+across.x,p.y+across.y,p.z+across.z)
      points.setXYZ(j+2,p.x-across.x,p.y-across.y,p.z-across.z)
      points.setXYZ(j+3,p.x+rise.x,p.y+rise.y,p.z+rise.z)
    }
    points.needsUpdate=true
  }
  update.dispose=()=>{mesh.removeFromParent();geometry.dispose();mesh.material.dispose()}
  return update
}

export function impacts(stage,foe,shot){
  const {rig,model}=foe
  if(shot.combo==='eyes')return eyeWounds(model,rig,shot)
  if(shot.combo==='inferno'||shot.combo==='thunder')return bisect(stage,model,rig,shot)
  if(shot.weapon===565&&shot.explosive)return detonate(stage,model,shot)
  const flesh=rig&&shot.family!=='skeleton'
  const spike=flesh&&shot.kind==='spike'
  const neck=flesh&&beheads(shot)
  const stab=flesh&&shot.combo==='guard'
  const hole=flesh&&shot.kind==='musket'?bore(stage,model,rig,shot):null
  if(!spike&&!stab&&!neck&&!hole&&!crushes(shot))return
  const debris=scatter(stage,shot)
  const origin=v(shot.distance-.39,.39,0)
  const socket=neck&&rig.head.position.clone()
  let tear,exit
  function update(age){
    if(age<0)return
    const channel=hole?.(age)
    if(channel)exit??=channel.exit.clone()
    if(spike&&rig.chest){
      tear??=puncture(model,rig)
      if(tear){
        const scale=smoothstep(age,0,.15)
        tear.scale.set(scale,scale,1)
      }
      origin.copy(stage.worldToLocal(rig.back.localToWorld(rig.chest.clone())))
    }
    if(stab)origin.set(shot.distance+shot.radius,shot.height,0)
    if(neck)origin.copy(stage.worldToLocal(rig.back.localToWorld(socket.clone())))
    debris(age,exit??origin)
    return channel
  }
  update.dispose=()=>{
    if(tear){tear.removeFromParent();tear.geometry.dispose();tear.material.dispose()}
    hole?.dispose()
    debris.dispose()
  }
  return update
}
