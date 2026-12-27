import * as T from 'three'
import {mesh} from './ending-hall.js'
import {rise,windowed} from './ending-timeline.js'

const plane=`varying vec2 st;
void main() {
  st=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const space=`
varying vec2 st;
uniform float time, breakTime, departure, passage;
float square(float x){return x*x;}
float rand(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float n(vec2 p) {
  vec2 u=fract(p), q=floor(p);
  u=u*u*(3.-2.*u);
  return mix(mix(rand(q),rand(q+vec2(1,0)),u.x),mix(rand(q+vec2(0,1)),rand(q+1.),u.x),u.y);
}
float fbm(vec2 p) {
  float v=0.,a=.5;
  for(int i=0;i<6;i++){
    v+=a*n(p);
    p=mat2(1.63,-1.29,1.29,1.63)*p+vec2(7.,13.);
    a*=.5;
  }
  return v;
}
`

const slab=space+`void main(){
  vec2 p=(st-.5)*vec2(6.,8.36);
  float edge=min(3.-abs(p.x),4.18-abs(p.y));
  float smoke=fbm(p*1.24+vec2(0.,-.24*time));
  float patina=fbm(p*vec2(.8,1.)+smoke*1.7);
  vec3 col=vec3(.009,.013,.037)+vec3(.03,.04,.115)*patina*smoke;
  float s=edge+.18*patina;
  float corona=pow(1.-abs(sin(14.*s+smoke*3.+time)),4.);
  col+=vec3(.22,.32,.94)*exp(-s*3.2)*(.54+.7*smoke+.76*corona);
  col+=vec3(.19,.21,.46)*exp(-edge*48.);
  float wake=fbm(2.2*p+smoke*3.+vec2(time*.1,-time*.52));
  col+=vec3(.15,.23,.52)*passage*patina*patina*smoothstep(.34,.68,wake);
  float storm=smoothstep(-1.65,-.31,breakTime);
  vec2 d=p+vec2(.04,.33);
  float r=length(d), a=atan(d.y,d.x);
  float shock=abs(r-3.6*storm+.73*(patina-.5));
  float rays=abs(sin(6.*a+smoke*3.+fbm(5.*p+time)));
  float sparks=.017/(.016+rays*1.7)*exp(-shock*.9);
  col+=vec3(.62,.75,1.2)*(sparks*1.8+.052/(.019+shock))*storm;
  col+=vec3(.89,.95,1.)*exp(-r*1.3)*storm*1.35;
  if(departure>0.){
    float w=fbm(vec2(a*3.,r*2.+time)+smoke);
    col+=vec3(.86,.078,.032)*departure*(w*patina+exp(-abs(r-2.3+.93*smoke)*6.));
  }
  gl_FragColor=vec4(col,1.);
}`

const portal=space+`void main(){
  vec2 p=st*vec2(7.18,10.4)-vec2(3.59,6.8);
  float side=3.59-length(vec2(p.x,max(0.,p.y)));
  if(side<0.)discard;
  vec2 q=p+vec2(0.,2.95);
  float a=fbm(q*.63-vec2(.025,.09)*time);
  float b=fbm(q*1.6+vec2(a*2.3,.14*time));
  float r=length(q);
  float f=smoothstep(0.,.12,breakTime)*exp(-.38*max(0.,breakTime));
  vec3 c=vec3(.011,.015,.05)+vec3(.055,.047,.166)*(a+b);
  c+=vec3(.21,.32,.88)*(.46+.79*a)*exp(-1.23*side);
  c+=vec3(.071,.117,.51)*pow(b,4.)*2.7;
  c+=vec3(.59,.69,1.)*(exp(-r*.59)*3.6+.42*a)*f;
  c*=1.-.85*smoothstep(2.,14.,breakTime);
  gl_FragColor=vec4(c,1.);
}`

export function buildGate(scene){
  const uniforms={time:{value:0},breakTime:{value:0},departure:{value:0},passage:{value:0}}
  const glass=mesh(scene,new T.PlaneGeometry(6,8.36),new T.ShaderMaterial({
    uniforms,vertexShader:plane,fragmentShader:slab}),0,4.18,.117)
  mesh(scene,new T.PlaneGeometry(7.18,10.4),new T.ShaderMaterial({
    uniforms,vertexShader:plane,fragmentShader:portal}),0,5.2,-1.51)
  // The wand's bolt travels from the foreground to the first fracture.
  const arc=new T.Group()
  scene.add(arc)
  const bolts=[]
  for(let k=0;k<4;k++){
    const line=mesh(arc,new T.BufferGeometry(),new T.MeshBasicMaterial({
      color:k===0?0xffffff:0x718fff,transparent:true,blending:T.AdditiveBlending,depthWrite:false
    }))
    bolts.push(line)
  }
  return ({t,sinceHit,victory,frame})=>{
    uniforms.passage.value=victory?windowed(18,33,182,202,frame):0
    uniforms.time.value=t
    uniforms.breakTime.value=victory?sinceHit:-12
    uniforms.departure.value=victory?0:rise(1,7,t)
    glass.visible=!victory||sinceHit<0
    arc.visible=victory&&sinceHit>=-1.6&&sinceHit<.03
    if(!arc.visible)return
    const progress=rise(-1.6,-1.25,sinceHit)
    const flicker=Math.floor(t*18)
    bolts.forEach((bolt,k)=>{
      const points=[]
      for(let i=0;i<=30;i++){
        const v=1-progress+progress*i/30
        const jag=2*Math.sqrt(v*(1-v))
        const dx=Math.sin(15*i+flicker*7.7+k*.7)*Math.sin(i*61+2.7*k)
        const dy=Math.sin(4.72*i+flicker*17.3+k*.8)
        points.push(new T.Vector3(3*v+jag*dx*.38,3.85-2*v+jag*dy*.29,.21+v*9.4))
      }
      bolt.geometry.dispose()
      bolt.geometry=new T.TubeGeometry(new T.CatmullRomCurve3(points),72,k===0?.019:.009,5,false)
      bolt.material.opacity=k===0?1:.69
    })
  }
}

// Approach down the runner, follow the reaching hand, then retreat through
// the same columns. The cut back to the empty hall happens under the cards.
export function cameraPath(camera,{t,frame:f,victory,sinceHit:h,sinceHall:v,story}) {
  if(!victory){
    const walk=rise(0,14,t)
    camera.position.set(.38*Math.sin(t*.29),2.3+.7*walk,17-11.3*walk)
    camera.lookAt(0,4.16,0)
    return
  }
  const enter=rise(-1.5,8.6,t)
  const reach=windowed(78,100,112,139,f)
  const close=windowed(132,162,178,201,f)
  const pull=rise(-.4,6.6,h)
  const drift=rise(-2,32,v)
  const tremor=h>0 ? Math.exp(-h*2.9) : 0
  let x=.65*Math.sin(t*.42)+.4*(1-enter)-reach*.92
  let y=2.18+1.24*enter+close*2.7
  let z=29-14.1*enter-1.56*reach-6.58*close+5.5*pull
  let target=4.06+.45*enter-reach*.93+close*1.69
  if(v>-1){
    x=Math.sin(.16*v)*1.86
    y=2.74+.72*drift
    z=18+14*drift-5.7*rise(story,story+43,t)
    target=4.16
  }
  camera.position.set(x+Math.sin(t*83)*tremor*.32,y+Math.cos(t*53)*tremor*.19,z)
  camera.lookAt(-.24*close,target,0)
  camera.rotateZ(tremor*Math.sin(75*t)*.021)
}
