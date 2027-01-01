import * as T from './lib/three.module.min.js'
import {construction} from './arch-geometry.js'
import {field,turbulence,fractureStage} from './arch-generator-fields.js'
import {cubeResonators,resonance} from './arch-cube-resonators.js'
import {wallFragment,abyssFragment,supportVault,suspendPrism} from './arch-cube-vault.js'
import {prismLine} from './arch-prisms.js'
import {partition,path} from './arch-cube-walkways.js'

// The four 6x6 corner records are one object. The south-west quarter
// carries the entrance at (1767,2781), half a tile west of the centre.
const X=1767.5,Z=2775.5,H=5.88
const half=Math.PI/2,sides=[-1,1]
const {sin,cos,abs,max,min}=Math
const bronze=0x805038,brass=0xc59050,gold=0xf3c965,slate=0x35313d,black=0x191820
const iron=0x5e606f,silver=0xb1bed0,blue=0x235de2,ice=0x82d9ff
const prize=o=>o.shape===968&&o.frame===1
const inside=o=>o.x>=1836&&o.x<=1874&&o.y>=2796&&o.y<=2847
const paving=o=>o.shape===368||o.shape===369||o.shape===370||o.shape===829

export function cubeVault(x,z) {
  if(x>1753&&x<1782&&z>2761&&z<2796)
    return max(0,min(1,(13-abs(x-X))/6,(z-2762.5)/6,(2796-z)/11))*10.8
  if(x>1824&&x<1886&&z>2784&&z<2859)
    return max(0,min(1,(29-max(abs(x-1855),abs(z-2821.5)-6.5))/4))*13.2
  return 0
}

function backing(b,frame) {
  // Earth and rust have accreted at the foot of the Generator. Stay
  // behind its southern edge to keep the loose prism landing clear.
  for(let j=0;j<4;j++) {
    b.origin(X,0,Z,j*half)
    for(let i=0;i<22;i++) {
      const x=(i-10.5)*.521
      // While the pipe banks are intact their footings occupy the
      // southern face. Leave the loose landing clear after rupture.
      if(!j&&(frame<5||abs(x+.5)<1.52))continue
      if(frame<5&&j%2&&abs(x)>5.25)continue
      const w=.71+.33*sin(i*2.9+j),h=.37+.98*cos(i*2.43+j)**2+.49*abs(x)/5
      b.rock('plaster',i%2?0x9d7051:0x694738,x,h*.217,5.75,w,h,w*.91,i,.27,j)
      b.shade(x,0,5.54,w*1.55,1.56)
      for(let k=0;k<3;k++) {
        const r=.12+.24*sin(i*1.32+k)**2
        b.rock('plaster',i%2?0x624536:0x996d48,x+.168*k,r*.26,5.968,r,r*.92,r,i,k,j)
      }
    }
  }
  b.origin(X,0,Z)
  if(frame>=5) {
    // Frames 5..7 have lost the doorway. A cracked, dead foundation
    // remains in the same solid footprint after the white flash.
    b.beam('forged',black,0,.24,0,11.88,.481,11.88)
    for(let i=0;i<12;i++)for(let j=0;j<12;j++) {
      const x=i-5.5,z=j-5.5,k=i*12+j,h=.12+.24*cos(k*7.21)**2
      b.beam('forged',k%3?slate:iron,x,.44+h*.22,z,.946,h,.969,.1*sin(k),.14*cos(k),.07*sin(3*k))
      if(k%3===0)b.rock('plaster',0x64432f,x,.71,z,.72,.81,.68,i,j,k)
      if(k%7===0)b.block('brass',bronze,x,.672,z,.768,.081,.077,.21*i,0,k)
    }
    for(const s of sides)for(let j=0;j<6;j++) {
      const x=s*(1.5+.71*j)
      b.beam('forged',iron,x,.651,5.53,.612,.481,.35,.28*j,.131*j,j*1.8)
      b.block('brass',bronze,x,.736,5.54,.646,.183,.165,.28*j,.131*j,j*1.8)
    }
    return
  }
  for(let j=0;j<4;j++) {
    b.origin(X,0,Z,j*half)
    for(const s of sides) {
      const top=s>0?11.622:.186
      b.beam('forged',slate,s*5.72,5.889,5.849,.369,11.686,.166)
      b.beam('brass',bronze,s*5.716,5.889,5.943,.099,11.742,.04)
      b.beam('forged',slate,0,top,5.889,11.24,.276,.147)
      b.block('brass',brass,0,top,5.969,11.318,.036,.028)
      for(let i=0;i<7;i++) {
        const y=.683+i*1.75
        b.beam('brass',bronze,s*5.72,y,5.948,.366,.336,.099)
        b.block('forged',slate,s*5.72,y,6.008,.217,.217,.039,half/2)
        b.foliage('brass',silver,s*5.72,y,6.032,.103,.103,.06)
      }
    }
  }
  // Layered stone and chased metal jambs hold the square aperture.
  b.origin(1767,0,2781.374)
  for(const [w,t,z,finish,tint] of [
    [1.753,.309,.015,'forged',slate],[1.629,.051,.128,'brass',brass],
    [1.477,.221,.062,'forged',iron],[1.36,.033,.129,'brass',gold],
    [1.275,.143,.106,'polished',black],[1.209,.043,.136,'flame',blue]
  ]) {
    for(const s of sides)b.beam(finish,tint,s*w,w, z,t,w*2,.145)
    b.beam(finish,tint,0,w*2-t*.5,z,w*2,t,.145)
  }
  for(let j=0;j<3;j++)for(let i=-4;i<=4;i++) {
    const x=j===0?.316*i:j===1?-1.475:1.475,y=j===0?2.843:1.408+.31*i
    b.block('brass',bronze,x,y,.173,.168,.168,.076,half/2)
    b.foliage('flame',i%2?blue:ice,x,y,.223,.087,.087,.064)
  }
  for(const s of sides) {
    b.beam('brass',bronze,s*1.608,3.146,.132,.489,.489,.162,half/2)
    b.beam('polished',black,s*1.608,3.146,.211,.378,.378,.106,half/2)
    b.block('brass',brass,s*1.608,3.146,.272,.212,.212,.028)
    b.foliage('flame',ice,s*1.608,3.146,.298,.178,.178,.072,half/2)
  }
}

function cage(b) {
  // The gold frame is stationary around the slowly turning dark core.
  b.shade(0,-.5,0,1.413,1.413)
  for(const s of sides)for(const t of sides) {
    const a=.229*s,c=.229*t
    b.beam('brass',brass,a,.249,c,.028,.478,.028)
    b.beam('brass',brass,0,.249+a,c,.487,.027,.027)
    b.beam('brass',brass,c,.249+a,0,.027,.027,.461)
    // Blue enamel channels flanked by gilt rectangular ribs.
    b.block('polished',black,a,.249,c*1.063,.017,.353,.005)
    b.block('polished',black,a*1.063,.249,c,.005,.353,.017)
    b.block('polished',black,0,.249+a,c*1.063,.353,.016,.005)
    b.block('polished',black,c*1.063,.249+a,0,.005,.016,.353)
    b.block('brass',gold,0,.263+a,c,.328,.003,.022)
    b.block('flame',ice,a,.249,c*1.078,.005,.082,.003)
    b.block('flame',ice,a*1.078,.249,c,.003,.082,.005)
    for(const u of sides) {
      const y=.249+.217*u
      b.beam('brass',bronze,a,y,c,.062,.062,.062)
      b.block('brass',gold,a,y,c,.055,.055,.055,0,0,half/2)
      b.block('polished',blue,.263*s,y,c,.009,.032,.032,0,half/2)
      b.block('polished',blue,a,y,.263*t,.032,.032,.009,half/2)
      b.foliage('flame',ice,a,y,.268*t,.023,.023,.015)
      b.foliage('flame',ice,.268*s,y,c,.015,.023,.023)
      for(const offset of [.151,.166]){
        b.block('brass',gold,a,.249+u*offset,c,.038,.007,.038)
        b.block('brass',gold,s*offset,.249+.229*u,c,.007,.036,.036)
        b.block('brass',gold,a,.249+.229*u,t*offset,.036,.036,.007)
      }
      // Each corner receives two braces on each visible face.
      for(const r of [.141,.181]){
        prismLine(b,'brass',brass,[a,.249+u*r,c],[s*r,.249+.229*u,c],.009)
        prismLine(b,'brass',brass,[a,.249+u*r,c],[a,.249+.229*u,t*r],.009)
      }
    }
    // Four sockets above the floor's dial. The gap under the cage is
    // deliberate, as the source prism floats a full lift off the deck.
    b.tower('brass',bronze,.367*s,-.441,.367*t,.164,.078,.164,0,0,half/2)
    b.tower('brass',gold,.367*s,-.401,.367*t,.139,.014,.139)
    b.spire('polished',slate,.367*s,-.322,.367*t,.123,.152,.123)
    b.foliage('flame',gold,.367*s,-.24,.367*t,.05,.072,.05)
    prismLine(b,'brass',gold,[a,-.457,c],[.361*s,-.457,.361*t],.018)
  }
  for(const s of sides) {
    for(const r of [.322,.398]){
      b.block('brass',gold,r*s,-.453,0,.012,.008,.75)
      b.block('brass',gold,0,-.453,r*s,.75,.008,.012)
    }
    for(let i=-5;i<=5;i++){
      b.block('brass',silver,.36*s,-.454,.049*i,i%3?.031:.056,.008,.008)
      b.block('brass',silver,.049*i,-.454,.36*s,.008,.008,i%3?.031:.056)
    }
  }
}

export const cubeQuarter=o=>o.shape>=238&&o.shape<=241
const doorwayPower=frame=>6.8+frame*1.72

export function cubeProp(b,o,lights) {
  if(cubeQuarter(o)) {
    if(o.shape===240) {
      backing(b,o.frame)
      if(o.frame<5)lights.push([1767,1.25,2782.43,doorwayPower(o.frame)])
    }
  } else if(prize(o)) {
    cage(b)
    lights.push(b.point(.16,.662,.42))
  } else if(inside(o)&&o.z===0&&paving(o))path(b,o)
  else if(inside(o)&&o.z===1&&o.frame===1&&(o.shape===833||o.shape===841))partition(b)
  else return false
  return true
}

// Keep the four script-controlled quarters out of the cave's static batches.
// The first four cracks only change the shared shader stage and doorway light.
export function cubeGenerator(o,addGeometry) {
  const group=new T.Group(),b=construction(),lights=[]
  cubeProp(b,o,lights)
  addGeometry(group,b.finish())
  const body=addCubeFields(group,o)
  const lamps=lights.map(([x,y,z,wispPower])=>Object.assign(new T.Vector3(x,y,z),{wispPower}))
  function advance(frame) {
    if(frame===body.userData.cinematicFrame)return true
    if(frame>=5 || !lamps.length)return false
    body.userData.cinematicFrame=frame
    body.onBeforeRender=fractureStage(shell,frame)
    lamps[0].wispPower=doorwayPower(frame)
    return true
  }
  return {group,body,lamps,advance}
}

// Four sides and the crown use the same dark, pitted alloy. Subdivide
// the box so the interpolated view vector remains accurate up close.
const alloy=turbulence+`
  float cloud(vec2 q){
    return .52*fogNoise(q)+.28*fogNoise(3.61*q)+.14*fogNoise(9.71*q)+.06*fogNoise(29.*q);
  }
  float square(vec2 q){return max(abs(q.x),abs(q.y));}
  float diamond(vec2 q){return abs(q.x)+abs(q.y);}
  float mote(vec2 p){
    vec2 c=floor(p),q=fract(p)-.5+.45*(vec2(hash(c+1.),hash(c+25.))-.5);
    float k=hash(c),r=length(q);
    float ray=exp(-min(abs(q.x),abs(q.y))*79.-r*9.);
    return smoothstep(.87,1.,k)*(.73+.27*sin(time*1.5+k*150.))*(2.*exp(-r*17.)+ray);
  }
`
const bodyFragment=alloy+`
  uniform float stage;
  float breakage(vec2 q){
    float first=10.,second=10.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      vec2 c=floor(q)+vec2(float(i),float(j));
      float r=length(c+vec2(hash(c),hash(c+13.))-q);
      second=min(second,max(first,r));
      first=min(first,r);
    }
    return second-first;
  }
  void main(){
    vec3 an=abs(p);
    vec2 q=an.x>5.879?p.zy:an.z>5.879?p.xy:p.xz;
    vec2 t=abs(q);
    float grit=hash(floor(q*131.));
    float veins=cloud(1.65*q);
    float patina=cloud(q*6.+veins);
    float wear=cloud(q*.59+patina*.109);
    vec3 iron=vec3(.029,.033,.047)*(.15+.37*grit+.76*patina+.46*wear);
    float rust=smoothstep(.54,.95,veins*wear+.2*patina);
    iron=mix(iron,vec3(.11,.055,.023),rust);
    float broad=square(t),depth=5.88-broad;
    vec2 g=mod(q+.735,1.47)-.735;
    float tile=1.-line(square(g)-.735,.016);
    float groove=abs(fract((broad-.16)*1.36)-.5);
    float border=line(groove,.018)+line(groove-.083,.006);
    float axis=line(min(t.x,t.y),.016)+line(abs(t.x-t.y),.023);
    float filigree=line(diamond(g)-.37,.011)+line(square(g)-.57,.01);
    float studs=1.-smoothstep(.065,.083,diamond(g));
    float shine=pow(clamp(.68*eye.x+.53*eye.y+.44*eye.z,0.,1.),7.);
    vec3 base=iron*(.41+.59*tile)*(.71+.41*wear+.43*shine);
    base*=1.-.71*min(1.,axis+.65*border);
    base+=vec3(.086,.098,.116)*(.47*line(groove-.05,.008)+.17*filigree+.82*studs);
    float stamp=abs(diamond(q)-3.91);
    float bevel=line(stamp,.043)+line(stamp-.123,.012)+line(depth-.451,.041)+line(depth-.57,.013);
    base+=vec3(.28,.138,.046)*bevel*(.37+.57*patina);
    float inlay=abs(fract(t.x*.68)-.5);
    float wave=pow(.5+.5*cos(time*1.71-.97*t.y+.61*t.x),9.);
    float glow=exp(-abs(stamp-.228)*13.)*(.036+.39*wave);
    glow+=exp(-44.*inlay)*(.082+.26*wave)*smoothstep(2.8,5.7,t.x);
    glow+=line(stamp-.228,.008)*.4+exp(-23.*abs(depth-.611))*.27;
    float south=step(5.84,p.z);
    float well=square(q+vec2(.5,4.69));
    vec3 col=base*(.38+.76*smoothstep(-5.9,2.,q.y));
    col+=vec3(.11,.39,.93)*glow;
    col+=vec3(.028,.091,.36)*south*exp(-abs(well-1.373)*1.27)*(.66+patina*.55);
    if(stage>.5) {
      float fault=breakage(q*.64+.13*veins+.044*patina);
      float cut=1.-smoothstep(.001,.048+.007*stage,fault);
      float br=exp(-11.*fault);
      if(stage<4.5) {
        float heat=.091+.88*smoothstep(1.,3.8,stage);
        col*=1.-cut;
        col+=vec3(.79,.91,1.)*(mote(q*3.5)*stage+heat*(.39*br+cut*stage));
        col+=vec3(.78,.84,1.)*max(0.,stage-3.)*(.87+patina*1.6);
      }else{
        col=iron*.14*(1.-.93*cut);
        col+=vec3(.027,.032,.05)*line(fault-.067,.007)*(.5+wear);
        col+=vec3(.37,.53,.88)*mote(q*3.5)*br;
        col+=vec3(.68,.8,1.)*(7.-stage)*.26*br*patina;
      }
    }
    gl_FragColor=vec4(col,1.);
  `

// The 240 aperture in the original shape is square, deep blue and
// studded with points of light. Layers travel down the same square well.
const apertureFragment=alloy+`
  uniform float stage;
  void main(){
    vec2 q=p.xy/1.206;
    float r=square(q),t=time*.22;
    vec2 v=q+eye.xy*(1.-r)*.083;
    float fog=cloud(v*4.+t);
    float ice=cloud(v*11.+fog-1.3*t);
    float d=square(v);
    float inset=abs(fract(-log(.12+d)*2.14-t+.104*fog)-.5);
    float rays=pow(.5+.5*cos(36.*d+7.*t+12.*fog+6.*ice),5.);
    vec3 col=vec3(.0008,.0018,.035);
    col+=vec3(.016,.053,.84)*pow(fog+.52*ice,3.)*(.21+.84*d);
    col+=vec3(.04,.29,.91)*d*(.35*rays+.083*exp(-9.*inset)+.42*line(inset,.009));
    col+=vec3(.07,.47,.94)*exp(-abs(r-.962)*31.);
    col+=vec3(.69,.92,1.)*line(r-.954,.006);
    col+=vec3(.64,.89,1.)*(mote(v*10.+.34*t)+.57*mote(v*17.-.48*t));
    col+=vec3(.8,.91,1.)*max(0.,stage-3.)*(1.3+fog);
    gl_FragColor=vec4(col,1.);
  `

// The three 06cc triggers have the same centre and Chebyshev radii
// 4, 7 and 10. A low standing wave hangs over each tile boundary.
// Circular ripples from the doorway pass under the standing waves.
const crests=[4.5,7.5,10.5]
function waveGeometry(){
  const points=[]
  for(const r of crests)for(const s of sides){
    const a=[-s*r,s*r],b=[s*r,s*r],c=[s*r,-s*r]
    for(const [u,v] of [[a,b],[b,c]])
      points.push(...u,0,...v,0,...v,1,...v,1,...u,1,...u,0)
  }
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(points,3))
  return mesh
}
const pressure=alloy+`
  vec3 timbre(float d){
    return mix(vec3(.058,.4,.86),vec3(.69,.14,.037),1.-smoothstep(4.9,8.,d));
  }
`
const noiseFragment=pressure+`
  void main(){
    vec2 q=p.xy;
    float d=square(q),r=length(q),k=cloud(q*1.7);
    float f=abs(fract((r+.17*k)*.444-time*.55)-.5);
    float ring=exp(-f*29.)+.26*exp(-abs(f-.082)*57.);
    float rim=abs(d-clamp(3.*floor(d/3.)+1.5,4.5,10.5));
    float beam=.24*exp(-rim*2.84)+.39*exp(-rim*14.);
    vec3 col=vec3(.072,.27,.94)*(.87*ring+exp(-.6*r));
    col+=timbre(d)*beam*(.68+.31*cos(4.1*time-1.8*d));
    float fade=1.-smoothstep(10.5,11.,d);
    gl_FragColor=vec4(col,fade*(.38+.54*k));
  `
const crestFragment=pressure+`
  void main(){
    float d=square(p.xy),x=min(abs(p.x),abs(p.y)),y=p.z;
    float t=time*4.1-d*1.8;
    float beat=.5+.5*cos(t),danger=1.-smoothstep(4.,11.,d);
    float w=sin(5.4*x-t)*sin(2.1*x+t*.5);
    float h=(.17+.15*beat+.16*danger)*(.81+.24*w+.14*sin(13.*x+t));
    float grain=fogNoise(vec2(5.*x,y*6.-time*.8));
    float smoke=cloud(vec2(1.5*x+grain*.31,4.*y-time*.93));
    float drift=y-h+.042*(smoke-.5);
    float crest=.32*line(drift,.006)+.45*exp(-41.*abs(drift));
    float echo=.19*exp(-57.*abs(y-.61*h-.032*w));
    float mist=exp(-y*3.8)*pow(smoke+.29*grain,3.);
    float dust=mote(vec2(x*6.,y*5.-time*.78));
    vec3 col=timbre(d)*(.31*mist+echo+.39*dust);
    col+=mix(timbre(d),vec3(.7,.88,1.),.41)*crest;
    float fade=(1.-smoothstep(.62,.98,y))*(1.-smoothstep(d-.61,d,x));
    gl_FragColor=vec4(col,fade*(.38+.29*beat)*(.48+.61*smoke));
  `

// The enclosed prize is 968/1. Once the script converts it to 981/1,
// the normal loose item replaces the entire cage and its glow.
const crystalFragment=alloy+`
  void main(){
    vec2 q=p.xy;
    if(abs(p.y)>.11499)q=p.xz;
    else if(abs(p.x)>.11499)q=p.zy;
    q/=.115;
    float r=square(q);
    float light=.57+.25*sin(time+2.*q.y);
    float dust=cloud(q*3.6+time*.143);
    vec2 refraction=q+.096*eye.xy*(1.-r);
    float inset=square(refraction);
    float pulse=abs(fract(log(1.+inset)*8.-time*.17)-.5);
    float facet=smoothstep(-.02,.01,abs(q.x)-abs(q.y));
    float gleam=exp(-abs(q.x+q.y*.63-.35*sin(time*.95))*6.);
    vec3 col=vec3(.004,.009,.045)*(.64+dust);
    col+=vec3(.051,.089,.213)*(.42*facet+.61*gleam);
    col+=vec3(.26,.45,.88)*exp(-abs(r-.96)*36.);
    col+=vec3(.039,.32,1.16)*(line(inset-.58,.021)+.48*exp(-abs(inset-.55)*11.));
    col+=vec3(.095,.37,1.27)*(1.-smoothstep(.21,.57,inset))*(.48+dust*light)*(.76+.88*exp(-pulse*13.));
    col+=vec3(.73,.61,.29)*(line(r-.82,.013)+line(r-.768,.006)+mote(q*5.));
    col+=vec3(.39,.74,1.)*exp(-8.*diamond(refraction))*light*3.;
    gl_FragColor=vec4(col,1.);
  `
const shaftFragment=alloy+`
  void main(){
    float y=p.y+6.;
    float a=atan(p.x,p.z);
    // Integrate a soft shaft along the line of sight. Looking through
    // its rim leaves the gold cage and the distant grates unobscured.
    float d=abs(dot(vec2(-cos(a),sin(a)),normalize(eye.xz+vec2(.00001))));
    float pulse=.68+.32*sin(time*1.43-.73*y);
    float ribbon=pow(.5+.5*sin(6.*a+time*1.17-1.7*y),6.);
    float dust=mote(vec2(a*3.,2.9*y-time*.77));
    float farView=smoothstep(2.,9.,distance(cameraPosition.xz,vec2(1855.,2815.)));
    float fade=(1.-smoothstep(.38,.96,d))*smoothstep(.08,.64,y);
    float strength=mix(.24,1.,max(farView,smoothstep(1.1,4.,y)));
    float glow=.018+.26*ribbon+.82*dust+.54*exp(-d*13.);
    glow+=1.4*exp(-2.1*abs(y-7.)-d*3.);
    float spark=exp(-d*27.)*(1.-smoothstep(3.,8.,y))*farView;
    vec3 col=vec3(1.,.545,.16)*glow*pulse+vec3(2.,1.37,.58)*spark;
    gl_FragColor=vec4(col,fade*strength);
  `

let shell,door,echo,crestsMaterial,hall,below,core,beam
const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
const additive={transparent:true,depthWrite:false,blending:T.AdditiveBlending}
export function addCubeFields(group,o) {
  function add(name,geometry,material,x,y,z) {
    const mesh=new T.Mesh(geometry,material)
    mesh.name=name
    mesh.position.set(x,y,z)
    group.add(mesh)
    return mesh
  }
  if(o.shape===240) {
    if(!shell) {
      shell=field(bodyFragment)
      shell.uniforms.stage={value:0}
      door=field(apertureFragment)
      door.uniforms.stage=shell.uniforms.stage
      echo=resonance(noiseFragment,additive)
      crestsMaterial=resonance(crestFragment,{...additive,side:T.DoubleSide,forceSinglePass:true})
    }
    const body=add('Cube Generator',new T.BoxGeometry(H*2,H*2,H*2,30,24,30),shell,X,H,Z)
    body.userData.cinematicFrame=o.frame
    body.onBeforeRender=fractureStage(shell,o.frame)
    if(o.frame>=5) {
      // Let the cracked metal subside unevenly, exposing the broken
      // plates in the middle and retaining a black shell at the sides.
      const p=body.geometry.attributes.position
      const fall=o.frame===5?.32:o.frame===6?.76:1
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),z=p.getZ(i)
        const rim=max(0,max(abs(x),abs(z-2)*.74)-3.89)
        const y=.37+.53*rim+.41*cos(2.16*x+1.46*z)**2+.27*sin(6*x+2*z)
        p.setY(i,p.getY(i)-(2*H-y)*fall)
      }
      return body
    }
    const front=cubeResonators(body,shell.uniforms.stage)
    const gate=add('Cube entrance',new T.PlaneGeometry(2.412,2.412,12,12),door,1767,1.207,2781.486)
    gate.onBeforeRender=front.onBeforeRender=()=>body.onBeforeRender()
    const waves=add('Cube sound waves',new T.PlaneGeometry(22,22),echo,1767,.02,2781)
    waves.rotation.x=-half
    const fronts=new T.Mesh(waveGeometry(),crestsMaterial)
    fronts.name='Cube pressure fronts'
    waves.add(fronts)
    return body
  } else if(inside(o)&&o.shape===370&&!group.userData.cubeInterior) {
    // Anchor on the first loaded joint. The northern and southern maps
    // stream independently at short view distances.
    group.userData.cubeInterior=true
    hall??=resonance(wallFragment,{side:T.BackSide})
    below??=resonance(abyssFragment)
    const vault=add('Inside the Cube',new T.BoxGeometry(48,14,60),hall,1855,6,2821.5)
    supportVault(vault,group.userData.lights)
    add('Cube void',new T.PlaneGeometry(48,60),below,1855,.016,2821.5).rotation.x=-half
  } else if(prize(o)) {
    core??=resonance(crystalFragment)
    beam??=resonance(shaftFragment,additive)
    const gem=add('Enclosed Cube prism',new T.BoxGeometry(.23,.23,.23),core,o.x,o.z*.5+.249,o.y)
    gem.onBeforeRender=()=>{
      const t=reduced?.matches ? .86 : performance.now()*.001
      gem.rotation.set(.39*sin(.91*t),t*.46,.201*cos(.83*t))
      gem.updateMatrixWorld()
    }
    const shaft=add('Cube prism glow',new T.CylinderGeometry(1.16,.55,12,48,24,true),beam,o.x,o.z*.5+5.55,o.y)
    suspendPrism(shaft)
  }
}
