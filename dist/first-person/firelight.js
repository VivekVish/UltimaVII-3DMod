import * as T from 'three';

// The tongues in a bed of coals rise at different rates. A common
// low-frequency draft bends the taller ones together. The noise is
// seamless so the same map can advect both flame and steam.
let eddies;
export function fireNoise(){
  if(eddies)return eddies;
  const size=128,data=new Uint8Array(size*size*4);
  let seed=8217;
  for(let i=0;i<data.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    data[i]=seed>>>24;
  }
  eddies=new T.DataTexture(data,size,size,T.RGBAFormat);
  eddies.wrapS=eddies.wrapT=T.RepeatWrapping;
  eddies.minFilter=eddies.magFilter=T.LinearFilter;
  eddies.needsUpdate=true;
  return eddies;
}
const common=`
  uniform float clock,heat;
  uniform vec3 span;
  varying vec2 st;
  varying float intensity,phase;
`;
const vertex=common+`
  float hash(float n){
    vec3 q=fract(vec3(n)*vec3(.1031,.11369,.13787));
    q+=dot(q,q.yzx+19.19);
    return fract((q.x+q.y)*q.z);
  }
  void main(){
    float id=float(gl_InstanceID);
    float a=id*2.399963,seed=hash(id+35.);
    float r=sqrt(hash(id+13.));
    phase=hash(id+61.)*19.;
    float h=span.y;
    float t=clock*(.75+.5*seed)+phase;
    vec3 root=vec3(cos(a),0.,sin(a))*span*r*.44;
    vec3 offset=vec3(0.);
    vec2 size;
    st=uv;
    #ifdef FLAMES
      float tip=(.18+.86*heat)*(.52+.48*seed)*(.94+.14*sin(t*5.3))*(1.22-.53*r);
      float width=(.52+.48*heat)*(.36+.16*r)*h;
      offset.y=uv.y*h*tip-.025;
      float drift=offset.y*uv.y;
      offset.xz=drift*vec2(.16*sin(clock*3.3)+.11*cos(t*5.),.12*sin(t*3.8));
      size=vec2(width,0.);
      intensity=.37+.54*heat;
    #elif defined(CINDERS)
      float age=fract(t*.68);
      offset.y=h*(1.86*age-.45*age*age)*(.32+.75*heat);
      offset.xz=h*age*(.13*vec2(sin(2.4*t),cos(3.1*t))+.26*vec2(cos(a),sin(a)));
      intensity=heat*(1.-smoothstep(.46,1.,age))*(.55+.45*sin(t*19.));
      size=vec2(.008,.029)*(.67+.67*seed);
    #elif defined(STEAM)
      float age=clamp((clock-.46*seed)*.95,0.,1.);
      root*=.18;
      offset.y=age*(.65+.77*seed);
      offset.xz=vec2(cos(a),sin(a))*.46*age;
      size=vec2(.25+.61*age,.23+.67*age);
      intensity=smoothstep(0.,.16,age)*(1.-smoothstep(.3,1.,age));
    #else
      float age=max(0.,clock-.04*seed);
      float speed=.8+2.3*hash(id+12.);
      root=vec3(0.);
      offset.y=age*(.51+2.49*seed-4.905*age);
      offset.xz=vec2(cos(a),sin(a))*age*speed;
      size=vec2(.014,.041);
      intensity=(1.-smoothstep(.2,.57,age))*smoothstep(-.45,-.26,offset.y);
    #endif
    vec4 p=modelViewMatrix*vec4(root+offset,1.);
    #ifdef FLAMES
      // World vertical, even looking down over the pit rim.
      p.x+=position.x*size.x;
    #else
      p.xy+=position.xy*size;
    #endif
    gl_Position=projectionMatrix*p;
  }
`;
const fragment=common+`
  uniform sampler2D eddies;
  void main(){
    vec2 p=st*2.-1.;
    #ifdef FLAMES
      float y=st.y;
      vec2 v=vec2(st.x,st.y-clock*(1.13+.14*sin(phase)));
      vec3 turbulence=texture2D(eddies,v*vec2(.029,.046)+phase).rgb-.5;
      float curl=texture2D(eddies,v*.091+phase+turbulence.xy*.015).r-.5;
      float across=p.x+(.24+y)*(.82*turbulence.x+.39*curl+.25*sin(phase+y*9.-clock*8.));
      float profile=1.-abs(across)-y*(.65+.28*y)+.32*turbulence.y+.24*curl;
      float core=clamp(profile*1.5-.67*y+.26*turbulence.z,0.,1.);
      vec3 flame=mix(vec3(1.6,.089,.006),vec3(3.2,.9,.052),core);
      flame=mix(flame,vec3(4.4,2.8,.82),core*core);
      float alpha=smoothstep(.037,.41,profile)*smoothstep(0.,.14,y)*
        (1.-smoothstep(.74,1.,y))*(1.-smoothstep(.71,.99,abs(p.x)));
      gl_FragColor=vec4(flame,intensity*alpha);
    #elif defined(STEAM)
      vec2 v=st*.042+phase-vec2(.001,.018)*clock;
      float mist=texture2D(eddies,v).r+.32*texture2D(eddies,v*2.7).g;
      gl_FragColor=vec4(.58,.56,.54,.26*intensity*smoothstep(.04,.92,mist-dot(p,p)));
    #else
      gl_FragColor=vec4(5.,1.42,.18,max(0.,1.-dot(p,p))*intensity);
    #endif
    #include <colorspace_fragment>
  }
`;

function cloud(kind,count,uniforms){
  const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,1,kind==='FLAMES'?6:1));
  geometry.instanceCount=count;
  const material=new T.ShaderMaterial({
    defines:{[kind]:1},uniforms,vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    blending:kind==='FLAMES'||kind==='STEAM'?T.NormalBlending:T.AdditiveBlending
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;
  mesh.renderOrder=kind==='FLAMES'?1:2;
  mesh.name='Hearth '+kind.toLowerCase();
  return mesh;
}

export function firelight(source,compact){
  const group=new T.Group(),open=source.depth>1;
  const uniforms={clock:{value:0},heat:{value:source.heat},eddies:{value:fireNoise()},
    span:{value:new T.Vector3(source.width,source.height,source.depth)}};
  group.position.set(source.x,source.y,source.z);
  group.add(cloud('FLAMES',open?(compact?19:38):10,uniforms));
  if(open)group.add(cloud('CINDERS',compact?13:29,uniforms));
  group.userData.update=(t,heat)=>{
    uniforms.clock.value=t;
    uniforms.heat.value=heat;
  };
  return group;
}

// One short-lived plume per contact. Reuse its geometry on later cycles.
export function contactBurst(type){
  const drop=type==='sizzle',steam=type==='steam'||drop;
  const uniforms={clock:{value:0},heat:{value:1},eddies:{value:fireNoise()},span:{value:new T.Vector3(1,1,1)}};
  const mesh=cloud(steam?'STEAM':'SPARKS',drop?4:steam?21:32,uniforms);
  mesh.visible=false;
  mesh.userData.age=Infinity;
  mesh.userData.update=dt=>{
    uniforms.clock.value=mesh.userData.age+=drop?dt*1.6:dt;
    mesh.visible=mesh.userData.age<(steam?1.53:.66);
  };
  return mesh;
}
