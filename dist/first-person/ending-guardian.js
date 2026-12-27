import * as T from 'three'
import {guardianShaders,guardianIndices,guardianGrain} from './intro-render.js'
import {mesh} from './ending-hall.js'
import {createSkin,createBody} from './ending-anatomy.js'
import {createHand} from './ending-hand.js'
import {rise,clamp,windowed} from './ending-timeline.js'

// The opening's displaced face, now projected in the same space as the
// torso, the moving hands and the plane they are pushing through.
function portrait(parent,art) {
  const {geometry,material,common}=guardianShaders
  const g=new T.BufferGeometry()
  g.setIndex(new T.BufferAttribute(guardianIndices(),1))
  const profile=new T.DataTexture(art.profile,art.profile.length,1,T.RedFormat)
  const grain=new T.DataTexture(guardianGrain(),256,256)
  const shade=new T.DataArrayTexture(art.layers[0],art.width,art.height,1)
  shade.format=T.RedFormat
  grain.wrapT=grain.wrapS=T.RepeatWrapping
  for(const tex of [profile,shade,grain]){
    tex.magFilter=tex.minFilter=T.LinearFilter
    tex.needsUpdate=true
  }
  const uniforms={
    t:{value:0},eyes:{value:new T.Vector3()},mouth:{value:new T.Vector4()},emphasis:{value:0},
    face:{value:1},emerge:{value:1},profile:{value:profile},grain:{value:grain},art:{value:shade}
  }
  const face=mesh(parent,g,new T.RawShaderMaterial({
    uniforms,glslVersion:T.GLSL3,defines:{GATE:1},side:T.DoubleSide,
    vertexShader:common+geometry,fragmentShader:common+material
  }))
  face.frustumCulled=false
  return {face,uniforms}
}

// Read the centers of the two hot eye cores, including their small tilts,
// from the actual film. Fade the control out on profile and occluded frames.
function gazeTrack(film) {
  return film.frames.map((pixels,frame)=>{
    let x=0,y=0,count=0
    const pal=film.palettes[frame]
    for(let j=35;j<96;j++)for(let i=123;i<188;i++){
      const p=3*pixels[j*film.width+i]
      if(pal[p]>205 && pal[p+1]>92 && pal[p+2]<80){x+=i;y+=j;count++}
    }
    return count ? [x/count,y/count,clamp(count/6)] : [0,0,0]
  })
}

function path(keys,frame) {
  const i=keys.findIndex(k=>k[0]>frame)
  if(i<=0)return keys[i===0?0:keys.length-1].slice(1)
  const start=keys[i-1], end=keys[i]
  const t=(frame-start[0])/(end[0]-start[0])
  const u=t*(.5+1.5*t-t*t)
  return end.slice(1).map((n,j)=>T.MathUtils.lerp(start[j+1],n,u))
}

// Blocking in source-film coordinates (320 x 200). The remaining axis is
// depth in the hall. Negative depth hides the limb behind the black slab.
const headPath=[
  [27,153,76,-1.3,.44],[35,153,77,-.23,.42],[43,155,83,.61,.22],[48,155,83,.73,.29],
  [54,161,81,-.26,.68],[60,161,79,-1.6,.75],[85,168,76,-1.6,.87],
  [94,160,71,.12,.82],[101,155,69,.94,.50],[110,149,67,1.24,.25],
  [120,143,61,.41,.64],[125,140,63,-1.6,.85],[148,155,59,-1.6,.03],
  [153,154,61,.4,.07],[159,149,57,1.15,-.11],[167,151,58,1.39,.13],
  [177,156,62,1.58,-.09],[181,153,64,1.32,-.19],[186,144,62,.58,-.5],[190,141,63,-1.5,-.71]
]
const chestPath=[
  [26,157,118,-2,0],[34,157,118,-.19,-.04],[40,157,118,.16,-.08],
  [49,157,118,.18,-.14],[54,158,118,-.13,-.08],
  [60,158,118,-2,0],[83,162,112,-2,0],[91,158,109,-.08,-.07],[96,158,109,.32,-.07],
  [110,152,106,.48,-.06],[120,145,97,.11,.05],[127,141,94,-2,.08],
  [145,174,95,-2,.25],[151,168,97,-.22,.20],[157,163,98,.56,.27],[177,161,98,.73,.23],
  [182,158,99,.43,.14],[187,159,98,.08,.12],[192,167,94,-2,.36]
]
// Palm x,y,z, wrist roll and amount of finger curl, then elbow x,y,z.
const nearPath=[
  [19,132,49,-1,-.32,0,135,88,-1.9],[30,134,61,.39,-.34,0,126,90,-1.12],
  [51,134,61,.47,-.37,.05,122,92,-1.19],[66,133,55,-.83,-.35,.47,131,91,-1.6],
  [75,149,88,-.82,.38,.18,150,114,-2],[83,142,107,.57,.95,.18,149,112,-.56],
  [93,122,142,1.64,2.37,.14,133,121,1.12],[101,117,158,2.29,3.34,.25,130,122,1.35],
  [104,142,158,2.66,4.02,.32,128,121,1.44],[108,187,155,2.75,4.33,.36,144,122,2.51],
  [111,208,146,2.65,4.72,.55,148,122,2.78],[116,210,128,2.26,4.93,.85,142,117,2.5],
  [121,196,112,1.3,4.88,.95,136,108,1.78],[127,175,95,-.91,4.94,.72,146,96,-1.42],
  [145,132,85,-1,.4,.68,138,89,-2],[154,124,79,.68,.94,.33,128,102,-.59],
  [165,112,69,1.21,.62,.45,123,101,-.34],[177,111,69,1.24,.77,.51,119,99,-.28],
  [183,118,76,1.14,.50,.32,130,98,.45],[190,133,71,.63,-1.21,.09,130,91,-.66],
  [198,143,63,-1,-1.15,.73,132,89,-1.9]
]
const farPath=[
  [26,188,92,-1,.25,.09,185,120,-2],[36,197,96,1.17,.13,.01,194,123,-.46],
  [53,198,97,1.23,.18,.03,195,124,-.36],[62,189,106,-.82,.12,.43,187,120,-2],
  [78,181,70,-.93,-.73,.48,184,89,-2],[91,198,60,.84,-.73,.37,189,87,-.51],
  [121,200,60,.91,-.79,.49,195,83,-.41],[133,198,65,.74,-1.08,.38,198,87,-.8],
  [150,194,111,.61,-2.27,.3,193,105,-1],[160,197,130,.86,-2.75,.4,200,108,.52],
  [180,198,131,.83,-2.77,.56,199,109,.58],[184,195,105,1.41,-1.52,.34,191,118,.82],[187,185,79,1.15,.73,.14,190,100,.52],
  [193,184,55,.58,1.25,.18,191,93,-1.2],[199,182,53,-.98,1.1,.68,189,91,-2]
]
const at=(x,y,z)=>new T.Vector3((x-159.5)*.063,(165-y)*.064,z)

function handPose(parent,skin,claw,side){
  const draw=createHand(parent,skin,claw,side)
  const shadow=mesh(parent,new T.PlaneGeometry(2.9,1.9),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{density:{value:0}},
    vertexShader:`varying vec2 st;
      void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st; uniform float density;
      void main(){gl_FragColor=vec4(.009,.003,.024,density*exp(-4.*dot(st,st)));}`
  }))
  shadow.rotation.x=-Math.PI/2
  shadow.renderOrder=1
  return f=>{
    const [x,y,z,roll,curl,ex,ey,ez]=path(side<0?nearPath:farPath,f)
    const position=at(x,y,z),pole=at(ex,ey,ez)
    const angles=new T.Euler(-.11,-side*(.35+curl*.83),roll,'ZXY')
    const turn=new T.Quaternion().setFromEuler(angles)
    // Only the low sweep needs an extra pose to measure the fingertips.
    shadow.visible=position.y<2.2
    if(shadow.visible){
      const {tipY}=draw(position,turn,curl,pole,true)
      position.y+=Math.max(0,.036-tipY)
      shadow.position.set(position.x,.018,position.z)
      shadow.material.uniforms.density.value=.86*(1-rise(.1,1.5,tipY))*(1-rise(1.45,2.2,position.y))
    }
    const wrist=new T.Vector3(0,-.33,0).applyQuaternion(turn).add(position)
    function place(elbow){
      // Pivot about the wrist, letting the palm follow the forearm
      // before the roll would bend it sharply backwards.
      const aim=position.clone().sub(wrist).normalize()
      const arm=wrist.clone().sub(elbow).normalize()
      const angle=aim.angleTo(arm)
      if(angle>.70){
        const limit=.70+.31*Math.tanh((angle-.70)/.31)
        const q=new T.Quaternion().setFromUnitVectors(aim,arm)
        turn.premultiply(new T.Quaternion().slerp(q,1-limit/angle))
        position.set(0,.33,0).applyQuaternion(turn).add(wrist)
      }
      draw(position,turn,curl,elbow)
    }
    return {side,wrist,pole,place}
  }
}

export function createGuardian(scene,art,film,voice) {
  const body=new T.Group()
  scene.add(body)
  const skin=createSkin()
  const palm=new T.ShaderMaterial({uniforms:skin.uniforms,defines:{HAND:1},
    vertexShader:skin.vertexShader,fragmentShader:skin.fragmentShader})
  const claw=new T.MeshStandardMaterial({color:0x3d110f,roughness:.43})
  const torso=new T.Object3D()
  const sculpt=createBody(body,skin)
  const hands=[-1,1].map(side=>handPose(body,palm,claw,side))
  const {face,uniforms}=portrait(body,art)
  const gaze=gazeTrack(film)
  const red=new T.PointLight(0xff3515,0,7,1.5)
  scene.add(red)
  const speech=voice.samples
  function energy(t){
    const start=Math.round(t*voice.sampleRate)
    let sum=0
    for(let i=-400;i<400;i+=2)sum+=(speech[start+i]||0)**2
    return clamp((Math.sqrt(sum/400)-.035)*3.1)
  }
  return ({t,frame:f,first,sinceHit,victory})=>{
    body.visible=victory&&f>=18&&f<200&&sinceHit<0
    red.intensity=0
    if(!body.visible)return
    const [x,y,z,yaw]=path(headPath,f)
    const [cx,cy,cz,lean]=path(chestPath,f)
    const i=Math.floor(f)
    const [gx,gy,hot]=gaze[i].map((p,k)=>T.MathUtils.lerp(p,gaze[i+1][k],f-i))
    const gazeX=hot?clamp((gx-x+4)/8)-.5:0
    const gazeY=hot?clamp((gy-y+9)/8)-.5:0
    skin.uniforms.time.value=t
    const sweep=windowed(96,110,115,127,f)
    const speaking=windowed(149,157,182,190,f)
    const breath=.021*Math.sin(3.7*t)+.015*Math.cos(2.6*t)
    torso.position.copy(at(cx+10.4*sweep,cy-Math.max(0,cy-y-31)*.82+.38*speaking,cz+.44*sweep))
    torso.position.y+=breath
    torso.rotation.set(.17+.12*sweep,Math.sin(yaw)*.60+.62*sweep,lean*.71+.065*sweep)
    torso.updateMatrixWorld()
    face.position.copy(at(x+gazeX*1.6,y+gazeY*1.6,z+.3))
    face.rotation.set(.12*Math.sin(f*.15)+.10*windowed(144,153,184,191,f)+.18*windowed(92,105,113,123,f),yaw,lean*.33)
    face.scale.setScalar(1.22)
    const poses=hands.map(pose=>pose(f))
    const limbs=sculpt(torso,face,poses,breath)
    poses.forEach((pose,i)=>pose.place(limbs[i].elbow))
    const voiceTime=t-first
    const power=.6*energy(voiceTime)+.22*energy(voiceTime-.066)+.18*energy(voiceTime+.066)
    const anger=rise(150,158,f)
    const closed=windowed(179,182,182,184,f)
    uniforms.t.value=t
    uniforms.emphasis.value=power
    uniforms.eyes.value.set((1-closed)*(.73+.27*hot),-.77-.22*anger,0)
    uniforms.mouth.value.set(21*power,1.02*power,19+15*power,9*power)
    red.position.copy(face.position)
    red.position.z+=2.9
    red.intensity=(5+power*4)*rise(-.3,.85,z)
  }
}
