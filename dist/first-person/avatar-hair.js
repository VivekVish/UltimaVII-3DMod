import * as T from 'three'
import {cropGeometry,maneSurface} from './avatar-mane.js'
import {supportsWear} from './avatar-outfit.js'

const {sin,cos,PI,exp,max,min,abs}=Math
const {smoothstep,clamp,lerp}=T.MathUtils
const V=T.Vector3

// A tile of fine and coarse fibres runs along the guide curves. Mip
// levels keep the pale strands from sparkling at third-person distance.
function fibres(){
  const n=512,m=128,data=new Uint8Array(n*m*4)
  const TAU=PI*2
  for(let i=0;i<m;i++)for(let j=0;j<n;j++){
    const t=i/m,x=j/n
    const a=x*TAU+.062*sin(8*t+TAU*x*2)+.018*sin(21*t+TAU*x*5)
    const band=.062*cos(7*a+2*t)+.089*cos(16*a-3*t)
    const fibre=.14*sin(29*a+2*t)+.118*cos(52*a-3*t)+.087*sin(96*a+t)+.079*cos(156*a-t)
    const h=clamp(.58+band+fibre+.052*cos(21*t+3*a),.12,1)
    const p=(i*n+j)*4
    data[p]=255*h
    data[p+1]=255*(.87*h+.13*h*h)
    data[p+2]=255*(.58*h+.42*h*h)
    data[p+3]=255*clamp(.81+fibre+.12*sin(a*43),.47,1)
  }
  const map=new T.DataTexture(data,n,m)
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.wrapS=T.RepeatWrapping
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

// Measurements in mm in the scout's bind pose, before the neck turn.
// The foremost lock crosses the temple and lands on the front shoulder.
// The rest fan back from an off-centre part to clear the ear and collar.
const guides=[
  [[29,855,110],[-9,888,116],[54,875,107],[81,831,89],[95,780,60],[99,714,51],[118,651,80],[145,604,135],[151,538,155],[133,434,177]],
  [[23,905,88],[21,936,85],[77,902,79],[103,849,61],[112,783,33],[110,714,24],[134,650,70],[166,596,85],[181,525,100],[167,446,135]],
  [[16,938,40],[33,947,28],[88,914,22],[114,855,15],[121,783,6],[120,711,-3],[139,651,8],[179,594,13],[199,535,18],[199,455,23]],
  [[9,941,-31],[34,950,-39],[85,916,-52],[106,851,-62],[109,781,-72],[105,716,-79],[131,649,-94],[164,592,-111],[174,528,-149],[184,428,-203]],
  [[4,907,-90],[32,922,-98],[64,886,-109],[81,834,-117],[85,773,-123],[81,712,-131],[95,651,-151],[113,591,-176],[131,525,-235],[138,405,-292]],
  [[2,861,-122],[19,865,-133],[36,843,-142],[43,803,-149],[42,750,-153],[39,703,-155],[47,647,-173],[58,594,-212],[64,518,-265],[78,381,-311]],
  [[0,867,-119],[0,858,-136],[1,831,-145],[2,802,-153],[4,746,-158],[7,699,-164],[4,645,-191],[1,581,-224],[3,513,-267],[-6,349,-344]]
]

function partedGeometry(rig,helm){
  const {head,portrait}=rig
  const anchor=head.position.clone().add(rig.trunk.pivot)
  const z0=(head.pivot.z+portrait.position.z)*1000
  const y0=(head.pivot.y+portrait.position.y)*1000-760
  const positions=[],colors=[],uv=[],index=[],motion=[]
  let seed=472
  const random=()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
  const base=new T.Color(),side=new V(),out=new V(),normal=new V(),previous=new V()
  function strand(points,kind,tint,gain,scale,width,back,phase){
    const path=new T.CatmullRomCurve3(points)
    const fine=kind==='wisp',under=kind==='under'
    const rows=points.length===5?12:fine?19:under?26:31,col=fine?1:under?3:4
    const sweep=.29+random()*.35,start=random(),b=positions.length/3
    const offset=random()*PI*2
    base.setHex(tint)
    previous.set(0,0,0)
    for(let j=0;j<=rows;j++){
      const v=j/rows
      const p=path.getPoint(v),tangent=path.getTangent(v)
      const height=smoothstep(p.y,630,836)
      normal.set(p.x,max(0,p.y-812)*1.15,p.z-z0*height)
      normal.normalize()
      side.crossVectors(tangent,normal).normalize()
      if(side.dot(previous)<0)side.negate()
      previous.copy(side)
      side.applyAxisAngle(tangent,.14*sin(9*v+offset)+.18*sin(6*v+phase))
      out.crossVectors(side,tangent).normalize()
      if(out.dot(normal)<0)out.negate()
      const taper=1-smoothstep(v,under?.88:.69,1)
      const spread=.075+.925*smoothstep(v,0,.19)
      const w=width*spread*(.93+.07*cos(21*v+offset))*taper
      const ridge=(fine?.21:under?.125:.163)*w
      const shine=gain*(.57+.43*smoothstep(v,0,.175))*(.93+.07*cos(22*v+offset))
      const free=1-smoothstep(p.y,467,753)
      if(free>0)motion.push(positions.length,col+1,free,phase,back)
      for(let i=0;i<=col;i++){
        const u=i/col,s=u*2-1
        const swell=(1-s*s+.054*cos(12*s+5*v))*ridge
        const span=w*(s+.041*sin(9*v+phase))
        const x=p.x+span*side.x+swell*out.x
        const y=p.y+span*side.y+swell*out.y
        const z=p.z+span*side.z+swell*out.z
        positions.push(x*.001-head.pivot.x,y*.001-head.pivot.y,z*.001-head.pivot.z)
        const shade=shine*(1-.16*abs(s)**2)*scale
        const opacity=under?1:fine?.88:1-.68*abs(s)**2
        colors.push(base.r*shade,base.g*shade,base.b*shade,opacity*(.32+.68*smoothstep(v,0,.051)))
        uv.push(start+sweep*u+.016*sin(16*v+phase),v)
        if(i&&j){
          const d=b+j*(col+1)+i,a=d-col-2
          index.push(a,a+1,d-1,a+1,d,d-1)
        }
      }
    }
  }
  for(const k of [-1,1]){
    function section(u,kind){
      const fine=kind==='wisp',under=kind==='under'
      const f=clamp(u,0,.99999)*6,j=f|0
      const points=[],phase=2*PI*random()
      const thick=under?-3:fine?6+random()*6:1+5*random()
      const shade=.93+.14*random()
      const front=1-smoothstep(u,0,.26),rear=smoothstep(u,.39,.91)
      const drop=(fine?52*random():under?17:56*(random()-.41))-32
      const wave=under?1:fine?7:2+3*random()
      const split=thick*(1.05-.32*u)
      const splayed=random()-.5
      for(let i=0;i<10;i++){
        const p=guides[j][i],q=guides[j+1][i]
        const mix=n=>lerp(p[n],q[n],f-j)
        const h=smoothstep(i,3,8),crown=1-smoothstep(i,1,5)
        const t=1-smoothstep(i,4,8)
        const angle=phase+i*1.87
        const spread=wave*(.54+.46*h)
        let x=mix(0),y=mix(1),z=mix(2)
        if(i===1)x+=k*6
        else if(i===2)x+=k*2
        x=k*x*.989+spread*sin(angle)
        x+=lerp(k*thick*(1-rear),0,crown)+h*splayed*33
        y+=y0*t+split*crown+drop*smoothstep(i,7,9)
        y+=5*cos(angle+1.2)*(1-h)
        z+=lerp(z0,0,1-t)+thick*(front-rear)+spread*.78*cos(angle)
        if(i===0){
          x=(1-u)*20+1.7*sin(23*u)+k*(under?-3:1)
          y+=lerp(17,0,smoothstep(u,0,.16))
          z-=lerp(20,0,smoothstep(u,0,.16))
        }
        if(i===1&&u<.17&&k>0)x+=39*front
        if(i===9)z+=rear*min(32,drop*.48)
        if(i>=8)z+=front*(i===8?18:26)
        if(helm){
          if(i<5)continue
          const low=(rig.helmetFit?.eyes??.781)*1000-(helm===2?111:50)
          if(i===5){
            const a=lerp(helm===2?1.55:1.26,PI,u)
            x=k*(80-10*front)*sin(a)
            y=low+(helm===2?42+18*front:21)
            z=113*cos(a)+z0*.86
          }
          if(i===6){
            x*=helm===2?.78:.86
            y=min(y,low-(helm===2?36:21))
            z=lerp(z,z0*.86+126*cos(lerp(helm===2?1.5:1.29,PI,u)),.65)
          }
        }
        const low=1-t
        const shift=(head.pivot.z-anchor.z)*1000
        x=lerp(x,x/head.scale.x,low)
        z=lerp(z,(z-head.pivot.z*1000+shift)/head.scale.z+head.pivot.z*1000,low)
        y+=low*(head.pivot.y-anchor.y)*1000
        points.push(new V(x,y,z))
      }
      const tint=under?0xc5a57c:fine?0xf7dcad:random()>.41?0xe6c590:0xceb389
      const width=fine?.36+random()*.64:under?21:5+7*random()
      strand(points,kind,tint,shade,under?.81:1.04,width,rear,phase)
    }
    for(let i=0;i<=17;i++)section(i/17,'under')
    for(let i=0;i<42;i++)section((i+random()*.7)/42,'lock')
    for(let i=0;i<40;i++)section(random(),'wisp')
  }
  const g=new T.BufferGeometry()
  g.setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  g.computeVertexNormals()
  // Soften the transitions between layers on the crown. Orient the
  // local normal before blending, since the card may be double sided.
  const n=g.attributes.normal
  for(let i=0;i<n.count;i++){
    const y=positions[i*3+1]+head.pivot.y
    const soften=.46*smoothstep(y,.77,.89)
    if(!soften)continue
    normal.fromBufferAttribute(n,i)
    out.fromArray(positions,i*3)
    out.y=y-.785
    out.normalize()
    if(out.dot(normal)<0)out.negate()
    normal.lerp(out,soften).normalize()
    n.setXYZ(i,normal.x,normal.y,normal.z)
  }
  return {g,rest:new Float32Array(positions),motion:new Float32Array(motion)}
}

// The cropped male scan includes a raised quiff. Trim only the hair
// above the brow and ears on the player's own copy of the bust.
function trim(portrait){
  const original=portrait.geometry
  const g=portrait.geometry=original.clone()
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const front=smoothstep(y,.32,.56)*smoothstep(z,.15,.52)
    const side=smoothstep(abs(x),.32,.48)*smoothstep(y,.02,.31)*smoothstep(z,-.08,.06)
    const crest=smoothstep(y,.48,.925)
    p.setXYZ(i,x*(1-.10*side-.03*crest),y-.114*crest,z-.083*front)
  }
  // The cropped style also has baked black roots. Match these to
  // the new undercoat at the temple, leaving brows and eyes untouched.
  const material=portrait.material[0],old=material.onBeforeCompile,oldKey=material.customProgramCacheKey
  const key=material.customProgramCacheKey()
  material.onBeforeCompile=function(shader,renderer){
    old.call(this,shader,renderer)
    shader.vertexShader='varying vec3 scalpCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nscalpCoord=position;')
    shader.fragmentShader='varying vec3 scalpCoord;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float temple=smoothstep(.344,.41,abs(scalpCoord.x))*smoothstep(-.04,.005,scalpCoord.y);
      float roots=max(temple,smoothstep(.324,.4,scalpCoord.y));
      roots*=1.-smoothstep(.028,.096,diffuseColor.r);
      diffuseColor.rgb+=roots*vec3(.115,.069,.033);`)
  }
  material.customProgramCacheKey=()=>key+'-gold'
  return ()=>{
    g.dispose()
    portrait.geometry=original
    material.onBeforeCompile=old
    material.customProgramCacheKey=oldKey
  }
}

export function avatarHair(rig,female){
  if(!rig?.portrait)return {pose(){},dispose(){}}
  const {head}=rig
  // The crop fits under the headgear and turns with the head bone.
  // Only the longer style needs the pack and shoulder deformation.
  if(!female){
    const untrim=!rig.portrait.userData.hero&&trim(rig.portrait)
    const mesh=new T.Mesh(cropGeometry(rig),maneSurface())
    mesh.name='Golden locks'
    mesh.castShadow=mesh.receiveShadow=true
    head.add(mesh)
    return {
      pose(time,dt,helmet){mesh.visible=!supportsWear(helmet,0)},
      dispose(){
        mesh.removeFromParent()
        mesh.geometry.dispose()
        mesh.material.map.dispose()
        mesh.material.dispose()
        if(untrim)untrim()
      }
    }
  }
  const surface=new T.MeshStandardMaterial({map:fibres(),vertexColors:true,roughness:.55,alphaTest:.42,side:T.DoubleSide})
  let old=-1,mesh,shape,ride=0,swing=0,heading=0
  const inverse=new T.Quaternion(),body=new V(),base=new V()
  function pose(time,dt,helmet,pack,move){
    // Skip deformation in first person. The preview has no movement input.
    if(move&&rig.root?.parent?.parent?.visible===false){
      heading=move.yaw??0
      ride=swing=0
      return
    }
    const fit=!supportsWear(helmet,0)?0:helmet===444||helmet===539?2:1
    if(old!==fit){
      old=fit
      shape?.g.dispose()
      shape=partedGeometry(rig,fit)
      if(!mesh){
        mesh=new T.Mesh(shape.g,surface)
        mesh.name='Golden locks'
        mesh.castShadow=mesh.receiveShadow=true
        mesh.frustumCulled=false
        head.add(mesh)
      }else mesh.geometry=shape.g
    }
    const {g,rest,motion}=shape
    const p=g.getAttribute('position')
    const active=!!move&&!move.warp&&dt>0&&dt<.3
    const speed=active?clamp((move.travel||0)/dt,0,6):0
    const yaw=move?.yaw??0
    const turn=active?Math.atan2(sin(yaw-heading),cos(yaw-heading))/dt:0
    heading=yaw
    ride=active?lerp(ride,speed,1-exp(-8*dt)):0
    swing=active?lerp(swing,clamp(turn,-5,5),1-exp(-7*dt)):0
    inverse.copy(head.quaternion).invert()
    // Neighbouring fibres share a guide. Solve drift once for each
    // moving row, with a fixed root and increasing freedom at the tips.
    for(let i=0;i<motion.length;i+=5){
      const first=motion[i],end=first+motion[i+1]*3
      const f=motion[i+2],phase=motion[i+3],back=motion[i+4]
      const drape=pack?back*smoothstep(f,.14,1):0
      const dx=f*(.004*sin(3*time+phase-3*f)+.012*swing)
      const dz=f*(.003*cos(4*time+phase)-ride*(.003+.003*back))
      for(let j=first;j<end;j+=3){
        base.fromArray(rest,j)
        body.copy(base).multiply(head.scale).applyQuaternion(inverse).divide(head.scale)
        base.lerp(body,f*.9)
        base.y+=drape*max(0,-base.y-.028)
        base.z+=drape*clamp(-base.z-.10,0,.065)
        p.setXYZ(j/3,base.x+dx,base.y,base.z+dz)
      }
    }
    p.needsUpdate=true
  }
  function dispose(){
    mesh?.removeFromParent()
    shape?.g.dispose()
    surface.map.dispose()
    surface.dispose()
  }
  return {pose,dispose}
}
