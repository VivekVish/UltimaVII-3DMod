// BG 498 is a buff chicken. The smaller slate-blue 716 spends its
// native frames in flight. Both leave a single bakeable skin.
import * as T from 'three'
import {legSolver,stepFoot} from './people-stance.js'

const {sin,cos,PI,abs,max}=Math
const {clamp,damp}=T.MathUtils
const sides=[-1,1],tau=2*PI
const russet=0x934218,honey=0xd78427,straw=0xffcd70,umber=0x54271a
const horn=0xe3a436,scarlet=0xc62218,red=0x931623,ink=0x140f15
const sky=0x7093c7,slate=0x38415e,pearl=0xcac7be,blue=0x436393

// A closed, cambered vane around a curved shaft. Keep the pale quill,
// darker underwing and worn edge in the vertex colours for baked bodies.
function plume(r,color,start,bow,end,across,width,thick,pointed=false){
  const axis=new T.Vector3().fromArray(end).sub(new T.Vector3().fromArray(start)).normalize()
  const normal=axis.clone().cross(new T.Vector3().fromArray(across)).normalize()
  const side=normal.clone().cross(axis)
  const rows=width<25?4:5
  const columns=width<25?6:8
  const length=Math.hypot(...end.map((x,i)=>x-start[i]))
  r.vanes.push({start:r.count,columns,rows,width,length})
  r.sheet(color,columns,rows,(u,v)=>{
    const a=u*tau,c=cos(a),s=sin(a),k=1-v
    const flare=pointed?.08+1.68*k*(v+.29):.08+Math.sqrt(k*(v+.14))*(1.16+v*.76)
    const w=width*c*flare,d=thick*s*flare
    function sample(i,x,y){return k*k*start[i]+2*v*k*bow[i]+v*v*end[i]+w*x+d*y}
    return [sample(0,side.x,normal.x),sample(1,side.y,normal.y),sample(2,side.z,normal.z),
      (.69+.36*v+.14*v**6)*(.76+.21*abs(s)+.15*s**14)]
  })
}

function comb(r,tall){
  // A continuous folded crest with taller rear points and red wattles.
  const height=tall?1:.65
  r.path(red,[[0,531,105,5],[0,538,149,16],[0,540,199,17],[0,531,228,5]],10,1.31)
  for(let i=0;i<6;i++){
    const z=128+i*17,y=539+height*(43-abs(2-i)*7)
    r.path(scarlet,[[0,529,z,12,.7],[0,547,z-5,13],[3,y-3,z-12,6],[4,y,z-17,1]],9)
  }
  for(const s of sides){
    r.profile(scarlet,[[409,2,4,224,17*s,.6],[414,7,12,224,s*18],
      [427,9,15,229,s*14],[449,6,12,237,s*12],[464,3,7,230,s*10]],10)
    r.oval(red,s*43,477,212,13,28,24,14)
    r.oval(0xf6cfa4,s*51,467,194,5,10,8)
  }
}

function head(r,parent,hen,tall){
  // All head details use the same local coordinates. The flight bird
  // scales down around this pivot and trades the comb for a dark cap.
  const skull=r.bone(parent,0,484,182)
  skull.name='Skull'
  const start=r.count
  r.profile(hen?honey:pearl,[[424,23,21,166],[444,48,45,177],[472,56,62,181],
    [501,54,57,179],[524,43,42,173],[538,21,27,169],[541,4,7,170]],18)
  r.down.push([start,r.count])
  if(hen)comb(r,tall)
  else {
    r.oval(blue,0,510,173,57,34,60,18)
    r.oval(slate,0,501,180,58,16,57,16)
    for(const s of sides)r.path(ink,[[s*44,505,141,7],[s*53,500,185,14],[s*36,498,226,7]],9)
  }
  // Hook of the upper bill, lip seam, lower mandible and nares.
  r.path(hen?horn:slate,[[0,486,222,27,.82],[0,484,247,24],[0,479,274,15],
    [0,471,290,7],[0,460,298,1]],12,.74)
  r.path(ink,[[0,474,225,22],[0,470,248,21],[0,468,275,11],[0,466,291,1]],10,.29)
  r.path(hen?0xe28427:0x646580,[[0,464,220,20],[0,463,247,20],[0,463,269,12],[0,465,287,1]],11,.51)
  const eyes=r.bone(skull,0,495,206)
  for(const s of sides){
    r.oval(umber,s*21,491,250,3,3,6,7)
    r.oval(hen?0xf69846:pearl,s*52,495,206,7,13,14,12)
    r.oval(ink,s*56,495,207,6,10,10,12)
    r.oval(0xfff6e7,s*61,499,211,2,2,2,7)
  }
  return {skull,eyes}
}

function hackles(r,body,tall){
  const neck=r.bone(body,0,310,122)
  const start=r.count
  r.profile(honey,[[259,69,71,123],[303,108,97,119],[353,88,84,117],
    [411,60,62,135],[458,49,54,157],[491,36,42,163]],18)
  r.down.push([start,r.count])
  for(let row=0;row<2;row++)for(let i=0;i<16;i++){
    const a=tau*(i+row*.5)/16,x=sin(a),z=cos(a)
    const y=453-53*row
    plume(r,[straw,0xf4aa3a,0xec9d30][(i+row)%3],
      [x*(45+row*13),y,144-row*17+z*(48+row*10)],
      [x*(71+row*17),y-34,127-row*8+z*(72+row*24)],
      [x*(87+row*34),y-84-17*z,119+z*(84+row*26)],
      [z,0,-x],22,6,true)
  }
  return {neck,...head(r,neck,true,tall)}
}

function folded(r,body,s){
  const wing=r.bone(body,102*s,310,51)
  r.profile(russet,[[209,9,26,-50,101*s],[225,34,104,-35,107*s],
    [264,43,153,-46,99*s],[318,38,128,-15,103*s],[350,18,77,1,95*s],
    [360,5,27,9,91*s]],14)
  // Long cinnamon primaries lie under two offset rows of rounded coverts.
  for(let i=0;i<8;i++){
    const y=220+14*i
    plume(r,[umber,0x864023,0xac5829][i%3],[s*119,y+28,31],
      [s*(174-abs(3-i)*6),y-6,-125],[s*(75+i*5),y+17,-210-9*i],
      [0,1,0],26,9)
  }
  for(let row=0;row<2;row++)for(let i=0;i<7;i++){
    const y=254+i*15+row*7,x=153-abs(i-3)**2*2,z=53+row*51
    plume(r,[honey,0xc97524,0xe79536,0xda8527][(i+row)%4],
      [s*(x-30),y,z],[s*(x+28-row*6),y-29,z-72],
      [s*(x-7),y-38,z-153+row*31-17*sin(i*.81)],
      [0,1,-.44],20,7)
  }
  return wing
}

function fan(r,body,hen,tall){
  const tail=r.bone(body,0,hen?303:429,hen?-148:-71)
  for(let i=-4;i<=4;i++){
    const k=abs(i)
    if(hen){
      const high=tall?535:464
      plume(r,[0x233536,0x37413b,0x452b22,umber,russet][k],
        [i*14,290,-128],[i*21,high+67-k*31,-277],[i*22,high-27-k*42,-375+k*21],
        [1,.38*i,0],39,14)
      plume(r,k%2?russet:honey,[i*13,290,-115],[i*19,401-k*14,-187],
        [i*24,435-k*33,-301+k*13],[1,i*.45,0],29,9,true)
    } else plume(r,k%2?slate:blue,[i*4,433,-49],[i*10,432,-133],[i*13,446,-229+k*7],
      [1,0,0],15,5)
  }
  return tail
}

function leg(r,root,s){
  const thigh=r.bone(root,0,0,0)
  r.profile(0xc4782e,[[-130,14,14],[-108,24,23],[-64,45,47],[-21,55,55],[14,31,44]],12)
  const shin=r.bone(root,0,0,0)
  r.path(horn,[[0,6,0,15],[0,-12,0,12],[0,-91,0,9],[0,-120,0,14]],10)
  for(let j=0;j<8;j++)r.oval(0xb26a27,0,-14-j*12,5,11-j*.3,5,9,7)
  const foot=r.bone(root,0,0,0)
  r.oval(horn,0,17,0,17,12,21)
  for(let i=-1;i<=2;i++){
    const x=i===2?8*s:i*44,z=i===2?-48:93-abs(i)*24
    r.path(horn,[[0,19,0,11],[x*.44,11,z*.39,9],[x*.74,9,z*.71,7],[x,7,z,5]],8)
    r.path(0x755331,[[x*.96,8,z*.94,5],[x*1.09,7,z*1.09,4],[x*1.17,3,z*1.17,1]],7)
  }
  const rest=new T.Vector3(s*.066,0,.003)
  return {foot,shin,thigh,s,hip:new T.Vector3(s*.061,-.044,.009),
    anchor:rest.clone(),rest,swing:0,sole:{x:0,y:0,z:0,ground:0}}
}

function chicken(r,root,body,obj,model){
  const tall=(obj.id??0)%4===1
  r.profile(0xcd7e38,[[133,29,52,3,0,.62],[152,79,119,2,0,.75],[201,119,182,-6],
    [237,132,212,-9],[265,136,228,-12],[293,130,229,-13],[315,123,217,-13],
    [352,93,160,-17],[369,32,83,-28]],24)
  r.down.push([0,r.count])
  for(let i=-4;i<=4;i++){
    const x=i*24,y=372-i*i*2.5
    plume(r,i%2?0xc0742d:0xdb9039,[x*.8,y-21,76],[x,y+34,-40],
      [x*1.07,y-15,-194+12*abs(i)],[1,-i*.21,0],23,8)
  }
  const wings=sides.map(s=>folded(r,body,s))
  const tail=fan(r,body,true,tall),{neck,skull,eyes}=hackles(r,body,tall)
  const legs=sides.map(s=>leg(r,root,s))
  const solve=legSolver(),hip=new T.Vector3(),ankle=new T.Vector3()
  const stride=.417
  let yaw,phase=.25,pace=0,watch=0
  model.userData.soles=legs.map(leg=>leg.sole)
  return (time,dt,walking,down,context)=>{
    const move=down?{warp:true}:context?.move,heading=move?.yaw??0,turn=move?.warp?0:heading-(yaw??heading)
    yaw=heading
    const travel=move?.warp?0:move?.travel??(walking?dt*1.26:0)
    const distance=travel+.084*abs(Math.atan2(sin(turn),cos(turn)))
    phase=move?.warp ? .25 : (phase+distance/stride)%1
    pace=move?.warp?0:damp(pace,distance>.0001?1:0,23,dt)
    const live=1-down,walk=pace*live,rock=sin(phase*tau)*walk
    const {wind=0,thrust=0,flinch=0}=context?.battle??{}
    const t=time+(obj.id??0)*1.79,breath=sin(4.13*t)*live
    const greeting=context?.greeting??0
    const alert=(context?.distance??10)<3.5,angle=context?.watch??0
    const glance=alert?clamp(angle,-.82,.82):0
    watch=damp(watch,glance+(clamp(angle,-1.24,1.24)-glance)*greeting,11,dt)
    // Two quick pecks, then pause to scan. Counter-rotate the head
    // against the neck so the bill, not the crown, reaches the soil.
    const beat=t%5.8
    const peck=max(0,1-((beat-1.72)/.32)**2,1-((beat-2.22)/.23)**2)**2*
      (1-pace)*live*(1-max(wind,thrust,flinch,greeting))
    const lift=1-peck,breathing=breath*lift
    const bob=sin(phase*tau*2)*walk
    body.position.set(.009*rock,.267+.004*breathing-.041*peck+.01*rock*rock-.084*down,
      -.041*wind+.049*thrust-.032*flinch)
    body.rotation.set(.28*peck+.019*breathing-.16*wind+.12*thrust,.02*rock,.061*rock+.19*flinch+1.46*down)
    root.scale.y=1-.36*down
    neck.rotation.x=1.76*peck+.09*bob+.12*walk-.21*wind+.68*thrust-.18*flinch+.79*down-.31*greeting
    skull.rotation.set(-1.25*peck-.09*bob-.11*walk+.17*wind-.45*thrust+.31*down+.12*greeting,
      (watch+(.32*sin(t*2.54)+.11*sin(7*t))*(1-greeting))*lift*live,
      (.15*sin(t*3.6)*(1-greeting)+.23*greeting)*live*lift)
    eyes.scale.y=1-.95*max(down,max(0,cos(t*2.91+1))**180)
    tail.rotation.set(.063*breathing+.068*bob-.12*peck,.072*rock,.04*breathing)
    for(const [i,wing] of wings.entries()){
      const s=sides[i]
      wing.rotation.z=s*(.046+.021*breathing+.1*walk+.39*flinch+.22*wind)
      wing.rotation.y=s*(.04*rock-.09*down)
    }
    for(const leg of legs){
      const {s,foot,sole}=leg
      const arc=stepFoot(leg,(phase+(s>0?.5:0))%1,pace,dt,move,turn,travel,distance,stride)*live
      foot.position.y=.052*arc+.109*down
      foot.position.x+=.197*down
      foot.position.z+=s*.044*down
      foot.rotation.y=s*.16+1.41*down
      foot.rotation.x*=live
      sole.x=foot.position.x;sole.y=foot.position.y;sole.z=foot.position.z
      hip.copy(leg.hip).applyQuaternion(body.quaternion).add(body.position)
      ankle.copy(foot.position);ankle.y+=.019
      solve(leg,hip,ankle,.13,.12,s*.19,-1,.056)
    }
  }
}

function airborneWing(r,body,s){
  const elbow=r.bone(body,s*38,437,28)
  r.path(sky,[[s*30,441,28,25],[s*70,451,35,23],[s*116,455,44,21],[s*166,461,57,17]],12,1.1)
  for(let i=0;i<8;i++){
    const x=39+16*i
    plume(r,i%3?0x584f5e:slate,[s*x,442+i,21],[s*(x+26),460,-52],
      [s*(x+31),434,-108+4*i],[1,0,0],24,7)
    plume(r,i%2?sky:blue,[s*x,445,31],[s*(x+17),477,8],
      [s*(x+19),455,-54+i*2],[1,0,0],23,7)
  }
  const wrist=r.bone(elbow,s*148,457,41)
  r.path(blue,[[s*126,458,48,27],[s*174,458,58,24],[s*262,441,51,7]],12,.43)
  for(let i=0;i<10;i++){
    const x=199+i*20,z=-78+11*i
    plume(r,[slate,0x544c55,0x655b65,0x464253][i%4],
      [s*(133+6*i),447,38+i*2],[s*(x-24),458,z*.47+26],
      [s*x,433-i*1.6,z],[s,0,1],24,6)
    plume(r,i%2?blue:sky,
      [s*(144+i*4),463,53],[s*(x*.59+44),469,16+i*5],
      [s*(.59*x+49),445,-32+i*8],[s,0,1],19,6)
  }
  return {elbow,wrist,s}
}

function bird(r,body,obj){
  r.profile(blue,[[366,13,28,16],[381,46,82,13],[419,61,131,2],[446,60,132,-2],
    [472,45,90,18],[483,15,43,24]],16)
  r.oval(pearl,0,408,40,57,48,89,15)
  r.down.push([0,r.count])
  for(const s of sides){
    // Tarsi and three toes swept back against the pale underside.
    r.path(0x77574c,[[s*21,395,31,6],[s*23,371,-6,7],[s*22,378,-62,5]],8)
    for(let i=-1;i<=1;i++)r.path(umber,[[s*22,379,-55,3],[s*23+i*5,379,-79,3],
      [s*22+i*7,383,-94+abs(i)*6,1]],6)
  }
  const tail=fan(r,body,false)
  const {skull,eyes}=head(r,body,false)
  const wings=sides.map(s=>airborneWing(r,body,s))
  let pace=0
  return (time,dt,walking,down,context)=>{
    const t=time+(obj.id??0)*1.17,live=1-down
    const travel=context?.move?.travel??(walking?.04:0)
    pace=damp(pace,clamp(travel/max(dt,.01)*.25,0,1),9,dt)
    const {wind=0,thrust=0,flinch=0}=context?.battle??{}
    // Let the flight feathers lag behind the wrist on each return
    // stroke. A brief glide breaks up the wingbeat while travelling.
    const glide=pace*max(0,sin(1.96*t))**3
    const beat=34*t+sin(4.72*t),stroke=sin(beat)*(1-glide)
    const flutter=live**3
    body.position.set(0,(.53+.046*sin(3.51*t)-.021*stroke)*live+.119*down,
      -.05*wind+.06*thrust-.023*flinch)
    body.rotation.set((-.09+.16*pace+.06*stroke-.17*wind+.21*thrust)*live+.05*down,
      .04*sin(t*5)*live,.12*sin(t*3.1)*live+.23*flinch+1.42*down)
    skull.position.set(0,.034,.104)
    skull.scale.setScalar(.714)
    skull.rotation.set(-.08*stroke*live+.42*down,.23*sin(3*t)*live,.13*cos(6*t)*live)
    eyes.scale.y=1-.94*down
    tail.rotation.x=(-.18+.25*pace+.099*stroke)*live
    for(const {s,elbow,wrist} of wings){
      elbow.rotation.set(-.18*cos(beat)*flutter,s*(.1*flutter+1.26*down),
        s*((.095+.85*stroke)*flutter-.26*down),'YZX')
      wrist.rotation.set(.25*cos(beat)*flutter,s*(.17+.26*cos(beat))*flutter+s*.31*down,
        -s*(.42*max(0,cos(beat))+.12)*flutter,'YZX')
    }
  }
}

// Thin streaks alongside the quill resolve only at close range. Evaluate
// in the bind pose, so the fibres stay attached to the moving plumage.
function plumage(geometry,{vanes,down}){
  const uv=new T.BufferAttribute(new Float32Array(geometry.attributes.position.count*2),2)
  for(const [start,end] of down)for(let i=start;i<end;i++)uv.setY(i,-1)
  for(const {start,columns,rows,width,length} of vanes){
    for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++)
      uv.setXY(start+j*(columns+1)+i,width*cos(i*tau/columns),.5+j*length/rows)
  }
  geometry.setAttribute('vane',uv)
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.79})
  m.onBeforeCompile=shader=>{
    const varying='varying vec2 feather;varying vec3 downPoint;\n'
    shader.vertexShader=varying+'attribute vec2 vane;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfeather=vane;downPoint=position;')
    shader.fragmentShader=varying+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float side=abs(feather.x);
      float barb=feather.y-side*(1.74+.014*side)+.49*sin(feather.y*.17);
      float fibres=.17*sin(barb*1.8)+.105*cos(barb*.73)+.12*cos(barb*1.21);
      float fade=1.-smoothstep(.6,5.,fwidth(barb));
      float shaft=1.-smoothstep(.24,1.6+fwidth(feather.x),side);
      float vaneMask=step(.1,feather.y);
      diffuseColor.rgb*=1.+vaneMask*fade*(fibres+.52*shaft);
      // Scalloped breast feathers. Overlap alternate rows like shingles.
      vec2 face=vec2(downPoint.x*28.,downPoint.y*40.-downPoint.z*13.);
      face.x+=.072*sin(5.5*face.y);
      face.y+=.094*sin(face.x*3.4);
      float row=floor(face.y);
      float layer=1.;
      for(int i=0;i<2;i++){
        float j=row+float(i);
        vec2 p=vec2(fract(face.x+.5*j)-.5,face.y-j);
        layer=min(layer,length(p*vec2(1.79,1.)));
      }
      float angle=face.x+downPoint.z*14.;
      float fleck=sin(98.*angle+2.*sin(4.*face.y))*cos(33.*angle+face.y);
      float closeDown=1.-smoothstep(.016,.28,length(fwidth(face)));
      float strands=1.-smoothstep(.008,.029,fwidth(angle));
      diffuseColor.rgb*=1.+step(.1,-feather.y)*
        ((.14-.35*layer*layer)*closeDown+.11*fleck*strands); `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(.19,roughnessFactor,max(vaneMask,step(.011,vColor.r)));`)
  }
  return m
}

export function createFowl(rig,obj){
  const r=Object.assign(Object.create(rig),{vanes:[],down:[]})
  const hen=obj.shape===498
  const model=new T.Group()
  model.name=hen?'Chicken':'Bird'
  const root=r.bone(null,0,0,0),body=r.bone(root,0,hen?267:429,0)
  const pose=hen?chicken(r,root,body,obj,model):bird(r,body,obj)
  const skin=r.finish({padding:hen?.34:.61})
  skin.material=plumage(skin.geometry,r)
  model.add(skin)
  const eye=new T.Vector3()
  const skull=skin.skeleton.bones.find(b=>b.name==='Skull')
  let last
  model.userData.animate=(time,walking,speech,frame,framed,context)=>{
    const dt=clamp(time-(last??time),0,.1)
    last=time
    const actor=context?.actor??obj
    const down=obj.remains||actor.hp<=0||actor.asleep?1:0
    pose(time,dt,walking,down,down?undefined:context)
    // Evaluate only this chain in model space. The caller has not yet
    // updated the actor's world matrices for this frame.
    eye.set(0,.011,.024)
    for(let bone=skull;bone!==skin;bone=bone.parent){
      eye.multiply(bone.scale).applyQuaternion(bone.quaternion).add(bone.position)
    }
    model.userData.eyeHeight=eye.y
  }
  model.userData.dispose=()=>{
    skin.geometry.dispose()
    skin.skeleton.dispose()
    skin.material.dispose()
  }
  model.userData.animate(0,false)
  return model
}
