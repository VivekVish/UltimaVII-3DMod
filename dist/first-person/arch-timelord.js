import * as T from 'three'
import {dressCast} from './cast-player.js'
import {makeHuman} from './people-humans.js'
import {mergeGeometries} from './lib/utils/BufferGeometryUtils.js'

const {sin,cos,PI}=Math
const {smoothstep,clamp}=T.MathUtils
const ivory=0xe9daca,cloud=0xbeb7b2,navy=0x252c48,lapis=0x3f567b,brass=0xc3924e,
  gold=0xf5cb7e,shadow=0x403639
const wool=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.83})
const gilding=new T.MeshStandardMaterial({vertexColors:true,roughness:.32,metalness:.48})

// The white cowl in portrait 284 extends well forward over the brow.
// The rings run around the face on the hood, around the chest on the cape.
function drape(rows,hood) {
  const p=[],c=[],indices=[],color=new T.Color(),steps=96
  for(const [j,[w,h,d,drop,dye,light]] of rows.entries()) {
    for(let i=0;i<=steps;i++){
      const a=i*2*PI/steps,x=sin(a),z=cos(a),front=Math.max(z,0)
      const ripple=.52*cos(a*8+2.3*d)+.32*sin(a*15-d*4)+.17*sin(21*a)
      const fold=(hood?.004:.012)*ripple*smoothstep(w,.062,.18)
      if(hood) {
        const edge=smoothstep(d,.076,.195)
        p.push(x*(w+fold),.793+z*((z>0?h:drop)+fold)+.004*sin(a*3+.4),
          d+edge*(.052*z-.011*x*x)+.005*ripple)
      } else {
        const pleat=fold*(1-.84*front**12)
        p.push(x*(w+pleat),h-drop*front**5+.014*x+.006*sin(a*6),
          z*(d+pleat)+.008*sin(a*3))
      }
      const k=p.length/3-1
      color.setHex(dye).multiplyScalar(light*(.92+.22*ripple))
      c.push(color.r,color.g,color.b)
      if(i&&j)indices.push(k-steps-2,k-1,k,k-steps-2,k,k-steps-1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// A double line of gold couching follows the bell sleeves and hem
// through the rig's original skinning. Fade the thread at a distance.
function trimRobe(material) {
  const tailor=material.onBeforeCompile
  material.customProgramCacheKey=()=> 'time-lord-robe'
  material.onBeforeCompile=shader=>{
    tailor(shader)
    shader.fragmentShader=shader.fragmentShader.replace('float textureDetail=',`
      float x=abs(tailorPos.x), y=tailorPos.y;
      float edge=y<-.4?y+.804:y+.098-.48*(x-.325);
      float valid=y<-.4?1.:smoothstep(.265,.282,x);
      float v=abs(edge-.054), blur=length(fwidth(tailorPos.xy));
      float u=y<-.4?atan(tailorPos.x,tailorPos.z)*24.:
        atan(tailorPos.z,x-.335)*11.;
      float braid=1.-smoothstep(.002,.004+blur,abs(v-.029));
      float ornament=(1.-smoothstep(.001,.003+blur,abs(v-.014*sin(u))))
        *(1.-smoothstep(.004,.019,blur));
      vec3 ink=vec3(.016,.034,.083)*(.64+lum*2.6);
      vec3 thread=vec3(.81,.455,.15)*(.77+.15*cos(u*4.)+lum);
      vec3 trimBand=mix(ink,thread,max(braid,.76*ornament));
      base=mix(base,trimBand,valid*(1.-smoothstep(.033,.036+blur,v)));
      float textureDetail=`)
  }
}

function hood() {
  return drape([
    [.058,.066,.088,.115,shadow,.33],[.087,.087,.141,.139,shadow,.53],
    [.099,.095,.177,.151,shadow,.67],[.101,.098,.191,.152,cloud,.82],
    [.104,.101,.195,.155,ivory,1.04],[.113,.108,.196,.163,ivory,1.15],
    [.116,.11,.196,.167,gold,1.12],[.12,.114,.195,.17,brass,1],
    [.125,.117,.193,.177,cloud,.84],[.13,.123,.191,.188,ivory,1.19],
    [.148,.133,.18,.213,ivory,1],[.159,.143,.159,.239,cloud,.82],
    [.168,.153,.132,.246,ivory,1],[.174,.169,.071,.27,ivory,1.07],
    [.167,.163,.022,.261,cloud,.84],[.159,.155,-.051,.243,ivory,1],
    [.126,.148,-.138,.215,cloud,.98],[.077,.12,-.205,.171,ivory,.91],
    [.026,.061,-.26,.123,cloud,.78],[.001,.001,-.284,.001,shadow,.45]
  ],true)
}
function mantle(){
  return drape([
    [.094,.68,.096,.012,shadow,.45],[.178,.71,.185,.07,cloud,.72],
    [.198,.709,.195,.079,ivory,1.19],[.201,.677,.205,.081,cloud,.85],
    [.196,.658,.199,.083,cloud,.62],[.214,.656,.218,.094,ivory,1.12],
    [.236,.646,.239,.115,ivory,1.15],[.248,.621,.248,.117,cloud,.73],
    [.262,.622,.255,.125,cloud,.57],[.304,.59,.269,.149,ivory,1.12],
    [.351,.555,.284,.172,ivory,1.04],[.36,.546,.287,.179,brass,.94],
    [.362,.54,.288,.181,gold,1.19],[.368,.532,.291,.184,ivory,.84],
    [.37,.523,.294,.185,cloud,.71],[.351,.505,.275,.179,shadow,.53],
    [.35,.479,.284,.167,navy,.65],[.394,.433,.31,.193,lapis,.98],
    [.416,.378,.324,.211,navy,1],[.417,.376,.326,.21,brass,1],
    [.417,.37,.326,.21,gold,1.21],[.421,.363,.324,.21,navy,.91],
    [.422,.338,.327,.207,navy,1.1],[.423,.331,.328,.206,brass,.84],
    [.426,.325,.328,.205,gold,1.1],[.425,.312,.324,.204,navy,.94],
    [.414,.31,.31,.202,navy,.64],[.371,.329,.279,.206,shadow,.36]
  ],false)
}

function medallion(){
  const pieces=[]
  function set(g,tint){
    const a=new Float32Array(g.attributes.position.count*3),col=new T.Color(tint)
    for(let i=0;i<a.length;i+=3)col.toArray(a,i)
    g.setAttribute('color',new T.BufferAttribute(a,3))
    pieces.push(g)
  }
  const ring=(r,w,z,dye)=>set(new T.TorusGeometry(r,w,6,48).translate(0,.354,z),dye)
  set(new T.CylinderGeometry(.068,.071,.018,40).rotateX(PI/2).translate(0,.354,.294),navy)
  ring(.066,.006,.305,brass)
  ring(.057,.0018,.307,gold)
  ring(.031,.003,.31,gold)
  for(let i=0;i<12;i++){
    const a=i*PI/6
    set(new T.SphereGeometry(i%3?.003:.005,8,5).translate(.046*sin(a),.354+.046*cos(a),.306),gold)
  }
  for(const k of [-1,1])set(new T.ConeGeometry(.017,.023,12)
    .rotateZ(k>0?PI:0).translate(0,.354+k*.012,.312),gold)
  return mergeGeometries(pieces)
}

// Usecode 03fd speaks through 0269 using face -284. There is no actor
// standing here. Attach an independent figure to the original statue.
export function createTimeLord(o,state){
  const style={type:'sage',face:'villager',skin:0xf9c59f,hair:0x261a12,
    stature:1.09,width:1.012,jaw:1.14,dye:0x727687,accent:0x83859c}
  const lord=makeHuman('sage',284,0,{shape:617},style)
  if(!lord)return new T.Group()
  const skin=lord.children[0],{trunk,sides}=lord.userData.rig
  trimRobe(skin.material)
  const head=skin.skeleton.bones[2]
  const face=head.children.find(m=>Array.isArray(m.material))
  // Darken the face beneath the projecting rim, even in scenes with
  // shadows disabled. Preserve the light across the cheeks and chin.
  const {position:p,color:c}=face.geometry.attributes
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),v=1-.83*smoothstep(y,.04,.316)
    c.setXYZ(i,v*c.getX(i),v*c.getY(i),v*c.getZ(i))
    if(y>.45)p.setY(i,y-.165*smoothstep(y,.45,.92))
  }
  const body=skin.geometry.attributes.position
  for(let i=0;i<body.count;i++){
    const x=body.getX(i),y=body.getY(i),z=body.getZ(i)
    const tuck=smoothstep(y,.218+.13*smoothstep(Math.abs(x),.15,.31),.466)
    body.setXYZ(i,x*(1-.24*tuck),y-.064*tuck,z*(1-.33*tuck))
  }
  function attach(parent,name,g,m=wool){
    const mesh=new T.Mesh(g,m)
    mesh.name=name
    mesh.position.copy(parent.pivot).negate()
    mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
  }
  attach(head,'Ivory hood',hood())
  attach(trunk,'Celestial mantle',mantle())
  attach(trunk,'Hourglass',medallion(),gilding)
  lord.name='Time Lord'
  lord.position.set(o.x,o.z*.5,o.y)
  lord.rotation.y=Math.atan2((state?.x??o.x)-o.x,(state?.y??o.y-1)-o.y)
  lord.userData.dispose=()=>lord.traverse(m=>m.geometry?.dispose())
  dressCast(lord,{npc:284,shape:617},face)
  const pose=lord.userData.animate
  let last=0
  lord.userData.animate=(time,eye,speaks=false,delivery)=>{
    const dx=eye.x-o.x,dz=eye.z-o.y,d=Math.hypot(dx,dz)
    const diff=Math.atan2(dx,dz)-lord.rotation.y
    const turn=Math.atan2(sin(diff),cos(diff))
    const dt=clamp(time-last,0,.1)
    last=time
    lord.rotation.y+=clamp(turn,-1.34*dt,1.34*dt)
    pose(time,false,speaks?1:0,0,true,{delivery})
    head.rotation.y+=clamp(turn,-.34,.34)
    head.rotation.x+=clamp(Math.atan2(lord.position.y+1.97-eye.y,d),-.28,.49)
    for(const {upper,fore,k} of sides){
      upper.rotation.z+=k*.091
      fore.rotation.x-=.13+.045*sin(time*1.8+k)+(speaks&&k===1?.16:0)
    }
  }
  // Streamed geometry is released by the scene. Free just the private
  // rig and portrait materials here, keeping shared fabrics resident.
  skin.geometry.addEventListener('dispose',()=>{
    skin.skeleton.dispose()
    skin.material.dispose()
    face.material.forEach(m=>m.dispose())
  })
  return lord
}
