import * as T from 'three';

const {sin,cos,PI}=Math;
const {damp,clamp}=T.MathUtils;

// A blue-white body holds real depth for occlusion and conversation focus.
// The folds in the light travel through the sphere in object space.
const heartVertex=`
  uniform float time;
  varying vec3 body;
  varying float incidence;
  #include <fog_pars_vertex>
  void main(){
    body=position;
    vec3 flow=sin(position*4.3+time)*cos(position.yzx*3.8-.68*time);
    vec4 mvPosition=modelViewMatrix*vec4(position*(.145+.007*(flow.x+flow.y+flow.z)),1.);
    incidence=dot(normalize(normalMatrix*normal),normalize(-mvPosition.xyz));
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }
`;
const heartFragment=`
  uniform float time,light;
  varying vec3 body;
  varying float incidence;
  #include <fog_pars_fragment>
  void main(){
    vec3 p=body;
    p+=.21*cos(3.7*p.yzx-time*.84)+.14*sin(p.zxy*5.2+time*.66);
    p+=.093*sin(p.yzx*11.4-time*1.78)+.044*cos(p.zxy*17.+time);
    float stream=dot(sin(6.*p.yzx+time*.9),cos(7.*p+.45*time));
    float thread=1.-smoothstep(.0,.21+.32*fwidth(stream),abs(stream));
    float r=sqrt(max(0.,1.-incidence*incidence));
    float edge=smoothstep(.72,1.,r);
    float heat=max(0.,1.-r+stream*.112);
    vec3 cold=vec3(.017,.037,.53)+thread*vec3(.085,.25,.68);
    vec3 blue=vec3(.04,.91,3.42)*heat;
    vec3 white=vec3(5.7,5.5,4.7)*pow(heat,3.59);
    vec3 c=(cold+blue+white+edge*vec3(.03,.16,.73))*light;
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

// Each transparent layer fades to zero in mist, rather than adding the
// fog colour once per strand. Back faces share the front faces' draw.
const fade=`
  #include <fog_pars_fragment>
  float visible(){
    #ifdef USE_FOG
      return 1.-smoothstep(fogNear,fogFar,vFogDepth);
    #else
      return 1.;
    #endif
  }
`;
const veilVertex=`
  uniform float time,light;
  varying vec3 uvw;
  #include <fog_pars_vertex>
  void main(){
    float u=position.x,v=position.y,k=position.z;
    float width=sin(u*3.141593);
    float turn=k*2.39996+(.51+.12*sin(k))*time+u*4.7;
    float curl=sin(u*7.+k*3.-time*1.31);
    float fold=cos(u*9.8+k*2.+time);
    float angle=turn+.24*curl+.11*v*fold;
    float r=.096+width*(.139+.037*sin(k*1.6)+.023*curl+.019*fold+.047*v);
    float y=width*(.082*curl+.082*fold+.047*v*curl+.021*(light-1.));
    vec3 p=vec3(cos(angle)*r,y,sin(angle)*r);
    float a=k*1.86+.36*sin(time*.48+k);
    p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.yz;
    uvw=position;
    vec4 mvPosition=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }
`;
const veilFragment=`
  uniform float time,light;
  varying vec3 uvw;
  ${fade}
  void main(){
    float u=uvw.x,v=uvw.y,k=uvw.z;
    float thread=v+.21*sin(u*17.-k*3.1+time)+.06*cos(u*31.+2.*time);
    float line=1.-smoothstep(0.,.065+fwidth(thread),abs(thread));
    float lane=sin(21.*thread+k+time)*.5+.5;
    float ripple=.5+.5*sin(u*23.+1.7*time+k);
    float density=(1.-v*v)*sin(u*3.141593)*(.13+.26*lane+.8*line);
    vec3 ice=mix(vec3(.14,.08,1.),vec3(.067,.75,1.62),ripple);
    gl_FragColor=vec4(ice*light,visible()*density*(.58+.42*ripple));
    #include <colorspace_fragment>
  }
`;

// A veil is an open strip in three dimensions. Its coordinates store
// distance along the strip, width and which of the seven arcs to follow.
function veils(){
  const positions=[],indices=[];
  for(let k=0;k<7;k++)for(let i=0;i<=56;i++)for(let j=0;j<=4;j++){
    const a=positions.length/3;
    positions.push(i/56,j*.5-1,k);
    if(i&&j)indices.push(a-6,a-5,a,a-6,a,a-1);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  geometry.boundingSphere=new T.Sphere(new T.Vector3(),.56);
  return geometry;
}

const sparksVertex=`
  uniform float time,light;
  varying vec2 q;
  varying float glow,power;
  #include <fog_pars_vertex>
  void main(){
    q=position.xy;
    float k=position.z;
    glow=1.-step(.5,k);
    vec3 center=vec3(0.);
    float size=.84;
    power=.32;
    if(k>.5){
      float u=fract(k*.73517+time*(.16+.042*cos(k*4.8)));
      float angle=k*2.39996+u*3.3;
      float r=.133+u*(.2+.32*fract(k*.559));
      center=vec3(cos(angle)*r,(u-.32)*(.62+.41*cos(k*1.75)),sin(angle)*r);
      float peak=sin(3.141593*u);
      size=(.016+.041*fract(k*.216))*peak;
      power=peak*(.59+.37*cos(time*4.1+k));
    }
    vec4 mvPosition=modelViewMatrix*vec4(center,1.);
    mvPosition.xy+=q*size*length(modelViewMatrix[0].xyz);
    mvPosition.z+=.164*glow;
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }
`;
const sparksFragment=`
  uniform float light;
  varying vec2 q;
  varying float glow,power;
  ${fade}
  void main(){
    float r=dot(q,q);
    vec3 tint;
    float alpha;
    if(glow>.5){
      tint=vec3(.045,.17,1.);
      alpha=(exp(-r*4.8)+1.35*exp(-r*18.))*(1.-smoothstep(.48,1.,r))*smoothstep(.0,.05,r);
    }else{
      float star=exp(-98.*abs(q.x*q.y)-r*5.);
      tint=vec3(.21,.63,1.)+vec3(.86)*exp(-r*52.);
      alpha=.37*exp(-r*6.)+.81*star+2.2*exp(-r*103.);
    }
    gl_FragColor=vec4(tint*light,visible()*alpha*power);
    #include <colorspace_fragment>
  }
`;

// One broad aura and the small motes share a single vertex buffer.
function sparks(){
  const positions=[],indices=[];
  for(let k=0;k<=42;k++){
    const a=k*4;
    positions.push(-1,-1,k,1,-1,k,1,1,k,-1,1,k);
    indices.push(a,a+1,a+2,a,a+2,a+3);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  geometry.boundingSphere=new T.Sphere(new T.Vector3(),1.38);
  return geometry;
}

export function createWisp(obj){
  const model=new T.Group(),orb=new T.Group();
  model.add(orb);
  const seed=((obj.id??1)*.618033989%1)*PI*2;
  const uniforms={...T.UniformsUtils.clone(T.UniformsLib.fog),time:{value:0},light:{value:1}};
  function layer(geometry,vertexShader,fragmentShader,transparent=false){
    const material=new T.ShaderMaterial({
      uniforms,vertexShader,fragmentShader,fog:true,transparent,depthWrite:!transparent,
      blending:transparent?T.AdditiveBlending:T.NormalBlending,
      side:transparent?T.DoubleSide:T.FrontSide,forceSinglePass:true
    });
    const mesh=new T.Mesh(geometry,material);
    orb.add(mesh);
    return mesh;
  }
  const heart=layer(new T.SphereGeometry(1,40,24),heartVertex,heartFragment);
  heart.geometry.boundingSphere=new T.Sphere(new T.Vector3(),.17);
  const veil=layer(veils(),veilVertex,veilFragment,true);
  layer(sparks(),sparksVertex,sparksFragment,true);
  let previous,voice=0,pace=0;
  const radiance=model.userData.radiance=new T.Vector3();
  model.userData.eyeHeight=1.06;
  model.userData.animate=(time,walking,speech=0,frame,framed,context)=>{
    const dt=clamp(time-(previous??time),0,.1);
    previous=time;
    const t=time+seed;
    voice=damp(voice,speech,12,dt);
    pace=damp(pace,+walking,8,dt);
    const beat=.57*sin(t*2.8)+.43*sin(t*4.5+seed);
    const syllable=voice*(.56+.27*cos(t*16.)+.17*sin(t*10.7));
    const {wind=0,thrust=0}=context?.battle??{};
    const flare=(context?.delivery?.wispGlow||0)+.38*wind+thrust;
    uniforms.time.value=t;
    uniforms.light.value=1+.13*beat+.74*syllable+1.6*flare;
    orb.position.set(.045*sin(t*1.21),1.06+.075*beat,-.033*cos(t*1.48)-.071*pace-.08*wind+.19*thrust);
    orb.rotation.set(.27*sin(.9*t),.63*t,.32*cos(.73*t));
    orb.scale.setScalar(1+.07*beat+.085*syllable+.16*flare);
    veil.visible=!(context?.distance>16)||!!framed;
    orb.localToWorld(radiance.set(0,0,0));
    radiance.wispPower=3+.36*beat+1.18*syllable+2.05*flare;
  };
  model.userData.dispose=()=>{
    for(const layer of orb.children){
      layer.geometry.dispose();
      layer.material.dispose();
    }
  };
  model.userData.animate(0,false);
  return model;
}
