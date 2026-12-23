import * as T from './lib/three.module.min.js'

// Black Gate 293 (west) and 849 (north) share a repeating gold pattern.
// Seven is the ragged blue version, with daylight showing through the tears.
const bolts={0:'gateBlue',1:'gateRed',2:'gatePurple',6:'gateBlack',7:'gateTorn'}
const dyes={gateBlack:'#302931',gateBlue:'#1e3576',gateRed:'#801f21',gatePurple:'#692149',gateTorn:'#182753'}
const half=Math.PI/2,sides=[-1,1],brass=0xb87c39,gold=0xefc379
const {sin,cos}=Math

function damask(g,rnd,bolt) {
  const field=dyes[bolt]
  g.scale(.5,1)
  g.fillStyle=field
  g.fillRect(0,0,1024,512)
  function stroke(color,w,...points) {
    g.beginPath()
    for(const [x,y] of points)g.lineTo(x,y)
    if(w){g.strokeStyle=color;g.lineWidth=w;g.stroke()}
    else{g.fillStyle=color;g.fill()}
  }
  function jewel(x,y,w,h,c) {
    stroke(c,0,[x-w,y],[x,y-h],[x+w,y],[x,y+h])
  }
  // A dark, continuous interlace with gilt leaves at the intersections.
  for(let j=-1;j<=9;j++)for(let i=-1;i<=8;i++){
    g.save()
    g.translate(32+128*i+(j&1)*64,32+56*j)
    for(const [w,c] of [[10,'#0d0b163b'],[4,'#9b6735'],[1,'#ffe393']])
      stroke(c,w,[-64,56],[-26,33],[-14,14],[0,0],[14,14],[26,33],[64,56])
    for(const s of sides){
      jewel(0,28*s,8,19,'#a26232')
      jewel(0,28*s,5,15,'#e1b05c')
      jewel(0,28*s,2,9,'#ffe79e')
      for(const t of sides){
        stroke('#bc8445',0,[14*t,24*s],[16*t,9*s],[32*t,4*s],[24*t,15*s])
        stroke('#ffe496',1.6,[14*t,24*s],[19*t,12*s],[31*t,5*s])
        jewel(43*t,14*s,2,4,'#c49c55')
      }
    }
    jewel(0,0,11,9,'#da9d49')
    jewel(0,0,6,5,field)
    jewel(0,0,3,2,'#ffe996')
    g.restore()
  }
  for(const [i,w,c] of [[16,32,field],[17,24,'#120d1480'],[3,3,'#f7d182'],[30,4,'#cc944e'],[36,1.5,'#ffdd92']]){
    g.strokeStyle=c
    g.lineWidth=w
    g.strokeRect(i,i,1024-2*i,512-2*i)
  }
  for(let side=0;side<4;side++){
    const span=side%2?512:1024
    for(let i=16;i<span-8;i+=16){
      jewel(i,17,9,8,'#c68945')
      jewel(i,17,6,5,'#ffe6a0')
      jewel(i,17,4,3,field)
    }
    g.translate(span,0)
    g.rotate(half)
  }
  for(let i=0;i<1024;i++){
    g.fillStyle=rnd()<.5?'#fff1bd1d':'#1b100f38'
    g.fillRect(i,0,.75,512)
    g.fillRect(0,i*.5,1024,.25)
  }
  if(bolt==='gateTorn'){
    g.globalCompositeOperation='destination-out'
    for(let i=0;i<78;i++){
      const x=rnd()*1024
      g.fillRect(x,512-rnd()*75,3+rnd()*6,78)
      jewel(334+rnd()*350,245+rnd()*82,8+rnd()*34,8+rnd()*34,'#000')
    }
  }
}

// Keep the pole pinned. Only the two passable openings admit a draught
// and yield at shoulder height when the player brushes through either way.
const cloth=new Map()
// A trailing camera and the actor pass the cloth at different times.
// Keep both sides of the view clear while crossing in either direction.
export const drapeActor={value:new T.Vector4()}
export function gateCloth(bolt,surface,clock) {
  if(cloth.has(bolt))return cloth.get(bolt)
  const map=surface((g,rnd)=>damask(g,rnd,bolt),26,1024)
  if(map)map.wrapS=map.wrapT=T.ClampToEdgeWrapping
  const mat=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.86,
    alphaTest:bolt==='gateTorn'?.52:0,bumpMap:map,bumpScale:.007})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uDrapeTime=clock
    shader.uniforms.uDrapeActor=drapeActor
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        uniform float uDrapeTime;
        uniform vec4 uDrapeActor;
        attribute vec3 color;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        float fall=1.-uv.y, side=color.y;
        float a=1.91*uDrapeTime+5.*uv.x-3.*fall+color.z;
        float gust=fall*fall*(.023*sin(a)+.011*sin(2.37*a+uv.x));
        if(side!=0.){
          vec2 offset=cameraPosition.xz-color.xz;
          float reach=clamp(.85-side*offset.y,0.,1.74);
          float closeBy=1.-smoothstep(.1,1.53,abs(offset.x-.7));
          closeBy*=1.-smoothstep(2.,2.66,abs(offset.y));
          closeBy*=1.-smoothstep(2.35,3.,cameraPosition.y);
          if(uDrapeActor.w>0. && uDrapeActor.y<1.4){
            vec2 delta=uDrapeActor.xz-color.xz;
            float body=(1.-smoothstep(.38,1.88,abs(delta.x-.7)))*
                       (1.-smoothstep(1.98,2.66,abs(delta.y)));
            if(body>closeBy)reach=clamp(.95-side*delta.y,0.,1.74);
            closeBy=max(body,closeBy);
          }
          float edge=1.-2.*abs(.5-uv.x);
          float part=smoothstep(.0,.28,fall)*edge*closeBy;
          transformed.z-=side*reach*part;
          transformed.x+=gust*2.3+.16*part;
          transformed.y+=.09*part+.35*gust;
        }else if(color.x>0.)transformed.x+=gust;
        else transformed.z+=gust;`)
  }
  cloth.set(bolt,mat)
  return mat
}

// The cloth is cut on the bias over the hidden passages. A rising hem
// curls to one side of the slit, exposing the floor without giving away
// the rest of the passage at eye level.
const folds=new Map()
function drape(near,side) {
  const key=side+(near?4:0)
  if(folds.has(key))return folds.get(key)
  const geo=new T.PlaneGeometry(1,1,(near?72:32)/(side?2:1),near?20:9)
  const {position:p,uv}=geo.attributes
  for(let i=0;i<p.count;i++){
    const u=side ? .5*uv.getX(i)+(side>0 ? .5:0) : uv.getX(i)
    const t=1-uv.getY(i),phase=14*Math.PI*u
    const pleat=phase+.29*sin(17*u+2*t)+t*.51*cos(5*u)
    const edge=side?(1-Math.abs(u*2-1))**3:0
    const lift=edge*t**3
    const x=(u-.5)+lift*(side*.065-.123)
    const y=2.197-2.08*t-.021*cos(pleat)-.017*t*sin(19*u)+lift*(side>0?.31:.16)
    const z=.71+(.061+.035*t)*sin(pleat)+.022*sin(2*pleat+1.23)+.021*t*cos(17*u+4*t)+lift*.18
    p.setXYZ(i,x,y,z)
    uv.setX(i,u)
  }
  geo.computeVertexNormals()
  folds.set(key,geo)
  return geo
}

function mount(b,span,passage){
  b.cylinder('forged',0x4b3531,0,2.278,.708,.054,span+.12,.054,half)
  for(const s of sides){
    const x=s*(span/2-.07)
    b.box('forged',0x473537,x,2.278,.517,.081,.074,.442)
    b.ball('brass',gold,s*(span/2+.066),2.278,.708,.112,.109,.109)
    b.cylinder('brass',brass,x,2.278,.708,.089,.095,.089,half)
    if(!passage)continue
    b.box('stone',0x857960,s*1.966,1.15,0,.118,2.3,.849)
    b.box('masonry',0x766951,s*1.953,2.1,0,.187,.191,.937)
  }
  if(passage){
    b.block('stone',0x958678,0,2.366,0,4,.283,.789)
    b.box('plaster',0xae9776,0,2.203,0,4,.093,.929)
  }
  if(!b.near)return
  for(let j=0;j<14;j++){
    const x=((j+.5)/14-.5)*span
    b.ring('brass',brass,x,2.234,.708,.14,.18,.16,0,0,half)
    b.ball('brass',gold,x,2.172,.763,.042,.051,.053)
  }
  b.shade(0,0,.629,span*1.27,.727)
}

function trail(b){
  // Continue the two existing 912 stains in the direction of the draft.
  for(let i=0;i<14;i++){
    const r=.036+.11*(.5+.5*cos(i*3.84))
    b.puddle('polished',i%3?0x651211:0x48100d,-1.46+i*.066+.13*sin(i*23),.013+i*.0005,
      1.49-i*.113,r,r*1.54,1,0,-half,-.54+.33*cos(i))
  }
}

export function gateHangings(b,objects,walls) {
  const items=objects.filter(o=>(o.shape===293||o.shape===849)&&bolts[o.frame]&&
    (o.x>=2560&&o.x<2960&&o.y>=2176&&o.y<=2805||
      // Five original blue hangings face inward around the Truth dais.
      o.frame===0&&o.z===0&&(o.shape===293&&o.x===2113&&(o.y===1605||o.y===1609)||
        o.shape===849&&o.y===1600&&[2117,2121,2125].includes(o.x))))
  if(!items.length)return
  const drawn=new Set()
  for(const o of items){
    const east=o.shape===293
    const along=east?'y':'x',across=east?'x':'y'
    const at=o[along],face=o[across]
    const host=objects.find(m=>walls.has(m.shape)&&m.z===o.z&&m[across]===face&&
      m[along]>=at-2&&m[along]-(east?m.d:m.w)<at-1)
    if(!host)continue
    let low=at-3.5,high=at+.5
    // Clip the overlapping four-tile sprites behind each throne at the
    // midpoint between their anchors. Upper and lower galleries are distinct.
    for(const other of items){
      if(other.shape!==o.shape||other[across]!==face||other.z!==o.z)continue
      const d=other[along]-at
      if(d>0)high=Math.min(high,at-1.5+d/2)
      if(d<0)low=Math.max(low,at-1.5+d/2)
    }
    const passage=east&&!host.solid&&host.shape===151&&host.z===0&&
      ((face===2600&&host.y===2780&&host.frame===2)||(face===2849&&host.y===2585&&host.frame===1))
    const center=passage?host.y-1.5:(low+high)/2
    const span=passage?4:high-low-.24
    b.origin(east?face:center,o.z*.5,east?center:face,east?half:0)
    mount(b,span,passage)
    for(const s of passage?sides:[0]){
      // The merged batch carries the facing, seam side and pivot in color.
      const pivot=new T.Color().setRGB(east?face:0,s,center)
      b.primitive(drape(b.near,s))(bolts[o.frame],pivot,0,0,0,span,1,1)
    }
    if(passage){
      drawn.add(host)
      if(face===2600&&objects.some(m=>m.shape===912&&m.x===2601&&m.y===2780&&m.z===0))trail(b)
    }
    drawn.add(o)
  }
  return drawn
}
