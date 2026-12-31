// Sherry and the dungeon rat share the fur shader, planted paws and flexible tail.
import * as T from 'three'
import {legSolver,stepFoot} from './people-stance.js'

const {sin,cos,PI,abs,max}=Math
const {clamp,damp,lerp}=T.MathUtils
const sides=[-1,1]
const umber=0x59423b,agouti=0x816559,fawn=0xb99981,cream=0xddc5a4
const rose=0xc48177,ear=0x9a645e,tail=0xad7a69,jet=0x180f11
const dove=0x93857b,pearl=0xf4e0c5,blush=0xe69991

// Fine bands of agouti fur run back from the nose. Thin out the strands
// in the distance and leave the ears, eyes, feet and whiskers bare.
function coat(geometry,fur){
  const mask=new T.BufferAttribute(new Float32Array(geometry.attributes.position.count),1)
  for(const [start,end] of fur)mask.array.fill(1,start,end)
  geometry.setAttribute('coat',mask)
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.73})
  m.onBeforeCompile=s=>{
    const varying='varying float guardHair;varying vec3 furPoint;\n'
    s.vertexShader=varying+'attribute float coat;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nguardHair=coat;furPoint=position;')
    s.fragmentShader=varying+`
      float fleck(vec2 p){
        vec3 q=fract(p.xyy*vec3(.1043,.1031,.0987));
        q+=dot(q,q.yzx+31.87);
        return fract((q.x+q.y)*q.z);
      }
      float mottled(vec2 xy){
        vec2 p=floor(xy),a=fract(xy);
        a=a*a*(3.-2.*a);
        return mix(mix(fleck(p),fleck(p+vec2(1.,0.)),a.x),
            mix(fleck(p+vec2(0.,1.)),fleck(p+1.),a.x),a.y);
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=furPoint;
      float curl=mottled(vec2(89.*p.z+43.*p.y,102.*abs(p.x)-71.*p.y));
      float u=(abs(p.x)+p.y*.93)+.069*p.z+.003*curl;
      float strand=mottled(vec2(1268.*u,146.*p.z+126.*p.y));
      float crossFur=mottled(vec2(1425.*(p.x-p.y*.75),156.*p.z+173.*p.x));
      float visible=1.-smoothstep(.52,3.2,1242.*length(fwidth(p)));
      float streak=(.81*strand+.57*crossFur-.69)*visible+.43*(curl-.53);
      float bands=sin(1518.*p.z+42.*p.x)*(1.-smoothstep(.48,3.,1518.*fwidth(p.z)));
      diffuseColor.rgb*=1.+guardHair*streak+.19*bands*step(p.z,-.255)*(1.-guardHair);
      float eye=(1.-guardHair)*step(vColor.r,.013);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.53+.24*guardHair,.16,eye);
    `)
  }
  return m
}

function ratFace(r,body,fur){
  const head=r.bone(body,0,195,126),start=r.count
  r.path(agouti,[[0,193,112,71],[0,211,162,91],[0,217,213,89],
    [0,199,254,73],[0,177,302,52],[0,171,348,26]],16,.96)
  r.path(cream,[[0,165,148,52],[0,157,227,66],[0,155,278,52],[0,155,333,22]],14,.66)
  for(const s of sides){
    r.path(fawn,[[s*39,227,148,41],[s*55,189,200,46],[s*58,176,242,36],
      [s*48,173,272,28],[s*21,154,325,18]],11)
    r.path(umber,[[s*67,220,206,22],[s*61,222,246,23],[s*42,216,279,16]],10)
  }
  fur.push([start,r.count])
  const ears=[],cheeks=[]
  for(const s of sides){
    r.bind(head)
    r.oval(jet,s*64,225,260,19,20,21,14)
    r.oval(0xfff7e3,s*71,232,277,4,4,3,8)
    r.oval(0x986754,s*75,217,273,2,3,2,6)
    // The outer ear is a cupped disk with a rolled helix and inner ridge.
    const pinna=r.bone(head,s*68,259,162)
    ears.push({s,pinna})
    r.path(ear,[[s*82,286,133,24],[s*91,289,144,53],
      [s*94,294,160,61],[s*97,294,166,52]],16,1.08)
    r.oval(rose,s*97,295,165,52,53,12,16)
    r.oval(0x91524e,s*98,286,174,31,33,7,14)
    const rim=[]
    for(let j=0;j<=16;j++){
      const a=2*PI*j/16
      rim.push([s*(98+53*cos(a)),296+55*sin(a),167+7*cos(a),8+1.6*sin(a)])
    }
    r.path(fawn,rim,7)
    r.path(rose,[[s*102,244,184,11],[s*118,268,187,8],
      [s*120,293,189,5],[s*109,322,184,1]],7)
    const cheek=r.bone(head,s*28,163,313)
    cheeks.push({s,cheek})
    r.oval(cream,s*26,165,319,33,28,34,12)
    for(let i=0;i<6;i++){
      const y=153+i*5,z=322+3*(i%3),end=z+67-i*26
      r.path(i%2?cream:0x816e58,[[s*46,y,z,1.6],[s*88,y+3,z+12,1.4],
        [s*137,y+3*i-11,lerp(z,end,.42),1],[s*(165+i*7),y+7*i-33,end,.28]],4)
    }
  }
  const nose=r.bone(head,0,178,341)
  r.oval(rose,0,179,355,25,17,14,12)
  for(const s of sides){
    r.oval(0x5f3536,s*12,182,366,5,4,4,7)
    r.path(0xe7c489,[[s*7,154,349,8],[s*8,134,345,7],[s*7,119,340,6]],7,.53)
  }
  const jaw=r.bone(head,0,143,249)
  r.oval(0x563731,0,135,277,39,29,41,12)
  r.oval(ear,0,131,296,31,14,47,10)
  r.path(fawn,[[0,128,239,39],[0,119,288,33],[0,131,330,19]],11,.57)
  return {head,ears,cheeks,nose,jaw}
}

function mouseFace(r,body,fur){
  const head=r.bone(body,0,209,121),start=r.count
  // High, round crown tapering all the way to a narrow pink nose.
  r.path(dove,[[0,218,85,55],[0,230,124,91],[0,236,173,111],[0,234,212,109],
    [0,227,246,96],[0,209,280,76],[0,196,315,53],[0,193,351,29]],24,1.02)
  r.path(pearl,[[0,168,134,54],[0,164,189,86],[0,161,234,85],
    [0,162,277,68],[0,168,316,54],[0,174,340,42],[0,177,355,24]],20,.62)
  fur.push([start,r.count])
  const ears=[],eyes=[],cheeks=[]
  for(const s of sides){
    // A shallow pink cup inside a thick, round fur rim.
    const pinna=r.bone(head,s*77,285,157)
    ears.push({s,pinna})
    const x=s*109,y=355
    r.path(dove,[[x,y,123,16],[x,y,128,56],[x,y,140,83],[x,y,154,94],
      [x,y,166,96],[x,y,177,91],[x,y,182,83]],28,1.04)
    r.sheet(blush,32,8,(u,v)=>{
      const a=2*PI*u,radius=1+82*v
      return [x+radius*sin(a),y+1.04*radius*cos(a),183+9*v*v,.44+.55*v+.16*v*cos(a)]
    })
    const rim=[]
    for(let i=0;i<=32;i++){
      const a=2*PI*i/32
      rim.push([x+85*sin(a),y+89*cos(a),185,9+2*cos(a)])
    }
    r.path(0xb8a18c,rim,9)
    r.path(0xf1afa0,[[x-s*48,289,188,7],[x-s*16,298,185,12],
      [x+s*14,307,185,10],[x+s*37,324,185,7],[x+s*45,348,185,1]],9)

    // Inset the eyes just enough that the glints stay visible in profile.
    const eye=r.bone(head,s*71,245,278)
    eyes.push(eye)
    r.profile(jet,Array.from({length:13},(_,i)=>{
      const a=(i-6)*.256,w=29*cos(a)
      return [245+31*sin(a),w,w,278,s*71]
    }),20)
    r.oval(0xfff9eb,s*82,257,301,6,6,5,10)
    r.oval(0xc39479,s*91,236,296,3,3,3,8)
    const cheek=r.bone(head,s*25,173,318)
    cheeks.push({s,cheek})
    r.oval(pearl,s*22,172,319,34,27,35,16)
    for(let i=0;i<5;i++){
      const h=i-2
      r.path(i%2?0x806c63:pearl,[[s*44,174+5*h,333,1.8],[s*90,177+10*h,351,1.4],
        [s*151,177+17*h,350+22*h,1],[s*(215-7*abs(h)),161+26*h,326+43*h,.25]],5)
    }
  }
  const nose=r.bone(head,0,193,345)
  r.oval(0xe88b86,0,190,355,25,19,20,16)
  for(const s of sides)r.oval(0x793c42,s*12,190,372,4,3,3,8)
  r.oval(0xffc6b9,0,200,369,6,3,3,8)
  const jaw=r.bone(head,0,153,252)
  r.oval(0x603437,0,148,307,36,12,35,16)
  r.oval(blush,0,143,321,20,7,16,12)
  r.path(pearl,[[0,141,249,47],[0,136,287,43],[0,139,316,29],[0,141,336,9]],16,.4)
  return {head,ears,eyes,cheeks,nose,jaw}
}

function paw(r,root,s,f,fur,mouse){
  const large=f<0,start=r.count
  const thigh=r.bone(root,0,0,0)
  r.path(mouse?dove:large?agouti:umber,[[0,39,0,29],[0,-6,0,large?66:41],
    [s*8,-53,0,large?59:35],[0,-101,0,large?37:26],[0,-114,0,21]],12)
  if(large&&!mouse)r.oval(agouti,s*41,-39,2,33,54,38,12)
  const shin=r.bone(root,0,0,0)
  r.path(mouse?pearl:fawn,[[0,8,0,18],[0,-14,0,large?35:24],[0,-71,0,16],[0,-85,0,12]],10)
  fur.push([start,r.count])
  r.path(mouse?blush:rose,[[0,-65,0,16],[0,-97,0,12],[0,-121,0,14]],9)
  const foot=r.bone(root,0,0,0)
  if(mouse){
    r.oval(blush,0,26,-6,18,14,17,12)
    r.oval(blush,0,19,11,25,18,30,14)
    for(const i of [-1.5,-.5,.5,1.5]){
      r.path(blush,[[i*9,22,16,9],[i*12,16,34,8],[i*15,9,54-abs(i)*6,7],
        [i*15,7,59-abs(i)*6,4]],8)
    }
  }else{
    r.oval(tail,0,21,16,24,19,38,12)
    for(let i=0;i<4;i++){
      const x=(i-1.5)*14,z=69-abs(i-1.5)*9
      r.path(rose,[[x*.64,24,22,8],[x,16,42,7],[x*1.21,10,z,6]],7)
      r.path(cream,[[x*1.21,9,z,5],[x*1.3,8,z+9,3],[x*1.29,3,z+14,1]],6)
    }
  }
  const rest=new T.Vector3(s*(large ? .114 : .083),0,f*.151)
  return {s,f,thigh,shin,foot,rest,anchor:rest.clone(),swing:0,
    hip:new T.Vector3(s*(large ? .074 : .059),large ? .006 : -.01,.111*f),
    sole:{x:0,y:0,z:0,ground:0}}
}

// A single curved tail rather than disconnected cylinders. Blend between
// adjacent bones at each ring, including along the taper into the tip.
function whip(r,body,mouse){
  const p=[[0,176,-172,24],[0,151,-240,19],[0,92,-276,15],[0,44,-320,13],
    [0,26,-389,11],[0,24,-456,9],[0,21,-517,7],[0,19,-573,5],[0,17,-624,2]]
  const bones=[]
  for(const point of p)bones.push(r.bone(bones.at(-1)??body,...point.slice(0,3)))
  const start=r.count
  const curve=new T.CatmullRomCurve3(p.map(point=>new T.Vector3(...point)))
  r.path(mouse?blush:tail,curve.getPoints(32).map((v,j)=>{
    const i=minIndex(j)
    return [...v.toArray(),lerp(p[i][3],p[i+1][3],j/4-i)*(mouse?.72:1)]
  }),8)
  function minIndex(j){return Math.min(7,Math.floor(j/4))}
  function bind({skinWeight,skinIndex}){
    for(let j=0;j<=32;j++){
      const i=minIndex(j),w=j/4-i
      for(let k=start+j*8;k<start+(j+1)*8;k++){
        skinWeight.setXY(k,1-w,w)
        skinIndex.setXY(k,bones[i].userData.index,bones[i+1].userData.index)
      }
    }
  }
  return {bones,bind}
}

export function createRodent(r,obj){
  const model=new T.Group(),root=r.bone(null,0,0,0),body=r.bone(root,0,192,0)
  const mouse=obj.shape===478,scale=mouse?1.9:1
  model.name=mouse?'Sherry':'Rat'
  r.path(mouse?dove:agouti,[[0,191,-235,26],[0,194,-219,63],[0,197,-188,94],[0,199,-150,111],
    [0,197,-112,117],[0,191,-26,111],[0,183,65,94],[0,178,135,78],[0,192,191,50]],20,1.13)
  if(mouse)r.path(pearl,[[0,124,-142,56],[0,116,-68,87],[0,117,32,89],
    [0,128,101,80],[0,157,161,72]],18,.76)
  else r.path(fawn,[[0,137,-166,55],[0,134,-89,87],[0,133,22,81],
    [0,139,88,73],[0,148,155,56]],14,.72)
  const fur=[[0,r.count]],{head,ears,eyes,cheeks,nose,jaw}=(mouse?mouseFace:ratFace)(r,body,fur)
  const legs=sides.flatMap(s=>sides.map(f=>paw(r,root,s,f,fur,mouse))),flow=whip(r,body,mouse)
  const mesh=r.finish({padding:.37})
  flow.bind(mesh.geometry.attributes)
  mesh.material=coat(mesh.geometry,fur)
  mesh.scale.setScalar(scale)
  model.add(mesh)
  if(mouse){
    model.userData.headPoint=new T.Vector3()
    model.userData.pickVolumes=[{point:new T.Vector3(),size:new T.Vector3()}]
  }
  model.userData.soles=legs.map(l=>l.sole)
  model.userData.dispose=()=>{mesh.skeleton.dispose();mesh.geometry.dispose();mesh.material.dispose()}
  const solve=legSolver(),hip=new T.Vector3(),ankle=new T.Vector3()
  const seed=(obj.id??0)%19
  let last,yaw,phase=.25,pace=0,watch=0,alert=0
  model.userData.animate=(time,walking,speaking,frame,framed,context)=>{
    const move=context?.move,angle=move?.yaw??0,actor=context?.actor??obj
    const dt=clamp(time-(last??time),0,.1),turn=move?.warp?0:angle-(yaw??angle)
    last=time;yaw=angle
    const down=obj.remains||actor.hp<=0||actor.asleep?1:0,live=1-down
    const travel=move?.warp?0:(move?.travel??(walking?dt*1.94:0))/scale
    const stride=.392,distance=travel+.174*abs(Math.atan2(sin(turn),cos(turn)))
    phase=move?.warp ? .25 : (phase+distance/stride)%1
    pace=move?.warp?0:damp(pace,distance>.0001?1:0,21,dt)
    const {wind=0,thrust=0,flinch=0}=context?.battle??{}
    const brace=wind*live,bite=thrust*live,pain=flinch*live
    const roll=sin(phase*PI*2)*pace*live,t=time+seed
    const sniff=sin(26*t)*live,breath=sin(5.32*t)*live
    const focus=(context?.distance??12)<5?clamp(context.watch??0,-.62,.62):0
    watch=damp(watch,focus,9,dt)
    root.scale.set(1-.27*down,1-.68*down,1-.38*down)
    root.position.y=.022*down
    body.position.set(.006*roll,.192+.004*breath+.012*roll*roll+.013*brace-.051*down,
      -.035*brace+.071*bite-.048*pain)
    body.rotation.set(-.031*breath-.38*brace+.14*bite-.21*pain,.052*roll,.061*roll+.18*pain+1.29*down)
    head.rotation.set(.053*breath+.026*sniff-.03*brace-.115*bite-.31*pain+.31*down,
      (.117*sin(t*2.92)+watch*.72)*live,.077*sin(t*4.2)*live)
    jaw.rotation.x=(mouse?.01:.048+.049*sniff)+.38*brace+.21*bite+.084*down
    nose.position.y=(mouse?.015:.006)+.004*sniff
    if(mouse){
      const cue=context?.delivery
      const listening=framed||speaking||context?.distance<4
      alert=live*damp(alert,!walking&&!context?.battle&&listening?1:0,walking?16:7,dt)
      // Lift the shoulders about the hind paws and look up at the Avatar.
      body.rotation.x-=.42*alert
      body.position.y+=.053*alert
      body.position.z-=.033*alert
      head.rotation.x+=.12*alert+.16*(cue?.nod||0)
      head.rotation.z+=.13*(cue?.tilt||0)
      jaw.rotation.x+=.29*(cue?.jaw??speaking??0)*live
      const blink=T.MathUtils.smoothstep(abs(t%3.7-1),0,.094)
      for(const eye of eyes)eye.scale.y=.04+.96*blink*live*(1-(cue?.blink||0))
    }
    for(const {s,pinna} of ears){
      const twitch=max(0,sin(t*3.73+s))**18*live
      pinna.rotation.set((mouse?-.11:-.32)-.41*twitch-.58*brace-.43*bite-.79*down,
        s*(.44+.37*twitch+.12*breath),-s*(mouse?.14+.035*breath:.27+.11*sniff))
    }
    for(const {s,cheek} of cheeks)cheek.rotation.y=s*(.134*sniff+.37*bite+.73*down)
    flow.bones[0].position.y=-.016-.172*Math.tan(body.rotation.x)-.053*alert
    for(const [i,bone] of flow.bones.entries()){
      // Counter the body's pitching and rolling at the root to keep the
      // flexible tip close to the floor during lunges and turns.
      bone.rotation.set(i===0 ? -body.rotation.x : 0,
        (.133*sin(t*4.11-i*.83)+.085*roll+.114*sin(i*.97))*live+.419*down,
        i===0 ? -body.rotation.z : 0,'ZXY')
    }
    if(mouse){
      const {headPoint,pickVolumes:[target]}=model.userData
      headPoint.set(0,.036,.157).applyQuaternion(head.quaternion).add(head.position)
        .applyQuaternion(body.quaternion).add(body.position).multiply(root.scale).add(root.position).multiplyScalar(scale)
      model.userData.eyeHeight=headPoint.y
      // Follow the ears and shoulders above the original low body box.
      // Leave space over the tail clear for items and other speakers.
      target.point.set(headPoint.x*.5,headPoint.y,headPoint.z*.5)
      if(live)target.size.set(1.04,.92,1.04)
      else target.size.set(.4,.22,.4)
    }else model.userData.eyeHeight=.225+.076*brace-.028*bite-.158*down
    for(const leg of legs){
      const {s,f,sole,foot}=leg
      const p=(phase+(s*f>0 ? .5 : 0))%1
      const arc=stepFoot(leg,p,pace,dt,move,turn,travel,distance,stride)*live
      foot.position.x=lerp(foot.position.x,.15+.03*s,down)
      foot.position.z=lerp(foot.position.z,.11*f,down)
      foot.position.y=.045*arc+(f>0 ? .072*brace+.029*bite : 0)
      foot.rotation.y=.179*s+1.34*down
      if(alert&&f>0){
        foot.position.x=lerp(foot.position.x,s*.043,alert)
        foot.position.z=lerp(foot.position.z,.185,alert)
        foot.position.y+=.181*alert
        foot.rotation.x+=.66*alert
        foot.rotation.y-=.54*s*alert
      }
      sole.x=foot.position.x*scale;sole.y=foot.position.y*scale;sole.z=foot.position.z*scale
      hip.copy(leg.hip).applyQuaternion(body.quaternion).add(body.position)
      hip.y=max(hip.y,.079)
      ankle.copy(foot.position);ankle.y+=.032
      solve(leg,hip,ankle,.114,.121,s*.43,-f,.074)
    }
  }
  model.userData.animate(0,false,0,obj.frame)
  return model
}
