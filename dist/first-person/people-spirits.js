import * as T from 'three';
import {isSpirit} from './people-spirit-portraits.js';

// Keep the original mesh, vertex dyes and animated normals. The current of
// light lives on the resting fabric, so it follows every joint in motion.
const skinVertex=`
  #ifdef CAST_CLOTH
    uniform float region;
    varying vec2 fabricUv;
  #else
    attribute float spiritPart;
  #endif
  uniform float time,travel;
  varying float part;
  varying vec3 dye,rest,N,toEye;
  #include <skinning_pars_vertex>
  #include <morphtarget_pars_vertex>
  #include <fog_pars_vertex>
  void main(){
    dye=color;
    #ifdef CAST_CLOTH
      part=region;
      fabricUv=uv;
    #else
      part=spiritPart;
    #endif
    rest=position;
    #include <skinbase_vertex>
    #include <beginnormal_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <morphtarget_vertex>
    #include <skinning_vertex>
    float drift=1.-smoothstep(.09,.94,rest.y);
    transformed.x+=.009*drift*sin(time*2.1+rest.y*8.);
    transformed.z-=.041*drift*travel;
    #include <project_vertex>
    N=normalMatrix*objectNormal;
    toEye=-mvPosition.xyz;
    #include <fog_vertex>
  }
`;
const skinFragment=`
  #ifdef CAST_CLOTH
    uniform sampler2D fabric;
    varying vec2 fabricUv;
  #endif
  varying float part;
  uniform float time,voice,fire;
  uniform vec3 tint;
  varying vec3 dye,rest,N,toEye;
  #include <fog_pars_fragment>
  void main(){
    vec3 n=normalize(N),v=normalize(toEye);
    #ifdef CAST_CLOTH
      // The lining and the outside of a fold can share one two-sided
      // surface. Light the visible side and fade only the outer hem.
      if(dot(n,v)<0.)n=-n;
      if(!gl_FrontFacing&&rest.y<.31)discard;
    #endif
    float mask=smoothstep(1.23,1.61,rest.y);
    float rim=pow(1.-clamp(dot(n,v),0.,1.),2.7);
    float key=max(0.,dot(n,vec3(-.49,.77,.405)));
    float shade=.17+.39*key+.44*pow(max(.0,dot(n,v)),.74);
    vec3 pigment=dye;
    #ifdef CAST_MAP
      pigment*=texture2D(fabric,fabricUv).rgb;
    #endif
    float value=dot(pigment,vec3(.25,.58,.17));
    // A deep core and a bright contour keep the silhouette legible
    // both in the open ruins at noon and against the walls at midnight.
    float hair=step(3.5,part),iris=step(2.5,part)-hair;
    float face=step(.5,part);
    float skin=face-step(1.5,part);
    vec3 light=vec3(.004,.015,.043)+tint*value*shade;
    #ifdef CAST_CLOTH
      // Preserve dyed velvet, brocade and the spectral wash baked into skin.
      float teeth=step(1.5,part)-step(2.5,part);
      vec3 base=mix(pigment,vec3(.69,.89,1.04)*value,teeth);
      vec3 person=mix(light,base*(shade+.074+.17*key),.85+.07*face);
      float gloss=pow(max(0.,dot(n,normalize(v+vec3(-.49,.77,.405)))),17.);
      person+=vec3(.006,.012,.019)+.019*tint;
      person+=vec3(1.,.91,.77)*(.072-.047*face)*gloss;
    #else
      vec3 person=mix(light,pigment*shade,.23+.21*hair+.19*step(1.5,part));
      person*=1.+skin*.43;
    #endif
    person+=iris*pigment*(.48+.25*voice+.08*sin(time*2.3));
    float flicker=.16*sin(time*13.+rest.x*42.)+.11*sin(time*23.);
    person=mix(person,vec3(1.64,.31,.028)*(1.+flicker+.27*voice),iris*fire);
    float fiber=sin(rest.x*1260.+rest.z*1170.+.53*sin(rest.y*310.)+4.*sin(rest.y*31.));
    person*=1.+.2*hair*fiber*(1.-smoothstep(.001,.0032,length(fwidth(rest))));
    float a=rest.y*8.-time*1.82+sin(rest.x*13.+2.4*rest.z+time);
    float b=rest.z*32.+rest.x*8.+sin(a*.81)+.71*cos(time+rest.y*13.);
    float wave=.51*sin(a)+.27*cos(b)+.22*sin(2.3*a-.74*b);
    float strand=1.-smoothstep(.0,.08+fwidth(wave),abs(wave-.21));
    #ifdef CAST_CLOTH
      // Keep the overlapping panels dense through the body. Transparent
      // layers otherwise stack in triangle order, leaving dark streaks.
      float hem=rest.y+.045*wave;
      float mist=1.-smoothstep(.04,.41,hem);
      float aura=(.16*rim+.08*rim*rim)*(1.-.72*face);
      vec3 result=person*(1.+.08*voice+.052*wave*(1.-mask));
      result+=mix(tint,vec3(.11,.46,.85),.47)*(aura+.22*mist+.035*strand*mist);
      float alpha=(.979+.015*face)*smoothstep(-.055,.305,hem);
    #else
      float mist=1.-smoothstep(.13,1.49,rest.y);
      float aura=(.31*rim+.27*rim*rim)*(1.-.71*face)+.18*smoothstep(.6,1.,wave)*(1.-mask);
      aura+=.14*face*smoothstep(.071,.19,abs(rest.x))*(.65+.35*sin(rest.y*21.-time*1.83));
      aura+=hair*.11*smoothstep(.43,.94,wave);
      vec3 edge=tint+vec3(.3,.45,.34);
      vec3 result=person*(1.+.08*voice+.11*wave*(1.-mask));
      result+=edge*(aura*(1.+.23*voice)+.12*mist*strand);
      float alpha=.76+.23*mask-.47*mist+.12*rim+.16*wave*(1.-mask);
      alpha*=smoothstep(-.12,.29,rest.y+wave*.092);
    #endif
    if(alpha<.018)discard;
    gl_FragColor=vec4(result,min(alpha,.97+.027*face));
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

// Fine streamers and floating specks share the same draw. Positions
// encode the length, width and index of each coiling ribbon or light.
const wakeVertex=`
  uniform float time,travel;
  varying float opacity;
  varying vec2 q;
  varying float kind;
  #include <fog_pars_vertex>
  void main(){
    float i=position.z;
    q=position.xy;
    vec3 center;
    float radius=0.;
    if(i<5.){
      kind=0.;
      float u=q.x;
      float wave=sin(8.*u-time*2.3+2.16*i);
      float y=u*(.96+.21*sin(i*4.))-.85;
      float a=i*2.39996+u*1.4+time*.32+.39*wave;
      float r=.202+.07*u+.056*cos(7.*u+i+time*.65)+q.y*.065;
      center=vec3(cos(a)*r,y+.037*q.y*wave,sin(a)*r-.23*travel*(1.-u));
      opacity=sin(3.14159*u)*(.56+.29*cos(i+9.*u-time*1.8));
    }else if(i<9.){
      kind=1.;
      float j=i-5.;
      center=vec3(.065*sin(time+j*2.),-.57+j*.45,-.07);
      radius=.55-.11*step(2.5,j);
      opacity=.17+.035*sin(time*2.+i);
    }else{
      kind=2.;
      float t=fract(i*.61803+time*(.13+.047*cos(i*13.9)));
      float a=i*2.39996+6.*t;
      float r=.36+.11*sin(i*2.3)+.056*sin(4.*t+i);
      center=vec3(cos(a)*r,t*2.1-.86,sin(a)*r-.19*travel*(1.-t));
      radius=.023+.014*cos(i);
      opacity=sin(3.14159*t)*(.64+.35*cos(time*3.7+i*3.4));
    }
    vec4 mvPosition=modelViewMatrix*vec4(center,1.);
    mvPosition.xy+=radius*q;
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }
`;
const wakeFragment=`
  uniform float voice,time;
  uniform vec3 tint;
  varying float opacity,kind;
  varying vec2 q;
  #include <fog_pars_fragment>
  void main(){
    float alpha=opacity;
    if(kind<.5){
      float w=q.y+.24*sin(q.x*18.-time*2.)+.07*sin(q.x*39.-time);
      alpha*=(1.-abs(q.y))*(.155+.31*(1.-smoothstep(.0,.057+fwidth(w),abs(w))));
    }else{
      float r=dot(q,q);
      alpha*=kind<1.5?exp(-r*4.7):exp(-r*29.)+.13*exp(-r*6.);
    }
    #ifdef USE_FOG
      alpha*=1.-smoothstep(fogNear,fogFar,vFogDepth);
    #endif
    gl_FragColor=vec4(tint*1.3,alpha*(1.+.37*voice));
    #include <colorspace_fragment>
  }
`;

function makeWake(){
  const vertices=[],index=[];
  for(let i=0;i<35;i++){
    const at=vertices.length/3;
    if(i>=5){
      vertices.push(-1,-1,i,1,-1,i,1,1,i,-1,1,i);
      index.push(at,at+1,at+2,at,at+2,at+3);
    }else for(let j=0;j<=20;j++){
      vertices.push(j/20,-1,i,j/20,1,i);
      if(j){
        const a=at+2*j;
        index.push(a-2,a-1,a,a-1,a+1,a);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setIndex(index);
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,.11,0),1.53);
  return geo;
}

let wake,users=0;
export function spiritAppearance(actor,obj){
  if(obj.remains||!isSpirit(obj.npc,obj.shape))return;
  const tint=new T.Color(.081,.455,.837).lerp(new T.Color(.177,.71,.567),
    (Math.sin(obj.npc*2.39996)+1)*.5);
  const uniforms={...T.UniformsUtils.clone(T.UniformsLib.fog),tint:{value:tint},
    time:{value:0},voice:{value:0},travel:{value:0},fire:{value:0}};
  const skin=actor.material=new T.ShaderMaterial({uniforms,vertexColors:true,
    vertexShader:skinVertex,fragmentShader:skinFragment,transparent:true,fog:true});
  actor.castShadow=actor.receiveShadow=false;
  const wisps=new T.Mesh(wake??=makeWake(),new T.ShaderMaterial({uniforms,
    vertexShader:wakeVertex,fragmentShader:wakeFragment,side:T.DoubleSide,forceSinglePass:true,
    transparent:true,depthWrite:false,fog:true,blending:T.AdditiveBlending}));
  // Sitting, sleeping and kneeling all move the root bone. Anchor the
  // streamers there so they follow the posture without moving the camera.
  actor.skeleton.bones[0].add(wisps);
  users++;
  let last,disposed=false;
  return {
    animate(time,walking,speaking,context){
      const dt=T.MathUtils.clamp(time-(last??time),0,.1);
      last=time;
      uniforms.time.value=time+(obj.npc*.618034%1)*6.28;
      if(obj.npc===142){
        const p=context?.delivery?.smith;
        uniforms.fire.value=(context?.actor??obj).acceptedRing?0:
          p?Math.max(.18,1+.94*p.glare+.41*p.tense-.61*p.soft-.74*p.slump):1;
      }
      uniforms.travel.value=T.MathUtils.damp(uniforms.travel.value,+walking,6,dt);
      uniforms.voice.value=T.MathUtils.damp(uniforms.voice.value,speaking||0,9,dt);
      wisps.visible=(context?.distance??0)<14;
    },
    dispose(){
      if(disposed)return;
      disposed=true;
      skin.dispose();
      wisps.material.dispose();
      if(--users===0)wake.dispose();
    }
  };
}

// Hold the same fire, voice and travel uniforms as the wake on the root.
export function castSpirit(material,slot,map){
  const region=slot==='eyes'?3:slot==='face'?1:
    slot==='hair'||slot==='beard'||slot==='brows'||slot==='lashes'?4:slot==='teeth'?2:0;
  const defines={CAST_CLOTH:1};
  if(map)defines.CAST_MAP=1;
  return new T.ShaderMaterial({
    uniforms:{...material.uniforms,region:{value:region},fabric:{value:map}},
    defines,vertexShader:skinVertex,fragmentShader:skinFragment,vertexColors:true,
    side:T.DoubleSide,transparent:true,forceSinglePass:true,fog:true
  });
}
