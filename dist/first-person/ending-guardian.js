import * as T from 'three'
import {createHead} from './guardian-head.js'
import {endingPixel} from './black-gate-size.js'
import {mesh} from './ending-hall.js'
import {createSkin,createBody} from './ending-anatomy.js'
import {createHand} from './ending-hand.js'
import {rise,clamp,windowed} from './ending-timeline.js'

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
  [27,153,76,-1.3,.44],[35,153,77,-.23,.42],[43,155,83,.34,.22],[48,155,83,.55,.29],
  [54,161,81,-.26,.68],[60,161,79,-1.6,.75],[85,168,76,-1.6,.87],
  [94,160,71,.12,.82],[101,155,69,.94,.50],[110,149,67,1.24,.25],
  [120,143,61,.41,.64],[125,140,63,-1.6,.85],
  // The last breach leads into the first syllable. He braces against
  // the jambs, heaves forward on the final word, then loses his grip.
  [144,155,59,-1.6,.03],[149,154,61,.08,.06],
  [153,154,61,.4,.07],[159,149,57,1.15,-.11],[167,151,58,1.39,.13],
  [172,154,60,1.63,.03],[177,156,62,1.51,-.09],[182,153,64,1.32,-.19],
  [187,150,61,1.68,-.1],[191,147,61,1.26,-.26],[194,146,62,.64,-.42],
  [198,141,63,-1.5,-.71]
]
const chestPath=[
  [26,157,118,-2,0],[34,157,118,-.63,-.04],[40,157,118,-.35,-.08],
  [49,157,118,-.27,-.14],[54,158,118,-.45,-.08],
  [60,158,118,-2,0],[83,162,112,-2,0],[91,158,109,-.08,-.07],[96,158,109,.32,-.07],
  [110,152,106,.48,-.06],[120,145,97,.11,.05],[127,141,94,-2,.08],
  [144,174,95,-2,.25],[149,168,97,-.22,.20],[157,163,98,.56,.27],[163,164,99,.4,.24],
  [171,161,96,.83,.20],[177,161,98,.73,.23],[182,158,99,.43,.14],
  [187,155,96,.85,.13],[193,154,98,.06,.12],[195,153,97,-.18,.16],[199,163,94,-2,.36]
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
  [160,112,70,.86,.66,.36,123,101,-.34],[165,112,69,.78,.7,.62,123,101,-.34],
  [173,111,69,.76,.8,.73,119,99,-.28],[182,112,71,.77,.73,.53,123,102,.06],
  [187,112,71,.83,.77,.73,119,98,.14],[192,118,76,1.14,.50,.32,130,98,.45],
  [197,133,71,.63,-1.21,.09,130,91,-.66],[203,143,63,-1.6,-1.15,.73,132,89,-1.9]
]
const farPath=[
  [26,188,92,-1,.25,.09,185,120,-2],[36,197,96,1.17,.13,.01,194,123,-.46],
  [53,198,97,1.23,.18,.03,195,124,-.36],[62,189,106,-.82,.12,.43,187,120,-2],
  [78,181,70,-.93,-.73,.48,184,89,-2],[91,198,60,.84,-.73,.37,189,87,-.51],
  [121,200,60,.91,-.79,.49,195,83,-.41],[133,198,65,.74,-1.08,.38,198,87,-.8],
  [150,198,111,.61,-2.27,.3,193,105,-1],[160,203,130,.72,-2.75,.4,200,108,.52],
  [168,204,130,.74,-2.78,.62,201,109,.58],[181,204,131,.78,-2.77,.48,199,109,.58],
  [187,204,131,.77,-2.71,.7,198,109,.58],[191,195,105,1.41,-1.52,.34,191,118,.82],
  [195,185,79,1.66,.73,.14,190,100,.52],[199,184,55,.72,1.25,.18,191,93,-1.2],
  [203,182,53,-1.6,1.1,.68,189,91,-2]
]
const at=(x,y,z)=>new T.Vector3((x-159.5)*endingPixel,(165-y)*endingPixel,z)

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
    // Turn the palm into the slab and hook the fingertips over the edge.
    // The arm solver can flex with the chest while each grip stays put.
    const grip=windowed(141,150,187,196,f)
    const contact=side<0?new T.Vector3(-2.69,6.02,.61):new T.Vector3(2.82,3.34,.59)
    position.lerp(contact,grip)
    const angles=new T.Euler(-.11,-side*(.35+curl*.83),roll,'ZXY')
    const turn=new T.Quaternion().setFromEuler(angles)
    const brace=new T.Euler(.10,-side*2.96,side<0?1.36:-1.9,'ZXY')
    turn.slerp(new T.Quaternion().setFromEuler(brace),grip)
    // The released hand rolls knuckles first, then opens toward the bolt.
    if(side>0&&f>187&&f<196){
      const loose=new T.Quaternion().setFromEuler(new T.Euler(1.16,-1.49,.3,'ZXY'))
      if(f<191)turn.setFromEuler(brace).slerp(loose,rise(187,191,f))
      else turn.copy(loose).slerp(new T.Quaternion().setFromEuler(angles),rise(191,196,f))
    }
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
      const rest=.70+grip*.41
      if(angle>rest){
        const limit=rest+.31*Math.tanh((angle-rest)/.31)
        const q=new T.Quaternion().setFromUnitVectors(aim,arm)
        turn.premultiply(new T.Quaternion().slerp(q,1-limit/angle))
        position.set(0,.33,0).applyQuaternion(turn).add(wrist)
      }
      draw(position,turn,curl,elbow)
    }
    return {side,wrist,pole,place,grip,swing:windowed(186,192,193,196.5,f)}
  }
}

export function createGuardian(scene,film,voice,data) {
  const body=new T.Group()
  scene.add(body)
  const skin=createSkin()
  const palm=new T.ShaderMaterial({uniforms:skin.uniforms,defines:{HAND:1},
    vertexShader:skin.vertexShader,fragmentShader:skin.fragmentShader})
  const claw=new T.MeshStandardMaterial({color:0x3d110f,roughness:.43})
  const torso=new T.Object3D()
  const sculpt=createBody(body,skin)
  const perform=createHead(body,data)
  const hands=[-1,1].map(side=>handPose(body,palm,claw,side))
  const head=new T.Object3D()
  const {uniforms}=skin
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
  return pose=>{
    const {t,frame:f,first,sinceHit,victory}=pose
    body.visible=victory&&f>=18&&f<203&&sinceHit<0
    red.intensity=0
    if(!body.visible)return
    const [x,y,z,yaw]=path(headPath,f)
    const [cx,cy,cz,lean]=path(chestPath,f)
    const sample=Math.min(f,gaze.length-1)
    const i=Math.min(Math.floor(sample),gaze.length-2)
    const [gx,gy,hot]=gaze[i].map((p,k)=>T.MathUtils.lerp(p,gaze[i+1][k],sample-i))
    const gazeX=hot?clamp((gx-x+4)/8)-.5:0
    const gazeY=hot?clamp((gy-y+9)/8)-.5:0
    uniforms.t.value=t
    const sweep=windowed(96,110,115,127,f)
    const speaking=windowed(149,157,187,197,f)
    const breath=.021*Math.sin(3.7*t)+.015*Math.cos(2.6*t)
    torso.position.copy(at(cx+10.4*sweep,cy-Math.max(0,cy-y-31)*.82+.38*speaking,cz+.44*sweep))
    torso.position.y+=breath
    torso.rotation.set(.17+.12*sweep,Math.sin(yaw)*.60+.62*sweep,lean*.71+.065*sweep)
    torso.updateMatrixWorld()
    const voiceTime=t-first
    const power=.6*energy(voiceTime)+.22*energy(voiceTime-.066)+.18*energy(voiceTime+.066)
    // Rotate about the skull base. The jaw, scalp and gaze share this
    // transform so the expression never slides across the cranium.
    head.rotation.set(.12*Math.sin(f*.15)+.10*windowed(144,153,184,191,f)
      +.18*windowed(92,105,113,123,f)+.04*power,yaw,lean*.33)
    head.position.copy(at(x+gazeX*1.6,y+gazeY*1.6,z-.24))
    head.position.add(new T.Vector3(0,0,.54).applyQuaternion(head.quaternion))
    head.updateMatrixWorld()
    perform(head,pose)
    const poses=hands.map(place=>place(f))
    const limbs=sculpt(torso,head,poses,breath,power,1-rise(66,78,f))
    poses.forEach((pose,i)=>pose.place(limbs[i].elbow))
    red.position.copy(head.position)
    red.position.z+=2.9
    red.intensity=(5+power*4)*rise(-.3,.85,z)
  }
}
