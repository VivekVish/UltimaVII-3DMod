import * as T from './lib/three.module.min.js'
import {field,turbulence} from './arch-generator-fields.js'
import {barrierRun,prismLine} from './arch-prisms.js'

// The dais and the long approach are centred on 2600. The gate is
// offset one tile west: its five-tile footprint ends at x=2601.
const X=2600,Z=2594,half=Math.PI/2,sides=[-1,1]
const ash=0x81788a,black=0x242234,stone=0x625a6c,bronze=0xa96b3f,gold=0xfacd6d
const {sin,cos,abs}=Math

// The upper sconces are anchored directly over the pillar footprints.
// Bring their iron cups out to the room side, clear of the shafts.
function sconce(b,o,lights){
  const north=o.y===2584
  const side=o.x<X?1:-1
  b.origin(north?o.x:X-14*side-.5,o.z*.5,north?2584.46:o.y-(o.y%8===7?.5:-.5),north?0:half*side)
  const z=north?0:.718
  b.beam('forged',stone,0,.24,z,.326,.599,.091)
  b.block('brass',bronze,0,.285,z+.058,.275,.414,.061)
  b.block('brass',bronze,0,.033,z+.263,.084,.085,.559)
  prismLine(b,'forged',bronze,[0,.28,z+.041],[0,-.069,z+.37],.078)
  for(const [y,h,r,tint] of [[.04,.105,.24,black],[.13,.113,.392,bronze],[.191,.046,.424,gold]])
    b.cylinder('brass',tint,0,y,z+.431,r,h,r)
  for(let i=0;i<5;i++){
    const x=.102*cos(i*2.4)
    b.fire('flame',i%2?0xf65712:0xffb031,x,.175,z+.431+.047*sin(i*2.4),1.42,1.72+.741*cos(i*2.4),1.42,.11*sin(i))
  }
  for(const a of [0,half,-half])
    b.panel('aura',0xffbf79,.067*sin(a),.438,z+.477+.067*cos(a),3.34,3.68,1,0,0,a)
  lights.push(b.point(0,.454,z+.792))
}

// These 687 pillars are each paired with a sconce on the second tier
// of masonry. Keep the flutes inside the existing 2x2 footprint.
function pillar(b) {
  b.shade(0,0,0,3.8,3.8)
  b.tower('stone',ash,0,2.49,0,1.44,4.96,1.44,0,0,half/4)
  for(const s of sides) {
    const end=y=>2.5+s*(2.5-y)
    for(const [y,h,w,finish,tint] of [
      [.105,.21,1.99,'forged',stone],[.244,.082,1.91,'brass',bronze],
      [.401,.234,1.817,'masonry',ash],[.554,.072,1.694,'brass',bronze],
      [.633,.086,1.609,'polished',black],[.712,.076,1.589,'brass',bronze],
      [.82,.136,1.51,'plaster',ash],[.945,.068,1.511,'brass',bronze]
    ])b.tower(finish,tint,0,end(y),0,w,h,w,0,0,half/4)
    b.tower('flame',0x603111,0,end(.702),0,1.593,.018,1.593,0,0,half/4)
  }
  for(let i=0;i<8;i++) {
    const a=half*i/2,x=sin(a),z=cos(a)
    b.block('forged',black,x*.67,2.5,z*.67,.277,3.063,.024,0,0,a)
    b.block('brass',bronze,x*.69,2.5,z*.69,.026,2.891,.021,0,0,a)
    for(const s of sides){
      const y=2.5+1.24*s
      b.block('brass',gold,x*.704,y,z*.704,.154,.154,.025,half*.5,0,a)
      b.block('polished',black,x*.721,y,z*.721,.107,.107,.018,half*.5,0,a)
    }
  }
}

// Keep the stone battlements above and the full walkable height below.
// The coffers are set into the underside of the actual 1014 slabs.
function coffer(b,o) {
  const mid=o.x>2591&&o.x<2612
  for(const s of sides){
    b.block('forged',stone,0,-.075,1.92*s,4,.15,.16)
    b.block('forged',stone,1.92*s,-.075,0,.16,.15,3.68)
    b.block('brass',bronze,0,-.154,1.945*s,4,.025,.032)
    b.block('brass',bronze,1.945*s,-.154,0,.032,.025,3.84)
    if(!mid)continue
    b.panel('brass',bronze,0,-.013,1.61*s,3.25,.036,1,0,half)
    b.panel('brass',bronze,1.61*s,-.013,0,.036,3.25,1,0,half)
  }
  if(!mid)return
  b.block('forged',black,0,-.067,0,.891,.136,.891,0,0,half/2)
  b.block('brass',bronze,0,-.143,0,.746,.022,.746,0,0,half/2)
  b.block('polished',black,0,-.164,0,.678,.034,.678,0,0,half/2)
  for(let i=0;i<4;i++){
    const a=i*half
    b.triangle('brass',gold,.043*sin(a),-.185,.043*cos(a),.157,.36,1,0,half,a)
  }
  b.foliage('flame',0x744823,0,-.182,0,.118,.074,.118)
}

function approach(b) {
  // The centre stone owns the patterned edge of the 13-tile central
  // pavement south of the dais. Everything sits below ankle height.
  for(const s of sides){
    const x=s*6.16
    for(let i=0;i<12;i++){
      const z=8.5+2*i
      b.panel('forged',stone,x,.025,z,.571,1.988,1,0,-half)
      b.panel('brass',bronze,x,.028,z,.395,.395,1,0,-half,half/2)
      b.panel('polished',black,x,.031,z,.327,.327,1,0,-half,half/2)
      b.panel('flame',0x72431d,x,.034,z,.101,.101,1,0,-half,half/2)
    }
    for(const d of [-.319,.319])
      b.panel('brass',bronze,x+d,.024,19.5,.046,24,1,0,-half)
    b.block('brass',bronze,7.497*s,.326,0,.032,.044,15)
    b.block('brass',bronze,0,.326,7.497*s,15,.044,.032)
    for(let i=-7;i<=7;i++){
      const a=i===0?gold:bronze
      b.block('brass',a,i,.224,7.51*s,.188,.188,.023,half/2)
      b.block('forged',black,i,.224,7.527*s,.123,.123,.024,half/2)
      b.block('flame',0xa37236,i,.224,7.541*s,.036,.036,.012,half/2)
    }
  }
}

// Fit a dark arched relief, with silver bosses, to the eight-tile
// cascade painted across frames 14..17 of the original north wall.
function arch(b){
  b.origin(2599.5,0,2584.416)
  for(const s of sides){
    b.block('forged',black,4.115*s,2.48,0,.46,4.96,.16)
    b.beam('brass',bronze,4.157*s,2.42,.092,.065,4.81,.049)
    for(let j=0;j<7;j++){
      const y=.41+j*.68
      b.block('brass',bronze,4.12*s,y,.09,.234,.234,.091,half/2)
      b.block('flame',0x655332,4.12*s,y,.144,.091,.091,.029,half/2)
    }
    for(let i=0;i<6;i++){
      const x=(.37+i*.68)*s
      b.beam('forged',stone,x,4.575,.106,.63,.721,.256)
      b.block('brass',bronze,x,4.589,.257,.206,.206,.056,half/2)
    }
  }
  for(let j=0;j<=2;j++){
    const node=i=>[(i-10)*.397,3.75+.426*sin(i*Math.PI/20)+j*.09,.076]
    for(let k=0;k<20;k++)
      prismLine(b,j===1?'forged':'brass',j===1?black:bronze,node(k),node(k+1),.092)
  }
}

export function blackGateProp(b,o,lights) {
  if(o.x<2584||o.x>2615||o.y<2584||o.y>2623)return false
  if(o.shape===687&&o.z===0){pillar(b);return true}
  if(o.shape===435&&(o.z===7||o.z===6)){sconce(b,o,lights);return true}
  if(o.shape===1014&&o.z===10)coffer(b,o)
  if(o.shape===412&&o.frame===4&&o.x===2602&&o.y===2596)approach(b)
  if(o.shape===869&&o.frame===14&&o.x===2599&&o.y===2584){
    arch(b)
    b.origin(2597.5,0,2584)
  }
  return false
}

const noise=turbulence+`
  float clouds(vec2 q){
    return .53*fogNoise(q)+.282*fogNoise(q*2.21)+.134*fogNoise(q*5.67)+.054*fogNoise(q*13.25);
  }
  float stars(vec2 p){
    vec2 c=floor(p),q=fract(p)-.5+.67*(vec2(hash(c+4.5),hash(c+1.))-.5);
    float t=hash(c),d=length(q);
    float spark=exp(-min(abs(q.x),abs(q.y))*61.-d*9.);
    return smoothstep(.91,1.,t)*(.68+.32*cos(time*2.+t*871.))*(1.6*exp(-d*13.)+spark);
  }
`

// The native portal is pitch black. Refract light and stream fine
// flecks of silver at its margins, leaving a deep lightless centre.
const passage=noise+`
  uniform float open;
  void main(){
    vec2 h=vec2(2.04,1.46),q=p.xy;
    vec2 e=h-abs(q);
    float rim=min(e.x,e.y);
    vec2 t=q/h;
    float r=length(t),angle=atan(t.y,t.x);
    float sec=time*.35;
    vec2 drift=vec2(cos(angle+sec*.27),sin(angle+sec*.27));
    float warp=clouds(drift*4.6+1.9*r-sec*.64);
    float dust=clouds(8.*drift+8.*r+warp*1.45+sec);
    float edge=max(.0,rim+.12*(warp-.53));
    float thread=line(edge-.018,.007);
    float mist=exp(-edge*3.76)*(.51+.89*warp);
    vec3 col=vec3(.00036,.00022,.0013);
    col+=vec3(.136,.056,.54)*mist*(.27+dust);
    col+=vec3(.38,.17,.88)*exp(-abs(rim)*39.);
    col+=vec3(.46,.72,1.45)*thread*(.4+.73*warp);
    // Three receding, parallax-shifted layers. An unsealed portal
    // draws the flecks into a faster, deeper violet spiral.
    for(int i=0;i<3;i++){
      float depth=float(i)+1.;
      float a=angle+r*(2.35+.3*depth)+sec*(.18+.32*open)+.29*warp;
      vec2 flow=vec2(cos(a),sin(a))*(.83+.17*depth);
      float u=r+.012*dust+.028*warp+.11*open;
      vec2 field=flow*(u+.21)+depth*.034*eye.xy;
      float ripples=clouds(field*6.+sec*.67);
      float arc=exp(-abs(r-.85+.087*depth+.31*(ripples-.5))*38.);
      float density=stars(field*(13.+4.*depth)+sec*.12);
      col+=vec3(.079,.027,.206)*arc*ripples*(.18+.55*open);
      col+=vec3(.27,.33,.93)*density*smoothstep(.24,.97,u)*(.41+open);
    }
    col+=vec3(.026,.092,.16)*open*mist;
    gl_FragColor=vec4(col,1.);
  `

// One continuous field across the 19 visible runs. Sampling in the
// chamber's coordinates keeps electrical pulses joined over each seam.
const current=noise+`
  void main(){
    float u=p.x+.68*p.z;
    float glow=.0;
    for(int j=0;j<3;j++){
      float h=.293+.34*float(j);
      float t=u+float(j)*7.98;
      float skip=cos(.92*t-time*2.6);
      float bend=fogNoise(vec2(t*7.,time*3.))-0.5;
      float d=p.y-h+.021*sin(8.23*t+1.65*time)+.071*bend;
      float flash=.4+.6*pow(.5+.5*skip,6.);
      glow+=flash*(.38*exp(-abs(d)*34.)+1.64*line(d,.009));
      glow+=.013*exp(-abs(d)*11.);
    }
    float fleck=stars(vec2(u*6.-time,p.y*8.+time*.4));
    gl_FragColor=vec4(vec3(.203,.686,1.89)*glow+vec3(.55,.95,1.6)*fleck,.64);
  `

const curtain=noise+`
  void main(){
    vec2 q=p.xy;
    float fade=smoothstep(0.,.42,3.96-abs(q.x))*smoothstep(0.,.72,2.2-abs(q.y));
    float shadow=clouds(q*1.21+.25*time);
    float vein=clouds(q*vec2(3.1,1.68)+vec2(shadow,time*.43));
    float crack=exp(-50.*abs(vein-.48));
    float low=clouds(2.*q+vein-vec2(.0,time*.27));
    vec3 col=vec3(.008,.012,.11)*(.15+shadow)+vec3(.013,.08,.41)*vein*vein;
    col+=vec3(.068,.18,.48)*(crack+.29*low)*shadow;
    gl_FragColor=vec4(col,fade);
  `

const socket=noise+`
  void main(){
    float a=atan(p.z,p.x),v=p.y+.32;
    float coil=sin(3.*a+time*1.56-v*10.);
    float glint=stars(vec2(a*1.78+time*.31,v*4.-time*.61));
    float rim=.61*exp(-abs(v-.027)*142.)+.17*exp(-v*15.);
    float pulse=pow(.5+.5*coil,24.)*.22+glint;
    gl_FragColor=vec4(vec3(.42,.75,1.52)*rim+vec3(1.,.59,.12)*pulse*(1.-smoothstep(.03,.61,v)),.46);
  `

const caustic=noise+`
  void main(){
    vec2 q=p.xy;
    float v=2.21+q.y;
    float flow=clouds(q*vec2(1.93,14.7)+vec2(time*.27,0.));
    float spread=exp(-abs(2.08-abs(q.x)+.49*(flow-.5))*2.);
    float fade=(1.-smoothstep(2.28,3.,abs(q.x)))*smoothstep(.0,2.61,v);
    gl_FragColor=vec4(vec3(.177,.081,.54)*fade*spread*flow*flow,1.);
  `

const additive={transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true}
let veil,energy,mural,socketLight,spill

export function addBlackGate(group,objects) {
  const gate=objects.find(o=>o.shape===305&&o.x===2601&&o.y===Z&&o.z===1)
  if(!gate)return
  group.userData.lights??=[]
  function add(name,geometry,material,x,y,z){
    const mesh=new T.Mesh(geometry,material)
    mesh.name=name
    mesh.position.set(x,y,z)
    group.add(mesh)
    return mesh
  }
  function light(x,y,z,wispPower){
    const p=new T.Vector3(x,y,z)
    p.wispPower=wispPower
    group.userData.lights.push(p)
  }
  const positions=[],indices=[]
  let blocked=false
  for(const o of objects){
    if(o.shape!==168||abs(o.x-X)>8||abs(o.y-Z)>7||o.z!==1)continue
    blocked=true
    const run=barrierRun(o)
    if(!run)continue
    const {x,z,dx,dz,band}=run,start=positions.length/3
    for(const y of [0,1.024-.34*band])for(const f of [-.5,.5])
      positions.push(x-X+dx*f,y,z-Z+dz*f)
    for(const i of [0,2,1,1,2,3])indices.push(start+i)
  }
  if(positions.length){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setIndex(indices)
    energy??=field(current,additive)
    add('Prism currents',g,energy,X,.5,Z)
  }
  if(!veil){
    veil=field(passage)
    veil.uniforms.open={value:0}
  }
  for(const side of sides){
    const face=add('Black Gate opening',new T.PlaneGeometry(4.08,2.92,24,18),veil,X-1,2.07,Z+.055*side)
    if(side<0)face.rotation.y=Math.PI
    face.onBeforeRender=()=>{veil.uniforms.open.value=blocked?0:1}
    light(X-1+2.18*side,2.76,Z+1.26,blocked?7:11)
  }
  if(objects.some(o=>o.shape===869&&o.frame===14&&o.x===2599&&o.y===2584)){
    mural??=field(curtain,{transparent:true,depthWrite:false})
    add('Blue north wall',new T.PlaneGeometry(7.94,4.4),mural,2599.5,2.16,2584.484)
  }
  spill??=field(caustic,additive)
  add('Blackrock reflections',new T.PlaneGeometry(6,4.42),spill,X-1,.513,Z+2.23).rotation.x=-half
  for(const post of objects){
    if(post.shape!==577||post.z!==1||abs(post.x-X)>7||abs(post.y-Z)>6)continue
    // Exactly the same coordinates, frame and +2 lifts required by
    // 082e. A nearby dropped prism does not light a pedestal.
    const placed=objects.some(o=>o.shape===981&&o.x===post.x&&o.y===post.y&&
      o.z===post.z+2&&o.frame===post.frame)
    light(post.x,2.46,post.y+.4,placed?4.2:2.6)
    if(!placed)continue
    socketLight??=field(socket,additive)
    add('Seated prism',new T.CylinderGeometry(.314,.396,.64,32,1,true),socketLight,post.x,1.82,post.y)
  }
}
