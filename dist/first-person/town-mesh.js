import {roofs,roofPlans,roofProfile} from './arch-roofs.js'
import {bridgeRail,bridgeTimbers} from './arch-bridge.js'
import {lycaeumGate} from './arch-lycaeum.js'

// Work only with permanent fixtures. The near scene owns the live leaves,
// actors, clutter and lights. Missing modules (including roads through a
// walled city, courtyards and open galleries) stay open in the skyline.
const boards=new Set([170,171,172,173,174,175,176,891,956])
const timber=new Set([345,349,355,371,497])
const windows=new Set([438,732,508,512,373,832,833,841,996,1005,1007,1019])
// The survey removes fixtures under mountain caps. A few tall cavern
// wall modules are also used above ground, under real tiled roofs.
const walls=new Set([151,152,205,206,218,219,220,221,253,254,266,273,303,308,
  344,345,346,348,349,350,351,355,357,358,359,362,365,366,371,374,393,425,497,828,
  845,869,871,876,879,899,904,909,910,939,940,943,953,972,980])
const broken=new Set([216,217,255,347,356,967,1006])
const pillars=new Set([687,913,920])
const fortress=new Set([191,192,257,260,263,352])
const battlements=new Set([852,878,896,901,903])
const floors=new Set([193,367,368,369,370,441,829,1014,1016])
const observable=new Set([...roofs,...windows,...walls,...broken,...pillars,...fortress,...battlements,...floors,439,982,870,515])
export const townFixture=shape=>observable.has(shape)||bridgeRail(shape)
const trinsic=(x,y)=>x>=960&&x<=1106&&y>=2070&&y<=2310
const sides=[-1,1]

// Linear albedos, including the mean of each full-size scanned material
// times its tint. The fourth channel marks panes for the evening glow.
const stone=[.264,.214,.136],masonry=[.226,.193,.141],trim=[.34,.27,.17]
const oak=[.09,.042,.022],beam=[.045,.019,.010],boardsTint=[.204,.114,.061]
const plaster=[.396,.302,.158],glass=[...beam,1],slate=[.084,.091,.102]
const linear=v=>((v/255+.055)/1.055)**2.4
const slates=color=>[.458*linear(color>>16),.429*linear(color>>8&255),.377*linear(color&255)]

// A single indexed batch for the worker to transfer. Faces share the two
// vertices on their diagonal, but never smooth the normals over a corner.
function batch(capacity) {
  let position=new Float32Array(capacity*3),normal=new Float32Array(capacity*3)
  let color=new Float32Array(capacity*3),glow=new Float32Array(capacity)
  let index=new Uint32Array(capacity*1.5),vertices=0,indices=0
  let ox,oy,oz,vertical
  function origin(x,y,z,turn=false){ox=x;oy=y;oz=z;vertical=turn}
  function grow(a){
    const b=new a.constructor(a.length*2)
    b.set(a)
    return b
  }
  function face(c,a,b,d,e,panes=0){
    if(vertices+4>glow.length){
      position=grow(position);normal=grow(normal);color=grow(color)
      glow=grow(glow);index=grow(index)
    }
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2]
    const vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2]
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
    const inv=1/Math.sqrt(x*x+y*y+z*z)
    const nx=(vertical?-z:x)*inv,ny=y*inv,nz=(vertical?x:z)*inv
    const start=vertices
    const end=start+(e?4:3)
    for(;vertices<end;vertices++){
      const p=vertices===start?a:vertices===start+1?b:vertices===start+2?d:e
      const i=vertices*3
      position[i]=ox+(vertical?-p[2]:p[0])
      position[i+1]=oy+p[1]
      position[i+2]=oz+(vertical?p[0]:p[2])
      normal[i]=nx;normal[i+1]=ny;normal[i+2]=nz
      // Retain contact shade at the foot of a wall beyond the shadow map.
      const tint=position[i+1]<.05?.57:1
      color[i]=c[0]*tint;color[i+1]=c[1]*tint;color[i+2]=c[2]*tint
      // Zero is opaque, one is plain glass. Across a divided window
      // advance by one per pane so the shader can filter the thin bars.
      glow[vertices]=(c[3]||0)+(p===b||p===d?panes:0)
    }
    index[indices++]=start;index[indices++]=start+1;index[indices++]=start+2
    if(e){index[indices++]=start;index[indices++]=start+2;index[indices++]=start+3}
  }
  // Render both elevations with a pair of quads for thin trim and glass.
  function panels(c,x,y,w,h,d,panes=0){
    const a=x-w*.5,b=x+w*.5,t=y+h
    face(c,[a,y,d],[b,y,d],[b,t,d],[a,t,d],panes)
    face(c,[b,y,-d],[a,y,-d],[a,t,-d],[b,t,-d],panes)
  }
  function box(c,x,y,z,w,h,d,cap=true,roll=0){
    const a=x-w*.5,b=x+w*.5,u=z-d*.5,v=z+d*.5,t=y+h
    const A=[a,y,u],B=[b,y,u],C=[b,y,v],D=[a,y,v]
    const E=[a,t,u],F=[b,t,u],G=[b,t,v],H=[a,t,v]
    if(roll){
      const co=Math.cos(roll),si=Math.sin(roll)
      for(const p of [A,B,C,D,E,F,G,H]){
        const dx=p[0]-x,dy=p[1]-y-h*.5
        p[0]=x+dx*co-dy*si
        p[1]=y+h*.5+dx*si+dy*co
      }
    }
    face(c,D,C,G,H);face(c,B,A,E,F);face(c,C,B,F,G);face(c,A,D,H,E)
    if(cap)face(c,H,G,F,E)
  }
  function finish(){
    if(!vertices)return null
    return {position:position.slice(0,vertices*3),normal:normal.slice(0,vertices*3),
      color:color.slice(0,vertices*3),glow:glow.slice(0,vertices),
      index:vertices<65536?new Uint16Array(index.subarray(0,indices)):index.slice(0,indices)}
  }
  return {origin,face,panels,box,finish}
}

function turret({face,box},x,y,r,h,rise,lantern=false) {
  const circle=Array.from({length:8},(_,i)=>{
    const a=(i-.5)*Math.PI/4
    return (radius,height)=>[x+radius*Math.sin(a),y+height,radius*Math.cos(a)]
  })
  for(let i=0;i<8;i++){
    const a=circle[i],b=circle[(i+1)%8]
    face(masonry,a(r,0),b(r,0),b(r,lantern?1.98:h),a(r,lantern?1.98:h))
    face(lantern?oak:trim,a(r*1.07,h-.19),b(r*1.07,h-.19),b(r*1.07,h),a(r*1.07,h))
    face(slate,a(r*1.22,h),b(r*1.22,h),[x,y+h+rise,0])
    if(lantern){
      const [u,,v]=a(1.47,0)
      box(oak,u,y+1.95,v,.184,1.87,.184)
      continue
    }
    const angle=i*Math.PI/4
    const pane=(u,v,radius)=>[x+radius*Math.sin(angle)+u*Math.cos(angle),y+v,radius*Math.cos(angle)-u*Math.sin(angle)]
    face(beam,pane(-.24,.45,1.78),pane(.24,.45,1.78),pane(.24,1.51,1.78),pane(-.24,1.51,1.78))
    face(glass,pane(-.14,.53,1.87),pane(.14,.53,1.87),pane(.14,1.42,1.87),pane(-.14,1.42,1.87))
  }
  if(lantern)box([.42,.207,.064],x,y+2.28,0,1.21,1.14,1.21)
  box(oak,x,y+h+rise-.14,0,.123,lantern?1.085:.89,.123)
}

function gatehouse(b,openDeck){
  for(const side of sides){
    b.panels(trim,side*2.025,-2,.34,1.44,2.28)
    b.panels(trim,side*2.025,-.795,.49,.15,2.39)
    // Follow the elliptic arch of the live gateway. Keep the opening
    // transparent from either direction, including the gallery above.
    const arch=(j,r)=>[side*(2.13+r)*Math.sin(j*.19),(.92+r)*Math.cos(j*.19)-.82,side*2.28]
    for(let i=-7;i<=7;i++)b.face(i%2?masonry:trim,arch(i-.5,-.21),arch(i+.5,-.21),
      arch(i+.5,.21),arch(i-.5,.21))
  }
  if(openDeck)return
  for(const side of sides){
    const x=side*3.55
    b.box(masonry,x,-2,0,2.83,4.56,4.34)
    b.box(trim,x,2.37,0,3.24,.23,4.79)
    b.panels([.193,.032,.023],x,-.94,1.23,2.92,2.35)
    b.panels([.56,.335,.098],x,.54,.53,.56,2.38)
    turret(b,x,2.58,1.84,2.04,3.7)
    const z=side*1.84
    b.face(slate,[-side*2.36,2.56,z],[side*2.36,2.56,z],[side*2.36,3.42,0],[-side*2.36,3.42,0])
  }
  b.panels(beam,0,2.33,4.21,.3,1.695)
  b.panels(oak,0,1.48,4.21,.14,1.655)
  for(let i=-3;i<=3;i++)b.panels(oak,i*.57,1.465,.179,1.05,1.61)
}

function wallsAndTowers(b,o){
  const {shape:s,x,y,z}=o
  const w=Math.max(o.w,o.d),d=Math.min(o.w,o.d),h=o.h*.5
  b.origin(x-(o.w-1)*.5,z*.5,y-(o.d-1)*.5,s===257?o.frame&1:o.d>o.w)
  if(fortress.has(s)){
    b.box(masonry,0,0,0,w,h,d)
    b.box(trim,0,h-.21,0,w+.22,.2,d+.22)
    if(s===257)gatehouse(b,lycaeumGate(o))
    else if(w>=3&&d>=3&&!trinsic(x,y))b.panels(beam,0,h*.34,.29,.99,d*.5+.02)
  }else if(battlements.has(s)){
    b.box(masonry,0,0,0,w,.62,.866)
    const count=Math.ceil(w/2)
    for(let i=0;i<count;i++)b.box(trim,(i+.5)*w/count-w*.5,.62,0,.87,.69,.84)
  }else if(bridgeRail(s)){
    bridgeTimbers(o,(_,color,x,y,z,w,h,d,roll)=>
      b.box(color===0x5b3d30?beam:oak,x,y-h*.5,z,w,h,d,true,roll),false)
  }else if(s===870||s===515){
    // A moving span has two sections that fold together. Match the
    // upright footprint when the live gateway last reported it raised.
    if(s===870){
      b.box(oak,0,-.006,0,w,h,d)
      for(const sign of sides)b.box(beam,0,h-.005,sign*(d*.5-.22),w,.03,.12)
    }else{
      b.box(oak,0,0,0,w,h,d*.88)
      for(const sign of sides)b.panels(beam,sign*(w*.5-.32),0,.19,h,.45)
      for(const t of [.21,h-.22])b.panels(beam,0,t-.062,w,.124,.46)
    }
  }else if(windows.has(s)){
    b.box(stone,0,0,0,w,h,.8)
    b.panels(beam,0,.07,w-.64,h-.14,.412)
    const panes=Math.max(2,Math.round((w-.68)/.73))
    b.panels(glass,0,.139,w-.78,h-.278,.423,panes)
  }else if(pillars.has(s)){
    b.box(trim,0,0,0,d*.73,h,d*.73)
    b.box(stone,0,h-.22,0,d,.212,d)
  }else if(broken.has(s)&&!trinsic(x,y)){
    for(let i=0;i<w*2;i++){
      const rise=h*(i===0?.91:.31+.57*Math.cos(i*17+(o.frame||0))**2)
      b.box(masonry,(i+.5)*.5-w*.5,0,0,.5,rise,.811)
    }
  }else if(walls.has(s)||broken.has(s)){
    const wood=timber.has(s)
    b.box(wood?(w===1?beam:boardsTint):stone,0,0,0,w,h,w===1?1:.79)
    if(w>1){
      b.panels(wood?oak:masonry,0,0,w,.34,.41)
      b.panels(wood?beam:trim,0,h-.159,w,.159,.41)
      if(wood&&w>3&&!(x===1068&&y===2180&&s===355)){
        b.panels(beam,0,1.04,2.36,.98,.431)
        b.panels(glass,0,1.18,2.08,.7,.443,4)
      }
    }
  }else if(floors.has(s)){
    b.box(s===1014||s===1016||s===193?masonry:boardsTint,0,-.006,0,w,h,d)
  }else if(s===439||s===982){
    b.box(stone,0,0,0,w,h*2,d)
    b.box(trim,0,h*2,0,w+.2,.22,d+.2)
  }
}

function pitched(b,{w,d,hipped,rise,color,wooden,stackZ},dormers=false){
  const x=w*.5+(hipped?.34:.435),z=d*.5+(hipped?.34:.4)
  const end=hipped?x-Math.min(x*.84,z*.87):x
  const ridge=rise+.2,roof=slates(color)
  b.box(beam,0,-.01,0,2*x,.219,2*z,false)
  b.box(oak,0,ridge-.09,0,2*end+.075,.17,.233)
  for(const s of sides){
    const a=[-s*x,.2,s*z],c=[s*x,.2,s*z],peak=[s*end,ridge,0]
    b.face(roof,a,c,peak,[-s*end,ridge,0])
    if(hipped)b.face(roof,c,[s*x,.2,-s*z],peak)
    else{
      const edge=s*w*.5
      b.face(wooden?boardsTint:plaster,[edge,.2,s*z],[edge,.2,-s*z],[edge,ridge,0])
      b.box(beam,edge,.2,0,.13,rise,.2,false)
      for(const t of sides){
        const v=t*z*.41
        b.box(oak,edge,.2,v,.13,rise*.57,.17,false)
      }
    }
    if(dormers&&!wooden&&w>=16&&d>=12){
      const count=Math.max(1,Math.floor((w-(hipped?d*.68:0))/7))
      const front=s*(d*.354+.48),h=.24+rise*.327
      for(let j=0;j<count;j++){
        const u=(j-(count-1)*.5)*6.2
        b.box(beam,u,h,front-s,1.82,1.33,1.96)
        b.face(glass,[u-s*.67,h+.1,front],[u+s*.67,h+.1,front],[u+s*.67,h+1.08,front],[u-s*.67,h+1.08,front])
        b.face(plaster,[u-s,h+1.2,front],[u+s,h+1.2,front],[u,h+1.87,front])
        for(const t of sides){
          const a=u+s*t*1.1,f=front+s*.09,g=f-s*3.32
          const left=[a,h+1.18,f],back=[a,h+1.18,g],top=[u,h+1.91,f],far=[u,h+1.91,g]
          if(t<0)b.face(roof,left,top,far,back)
          else b.face(roof,top,left,back,far)
        }
      }
    }
  }
  if(stackZ){
    const u=w*.246,h=rise+1.08
    b.box(masonry,u,.23,stackZ,.96,h-.23,.82)
    b.box(trim,u,h-.09,stackZ,1.16,.18,1)
    for(const s of sides)b.box([.235,.079,.042],u+s*.241,h,stackZ,.38,.68,.38)
  }
}

function stableRoof(b){
  b.origin(1069.5,2.5,2193.5)
  pitched(b,{w:28,d:28,rise:5.7,color:0xb0907a,wooden:true})
  b.origin(1069.5,2.5,2204.5,true)
  pitched(b,{w:8,d:8,rise:3.2,color:0xb19379,wooden:true})
  b.box(glass,4.21,.23,0,.06,1.42,2.31)
}

function hallRoof(b){
  for(const s of sides){
    b.origin(1033.5,2.5,2215.5+s*16,true)
    pitched(b,{w:16,d:12,rise:3.76,color:0xa65739})
    b.box(masonry,-s*2.72,1.88,-3.16,1.41,3.64,1.29)
    b.box(trim,-s*2.72,5.45,-3.16,1.64,.18,1.43)
    for(const t of sides)b.box(oak,-s*2.72+t*.32,5.63,-3.16,.46,.54,.46)
  }
  b.origin(1023.5,2.5,2215.5)
  pitched(b,{w:32,d:16,rise:5.8,color:0x98492f})
  turret(b,12.56,4.73,1.66,3.63,3.42,true)
  for(let i=0;i<12;i++){
    const at=j=>[16.27,2.52+Math.cos(j*Math.PI/6)*1.6,Math.sin(j*Math.PI/6)*1.6]
    b.face(glass,[16.27,2.52,0],at(i),at(i+1))
  }
}

// roofPlans greedily fits rectangles. Splitting the survey into connected
// components first avoids rescoring every building on every pass. Only
// modules four tiles apart at the same lift can ever share a roof.
function buildings(b,modules){
  const offsets=[4,-4,4*4096,-4*4096]
  for(const [key,first] of modules){
    modules.delete(key)
    const cluster=[first],anchors=[key]
    for(let i=0;i<cluster.length;i++)for(const delta of offsets){
      const k=anchors[i]+delta,m=modules.get(k)
      if(m){modules.delete(k);anchors.push(k);cluster.push(m)}
    }
    for(const plan of roofPlans(cluster)){
      const {x,y,z,nx,ny}=plan,local=trinsic(x,y)
      b.origin(x+2*nx-3.5,z*.5,y+2*ny-3.5,ny>nx)
      if(x===2067&&y===2803&&z===5&&nx===4&&ny===4){
        pitched(b,{w:16,d:16,rise:4.94,color:0x80513e,wooden:true})
      }else pitched(b,roofProfile(plan,local),!local)
    }
  }
}

export function townMesh(fixtures){
  const b=batch(Math.max(256,fixtures.length*28)),modules=new Map()
  let stable=false,hall=false
  for(const o of fixtures){
    const {x,y,z,shape:s}=o
    if(!roofs.has(s)){
      if(o.h>0)wallsAndTowers(b,o)
      continue
    }
    if(z<4)continue
    if(z===5&&x>=1059&&x<=1083&&y>=2183&&y<=2207&&boards.has(s))stable=true
    else if(z===5&&(s===156||s===908||s===966)&&x<=1039&&y>=2195&&y<=2239&&
      (x>=1031||x>=1011&&y>=2211&&y<=2223))hall=true
    else modules.set((z*4096+y)*4096+x,o)
  }
  if(stable)stableRoof(b)
  if(hall)hallRoof(b)
  buildings(b,modules)
  return b.finish()
}
