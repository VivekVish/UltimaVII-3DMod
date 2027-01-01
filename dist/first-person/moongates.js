import * as T from 'three';
import {gateAspect} from './black-gate-size.js';

// The permanent gates are animated footpad eggs. The Orb creates a solid
// gate in one of two orientations and runs its own walk and frame script.
const footpad=o=>o.shape===776||o.shape===777;
const temporary=o=>o.shape===157||o.shape===779;
export const isMoongate=o=>!o.actor&&(footpad(o)||temporary(o));

// A projected seal on the chosen tile, before the actual gate exists.
// Keep north fixed and illuminate the requested spoke. The two streams
// circling the rim follow the colours of the temporary gate.
export function gateSeal(scene,reducedMotion){
  let seal;
  const uniforms={clock:{value:0},direction:{value:new T.Vector2()}};
  return (point,state,time)=>{
    if(!point){if(seal)seal.visible=false;return;}
    if(!seal){
      const material=new T.ShaderMaterial({
        transparent:true,depthWrite:false,uniforms,
        vertexShader:`
          varying vec2 p;
          void main(){
            p=position.xy;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fragmentShader:`
          uniform float clock;
          uniform vec2 direction;
          varying vec2 p;
          float line(float distanceToLine,float width,float aa){
            return 1.-smoothstep(width-aa,width+aa,abs(distanceToLine));
          }
          void main(){
            float r=length(p),a=atan(p.x,p.y+.00001),aa=max(fwidth(r)*.65,.0015);
            float spoke=mod(a+.392699, .785398)-.392699;
            vec2 local=vec2(sin(spoke),cos(spoke))*r;
            float tip=abs(local.x)+.62*abs(local.y-.482);
            float aligned=smoothstep(.87,.97,dot(p/max(r,.001),direction));
            float brass=line(r-.449,.004,aa)+line(r-.389,.005,aa);
            float ticks=line(r-.418,.012,aa)*smoothstep(.76,.99,cos(a*48.));
            float star=line(tip-.041,.006,aa)+aligned*line(tip,.031,aa);
            float arc=line(length(vec2(local.x,local.y-.534))-.293,.004,aa);
            float fire=.309+.016*sin(a*5.-clock*2.)+.007*sin(a*9.+clock);
            float ember=1.-smoothstep(0.,.1,abs(r-fire));
            float wave=.74+.22*sin(a*3.+clock*2.);
            float flare=(1.-smoothstep(0.,.133,tip))*(.32+.56*aligned);
            float shine=clamp(brass+ticks+star+arc*.78,0.,1.);
            vec3 glow=vec3(1.,.04,.018)*wave+vec3(0.,.32,.035)*line(r-fire,.008,aa);
            vec3 color=mix(glow,vec3(1.,.78,.34),shine)+flare*.68;
            float alpha=shine+flare+ember*wave+line(r-fire,.009,aa);
            gl_FragColor=vec4(color,clamp(alpha,0.,1.));
            #include <colorspace_fragment>
          }`
      });
      seal=new T.Mesh(new T.PlaneGeometry(1.36,1.36),material);
      seal.rotation.x=-Math.PI/2;
      scene.add(seal);
    }
    uniforms.clock.value=reducedMotion.matches?0:time;
    uniforms.direction.value.set(point.dx,-point.dy).normalize();
    seal.visible=true;
    seal.position.set(state.x+point.dx,state.z*.5+.08,state.y+point.dy);
  };
}

// Despise has one red threshold and seven red/blue pairs. The island
// gates share a translucent centre so the original blinkers remain
// visible behind them, even from the initial landing between the gates.
function sphereGate(o) {
  if(!footpad(o))return 0;
  if(o.shape===776&&o.x===537&&o.y===1126&&o.z===0)return 1;
  if(o.z!==1)return 0;
  const north=o.shape===777?o.y-5:o.y;
  if(north===1258||north===1280)return o.x===590||o.x===612?2:0;
  if(north===1269)return o.x===585||o.x===617?2:0;
  return north===1285&&o.x===601?2:0;
}

// A small, repeating field of independent noise samples. All gates share
// a single texture and geometry, even in the rooms with many gates.
function turbulence(){
  const n=128,texels=new Uint8Array(n*n*4);
  let seed=43;
  for(let i=0;i<texels.length;i++){
    seed=Math.imul(seed,1664525)+1013904223|0;
    texels[i]=seed>>>24;
  }
  const map=new T.DataTexture(texels,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipMapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

// The original gate frames are nested rectangles on a flat, two-sided face.
const veilVertex=`
  varying vec3 local,eye;
  void main(){
    eye=normalize((cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix));
    local=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;
const veilFragment=`
  uniform sampler2D turbulence;
  uniform float time,fade,sphere;
  uniform vec3 hue,ice;
  varying vec3 local,eye;
  float boxRadius(vec2 p){
    return max(abs(p.x),abs(p.y));
  }
  float dust(vec2 p){
    vec2 i=floor(p);
    vec4 random=texture2D(turbulence,(i+.5)/128.);
    vec2 d=fract(p)-.15-.7*random.rg;
    float r=dot(d,d);
    return smoothstep(.91,1.,random.b)*(.58+.42*sin(time*2.2+29.*random.a))*
        (.24*exp(-36.*r)+1.65*exp(-340.*r));
  }
  void main(){
    // Keep the outside straight. Small eddies move within the bands.
    vec2 p=local.xy;
    vec2 q=p*vec2(${gateAspect},1.);
    float t=time*.12;
    vec2 drift=vec2(t*.7,-t);
    vec2 a=texture2D(turbulence,q*.032+drift*.052).rg-.5;
    vec2 b=texture2D(turbulence,q*.081+a*.012-drift*.071).ba-.5;
    vec2 c=texture2D(turbulence,q*.21+b*.024+drift*.12).gr-.5;
    vec2 d=texture2D(turbulence,q*.56+a*.074+c*.038-drift*.21).ba-.5;
    vec2 warp=a+.52*b+.26*c+.14*d;
    float r=boxRadius(p);
    float well=1.-smoothstep(.08,.96,r);
    vec2 centre=p+(.063*eye.xy+.042*warp)*well;
    float depth=boxRadius(centre);
    float phase=depth*22.+time*3.45+.52*warp.y;
    float band=.5+.5*cos(phase);
    float ribbon=band*band*band;
    float cloud=clamp(.51+.45*warp.x+.3*warp.y,0.,1.);
    vec2 deep=(q+.21*eye.xy)/(1.3-.43*well);
    float stars=dust(deep*21.+t*.5)+.43*dust(deep*42.-vec2(.2*t,t));
    float core=exp(-7.*depth);
    float edge=1.-r;
    float rim=exp(-edge*16.);
    float line=exp(-abs(edge-.047)*105.)+.33*exp(-abs(edge-.128)*149.);
    float pulse=.81+.19*cos(time*3.45+warp.x);
    vec3 light=hue*(.09+.29*cloud+(.19+.62*cloud)*ribbon+core+.8*rim);
    light+=ice*(.78*stars+core*.75+.14*ribbon*ribbon+line*pulse+.39*rim);
    float alpha=1.;
    if(sphere>.5){
      // The islands' blinkers must remain visible through both faces.
      float border=smoothstep(.57,.94,r);
      alpha=sphere>1.5?.054+.084*cloud+.86*border:.53+.46*border;
    }
    gl_FragColor=vec4(light,alpha*fade);
    #include <colorspace_fragment>
  }
`;

// Motes rise through the grass, curl around both faces, and escape over
// the crown. This is a single GPU draw with no per-frame buffer uploads.
const moteVertex=`
  uniform float time,fade;
  varying float power;
  void main(){
    float life=fract(time*(.17+.12*position.y)+position.x);
    float a=position.x*491.+time*.44;
    float side=position.z>.5?1.:-1.;
    float y=life*2.35-1.;
    float width=1.-.32*smoothstep(.94,1.35,y);
    vec3 p=vec3(side*(width*(.91+position.y*.16)+.057*sin(a+life*7.)),y,.73*sin(a));
    vec4 v=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*v;
    gl_PointSize=clamp((24.+position.z*43.)/max(.12,-v.z),2.,54.);
    power=fade*sin(life*3.14159)*(.59+.41*sin(time*4.+a*9.));
  }
`;
const moteFragment=`
  uniform vec3 ice,hue;
  varying float power;
  void main(){
    vec2 p=gl_PointCoord-.5;
    float r=dot(p,p);
    gl_FragColor=vec4(.77*hue*exp(-15.*r)+ice*2.7*exp(-120.*r),power);
    #include <colorspace_fragment>
  }
`;

// Ground contact remains visible even in diffuse light or on hardware
// with the sun's shadow map disabled. The colour wash falls on both sides.
const contactFragment=`
  varying vec2 point;
  uniform vec3 hue,ice;
  uniform float time,fade,sphere;
  void main(){
    vec2 p=point*vec2(1.22,1.);
    float d=abs(p.y);
    float phase=45.*d-3.5*time+sin(p.x*9.+time)+.5*sin(p.x*27.-time*1.6);
    float ripple=pow(.5+.5*sin(phase),7.);
    float shadow=exp(-3.7*d)*(1.-smoothstep(.63,1.19,abs(p.x)));
    float glow=exp(-8.*d)*(.54+.46*sin(p.x*8.+time));
    vec3 color=glow*hue*1.8+ripple*ice*.39;
    if(sphere>.5) {
      vec2 q=abs(point)*vec2(1.285,3.37);
      float edge=pow(pow(q.x,6.)+pow(q.y,6.),1./6.);
      float band=abs(fract(3.*edge+time*.73)-.5);
      float front=exp(-abs(edge-.93)*32.);
      color+=hue*1.04*exp(-edge*edge)+ice*(front+.66*exp(-band*18.));
      shadow=max(shadow,1.-smoothstep(.89,1.17,edge));
    }
    gl_FragColor=vec4(color,shadow*.91*fade);
    #include <colorspace_fragment>
  }
`;

// On arrival the shoulder camera can be on the far side of a gate.
// Measure the closest point along the camera-to-chest segment in the
// gate's local space. Grazing the rim should fade it gradually.
function sightline(root,width,height,camera,foot) {
  if(!foot)return 1;
  const center=root.position,across=root.rotation.y?'z':'x',depth=across==='x'?'z':'x';
  const w=width*1.13+.21,h=height*1.1+.17;
  const x=(camera[across]-center[across])/w,y=(camera.y-center.y-height)/h,z=(camera[depth]-center[depth])/.43;
  const dx=(foot[across]-camera[across])/w,dy=(foot.y+1.22-camera.y)/h,dz=(foot[depth]-camera[depth])/.43;
  const t=T.MathUtils.clamp(-(x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz||1),0,1);
  return .035+.965*T.MathUtils.smoothstep(Math.hypot(x+t*dx,y+t*dy,z+t*dz),.9,1.28);
}

function makeGate(resources) {
  const root=new T.Group();
  root.name='Moongate';
  const time={value:0},fade={value:1},hue={value:new T.Color()},ice={value:new T.Color()};
  const sphere={value:0};
  const uniforms={time,fade,hue,ice,sphere,turbulence:{value:resources.map}};
  function surface(geometry,vertexShader,fragmentShader,sparks=false){
    const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,
      blending:sparks?T.AdditiveBlending:T.NormalBlending,depthWrite:false});
    const mesh=sparks?new T.Points(geometry,material):new T.Mesh(geometry,material);
    root.add(mesh);
    return mesh;
  }
  const base=surface(resources.plane,`
    varying vec2 point;
    void main(){point=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,contactFragment);
  base.rotation.x=-Math.PI/2;
  base.renderOrder=-1;
  const veil=surface(resources.plane,veilVertex,veilFragment);
  veil.name='Moongate opening';
  veil.material.side=T.DoubleSide;
  veil.material.forceSinglePass=true;
  // Leave the light and the pool at the Avatar's feet intact.
  const transmission={value:1};
  veil.material.uniforms={...uniforms,fade:transmission};
  // The display pass uses depth to replace the horizon with the sky. A
  // colour-only membrane would show a strip of that sky through its core.
  veil.material.depthWrite=true;
  const motes=surface(resources.motes,moteVertex,moteFragment,true);
  motes.renderOrder=1;
  return {root,hue,set(o,t,opacity,camera,foot,open){
    // The four-tile span controls placement and orientation. Derive both
    // half-extents of the visible opening from the gate's lift height.
    const height=o.h*.25,width=height*gateAspect;
    time.value=t+(o.id%71);
    fade.value=opacity;
    sphere.value=sphereGate(o);
    const blue=o.shape===777||o.arrival;
    hue.value.set(blue?0x193bff:0xf5092a);
    ice.value.set(blue?0x86bcff:0xff888b);
    root.position.set(o.x-(o.w-1)/2,o.z*.5,o.y-(o.d-1)/2);
    root.rotation.y=o.angle??(o.d>o.w?Math.PI*.5:0);
    const clear=o.angle==null?sightline(root,width,height*open,camera,foot):1;
    transmission.value=opacity*clear;
    veil.material.depthWrite=sphere.value!==2&&clear===1&&(o.angle==null||opacity>=.99);
    motes.visible=clear>.3;
    base.position.y=.028;
    base.scale.set(width*1.33,1.66*open,1);
    veil.position.y=motes.position.y=height*open;
    veil.scale.set(width,height*open,1);
    motes.scale.set(width,height*open,open);
    return open;
  }};
}

export function moongates(scene,compact=false){
  const light=new T.PointLight(0x2666ff,0,5.5);
  scene.add(light);
  const pool=[];
  // The Orb's walk can reach the threshold while Exult still reports
  // frame 0 or 1. Unfold continuously during the approach, then follow
  // the descending frames on the way out. A pooled mesh may change owners.
  const openings=new Map();
  function aperture(o,t){
    if(!temporary(o))return 1;
    let gate=openings.get(o.id);
    if(!gate||gate.x!==o.x||gate.y!==o.y||t<gate.seen){
      gate={x:o.x,y:o.y,start:t,frame:o.frame,closing:null};
      openings.set(o.id,gate);
    }
    if(o.frame<4&&o.frame<gate.frame&&gate.closing===null)gate.closing=t;
    gate.seen=t;
    gate.frame=o.frame;
    if(gate.closing!==null)return 1-.94*T.MathUtils.smoothstep(t-gate.closing,0,.65);
    return o.frame>=4?1:.06+.94*T.MathUtils.smoothstep(t-gate.start,0,.27);
  }
  let resources,permanent=[],used=0;
  function allocate(){
    if(!resources){
      const motes=new T.BufferGeometry(),count=compact?64:136;
      const points=new Float32Array(count*3);
      for(let i=0;i<points.length;i++)points[i]=(i*.61803398875)%1;
      motes.setAttribute('position',new T.BufferAttribute(points,3));
      motes.boundingSphere=new T.Sphere(new T.Vector3(),2);
      resources={motes,map:turbulence(),plane:new T.PlaneGeometry(2,2)};
    }
    const gate=makeGate(resources);
    scene.add(gate.root);
    pool.push(gate);
    return gate;
  }
  let focus,time,camera,hero,skipLift,best;
  function show(o,amount=1){
    if(o.z>=skipLift)return;
    const distance=Math.hypot(camera.x-o.x,camera.z-o.y);
    // The island chamber has its own clear horizon. The near cave fog
    // would otherwise erase the gates on the opposite platforms.
    const interior=sphereGate(o)===2&&Math.hypot(camera.x-599.5,camera.z-1271.5)<23.5;
    const opacity=interior?1-.65*T.MathUtils.smoothstep(distance,8,34):
      1-T.MathUtils.smoothstep(distance,scene.fog.near,scene.fog.far);
    if(opacity<=0)return;
    const gate=pool[used]||allocate();
    used++;
    gate.root.visible=true;
    const open=gate.set(o,time,opacity*amount,camera,hero,o.open??aperture(o,time));
    if(distance<best){
      focus=gate;
      best=distance;
      light.intensity=open*opacity*amount*(17+2.4*Math.sin(time*3.1));
    }
  }
  // The host owns passage and timing. Interpolate the opening between
  // network frames, without creating a second interactive gate or egg.
  const passages=new Map();
  function passage(state,gate,bearing,reduced){
    if(gate.map!==state.map||gate.phase<1)return;
    let clock=passages.get(gate.slot);
    if(clock?.serial!==gate.serial||clock.phase!==gate.phase){
      clock={serial:gate.serial,phase:gate.phase,start:time-gate.ms/1000};
      passages.set(gate.slot,clock);
    }
    clock.seen=time;
    const age=Math.max(gate.ms/1000,time-clock.start);
    const arrival=gate.phase===2,smooth=T.MathUtils.smoothstep;
    const life=arrival?1-smooth(age,.18,.9):smooth(age,0,.32);
    if(life<=0)return;
    const own=!state.follow&&gate.slot===(state.hero?.guest??0);
    const dx=gate.x-camera.x,dy=gate.y-camera.z;
    // In first person open just ahead of the eye and pass through the
    // threshold. Witnesses see the traveller framed against the portal.
    const angle=own?-bearing:Math.atan2(-dx,-dy);
    const forward=own?(reduced?1.65:arrival?1+smooth(age,0,.68):2.2-1.87*smooth(age,.28,.65)):.36;
    const x=gate.x-Math.sin(angle)*forward,y=gate.y-Math.cos(angle)*forward;
    show({id:gate.serial,x,y,z:gate.z,w:1,d:1,h:5,angle,arrival,open:reduced?1:.07+.93*life},life);
  }
  return {
    survey(objects){permanent=objects.filter(o=>!o.actor&&footpad(o));},
    update(state,eye,t,foot,bearing=0,reduced=false){
      hero=foot;
      time=t;camera=eye;skipLift=state.skipLift;best=Infinity;used=0;focus=null;
      for(const o of permanent)show(o);
      for(const o of state.objects)if(!o.actor&&temporary(o))show(o);
      for(const gate of state.moongates??[])passage(state,gate,bearing,reduced);
      for(const [slot,clock] of passages)if(clock.seen!==time)passages.delete(slot);
      for(const [id,gate] of openings)if(gate.seen!==time)openings.delete(id);
      for(let i=used;i<pool.length;i++)pool[i].root.visible=false;
      if(focus){
        light.color.copy(focus.hue.value);
        light.position.copy(focus.root.position);
        light.position.y+=.87;
      }else light.intensity=0;
    }
  };
}
