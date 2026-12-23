import * as T from './lib/three.module.min.js'
import {construction,batchGeometry} from './arch-geometry.js'
import {turbulence} from './arch-generator-fields.js'
import {resonance} from './arch-cube-resonators.js'

const half=Math.PI/2,sides=[-1,1]
const brass=0xc38a4a,bronze=0x8a5946,gold=0xffdb96,iron=0x41455b,enamel=0x263658
const ice=0x6ddaef,fire=0xffb535

// Both the walls and the floor use the same viewing ray. The shell keeps
// the rectangular shape of the chamber, while the stars and nebulae lie
// on different radii behind the shell. Walking along a bridge separates
// the layers without a scrolling sky texture or a seam at the horizon.
const vault=turbulence+`
  float square(vec2 v){return max(abs(v.x),abs(v.y));}
  vec3 layer(vec3 at,vec3 ray,float radius){
    float b=dot(at,ray);
    return (at+ray*(sqrt(b*b+radius*radius-dot(at,at))-b))/radius;
  }
  float clouds(vec2 v){
    mat2 axis=mat2(1.72,1.39,-1.39,1.72);
    float f=.52*fogNoise(v);
    v=axis*v+5.3;
    f+=.28*fogNoise(v);
    v=axis*v+3.7;
    f+=.124*fogNoise(v);
    return f+.076*fogNoise(axis*v);
  }
  float stars(vec2 v,float tier){
    vec2 c=floor(v),q=fract(v)-.5+.65*(vec2(hash(c+2.15),hash(c+11.))-.5);
    float seed=hash(c),r=length(q);
    float focus=1.-smoothstep(.02,.24,length(fwidth(v)));
    float glint=exp(-min(abs(q.x),abs(q.y))*88.-r*12.);
    return smoothstep(tier,1.,seed)*(.78+.22*cos(time+seed*300.))*
      (2.32*exp(-r*34.)+glint*focus);
  }
  vec3 beyond(vec3 at,vec3 ray){
    vec3 d=layer(at,ray,98.);
    vec3 w=layer(at,ray,61.);
    vec2 st=vec2(w.x*1.17+.37*w.z,w.y+.41*w.x-.12*w.z);
    float v=clouds(4.5*st+vec2(.013*time,0.));
    float dust=clouds(24.*st+v*1.9+vec2(0.,.019*time));
    float lace=fogNoise(129.*st+dust*3.);
    float band=abs(st.y-.32+.42*(v-.5)+.11*(dust-.5));
    float light=exp(-4.7*band)*(.42+dust)*(.5+.73*v+.25*lace);
    float fringe=exp(-19.*abs(band-.089))*(.19+.81*dust);
    float twilight=smoothstep(-.88,.56,w.x+.18*w.z);
    vec3 hue=mix(vec3(.032,.157,.25),vec3(.192,.048,.245),twilight);
    vec3 col=mix(vec3(.0011,.0018,.008),vec3(.007,.02,.052),.55+.45*w.y);
    col+=hue*light*(.22+v)*(.18+dust);
    col+=vec3(.134,.229,.51)*fringe*light*light;
    col*=.5+.5*smoothstep(.024,.29,band+v*.23);
    vec3 star=layer(at,ray,236.);
    float speck=stars(55.*star.xy,.82)*abs(star.z)+stars(47.*star.zy,.84)*abs(star.x);
    speck+=stars(36.*star.xz,.91)*abs(star.y);
    col+=vec3(.64,.79,1.)*speck*(.46+.73*light);
    col+=vec3(.54,.63,1.)*.47*stars(23.*vec2(d.x+d.z*.34,d.y+.28*d.x),.935);
    return col;
  }
  vec3 chamber(vec3 ray,vec3 at){
    // A single rectangular well extends past the map floor at y = 0.
    // Trace only its four side planes. Depth tends to infinity when
    // looking straight down, and the metal ribs fade into blue haze.
    vec2 reach=(vec2(24.,30.)-sign(ray.xz)*at.xz)/max(abs(ray.xz),vec2(.00001));
    float far=min(reach.x,reach.y);
    bool side=reach.x<reach.y;
    vec3 hit=at+ray*min(far,232.);
    vec2 uv=vec2(side?hit.z:hit.x,hit.y);
    vec3 sky=beyond(at,ray);
    float floorDepth=max(0.,-hit.y);
    float shadow=smoothstep(6.,87.,floorDepth);
    float distant=smoothstep(8.,77.,far);
    float veil=exp(-.073*abs(hit.y-1.4));
    vec3 col=sky*(.79-.44*shadow-.18*veil);
    col+=vec3(.009,.03,.059)*veil*(.33+.67*distant);
    // Translucent facets between the deep buttresses.
    if(hit.y<13.&&floorDepth<103.){
      vec2 grid=abs(fract(vec2(uv.x/6.,(uv.y-1.)/8.))-.5);
      float span=.5-grid.x;
      float level=.5-grid.y;
      float r=min(span,level);
      float seam=line(r,.0019)+.4*line(r-.018,.0006);
      float etch=line(grid.x+grid.y-.424,.00058);
      float wave=.44+.56*cos(uv.y*.57+time*.29);
      float fall=(1.-shadow)*(.21+.64*smoothstep(1.,7.,floorDepth));
      col+=fall*(vec3(.04,.083,.18)*(.71*seam+.12*etch)+
        vec3(.035,.165,.295)*exp(-23.*level)*(.46+.54*wave));
      col+=vec3(.32,.68,1.)*exp(-length(vec2(span,level))*74.)*fall;
      col*=1.-.39*line(level,.006)*smoothstep(2.,14.,floorDepth);
    }
    if(ray.y<-.028){
      // Three receding, open square frames in the well. They never
      // touch the walkable deck. Each frame has a different parallax.
      for(int i=0;i<3;i++){
        float h=10.+float(i)*18.;
        float t=(-h-at.y)/ray.y;
        vec2 q=abs(at.xz+t*ray.xz)-vec2(0.,6.);
        float r=abs(max(q.x,q.y)-19.6);
        float tick=abs(fract(min(q.x,q.y)*.5)-.5);
        float power=1./(1.+.56*float(i));
        float rim=.57*line(r,.055)+.11*line(r-.43,.022);
        float lamp=exp(-r*2.-tick*31.)*1.34;
        float visible=power*smoothstep(.02,.24,-ray.y);
        col*=1.-.54*visible*(1.-smoothstep(.07,.48,r));
        col+=vec3(.047,.232,.46)*visible*(rim+lamp+.37*exp(-r*1.2));
      }
      vec2 foot=at.xz+ray.xz*(-79.-at.y)/ray.y;
      float depth=exp(-.023*length(foot));
      float pull=exp(-.11*square(foot));
      col+=vec3(.007,.049,.147)*(depth+.98*pull);
      col+=vec3(.067,.29,.59)*pull*pull*.72;
    }
    if(hit.y>=13.&&ray.y>.0001){
      vec2 cap=at.xz+ray.xz*(13.-at.y)/ray.y+vec2(0.,6.5);
      float radius=square(cap);
      float rings=abs(fract(radius*.162)-.5);
      col+=vec3(.095,.068,.037)*(.36*line(rings,.003)+.12*exp(-23.*rings));
      col+=vec3(.098,.045,.007)*exp(-.24*radius);
    }
    return col;
  }
  bool away(){
    vec2 d=abs(cameraPosition.xz-vec2(1855.,2821.5));
    return d.x>24.||d.y>30.;
  }
`
export const wallFragment=vault+`
  void main(){
    if(away())discard;
    vec3 at=cameraPosition-vec3(1855.,0.,2821.5);
    gl_FragColor=vec4(chamber(normalize(p+vec3(0.,6.,0.)-at),at),1.);
  `
export const abyssFragment=vault+`
  void main(){
    if(away())discard;
    vec3 at=cameraPosition-vec3(1855.,0.,2821.5);
    gl_FragColor=vec4(chamber(normalize(vec3(p.x,.016,-p.y)-at),at),1.);
  `

// These surfaces lie beyond the regular cave fog. Keep their silhouettes
// legible from the opposite shore, and light their inward-facing facets
// with the same blue as the generator's exterior.
const vertex=`
  varying vec3 p,eye,n,paint;
  void main(){
    vec4 wc=modelMatrix*vec4(position,1.);
    p=wc.xyz-vec3(1855.,0.,2815.);
    eye=cameraPosition-wc.xyz;
    n=mat3(modelMatrix)*normal;
    paint=color;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const finish=turbulence+`
  varying vec3 n,paint;
  void main(){
    vec3 N=normalize(n),V=normalize(eye);
    vec3 key=normalize(vec3(0.,4.,0.)-p);
    vec3 fill=normalize(vec3(-.49,.72,.47));
    vec2 st=abs(N.y)>.8?p.xz:vec2(p.x+p.z,p.y);
    float grain=mix(fogNoise(st*33.),.5,smoothstep(.009,.052,length(fwidth(st))));
    float wear=.4*grain+.6*fogNoise(st*3.1);
    float distanceFog=smoothstep(6.,58.,length(eye));
    float power=1.-smoothstep(3.,15.,length(p.xz));
    float shade=.063+.48*max(0.,dot(key,N))+.31*max(0.,dot(fill,N));
    vec3 reflection=reflect(-V,N);
    float highlight=pow(max(0.,dot(reflection,key)),25.);
    float glint=pow(max(0.,dot(reflection,fill)),35.);
    vec3 col=paint*shade*(.48+.64*wear)*(.33+power);
    col+=mix(vec3(.035,.093,.176),vec3(1.,.63,.27),power)*highlight*(.31+.56*grain);
    col+=vec3(.17,.26,.36)*glint;
    float pulse=.72+.28*sin(time*1.43-p.y*.777);
    if(paint.b>.72&&paint.r<.33)
      col=paint*(.75+.35*grain)*pulse;
    else if(paint.r>.87&&paint.b<.085)
      col=paint*(1.26+1.19*pulse);
    col=mix(col,vec3(.007,.016,.053),.64*distanceFog);
    gl_FragColor=vec4(col,1.);
  `
let alloy,mount,crown,frame
function attach(parent,name,batch){
  alloy??=resonance(finish,{vertexShader:vertex,vertexColors:true})
  const mesh=new T.Mesh(batchGeometry(batch),alloy)
  mesh.name=name
  parent.add(mesh)
  return mesh
}

// Each bay sits behind the outermost tiles. No columns intersect the
// bridges, even if the last row of spans is deployed simultaneously.
function buttresses(){
  const b=construction()
  function pillar(x,z,a){
    b.origin(x,0,z,a)
    const bar=(color,u,y,v,w,h,d,t)=>b.block('brass',color,u,y,v,w,h,d,t)
    bar(enamel,0,7.23,0,.97,10.74,.77)
    bar(iron,0,6.58,.414,.26,9.44,.21)
    bar(ice,0,6.58,.524,.038,9.44,.025)
    b.spire('brass',enamel,0,1.02,0,1.324,1.52,1.05,Math.PI)
    b.spire('brass',ice,0,.41,0,.467,.72,.36,Math.PI)
    bar(brass,0,1.71,.033,1.135,.071,.955)
    bar(iron,0,12.58,0,12,.592,.859)
    bar(brass,0,12.25,.038,12,.053,.825)
    for(const s of sides){
      bar(bronze,s*.36,7.2,.401,.099,10.68,.086)
      bar(iron,s*.614,7.374,-.097,.222,11.027,.531)
      bar(enamel,s*2.44,10.07,0,.508,6.4,.666,-s*half/2)
      bar(bronze,s*2.54,10.15,.31,.151,6.25,.105,-s*half/2)
      bar(ice,s*2.54,10.15,.374,.033,6.24,.017,-s*half/2)
      bar(gold,s*4.73,12.25,.38,.49,.49,.17,s*half/2)
    }
    for(const y of [1.98,7.92,11.86]){
      bar(iron,0,y,.034,1.403,.511,1.04)
      bar(bronze,0,y,.034,1.489,.131,1.084)
    }
    for(const [tint,width,v] of [[bronze,1.91,.4],[brass,1.73,.47],[enamel,1.59,.551],[iron,.946,.612]]){
      bar(tint,0,8.12,v,width,width,.119,half/2)
    }
    b.foliage('brass',ice,0,8.12,.687,.949,1.17,.42)
    for(const s of sides)bar(gold,1.133*s,8.12,.666,.104,.104,.104,half/2)
  }
  for(const s of sides){
    for(let x=-18;x<24;x+=12)pillar(x,s*28.79,s>0?Math.PI:0)
    for(let z=-24;z<30;z+=12)pillar(s*22.86,z,-s*half)
  }
  return b.finish()[0]
}
export function supportVault(hall,lights){
  mount??=buttresses()
  const braces=attach(hall,'Cube buttresses',mount)
  braces.position.y=-6
  // Reuse the world's five lamp slots for the light cast over the
  // first and last tiles of the chamber. No additional shadow passes.
  if(lights){
    for(const [x,z] of [[1855,2847],[1836,2796],[1874,2796],[1836,2834],[1874,2834]]){
      const p=new T.Vector3(x,3.73,z)
      p.wispPower=19.5
      lights.push(p)
    }
  }
}

// A square resonator suspended from the crown of the chamber echoes the
// actual prize. Its lowest point is several tiles above the player's head.
function housing(){
  const b=construction(),loop=b.primitive(new T.TorusGeometry(1,.016,5,72))
  for(const s of sides){
    for(const [y,width] of [[-3.15,.41],[-2.932,.69],[-2.77,.53],[-2.62,.4]]){
      b.tower('brass',y===-2.932?gold:brass,0,y*s,0,width,.15,width,0,0,half/2)
    }
    b.foliage('brass',fire,0,3.42*s,0,.367,.82,.367)
    loop('brass',brass,0,2.68*s,0,1.56,1.56,1,0,half)
    loop('brass',fire,0,2.65*s,0,1.38,1.38,.51,0,half)
  }
  for(let i=0;i<8;i++){
    b.origin(0,0,0,i*half/2)
    const height=i%2?3.69:4.33
    b.block('brass',bronze,3.07,height*.5+1.05,0,.153,height,.151)
    b.block('brass',gold,3.,height*.5+1.05,.073,.04,height,.039)
    b.foliage('brass',ice,3.07,1.05,0,.254,.557,.254)
    b.block('brass',brass,2.31,2.71,0,1.56,.087,.087)
    b.block('brass',bronze,2.23,3.58,0,2.31,.104,.121,half/2)
    b.block('brass',fire,1.52,2.68,0,.11,.182,.11)
  }
  b.origin(0,0,0)
  for(const [tint,y,r] of [[brass,5.21,4.38],[fire,5.12,4.1],[bronze,4.96,3.71],[brass,4.88,3.08]]){
    loop('brass',tint,0,y,0,r,r,2,0,half)
  }
  return b.finish()[0]
}
function armature(){
  const b=construction()
  for(const s of sides)for(const t of sides){
    for(const [r,w,tint] of [[1.41,.108,brass],[1.328,.028,fire],[.79,.045,ice]]){
      b.block('brass',tint,r*s,0,r*t,w,2*r,w)
      b.block('brass',tint,0,r*s,r*t,2*r,w,w)
      b.block('brass',tint,r*s,r*t,0,w,w,2*r)
    }
    for(const u of sides){
      b.block('brass',gold,1.414*s,1.414*t,1.414*u,.287,.287,.287)
      b.foliage('brass',fire,1.49*s,1.49*t,1.49*u,.282,.282,.282)
    }
  }
  b.foliage('brass',fire,0,0,0,.58,1.33,.58)
  return b.finish()[0]
}
const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
export function suspendPrism(shaft){
  crown??=housing()
  frame??=armature()
  const fixed=attach(shaft,'Cube canopy',crown)
  fixed.position.y=1.04
  const rotor=attach(fixed,'Cube armature',frame)
  // Align a body diagonal with the spindles before turning about Y.
  rotor.rotation.set(half/2,0,Math.asin(1/Math.sqrt(3)),'YZX')
  rotor.onBeforeRender=()=>{
    rotor.rotation.y=reduced?.matches ? .26 : performance.now()*.000097
    rotor.updateMatrixWorld()
  }
}
