import * as T from 'three'
import {createChristopher} from './christopher.js'
import {staticPortrait} from './people-humans.js'

const {abs,sin,cos}=Math
const {smoothstep}=T.MathUtils
const poses=new Map()

function spread(x,y,z){
  const amount=smoothstep(abs(x),.36,.92)
  return [x*(.92+amount*.127),Math.max(.007,y*.91-.008),
    z+amount*(z>0?-.04:.161)+.034*x]
}

// Frame 1 has bare forearms and shins. Keep the hands and feet of
// the original sculpt, replacing the full sleeves and trouser legs.
function bareLimbs(skin,cloth){
  const p=cloth.geometry.attributes.position,indices=cloth.geometry.index.array
  const keep=[]
  for(let i=0;i<indices.length;i+=3){
    const j=indices[i]
    if(abs(p.getX(j))<.324)keep.push(j,indices[i+1],indices[i+2])
  }
  cloth.geometry.setIndex(keep)
  const {position,color}=skin.geometry.attributes
  const points=Array.from(position.array),tints=Array.from(color.array),index=Array.from(skin.geometry.index.array)
  for(const s of [-1,1]){
    const section=(rows,offset)=>{
      for(let i=0;i<rows.length;i++){
        const [x,h,z,r]=rows[i],start=points.length/3
        for(let j=0;j<16;j++){
          const a=j*Math.PI/8,k=.83+.16*sin(a),w=cos(a)*r*.707
          points.push(...spread(s*(x+w),h+r*.97*sin(a),z+offset-Math.sign(z)*w))
          tints.push(.493*k,.267*k,.186*k)
          const u=start+j,v=start+(j+1)%16
          if(i)index.push(u-16,u,v-16,v-16,u,v)
        }
      }
    }
    section([[.447,.106,-.423,.082],[.518,.102,-.49,.071],[.617,.092,-.581,.058],
      [.648,.089,-.598,.063],[.716,.081,-.66,.061],[.812,.077,-.752,.042],
      [.91,.074,-.84,.035]],s>0?.069:0)
    section([[.457,.127,.549,.103],[.522,.113,.62,.085],[.575,.11,.68,.079],
      [.626,.097,.741,.091],[.665,.09,.799,.085],[.729,.072,.88,.056],
      [.803,.072,.962,.049]],s<0?.052:-.032)
  }
  skin.geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  skin.geometry.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  skin.geometry.deleteAttribute('normal')
  skin.geometry.setIndex(index)
}

// 867:1 and :2 share the stable sculpt's arrangement on the ground.
// Work on its private geometry copies only. No actor, rig or equipment
// is spawned for either of the two original scenery records.
function tailor(group,tania){
  const [skin,cloth,tissue]=group.children
  for(const mesh of [skin,cloth,tissue]){
    const {position:p,color:c}=mesh.geometry.attributes
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=abs(x)
      const r=c.getX(i),g=c.getY(i),b=c.getZ(i)
      const leg=z>0
      if(tania)p.setXYZ(i,...spread(x,y,z))
      else p.setXYZ(i,x*(1+.064*smoothstep(a,.39,.96)),Math.max(.007,y-.008),
        z+.048*x+(leg?-.047:0)*smoothstep(a,.22,.67))
      if(mesh===skin){
        // A gathered linen top in frame 1. The dark plum waistcoat
        // in frame 2 has gold piping along its open edges.
        if(z<-.195&&z>-.527&&a<.235&&g>.024){
          const seam=a+.24*(z+.37)
          const shade=(.45+g*1.7)*(.88+.09*cos(x*132+z*8))
          if(!tania&&seam>.135)c.setXYZ(i,.17*shade,.022*shade,.125*shade)
          else if(!tania&&seam>.112)c.setXYZ(i,.63*shade,.29*shade,.054*shade)
          else c.setXYZ(i,.79*shade,.685*shade,.527*shade)
        }else c.setXYZ(i,r*.91,g*.81,b*.72)
      }else if(mesh===cloth){
        if(!tania&&leg&&b>r)c.setXYZ(i,b*.169,b*.73,b*.083)
        else if(!tania&&!leg&&a<.35)c.setXYZ(i,r*.37,g*.067,b*.4)
        else if(!tania&&!leg&&a>.839&&a<.906)c.setXYZ(i,r*.99,g*.611,b*.158)
      }
    }
  }
  if(tania)bareLimbs(skin,cloth)
  for(const mesh of [skin,cloth,tissue])mesh.geometry.computeVertexNormals()
}

// A blue skirt spreads in uneven pleats from the waist over the floor.
function skirt(material){
  const geo=new T.PlaneGeometry(2,1,56,28)
  const p=geo.attributes.position,colors=[]
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),t=.5-p.getY(i),h=abs(u)
    const fold=cos(15*u+1.5*t)+.38*sin(39*u-4*t)+.15*sin(63*u+6*t)
    const side=smoothstep(h,.45,1)
    const x=u*(.235+.306*t)-.098*t*t
    const z=.14+t*(.92-.099*h+.024*fold)+.043*u
    const y=.019+.261*(1-smoothstep(t,0,.87))*(1-.85*side)+(.017+.009*t)*(1+fold)
    const k=(.64+.28*fold)*(.71+.28*(1-side))
    p.setXYZ(i,x,Math.max(.011,y),z)
    if(t>.92&&t<.99)colors.push(.4*k,.214*k,.092*k)
    else colors.push(.024*k,.065*k,.421*k)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,material)
  mesh.name='Pleated blue skirt'
  return mesh
}

function hair(){
  // Taper the dark locks into separate waves over the floor.
  const geo=new T.BufferGeometry(),points=[],colors=[],index=[]
  for(let i=0;i<86;i++){
    const a=-2.44+i*.057,phase=sin(i*3.9),len=.17+.037*cos(i*2.7)+.025*sin(4*a)
    for(let j=0;j<=11;j++){
      const base=points.length/3,t=j/11
      const r=.047+t*len,angle=a+.288*sin(a*3+t*5)+.06*phase
      const w=(.019+.006*phase)*(1-t**3)+.001
      for(const k of [-1,0,1]){
        points.push(-.03+r*sin(angle)*1.31+k*w*cos(angle),
          .01+(.072+.012*phase-.011*abs(k))*(1-t)+.009*t*(1+cos(t*9+phase)),
          -.787-r*cos(angle)*.82+k*w*sin(angle))
        const shade=(1-.33*abs(k))*(.88+.25*phase+.18*cos(j+phase))
        colors.push(.052*shade,.025*shade,.017*shade)
      }
      if(j)for(const u of [base,base+1])index.push(u-3,u,u+1,u-3,u+1,u-2)
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.84,side:T.DoubleSide}))
}

function portrait(group,tania){
  const old=group.children[3]
  if(old){
    group.remove(old)
    old.geometry.dispose()
  }
  const head=staticPortrait(tania?'waves':'villager')
  if(!head)return
  head.name=tania?'Tania':'Frederico'
  head.scale.setScalar(tania?.2:.207)
  head.rotation.set(-Math.PI/2,tania?.38:-.46,tania?-.102:.065)
  head.position.set(tania?.003:.022,.147,-.789)
  head.updateMatrix()
  const p=head.geometry.attributes.position,colors=[],q=new T.Vector3()
  head.geometry.setAttribute('features',p.clone())
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const neck=smoothstep(-y,.43,.87)
    const dark=smoothstep(-y+.038*sin(x*23),.46,.72)
    colors.push(.69-.5*dark,.626-.591*dark,.644-.594*dark)
    q.set(x*(1-.63*neck),y+neck*(.135+.085*sin(x*24+z*27)),z*(1-.64*neck)).applyMatrix4(head.matrix)
    q.y-=neck*.042
    p.setXYZ(i,q.x,Math.max(.008,q.y),q.z)
  }
  const front=new T.Vector3(0,.07,1).applyQuaternion(head.quaternion)
  head.position.set(0,0,0)
  head.quaternion.identity()
  head.scale.setScalar(1)
  head.material.vertexColors=true
  head.material.normalMap=null
  // The source maps contain open eyes. Close the lids on these two
  // static copies only, using the local eye centres of their portraits.
  head.material.customProgramCacheKey=()=>head.name
  head.material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 features; varying vec3 scan;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nscan=features;')
    shader.fragmentShader='varying vec3 scan;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      vec3 pigment=diffuseColor.rgb;
      #include <color_fragment>
      vec2 eye=vec2(abs(scan.x),scan.y)-${tania?'vec2(.215,.201)':'vec2(.198,.195)'};
      float cover=(1.-smoothstep(.81,1.14,length(eye/vec2(.106,.057))))*smoothstep(.31,.44,scan.z);
      float lash=1.-smoothstep(.003,.011,abs(eye.y+.011-.91*eye.x*eye.x));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.322,.136,.083)*(1.-.84*lash),cover);
      ${tania?`
        float hair=smoothstep(.58,.73,pigment.g/max(.01,pigment.r))*
          max(max(1.-smoothstep(.04,.225,scan.z),smoothstep(.37,.47,abs(scan.x))),smoothstep(.336,.506,scan.y));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.088,.061,.053),hair);`:`
        float band=scan.y-scan.x*.092+.008*sin(scan.x*51.);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.197,.019,.161)*(.72+.24*cos(band*65.)),
          smoothstep(.466,.473,band)*(1.-smoothstep(.738,.745,band)));`}
    `)
  }
  head.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  head.geometry.computeVertexNormals()
  const {features,normal}=head.geometry.attributes
  for(let i=0;i<p.count;i++){
    const d=Math.hypot(abs(features.getX(i))-.21,1.6*(features.getY(i)-.2))
    if(d>.128||features.getZ(i)<.36)continue
    q.fromBufferAttribute(normal,i).lerp(front,1-smoothstep(d,.056,.128)).normalize()
    normal.setXYZ(i,q.x,q.y,q.z)
  }
  group.add(head)
}

function pose(frame){
  const group=createChristopher(),tania=frame===1
  group.name=tania?'Tania':'Frederico'
  tailor(group,tania)
  portrait(group,tania)
  if(tania)group.add(skirt(group.children[1].material),hair())
  return group
}

export function millVictim(frame,x,z){
  if(!poses.has(frame))poses.set(frame,pose(frame))
  const group=poses.get(frame).clone()
  group.position.set(x,0,z)
  for(const m of group.children){
    m.geometry=m.geometry.clone()
    m.castShadow=m.receiveShadow=true
  }
  return group
}
