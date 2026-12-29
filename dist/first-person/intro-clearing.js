import * as T from 'three'
import {generator, mineral, mesh} from './ending-hall.js'

const V = T.Vector3
const tau = Math.PI*2
const eye = new V(0,1.96,8)
const pitch = -Math.atan(1.08/8)
const center = new V(-.237,1.44,0)

// Keep the masonry, ground, wood and moving leaves in indexed batches.
// The third surface coordinate distinguishes stone, wood and foliage.
function batch(){
  const p=[], uv=[], faces=[], shade=[]
  return {
    point(x,y,z,s,t,kind,value){
      p.push(x,y,z)
      uv.push(s,t,kind)
      shade.push(value)
      return shade.length-1
    },
    quad(a,b,c,d){faces.push(a,b,c,a,c,d)},
    triangle(a,b,c){faces.push(a,b,c)},
    finish(parent,material){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(p,3))
      g.setAttribute('surface',new T.Float32BufferAttribute(uv,3))
      g.setAttribute('shade',new T.Float32BufferAttribute(shade,1))
      g.setIndex(faces)
      g.computeVertexNormals()
      return mesh(parent,g,material)
    }
  }
}

// Parallel transport the cross-section around a bent trunk. Individual
// ridges twist all the way from the roots to the tips of each fork.
function limb(out,points,sides=12,brightness=1){
  const curve=new T.CatmullRomCurve3(points.map(p=>new V(...p)))
  const steps=(points.length-1)*(sides>=16?7:3)
  const axis=new V(1,0,0), cross=new V()
  const length=curve.getLength()
  if(Math.abs(curve.getTangent(0).x)>.9)axis.set(0,1,0)
  for(let i=0;i<=steps;i++){
    const t=i/steps, a=t*(points.length-1), k=Math.min(points.length-2,Math.floor(a))
    const p=curve.getPoint(t), tangent=curve.getTangent(t)
    cross.crossVectors(tangent,axis).normalize()
    axis.crossVectors(cross,tangent).normalize()
    const radius=T.MathUtils.lerp(points[k][3],points[k+1][3],a-k)
    for(let j=0;j<sides;j++){
      const u=tau*j/sides
      const angle=u+t*.93
      const r=radius*(1+.116*Math.sin(5*u+3*t)+.071*Math.sin(11*u-t*4)+.047*Math.cos(17*u+5*t))
      const x=r*Math.cos(angle), y=r*Math.sin(angle)
      const v=out.point(p.x+axis.x*x+cross.x*y,p.y+axis.y*x+cross.y*y,p.z+axis.z*x+cross.z*y,
        Math.sin(u),t*length,1,brightness*(.81+.19*Math.cos(5*u+3*t)))
      if(i){
        const b=j===0?v+sides-1:v-1
        out.quad(b-sides,v-sides,v,b)
      }
    }
  }
}

function woodland(out,random,shade){
  // The paired crooks around the opening, with the low bough reaching
  // across the upper left of the red field and bare twigs on the right.
  const trees=[
    [[-2.65,-.4,-2.45,1.06],[-2.94,.8,-2.7,.74],[-3.65,1.73,-2.9,.7],
      [-3.78,2.95,-3,.62],[-2.42,3.95,-3.2,.53],[-1.33,4.28,-3.7,.46],[.5,3.33,-4.1,.17],[2,3.23,-4.7,.02]],
    [[-3.6,2.7,-3,.51],[-4.45,3.07,-2.65,.41],[-4.98,4.4,-2.3,.43],[-5,6,-1.8,.35]],
    [[-3.74,2.64,-3,.32],[-2.95,2.57,-3.7,.3],[-1.07,2.31,-4,.21],[1.7,1.84,-4.4,.16],[3,2.22,-4.9,.04]],
    [[2.12,-.33,-2.5,.95],[2.4,.74,-2.55,.73],[3.82,1.44,-2.7,.63],
      [4.63,2.52,-2.71,.53],[4.79,3.5,-2.5,.55],[5.1,5.4,-2.64,.4]],
    [[4.79,3.49,-2.5,.41],[3.58,4.25,-2.18,.3],[1.85,4.52,-1,.2],[.42,4.03,.2,.14],
      [.06,3.18,.55,.08],[.02,2.92,.72,.058],[-.38,2.58,.73,.031],[-.88,2.48,.83,.003]],
    [[-5.82,-.5,.96,1.17],[-5.07,1.11,.68,.86],[-4.92,2.92,.41,.75],[-4.04,4.83,-.07,.55],[-4.06,7,.3,.31]],
    [[5.28,-.4,.22,1.11],[5.02,1.58,-.08,.82],[5.22,3.04,-.13,.86],[4.87,5.39,.13,.6]],
  ]
  for(const trunk of trees){
    limb(out,trunk,48)
    const [x,,z]=trunk[0]
    if(trunk[0][1]<0)for(let i=0;i<10;i++){
      const theta=i*2.4, dx=Math.sin(theta), dz=Math.cos(theta)
      const [u,v,w]=trunk[1]
      const tip=[x+1.75*dx+.22*dz,.12,z+1.75*dz,.11]
      limb(out,[[u,v,w,.32],[x+.57*dx,.54,z+.64*dz,.31],
        [x+1.28*dx,.19,z+1.18*dz,.21],tip,[x+2.8*dx,-.06,z+2.43*dz,.016]],16,.76)
      shade.cast(tip[0],tip[2],.28,.22,.32)
      if(i%2===0)limb(out,[tip,[tip[0]+.23*dz,.081,tip[2]+.31*dx,.064],
        [tip[0]+dx*.18+dz*.43,-.04,tip[2]+dx*.5+dz*.61,.015]],9,.64)
    }
  }
  function fork(p,dir,r,n){
    const a=new V(...p)
    const b=a.clone().addScaledVector(dir,.53)
    b.y+=.25*dir.length()*(random()-.5)
    const c=a.clone().add(dir)
    limb(out,[[...a,r],[...b,r*.69],[...c,n?r*.42:.0015]],7)
    if(n)for(const side of [-1,1]){
      const next=dir.clone().applyAxisAngle(new V(0,0,1),side*(.25+random()*.76)).multiplyScalar(.68)
      next.z+=.18*(random()-.5)
      fork(side===1?c:b,next,r*.49,n-1)
    }
  }
  fork([.09,3.2,.49],new V(1.17,.48,-.28),.076,4)
  fork([.13,3.46,.33],new V(-.98,.29,.38),.065,3)
  fork([-3.52,2.85,-2.85],new V(1.1,-.33,.61),.088,3)
  fork([4.3,.12,2.1],new V(-1.08,.7,.1),.066,4)
  fork([-2.4,.18,1.71],new V(.17,.73,.25),.062,3)
  fork([1.73,4.53,-1],new V(1.25,-.85,1.5),.085,5)
  fork([3.45,1.19,-2.46],new V(-1.11,.87,.33),.13,3)
  fork([-2.5,.05,2.9],new V(.75,.24,.12),.036,3)
  fork([2.93,-.07,3.9],new V(-1.47,.39,-.58),.047,4)
  // Several rows of blue-black trunks recede into the night.
  for(let i=0;i<103;i++){
    const x=(random()-.5)*31,z=-5-random()*18,r=.11+random()*.48
    const bend=1.6*(random()-.5)
    limb(out,[[x,-.3,z,r*1.6],[x+bend,3,z,r],[x-bend,7,z+.34,r*.65],[x+bend,13,z,.05]],8)
    limb(out,[[x+bend,3,z,r*.61],[x+4*bend,4,z,.15],[x+6*bend,6,z,.01]],6)
  }
}

// Low, irregular blocks with chipped shoulders. The same construction
// at smaller scales gives the path its rounded, interlocking cobbles.
function terrain(out,random,shade){
  const n=64
  for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
    const x=(j-n/2)*.45,z=8-i*.45
    const id=out.point(x,-.016+random()*.024,z,x,z,0,.54+random()*.2)
    if(i&&j)out.quad(id-n-2,id-n-1,id,id-1)
  }
  function rock(x,z,w,h,d,angle,light,rough){
    shade.cast(x,z,w,h,d)
    const cs=Math.cos(angle), sn=Math.sin(angle)
    const sides=rough?12:8, tilt=random()-.5
    const bevel=rough ? .26 : .1
    const radii=Array.from({length:sides},()=>.85+random()*.23)
    for(const [v,r,k] of [[-.11,.83,.26],[.29,1,.72],[.85,.89,.85],[.99,.73,1],[1.01,.035,.98]]){
      for(let j=0;j<sides;j++){
        const a=(j+.5)*tau/sides
        const radius=r*radii[j]*(1+bevel*(random()-.5))
        const sq=u=>Math.sign(u)*Math.pow(Math.abs(u),.68)
        const u=w*radius*sq(Math.cos(a))+v*tilt*h*.5
        const b=-d*radius*sq(Math.sin(a))
        const px=x+u*cs-b*sn,pz=z+b*cs+u*sn
        const py=h*(v+bevel*(random()-.5)+tilt*.43*u/w)
        const id=out.point(px,py,pz,px+py*.75,pz-py*.91,0,k*light)
        if(v<0)continue
        const prev=j?id-1:id+sides-1
        out.quad(prev-sides,id-sides,id,prev)
      }
    }
    const top=out.point(x+tilt*h*.5*cs,h,z+tilt*h*.5*sn,x+h*.75,z-h*.91,0,light)
    for(let j=0;j<sides;j++)out.triangle(top,top-sides+j,top-sides+(j+1)%sides)
  }
  for(let j=0;j<19;j++){
    const a=j*tau/19
    if(Math.cos(a)>.8)continue
    const x=center.x+3.32*Math.sin(a),z=3.17*Math.cos(a)
    rock(x,z,.49+random()*.21,.62+random()*.64,.46,-a,.83+random()*.22,true)
  }
  for(let i=0;i<19;i++){
    const z=.15+i*.335, x=.51*Math.sin(1.56*z-1.5)
    for(let j=-2;j<=2;j++)rock(x+j*.355+.14*(i%2),z+random()*.062,.222,.065+random()*.042,.203,random()*.43,.91+random()*.34,false)
  }
  for(let i=0;i<630;i++){
    const x=random()*10-5,z=random()*10-4
    if(Math.abs(x)<.96&&z>.3)continue
    const r=.042+Math.pow(random(),3)*.28
    rock(x,z,r,r*(.51+random()*.54),r*.78,i,.52+random()*.53,false)
  }
  // Short, uneven clumps of woodland grass in the gaps around the ring.
  for(let i=0;i<860;i++){
    const x=random()*11-5.5, z=random()*10-4
    if(Math.abs(x-.51*Math.sin(1.56*z-1.5))<1+random()*.31)continue
    const h=.03+.23*random()**2
    for(let j=0;j<16;j++){
      const px=x+.32*(random()-.5), pz=z+.32*(random()-.5)
      const y=h*(.41+.75*random()), dx=(random()-.5)*y
      const k=out.point(px,-.02,pz,px,pz,0,.14)
      out.point(px+.012,-.02,pz,px,pz,0,.17)
      out.point(px+dx,y,pz+.06*Math.sin(j),px,pz,0,.59)
      out.triangle(k,k+1,k+2)
    }
  }
}

// Store the occlusion of the ground separately for the gate and cold
// backlight. The shadows stay attached to the rocks through the rush.
function groundShade(){
  const size=512, scale=size/14
  const data=new Uint8Array(size*size*4).fill(255)
  function ellipse(x,z,rx,rz,channel,strength){
    const u=(x+7)*scale, v=(z+7)*scale
    rx*=scale
    rz*=scale
    for(let j=Math.max(0,Math.floor(v-rz));j<Math.min(size,v+rz);j++){
      for(let i=Math.max(0,Math.floor(u-rx));i<Math.min(size,u+rx);i++){
        const f=1-((i-u)/rx)**2-((j-v)/rz)**2
        const k=(j*size+i)*4+channel
        if(f>0)data[k]=Math.min(data[k],255*(1-strength*f))
      }
    }
  }
  return {
    cast(x,z,w,h,d){
      ellipse(x,z,w*1.6,d*1.6,2,.89)
      for(let i=0;i<=8;i++){
        const a=i*h/8
        ellipse(x+(x-center.x)*a,z+z*a,w*(1.15+a),d*(1.15+a),0,.92-i*.045)
        ellipse(x-2.95*a,z+2.81*a,w*1.3,d*1.3,1,.95-i*.053)
      }
    },
    texture(){
      const tex=new T.DataTexture(data,size,size)
      tex.magFilter=tex.minFilter=T.LinearFilter
      tex.needsUpdate=true
      return tex
    }
  }
}

// Grow folded sprays of leaves in the silhouettes of the two installed
// ENDSHAPE layers. Each occupies a different depth in the camera frustum.
function thicket(mask,side,random){
  const out=batch(), d=1.6
  for(let i=0;i<2330;i++){
    const x=random()*223,y=random()*200
    const col=side<0?319-Math.floor(x):Math.floor(x)
    if(!mask.pixels[4*(Math.floor(y)*320+col)+3])continue
    const z=d+.14*(random()-.5)
    const cx=side*x*z/222.8, cy=(100-y)*z/247.5
    const angle=random()*tau
    for(let j=0;j<5;j++){
      const a=angle+j*1.31, l=.022+.056*random()
      const dx=l*Math.cos(a), dy=l*Math.sin(a)
      const b=.29*(random()-.5), w=.13+.15*random()
      const k=.28+random()*.72
      const point=(u,v,h,light)=>out.point(cx+u*dx-v*dy,cy+u*dy+v*dx,-z+l*(h+b*u),u,v,2,k*light)
      const base=point(0,0,0,.34), tip=point(1,0,0,.89), fold=point(.51,0,.18,1.4)
      const left=point(.42,w,0,.83),right=point(.47,-w,0,.73)
      out.quad(base,right,tip,fold)
      out.quad(base,fold,tip,left)
    }
  }
  return out
}

const surfaceVertex=`
attribute vec3 surface;
attribute float shade;
varying vec3 wp, normalW, coord;
varying float ao;
void main(){
  wp=(modelMatrix*vec4(position,1.)).xyz;
  normalW=mat3(modelMatrix)*normal;
  coord=surface;
  ao=shade;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`

// Analytic lighting from the rectangular source and from the cool forest
// canopy. Groove shading follows each trunk's local axial coordinates.
const surfaceFragment=`
varying vec3 wp, normalW, coord;
varying float ao;
uniform sampler2D grain, penumbra;
uniform float clock;
uniform vec3 source;
float noiseAt(vec2 p){return texture2D(grain,p).r-.67;}
void main(){
  vec3 V=normalize(cameraPosition-wp);
  vec3 N=normalize(normalW);
  if(dot(N,V)<0.)N=-N;
  vec3 q=wp-source;
  float pulse=.92+.08*sin(clock*4.189);
  if(coord.z>1.5){
    float sheen=pow(1.-abs(dot(N,V)),3.);
    float crimson=exp(-2.*abs(q.x));
    gl_FragColor=vec4(ao*(vec3(.021,.042,.065)*(1.+4.*sheen)+vec3(.136,.013,.012)*crimson*pulse),1.);
    return;
  }
  float wood=step(.5,coord.z);
  vec2 st=coord.xy;
  float mottling=noiseAt(st*.62);
  float fine=noiseAt(st*2.83);
  float detail=mottling*.39+fine*.27+noiseAt(st*.19)*.47;
  if(wood>.5){
    float twist=noiseAt(st*vec2(.31,.036));
    vec2 grainUV=vec2(.73*st.x+.079*twist,.073*st.y);
    float ridge=noiseAt(grainUV)*.78+noiseAt(grainUV*2.8)*.42;
    float groove=sin(grainUV.x*128.+4.5*ridge);
    detail=detail*.39+ridge+.14*groove-.16*pow(.5+.5*groove,5.);
  }
  // Fine relief projected onto the local tangent plane.
  vec3 tangent=cross(dFdy(wp),N), bitangent=cross(N,dFdx(wp));
  float determinant=dot(dFdx(wp),tangent);
  vec3 bump=tangent*dFdx(detail)+bitangent*dFdy(detail);
  N=normalize(N-.009*sign(determinant)*bump/max(1.e-9,abs(determinant)));
  vec3 shadow=texture2D(penumbra,wp.xz/14.+.5).rgb;
  shadow=mix(shadow,vec3(1.),smoothstep(.0,.18,wp.y));
  vec3 K=normalize(vec3(.62,.46,-.73));
  vec3 U=normalize(-q+vec3(0.,.04,.49));
  float moon=max(0.,dot(K,N));
  float warm=max(0.,dot(U,N));
  float fresnel=pow(1.-max(0.,dot(N,V)),3.);
  float fire=6.4/(3.+dot(q,q));
  float sheen=pow(max(0.,dot(normalize(K+V),N)),16.);
  float spec=pow(max(0.,dot(normalize(U+V),N)),13.);
  vec3 ambient=vec3(.036,.081,.153)+vec3(.022,.034,.042)*N.y;
  vec3 blue=vec3(.39,.63,.96)*(.78*moon+.41*sheen+.67*fresnel*moon);
  vec3 red=vec3(1.,.208,.17)*(.074+1.72*warm+.81*spec)+vec3(.13,.21,.27)*spec;
  vec3 col=ambient+blue*shadow.g+red*shadow.r*fire*pulse;
  float undergrowth=smoothstep(2.6,5.1,length(wp.xz))*(1.-smoothstep(.12,.84,wp.y));
  col*=1.-.34*undergrowth;
  col*=mix(vec3(1.,.96,.94),vec3(.93,.81,.77),wood);
  col*=ao*(.95+1.12*detail)*(.41+.59*shadow.b);
  col+=vec3(.048,.12,.22)*smoothstep(3.,9.,-wp.z)*smoothstep(.2,1.2,wp.y);
  col+=vec3(1.,.08,.02)*exp(-4.7*abs(q.z)-2.3*max(0.,abs(q.x)-.7))*.47;
  col+=vec3(.93,.11,.07)*.093*exp(-.16*dot(q.xy,q.xy))*smoothstep(2.,7.,q.z+6.);
  float mist=smoothstep(10.,29.,length(wp-cameraPosition));
  col=mix(col,vec3(.047,.117,.207)+.052*noiseAt(wp.xy*.098),mist);
  gl_FragColor=vec4(col,1.);
}`

const fieldVertex=`
varying vec2 st;
void main(){
  st=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

const fieldFragment=`
varying vec2 st;
uniform float clock;
uniform sampler2D grain;
void main(){
  vec2 p=(st-.5)*vec2(1.8,2.62);
  float radius=length(p);
  float theta=atan(p.y,p.x+.000001);
  float turn=4.18879*clock;
  vec2 q=vec2(cos(theta+.24*turn),sin(theta+.24*turn))*radius;
  float mist=texture2D(grain,q*.27).r-.64;
  float haze=texture2D(grain,p*.83+.04*clock).r-.67;
  float swirl=radius*52.-2.*theta+turn+5.9*mist+2.1*haze;
  float arc=sin(swirl);
  float strand=sin(2.*swirl+.99*arc+11.*haze);
  float foam=pow(.5+.5*arc,5.)+.42*pow(.5+.5*strand,8.);
  float fire=.24+.25*arc+.51*foam+.65*mist+.29*haze;
  float edge=min(.9-abs(p.x),1.31-abs(p.y));
  float rim=exp(-edge*52.);
  float heart=.64*exp(-radius*11.);
  vec3 c=vec3(1.,.12,.076)+vec3(.33,.78,.73)*fire+vec3(.3,.88,.91)*(rim+heart);
  gl_FragColor=vec4(c,1.);
}`

const glowFragment=`
varying vec2 st;
uniform float clock;
void main(){
  vec2 d=max(abs(st-.5)*vec2(6.,6.8)-vec2(.9,1.31),0.);
  float light=.26*exp(-2.2*length(d))+.27*exp(-19.*length(d));
  gl_FragColor=vec4(1.,.092,.05,light*(.89+.11*sin(clock*4.189)));
}`

export function buildClearing(scene,art){
  const camera=new T.PerspectiveCamera(44,16/9,.012,55)
  camera.rotation.x=pitch
  camera.position.copy(eye)
  scene.background=new T.Color(0x10213a)
  const random=generator(3097), land=batch(), shade=groundShade()
  terrain(land,random,shade)
  woodland(land,random,shade)
  const uniforms={clock:{value:0},grain:{value:mineral(4053)},source:{value:center},penumbra:{value:shade.texture()}}
  const material=new T.ShaderMaterial({vertexShader:surfaceVertex,fragmentShader:surfaceFragment,
    uniforms,side:T.DoubleSide})
  land.finish(scene,material)
  const leaves=[-1,1].map(side=>{
    const group=new T.Group()
    group.rotation.x=pitch
    group.position.copy(eye)
    scene.add(group)
    return thicket(art.raw(side<0?'left':'right'),side,random).finish(group,material)
  })
  mesh(scene,new T.PlaneGeometry(1.8,2.62),new T.ShaderMaterial({
    uniforms,vertexShader:fieldVertex,fragmentShader:fieldFragment
  }),...center)
  mesh(scene,new T.PlaneGeometry(6,6.8),new T.ShaderMaterial({
    uniforms,vertexShader:fieldVertex,fragmentShader:glowFragment,transparent:true,
    blending:T.AdditiveBlending,depthWrite:false
  }),center.x,center.y,.022)
  return {camera,update(t,pose){
    uniforms.clock.value=t
    // The original 320 to 5 pixel crop becomes a dolly to the centre of
    // the gate. The fixed lens preserves parallax in the stones and trees.
    const approach=1-pose.rect[2]/320
    camera.position.lerpVectors(eye,center,approach)
    leaves.forEach((bush,i)=>{
      bush.visible=pose.opening!=null&&pose.opening> -170
      bush.position.set((i?-1:1)*pose.opening*1.6/222.8,-(60-pose.opening)*.4/247.5,0)
    })
  }}
}
