import * as T from 'three'
import {v,PI,sin,cos,ease,exp,seeded,mix,halo} from './stage.js'

// Spark length follows velocity. A single instanced mesh handles a whole burst.
function flecks(scene,count,color,seed){
  const rng=seeded(seed)
  const material=new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const mesh=new T.InstancedMesh(new T.OctahedronGeometry(),material,count)
  mesh.visible=false
  mesh.frustumCulled=false
  scene.add(mesh)
  const data=Array.from({length:count},()=>[rng(),rng(),rng(),rng(),rng()])
  const dummy=new T.Object3D(),up=v(0,1,0)
  return (age,place)=>{
    mesh.visible=age>=0&&age<1.9
    if(!mesh.visible)return
    let i=0
    for(const values of data){
      const spark=place(...values)
      if(!spark)continue
      const [pos,dir,size,stretch]=spark
      if(size<=0||pos.y<0)continue
      dummy.position.copy(pos)
      dummy.scale.set(size,stretch,size)
      dummy.quaternion.setFromUnitVectors(up,dir.normalize())
      dummy.updateMatrix()
      mesh.setMatrixAt(i++,dummy.matrix)
    }
    mesh.count=i
    mesh.instanceMatrix.needsUpdate=true
  }
}

function pulse(scene,color){
  const sprite=halo(scene,color)
  const lamp=new T.PointLight(color,0,3.5)
  scene.add(lamp)
  return (point,amount,size,light)=>{
    sprite.position.copy(point)
    lamp.position.copy(point)
    sprite.visible=amount>0
    sprite.scale.setScalar(size)
    sprite.material.opacity=amount
    lamp.intensity=Math.max(0,light)
  }
}

function trail(scene){
  const geo=new T.BufferGeometry(),idx=[],hues=[]
  for(let i=0;i<48;i++){
    const j=i*3
    if(i)for(let k=j;k<=j+1;k++)idx.push(k-3,k,k-2,k-2,k,k+1)
    const a=(i/47)**2
    for(const s of [0,.4,1.85])hues.push(s*.47*a,s*.938*a,s*a)
  }
  geo.setIndex(idx)
  geo.setAttribute('color',new T.Float32BufferAttribute(hues,3))
  const coords=new T.Float32BufferAttribute(new Float32Array(hues.length),3)
  geo.setAttribute('position',coords)
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false
  scene.add(mesh)
  return (t,points)=>{
    mat.opacity=.84*ease(.83,.994,t)*(1-ease(1.11,1.36,t))
    mesh.visible=mat.opacity>0
    if(!mesh.visible)return
    for(let i=0;i<48;i++){
      const {base,tip}=points[Math.round(i/47*(points.length-1))]
      const at=base.clone().lerp(tip,.953)
      coords.setXYZ(i*3,base.x,base.y,base.z)
      coords.setXYZ(i*3+1,at.x,at.y,at.z)
      coords.setXYZ(i*3+2,tip.x,tip.y,tip.z)
    }
    coords.needsUpdate=true
  }
}

function filaments(scene){
  const lines=[]
  let active=0
  return {
    begin(){active=0},
    path(points,color,width,opacity){
      let mesh=lines[active++]
      if(!mesh){
        mesh=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
        lines.push(mesh)
        scene.add(mesh)
      }
      mesh.geometry.dispose()
      mesh.geometry=new T.TubeGeometry(new T.CatmullRomCurve3(points),2*points.length,width,5,false)
      mesh.material.color.copy(color)
      mesh.material.opacity=opacity
      mesh.visible=true
    },
    end(){for(let i=active;i<lines.length;i++)lines[i].visible=false}
  }
}

function magic(scene){
  const rays=filaments(scene),orb=pulse(scene,0x6ce7ff)
  const fragments=flecks(scene,318,new T.Color(.34,2.2,3.8),89)
  const rim=new T.Color(.081,.42,1.46),core=new T.Color(2.5,6,9)
  return (t,age,tip,center)=>{
    const charge=ease(.17,.92,t)*(1-ease(.41,.648,age))
    orb(tip,charge*1.68,.42+.51*charge,charge*1.35)
    const random=seeded(603+Math.floor(t*21))
    function arc(a,b,jitter,size,alpha){
      const pts=[]
      for(let i=0;i<=23;i++){
        const f=i/23,span=jitter*sin(PI*f)
        const p=a.clone().lerp(b,f)
        p.x+=span*(random()-.5)
        p.y+=span*(random()-.5+.27*cos(f*17+t*14))
        p.z+=span*(random()-.5+.21*sin(f*21-t*12))
        pts.push(p)
      }
      rays.path(pts,rim,size*3,.32*alpha)
      rays.path(pts,core,size,alpha)
      return pts
    }
    rays.begin()
    if(charge>.06)for(let i=0;i<3;i++){
      const a=i*2.094+t*9,r=.196*charge
      arc(tip,tip.clone().add(v(cos(a)*r,sin(a)*r,.061*sin(13*t+i))),.062,.0023,charge)
    }
    if(age>-.078&&age<.55){
      const alpha=1-ease(.46,.55,age)
      const end=tip.clone().lerp(center,ease(-.078,0,age))
      const path=arc(tip,end,.18,.0085+.0018*sin(t*48),alpha)
      for(let i=0;i<5;i++){
        const pt=path[6+i*3]
        arc(pt,pt.clone().add(v(.12+random()*.35,(i%2?1:-1)*(.16+random()*.35),.16*random())),.104,.0023,alpha*.72)
      }
    }
    if(age>=0&&age<.85){
      for(let i=0;i<7;i++){
        const angle=i*.898+age*3.3,r=.46+.28*random()
        const p=center.clone().add(v(.11+r*cos(angle),r*sin(angle),.24*sin(i*4.37)))
        arc(center,p,.182,.004+.002*random(),1-ease(.5,.85,age))
      }
    }
    rays.end()
    fragments(age,(a,b,c,d,e)=>{
      const u=age-.46*c
      if(u<0)return
      const angle=2*PI*a+u*(1.7+b*2.5)
      const h=u*(.68+e*1.52)+1.82*d-.18
      const r=(.22+b*.35)*(.56+.7*sin(PI*u))+.26*u
      const p=v(1.48+cos(angle)*r,h,sin(angle)*r)
      const scale=ease(0,.28,u)*(1-ease(.72,1.44,u))*(.0022+.008*e)
      return [p,v(-r*sin(angle),.9,r*cos(angle)),scale,scale*(2+3*c)]
    })
  }
}

function projectile(foe){
  const root=foe.children[0].skeleton.bones[0]
  const source=v(),target=v(2.987,1.221,.069)
  const to=v(0,0,-1)
  let embedded
  return (t,age,{prop,bolt})=>{
    if(t<=.72){
      source.copy(prop.localToWorld(v(0,.116,-.082)))
      bolt.quaternion.copy(prop.getWorldQuaternion(new T.Quaternion()))
      bolt.position.copy(source)
    }else if(!embedded){
      const u=Math.min(1,(t-.72)/.96)
      const end=target.clone().sub(source).normalize()
      const dist=target.distanceTo(source)-.376
      const arc=.089
      const direction=end.clone()
      direction.y+=arc*(1-2*u)*4/dist
      bolt.position.copy(source).addScaledVector(end,dist*u)
      bolt.position.y+=arc*4*u*(1-u)
      bolt.quaternion.setFromUnitVectors(to,direction.normalize())
      bolt.rotateZ(.74*u)
      if(age>=0){
        embedded={
          position:root.worldToLocal(bolt.position.clone()),
          quaternion:root.getWorldQuaternion(new T.Quaternion()).invert().multiply(bolt.quaternion)
        }
      }
    }else{
      bolt.position.copy(root.localToWorld(embedded.position.clone()))
      bolt.quaternion.copy(root.getWorldQuaternion(new T.Quaternion())).multiply(embedded.quaternion)
    }
    return bolt.localToWorld(v(0,0,-.306))
  }
}

export function effects(scene,id,shot,foe){
  const hammer=id==='hammer',bolt=id==='bolt',sword=id==='sword',storm=id==='storm'
  const color=hammer?0xff8a26:sword?0xbcf7cf:bolt?0xa0a4ff:0x6cceff
  const point=hammer?v(.376,1.46,.146):sword?v(.178,.795,.091):bolt?v(2.97,1.221,.081):v(1.074,1.27,.122)
  const flash=pulse(scene,color)
  const sparks=!storm&&flecks(scene,hammer?147:80,new T.Color(color).multiplyScalar(3.6),19)
  const slash=sword&&trail(scene)
  const magicArc=storm&&magic(scene)
  const fly=bolt&&projectile(foe)
  const dust=Array.from({length:storm?0:24},(_,i)=>halo(scene,hammer?0xce9463:0xaaaca3))
  const sparkTime=hammer?.7:sword?.86:.71
  const silk=sword&&filaments(scene)
  const energy=bolt&&halo(scene,0xb8d9ff)
  let pose,flight
  function step(t,age,strike){
    pose=strike
    if(bolt)flight=fly(t,age,pose)
    return flight
  }
  function draw(t,age){
    const power=age<0?0:exp(-age*(hammer?14:11))
    if(bolt){
      energy.position.copy(pose.bolt.localToWorld(v(0,0,-.418)))
      energy.scale.setScalar(.193)
      energy.material.opacity=.43*ease(.7,.88,t)*(1-ease(.013,.11,age))
      point.copy(pose.bolt.localToWorld(v(0,0,-.379)))
    }
    if(storm){
      point.set(foe.position.x-.234,1.27+.27*ease(0,.44,age),.142)
      magicArc(t,age,pose.tip,point)
      const charge=ease(-.04,.035,age)*(1-ease(.4,.82,age))
      flash(point,charge*.65+power,1.88,charge*2.51+power*2)
      return
    }
    flash(point,power*1.5,hammer?1.42:.919,(hammer?4.1:1.61)*power)
    sparks(age,(a,b,c,d,e)=>{
      const u=age-.083*e
      if(u<0||u>.25+d*.63)return
      const angle=2*PI*a
      const speed=(hammer?4.21:2.65)*(.28+.72*b)
      const velocity=v(cos(angle),sin(angle)+.31,c-.32).multiplyScalar(speed)
      const pos=point.clone().addScaledVector(velocity,u)
      pos.y-=3.5*u*u
      velocity.y-=7*u
      const size=(.0026+.0058*e)*(1-ease(.044,.25+.63*d,u))
      return [pos,velocity,size,size*(1+8*b*(1-ease(.03,.27,u)))]
    })
    if(sword){
      slash(t,pose.trail)
      silk.begin()
      if(age>0&&age<.76){
        const rng=seeded(88),u=age/.76
        for(let i=0;i<13;i++){
          const line=[],a=PI*rng(),b=rng(),r=rng()
          for(let j=0;j<10;j++){
            const f=j/9,d=(.4+.66*r)*(.31+u)*(.47+.53*f)
            line.push(v(.21+d*cos(a)+.64*u,.81+d*sin(a)-1.01*u*u+.04*cos(11*f+5*u),.06+(b-.38)*d+.06*sin(6*f+7*u)))
          }
          silk.path(line,new T.Color(.62,.91,.82),.00165,.68*(1-u))
        }
      }
      silk.end()
    }
    const u=age-sparkTime
    for(const [i,h] of dust.entries()){
      const a=i*2.4,r=.17+(i%7)*.063+u*.94
      h.visible=u>.018*(i%8)
      if(!h.visible)continue
      h.position.set(foe.position.x+(hammer?.37:0)+cos(a)*r,.038+u*.215,sin(a)*r)
      h.material.opacity=(hammer?.39:.25)*(1-ease(.17,1.028,u))
      h.scale.set(.51+u*1.9,.19+u*1.04,1)
    }
  }
  return {step,draw}
}
