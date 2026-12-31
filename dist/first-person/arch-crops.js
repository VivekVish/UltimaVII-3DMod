import * as T from 'three'
import {clothTime} from './arch-materials.js'

const {sin,cos,PI}=Math
const models=new Map()
function randomAt(x,z){
  let s=Math.imul(x+113,4408097)^Math.imul(z+97,9588973)
  return ()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296
}

// Shape 423 alternates growing, ripe and cut plants. Its fourth frame
// in each set is the short tuft left after the farmer cuts the stalks.
const green=new Set([0,1,2,4,5,6,9,12,13,14,16])
export function cropStage(shape,frame){
  const f=frame&31
  if(shape===302)return 'pumpkin'
  if(shape!==423)return null
  return (f&3)===3?'stubble':green.has(f)?'green':'ripe'
}

function shape(){
  const p=[],colors=[],indices=[]
  function point(x,y,z,color,k=1){
    p.push(x,y,z)
    colors.push(color.r*k,color.g*k,color.b*k)
    return p.length/3-1
  }
  function quad(a,b,c,d){indices.push(a,b,c,a,c,d)}
  // Build a tapered ribbon from successive centre points, with the
  // highlights carried all the way up from the shaded foot of each blade.
  function blade(angle,sections,color){
    let previous
    for(const [x,y,z,r,k] of sections){
      const u=cos(angle)*r,v=sin(angle)*r
      const a=point(x-u,y,z-v,color,k)
      point(x+u,y,z+v,color,k*.88)
      if(previous!==undefined)quad(previous,a,a+1,previous+1)
      previous=a
    }
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }
  return {point,quad,blade,finish,get count(){return p.length/3}}
}

function grain(stage,close,stems){
  const g=shape(),rnd=randomAt(429,81),stubble=stage==='stubble'
  const straw=new T.Color(stage==='green'?0x88a03d:0xe0ac49)
  const seed=new T.Color(stage==='green'?0xdab956:0xffda76)
  const count=stubble?36:close?32:18
  for(let i=0;i<count;i++){
    const a=2.4*i,r=.61*Math.sqrt((i+.3)/count),angle=a+rnd()-.5
    const x=r*cos(a),z=r*sin(a)
    const dx=cos(angle),dz=sin(angle)
    const h=stubble?.08+rnd()*.16:.91+rnd()*.39-.15*r
    const k=.71+.43*rnd(),lean=h*(.046+.31*r)
    const tip=[x+dx*lean,h,z+dz*lean]
    const stalk=t=>[x+dx*lean*t*t,h*t,z+dz*lean*t*t]
    const width=stubble?.018:close?.012:.019
    // Only the handful of wheat plants actually being reaped need a
    // seam in each stalk. Leave the rest of the field instanced.
    const root=[x,-.012,z,width,.26]
    let base=root
    if(stems){
      base=[...stalk(.136/h),width*.96,.38]
      for(const b of [angle,angle+PI*.5])g.blade(b,[root,base],straw)
      stems.push({start:g.count})
    }
    for(const b of [angle,angle+PI*.5]){
      g.blade(b,[base,[...stalk(.55),width*.84,k*.71],[...tip,width*.63,k]],straw)
    }
    if(stubble)continue
    for(let j=0;j<(close?3:2);j++){
      const t=.09+.19*j+.13*rnd(),[u,v,w]=stalk(t)
      const b=a+2.7*j+rnd(),l=.19+rnd()*.17
      const side=(d,y)=>[u+cos(b)*l*d,v+y*l,w+sin(b)*l*d]
      g.blade(b+PI*.5,[[u,v,w,.009,k*.32],[...side(.25,.69),.043,k*.75],
        [...side(.71,.97),.032,k],[...side(1.2,.33+rnd()*.53),.001,k*.58]],straw)
    }
    // Drooping heads with overlapping rows of kernels and fine awns.
    const head=t=>[tip[0]+dx*t*(.04+t*.056),tip[1]+t*.174,tip[2]+dz*t*(.04+t*.056)]
    for(const b of [angle,angle+PI*.5]){
      const ear=[[...head(-.06),.009,k*.62]]
      if(close){
        for(let j=0;j<5;j++){
          const t=.18*j
          ear.push([...head(t+.07),.032-.008*t,k*1.16],[...head(t+.16),.019,k*.75])
        }
      }else ear.push([...head(.22),.038,k],[...head(.7),.031,k*1.12])
      ear.push([...head(1.06),.001,k])
      g.blade(b,ear,seed)
      if(close)for(const s of [-1,1]){
        const [u,v,w]=head(.78)
        g.blade(b,[[u,v,w,.004,k],[u+dx*.066+s*cos(b)*.049,v+.112,w+dz*.066+s*sin(b)*.049,.0005,k]],seed)
      }
    }
    if(stems)stems.at(-1).end=g.count
  }
  return g.finish()
}

export function reapingGrain(stage){
  const stems=[]
  return {geometry:grain(stage,true,stems),stems}
}

function pumpkin(){
  const g=shape(),leaf=new T.Color(0x668134),skin=new T.Color(0xed761c)
  const n=64
  for(let j=0;j<=12;j++)for(let i=0;i<n;i++){
    const a=i*2*PI/n,b=j*PI/12,rib=.5+.5*cos(8*a)
    const r=sin(b)*(.32+.044*rib)
    const y=.268+.273*cos(b)-.067*Math.exp(-b*b*9)
    const k=g.point(cos(a)*r,y,sin(a)*r,skin,(.47+.52*rib)*(.84+.31*cos(b)))
    if(j>0){
      const q=j*n+(i+1)%n
      g.quad(k-n,q-n,q,k)
    }
  }
  for(let i=0;i<5;i++){
    const b=1.26*i
    g.blade(b,[[0,.449,0,.039,.42],[.039,.556,.028,.028,.77],[.081,.6,.01,.018,.57]],leaf)
    const vine=(d,h)=>[d*cos(b),h,d*sin(b)]
    const r=.41+.047*sin(2*b)
    g.blade(b+PI*.5,[[...vine(.12,.035),.013,.27],[...vine(.32,.024),.021,.56],
      [...vine(r,.064),.118,.89],[...vine(r+.069,.088),.093,1.1],
      [...vine(r+.18,.008),.002,.64]],leaf)
  }
  return g.finish()
}

// Apply the same gust to each head and its shadow. Soil and cut stems
// stay almost motionless. Phase is continuous across the field.
function breeze(shader){
  shader.uniforms.fieldTime=clothTime
  shader.vertexShader='uniform float fieldTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec2 p=instanceMatrix[3].xz+mat3(instanceMatrix)[0].xz*position.x+mat3(instanceMatrix)[2].xz*position.z;
    float gust=.57+.44*sin(dot(p,vec2(.87,.48))-fieldTime*1.94);
    float sway=gust*.079+.021*sin(dot(p,vec2(1.57,2.23))-fieldTime*3.36);
    transformed+=transpose(mat3(instanceMatrix))*vec3(sway,0.,sway*.46)*position.y*position.y;
  `)
}
const crop=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
crop.onBeforeCompile=depth.onBeforeCompile=breeze
const fruit=new T.MeshStandardMaterial({vertexColors:true,roughness:.76,side:T.DoubleSide})

export function addCrops(group,plants){
  const runs=new Map()
  for(const [s,f,x,y,z,near] of plants){
    const stage=cropStage(s,f),close=near&&stage!=='stubble'&&stage!=='pumpkin'
    const key=stage+(close?'-close':'')
    if(!runs.has(key))runs.set(key,{stage,close,items:[]})
    runs.get(key).items.push({x,y,z,f:f&31})
  }
  const pose=new T.Object3D()
  for(const [key,{stage,close,items}] of runs){
    const squash=stage==='pumpkin'
    if(!models.has(key))models.set(key,squash?pumpkin():grain(stage,close))
    const mesh=new T.InstancedMesh(models.get(key),squash?fruit:crop,items.length)
    if(!squash){
      group.userData.hasGrain=true
      mesh.userData.grain=stage
    }
    mesh.name='Field '+key
    mesh.receiveShadow=true
    mesh.castShadow=close||squash
    if(!squash)mesh.customDepthMaterial=depth
    items.forEach(({x,y,z,f},i)=>{
      const rnd=randomAt(2*x,2*z)
      pose.position.set(x,y,z)
      pose.rotation.y=rnd()*2*PI
      const width=.91+.16*rnd()
      const height=.83+.22*rnd()
      const scale=squash?([0,3,8].includes(f)?.69:1):1
      pose.scale.set(width*scale,height*scale,width*scale)
      pose.updateMatrix()
      mesh.setMatrixAt(i,pose.matrix)
      const tint=squash&&f>=6?0x875d42:stage==='green'?0xd9ffb4:f%3===1?0xffcf7c:0xffefbd
      mesh.setColorAt(i,new T.Color(tint).multiplyScalar(.8+.42*rnd()))
    })
    group.add(mesh)
  }
}
