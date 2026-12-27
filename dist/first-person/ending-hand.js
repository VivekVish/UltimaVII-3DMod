// One connected control cage per hand. The webs between the digits are
// shared edges of the palm, even when the fingers curl back toward it.
import * as T from 'three'

// Catmull-Clark weights depend only on adjacency. Cache the stencils so
// changing a knuckle angle only moves vertices and recalculates normals.
function subdivide(count,faces){
  const weights=Array.from({length:count},()=>new Map())
  const edges=new Map(), refined=[]
  const add=(i,j,w)=>weights[i].set(j,(weights[i].get(j)||0)+w)
  const degree=new Uint8Array(count)
  for(const {loop} of faces)for(const i of loop)degree[i]++
  degree.forEach((n,i)=>add(i,i,1-2/n))
  for(const {loop,nail} of faces){
    const center=weights.push(new Map())-1
    const mid=loop.map((i,k)=>{
      const j=loop[(k+1)%loop.length]
      const key=Math.min(i,j)*count+Math.max(i,j)
      if(!edges.has(key)){
        const e=weights.push(new Map())-1
        edges.set(key,e)
        add(e,i,.25)
        add(e,j,.25)
      }
      const edge=edges.get(key)
      const w=1/(degree[i]*degree[i])
      add(i,j,w)
      add(center,i,1/loop.length)
      for(const v of loop){
        add(edge,v,.25/loop.length)
        add(i,v,w/loop.length)
      }
      return edge
    })
    loop.forEach((v,k)=>refined.push({loop:[v,mid[k],center,mid[(k+loop.length-1)%loop.length]],nail}))
  }
  const indices=[],coeff=[],offset=[0]
  for(const terms of weights){
    for(const [j,w] of terms){indices.push(3*j);coeff.push(w)}
    offset.push(indices.length)
  }
  const base=Uint32Array.from(offset),src=Uint32Array.from(indices),scale=Float32Array.from(coeff)
  const data=new Float32Array(3*weights.length)
  function smooth(input){
    for(let i=0;i<base.length-1;i++){
      let x=0,y=0,z=0
      for(let k=base[i];k<base[i+1];k++){
        const j=src[k],s=scale[k]
        x+=input[j]*s
        y+=input[j+1]*s
        z+=input[j+2]*s
      }
      data[3*i]=x;data[3*i+1]=y;data[3*i+2]=z
    }
    return data
  }
  return {data,smooth,faces:refined,count:weights.length}
}

// Height along the palm, width across the metacarpals and thickness.
// A full thenar pad on the thumb side and a shallow cup in the centre.
const palmRows=[
  [-.48,.184,.152],[-.36,.231,.186],[-.24,.342,.208],
  [-.096,.424,.228],[.07,.456,.205],[.21,.473,.165],[.319,.472,.139]
]
const knuckles=[-.315,-.07,.163,.37]
const spread=[.31,.084,-.112,-.374]
const lengths=[.88,.975,.89,.727,.765]
const radii=[.118,.12,.11,.098,.141]

// Distance along the digit, cross section radius, joint index. Each
// digit bends about the middle of a broad knuckle and narrows at the tip.
const sections=[
  [.091,1.02,0],[.22,.97,0],[.354,.92,0],[.429,1.013,.5],
  [.51,.881,1],[.631,.815,1],[.701,.854,1.5],[.774,.768,2],
  [.84,.798,2],[.937,.729,2],[.989,.52,2],[1.02,.205,2]
]

export function createHand(parent,skin,claw,side){
  const points=[],faces=[]
  const vertex=(x=0,y=0,z=0)=>points.push(new T.Vector3(x,y,z))-1
  function join(a,b,skip=Infinity,nail=false){
    for(let i=0;i<skip&&i<a.length;i++){
      const j=(i+1)%a.length
      faces.push({loop:[a[i],a[j],b[j],b[i]],nail:nail&&(i===4||i===5)})
    }
  }
  const palm=palmRows.map(([h,w,d],j)=>{
    const row=[]
    for(let i=0;i<20;i++){
      if(j===3&&i===19)continue // inside the thumb opening
      const u=i===9?1:i===19?-1:((i<9?i:18-i)-4)/4
      const x=w*u
      const edge=1-.31*u**4
      const ridge=(i%2?.022:-.017)*Math.min(1,j*.35)
      const pad=.117*Math.exp(-((u+.56)**2*7+h*h*27))
      const cup=.072*Math.exp(-(u*u*6+h*h*28))
      const y=h-(j>=5?.05*u*u+.032*u:0)
      const outer=.047*Math.exp(-((u-.59)**2*8+h*h*22))
      const crease=j===4?.054*Math.exp(-((u-.26)**2)*1.5):0
      const z=i===9||i===19?.018:i<9?
        d*edge+pad+outer-cup+ridge-crease:-d*edge*.81-.66*ridge
      row.push(vertex(x,y,z))
    }
    return row
  })
  faces.push({loop:[...palm[0]].reverse()})
  for(let j=1;j<palm.length;j++)join(palm[j-1],palm[j],j===3||j===4?18:20)

  const top=palm.at(-1)
  const webs=[top[19]]
  for(const i of [2,4,6]){
    const p=points[top[i]]
    webs.push(vertex(p.x,p.y+.053,.006))
  }
  webs.push(top[9])
  const fingers=[]
  for(let k=0;k<5;k++){
    const i=2*k
    let previous=k===4?
      [palm[2][0],palm[3][0],palm[4][0],palm[4][19],palm[4][18],palm[3][18],palm[2][18],palm[2][19]]:
      [top[i],top[i+1],top[i+2],webs[k+1],top[16-i],top[17-i],top[18-i],webs[k]]
    const rings=sections.map(([t])=>{
      const ring=Array.from({length:8},()=>vertex())
      join(previous,ring,8,t>=.84)
      previous=ring
      return ring
    })
    faces.push({loop:previous})
    fingers.push(rings)
  }
  const coarse=subdivide(points.length,faces)
  const fine=subdivide(coarse.count,coarse.faces)
  const geometry=new T.BufferGeometry()
  const idx=[],nails=[]
  for(const {loop:[a,b,c,d],nail} of fine.faces)(nail?nails:idx).push(a,b,c,a,c,d)
  geometry.setIndex(idx.concat(nails))
  geometry.addGroup(0,idx.length,0)
  geometry.addGroup(idx.length,nails.length,1)
  const pos=new T.BufferAttribute(fine.data,3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',pos)
  const hand=new T.Mesh(geometry,[skin,claw])
  hand.name=side<0?'Guardian sweeping hand':'Guardian bracing hand'
  hand.scale.x=side
  hand.frustumCulled=false
  parent.add(hand)

  const angle=new T.Euler(),rotation=new T.Quaternion()
  const origin=new T.Vector3(),axis=new T.Vector3(),joint=new T.Vector3()
  const wrist=new T.Vector3(),arm=new T.Vector3(),rest=new T.Vector3(0,-1,0)
  const input=new Float32Array(points.length*3)
  const circle=Array.from({length:8},(_,i)=>[Math.sin((i-1)*Math.PI/4),Math.cos((i-1)*Math.PI/4)])
  return (position,quaternion,curl,elbow,measureOnly=false)=>{
    wrist.set(0,-.33,0).applyQuaternion(quaternion).add(position)
    // The heel turns partway toward the forearm as the hand sweeps down.
    if(elbow){
      arm.subVectors(elbow,wrist).applyQuaternion(rotation.copy(quaternion).invert())
      arm.x*=side
      // Avoid inverting the cuff through an extreme wrist bend.
      arm.normalize().lerp(rest,.54).normalize()
    }else arm.copy(rest)
    rotation.setFromUnitVectors(rest,arm)
    for(let i=0;i<20;i++){
      const p=points[palm[1][i]]
      points[palm[0][i]].set(p.x*.72,-.147,p.z*.83).applyQuaternion(rotation)
      points[palm[0][i]].y-=.33
    }
    for(let k=0;k<5;k++){
      const thumb=k===4
      const roll=thumb?1.21-.25*curl:spread[k]*(1-.71*curl)
      const turn=thumb?.65+.29*curl:(k-1.45)*.043
      const bend=thumb?[.20+.37*curl,.31+1.02*curl,.42+1.70*curl]:
        [-.056+.034*k+.84*curl,.04+.046*k+2.07*curl,.131+.058*k+2.88*curl]
      if(thumb)origin.set(-.396,-.092,.067)
      else origin.set(knuckles[k],points[top[2*k+1]].y,.013)
      let distance=0
      for(let j=0;j<sections.length;j++){
        const [t,r,segment]=sections[j]
        const a=Math.floor(segment)
        rotation.setFromEuler(angle.set(bend[a],turn,roll,'ZYX'))
        axis.set(0,1,0).applyQuaternion(rotation)
        origin.addScaledVector(axis,(t-distance)*lengths[k])
        distance=t
        if(segment!==a)rotation.setFromEuler(angle.set((bend[a]+bend[a+1])*.5,turn,roll,'ZYX'))
        for(let i=0;i<8;i++){
          const [x,z]=circle[i]
          const radius=r*radii[k]
          // A curved cuticle and a pad slightly wider than the nail.
          const cuticle=j===7&&i===5?-.042:0
          const depth=z<0?(j>7?.955:.91):1.04
          points[fingers[k][j][i]].set(x*radius,cuticle,z*radius*depth)
            .applyQuaternion(rotation).add(origin)
        }
      }
    }
    // A preliminary floor-contact query needs only the fingertip cage.
    if(!measureOnly){
      hand.position.copy(position)
      hand.quaternion.copy(quaternion)
      points.forEach((p,i)=>p.toArray(input,3*i))
      fine.smooth(coarse.smooth(input))
      pos.needsUpdate=true
      geometry.computeVertexNormals()
    }
    let tipY=Infinity
    for(const finger of fingers)for(let j=finger.length-3;j<finger.length;j++)for(const i of finger[j]){
      joint.copy(points[i])
      joint.x*=side
      tipY=Math.min(tipY,joint.applyQuaternion(quaternion).y+position.y)
    }
    return {wrist,tipY}
  }
}
