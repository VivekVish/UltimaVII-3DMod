import * as T from 'three'
import {endingWidth,endingHeight} from './black-gate-size.js'
import {mineral,mesh} from './ending-hall.js'
import {createSurface} from './ending-surface.js'
import {rise} from './ending-timeline.js'

const V=T.Vector3
const add=(p,d,s=1)=>p.clone().addScaledVector(d,s)
const mix=(a,b,t)=>a.clone().lerp(b,t)
const direction=(a,b)=>b.clone().sub(a).normalize()
const dot=(a,b)=>a.dot(b)
const cross=(a,b)=>new V().crossVectors(a,b).normalize()

// Keep the forearm and upper arm near their resting lengths. The original
// elbow keys guide which way the arm bends while the hand drives the reach.
function elbowFor(shoulder,wrist,pole,side,grip,swing) {
  const line=direction(shoulder,wrist)
  const length=wrist.distanceTo(shoulder)
  const hint=pole.clone().sub(shoulder)
  const flex=1-rise(2.5,4.18,length)
  hint.x+=side*(.57+.53*flex)
  hint.y-=1.20
  hint.z+=.66
  // Keep the low elbow outside his ribs when he levers against the edge.
  if(side>0)hint.lerp(new V(1.3,-.28,1.28),grip).lerp(new V(1.4,.55,-1.1),swing)
  hint.addScaledVector(line,-dot(hint,line))
  // A small forward bias keeps the point of the elbow clear of the ribs.
  const bend=Math.min(1.52,Math.sqrt(Math.max(.1,4.08-length*length*.25)))
  const elbow=add(mix(shoulder,wrist,.51),hint.normalize(),bend)
  const atGate=1-rise(-.26,.47,elbow.z)
  elbow.x=T.MathUtils.lerp(elbow.x,T.MathUtils.clamp(elbow.x,-2.56,2.56),atGate)
  return elbow
}

// Take a thin cross section of the animated skin at the Gate. The halo
// follows the exact contour, even where an elbow slips back through.
function waterline(parent,skin) {
  const width=128,height=176,ink=new Uint8Array(width*height)
  const mask=new T.DataTexture(ink,width,height,T.RedFormat)
  mask.magFilter=T.LinearFilter
  mask.minFilter=T.LinearMipmapLinearFilter
  mask.generateMipmaps=true
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{t:skin.uniforms.t,grain:skin.uniforms.mineralMap,mask:{value:mask}},
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;
      uniform float t;
      uniform sampler2D grain,mask;
      void main(){
        vec2 p=st*vec2(${endingWidth},${endingHeight});
        vec2 flow=texture2D(grain,.14*p-vec2(.013,.036)*t).rg-.53;
        vec2 drift=texture2D(grain,.28*p+1.6*flow+vec2(.017,.022)*t).rg-.53;
        vec2 u=st+flow*.035+drift*.017;
        float haze=textureLod(mask,u,3.7).r;
        float wave=textureLod(mask,u,2.5).r;
        float crest=textureLod(mask,st+.35*(u-st),1.6).r;
        float glint=smoothstep(.0,.34,drift.y+.51*flow.x);
        vec3 sky=vec3(.15,.29,.79)*(.83*haze+.77*wave)*(1.+glint);
        sky+=vec3(.34,.61,1.)*crest*(.28+.75*glint);
        float edge=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
        gl_FragColor=vec4(sky,smoothstep(.0,.035,edge));
      }`
  })
  const halo=mesh(parent,new T.PlaneGeometry(endingWidth,endingHeight),material,0,endingHeight/2,.126)
  halo.name='Guardian crossing'
  return attribute=>{
    ink.fill(0)
    const {array:p,updateRanges}=attribute
    const n=updateRanges[0].count
    let present=false
    for(let k=0;k<n;k+=3){
      const depth=Math.abs(p[k+2]-.117)
      if(depth>.12)continue
      const x=Math.floor((.5+p[k]/endingWidth)*width),y=Math.floor(p[k+1]/endingHeight*height)
      if(x<0||x>=width||y<0||y>=height)continue
      const i=x+y*width
      ink[i]=Math.max(ink[i],255*(1-depth/.12))
      present=true
    }
    halo.visible=present
    if(present)mask.needsUpdate=true
  }
}

export function createBody(parent,skin) {
  const {geometry,begin,sculpt,finish}=createSurface()
  const surface=mesh(parent,geometry,skin)
  const crossing=waterline(parent,skin)
  surface.name='Guardian'
  surface.frustumCulled=false
  const right=new V(),up=new V(),front=new V(),origin=new V()
  const local=(x,y,z)=>origin.clone().addScaledVector(right,x).addScaledVector(up,y).addScaledVector(front,z)
  const solid=(p,w,h,d,blend)=>sculpt(p,right.clone().multiplyScalar(w),
    up.clone().multiplyScalar(h),front.clone().multiplyScalar(d),blend)

  // Stretch a muscle between its attachment points. Its broad and narrow
  // axes follow the limb as it rolls rather than staying parallel to the hall.
  function muscle(a,b,width,depth,overhang,k,facing=front){
    const y=direction(a,b)
    let x=cross(y,facing)
    if(x.lengthSq()<.5)x=cross(y,right)
    const z=cross(x,y)
    sculpt(mix(a,b,.5),x.multiplyScalar(width),y.multiplyScalar(a.distanceTo(b)*.5+overhang),
      z.multiplyScalar(depth),k)
  }

  function ribcage(breath) {
    solid(local(0,-.15,-.18),1.61,1.21,.89+breath,.23)
    solid(local(0,.38,-.12),1.66,.59,.76,.20)
    // The waist bends back through the Gate. Keep the hips on the far
    // side even as the upper body twists out during the low sweep.
    muscle(local(0,-.54,-.25),local(0,-3.13,-2.48),1.01,.84,.83,.34)
    for(const side of [-1,1]){
      // External obliques and the ridges on either side of the linea alba.
      muscle(local(side*.69,-2.32,-1.36),local(side*1.21,-.43,-.17),.33,.63,.49,.25)
      for(let j=0;j<4;j++){
        solid(local(side*.34,-.76-.44*j,.55-.28*j-.085*j*j),.39,.32,.19,.154)
      }
    }
  }

  function throat(head,back,underEar) {
    const base=local(0,.54,-.09)
    const temple=new V(1,0,0).applyQuaternion(head.quaternion)
    muscle(base,back,.612,.58,.36,.26)
    muscle(local(0,.61,.19),underEar,.51,.497,.34,.197)
    muscle(local(0,.79,.547),mix(base,underEar,.77).addScaledVector(front,.50),.207,.173,.082,.117)
    for(const side of [-1,1]){
      const ear=add(underEar,temple,side*.47)
      const tendon=add(add(ear,front,.27),right,side*.037)
      muscle(local(side*.176,.545,.63),tendon,.146,.148,.123,.157)
      muscle(local(side*1.41,.57,-.24),mix(ear,local(side*.41,.52,-.28),.40),
        .237,.36,.19,.209)
    }
  }

  function arm({side,pole,wrist,grip,swing},breath,first) {
    const lift=rise(-.5,1.83,wrist.y-origin.y)
    const reach=rise(.42,2.76,wrist.z-origin.z)
    const joint=local(side*(1.64-.09*lift),.19+.28*lift-.128*reach,.02+.29*reach)
    // The far shoulder can roll back into the Gate as the near arm crosses.
    const elbow=elbowFor(joint,wrist,pole,side,grip,swing)
    // In the first struggle his elbows stay pressed against the surface.
    // Let the bent forearms through without releasing the entire torso.
    elbow.lerp(pole,Math.max(.42*first,1-rise(-1.3,-.23,origin.z)))
    const pull=rise(-.82,.11,origin.z)*rise(-.21,.3,wrist.z)
    elbow.z+=pull*Math.max(0,.49+.13*lift-.18*first-elbow.z)
    const axis=direction(joint,elbow), lower=direction(elbow,wrist)
    const bend=cross(axis,lower)
    const biceps=cross(bend,axis)
    const radial=cross(bend,lower)
    const flex=1-rise(2.5,4.1,wrist.distanceTo(joint))
    // Pectoral fibres taper into the front of the humerus. The collarbone
    // and the ridge of the trapezius lift as the hand comes up.
    muscle(local(side*.44,-.05,.69+breath),local(side*1.17,.018+.18*lift,.56+breath),
      .542,.372,.425,.155)
    muscle(local(side*.42,.23,.73),add(joint,front,.359),.28,.228,.22,.169)
    muscle(local(side*.31,-.315,.728),local(side*1.09,-.259+.14*lift,.592),.214,.234,.217,.129)
    muscle(local(side*.159,.559,.686),add(local(side*1.54,.72+.20*lift,.32),front,.19*reach),
      .095,.101,.119,.099)
    muscle(local(side*.23,.76,-.26),joint,.362,.50,.22,.26)
    // Deltoid wraps over the pivot, merging into triceps and biceps.
    muscle(add(joint,up,.14),mix(joint,elbow,.30),.688,.652,.431,.129)
    muscle(joint,elbow,.42,.412,.26,.157,biceps)
    muscle(add(mix(joint,elbow,.25),biceps,.19),add(mix(joint,elbow,.68),biceps,.21),
      .362,.335+.117*flex,.24,.092,biceps)
    muscle(add(mix(joint,elbow,.19),biceps,-.23),add(mix(joint,elbow,.67),biceps,-.22),
      .381,.325,.26,.118,biceps)
    // The forearm is fuller near the elbow. A pair of long extensors
    // continue to the wrist, with no cuff or ball joint at either end.
    solid(elbow,.349,.355,.35,.171)
    muscle(elbow,wrist,.245,.24,.118,.155,radial)
    muscle(mix(elbow,wrist,.055),mix(elbow,wrist,.52),.421,.388,.24,.138,radial)
    muscle(add(mix(elbow,wrist,.12),radial,.234),add(mix(elbow,wrist,.72),radial,.131),
      .209,.194,.17,.083,radial)
    muscle(mix(elbow,wrist,.55),wrist,.233,.211,.147,.080,radial)
    return {joint,elbow,wrist}
  }

  return (torso,head,hands,breath,power,first)=>{
    origin.copy(torso.position)
    torso.matrixWorld.extractBasis(right,up,front)
    begin()
    // Join the collar and nape inside the moving head. Its separate face
    // mesh casts the same moving shadow on the throat as the jaw drops.
    const {skull,jaw}=skin.uniforms
    const at=(x,y,z)=>new V(x,y,z).applyMatrix4(head.matrixWorld)
    skull.value.copy(at(0,.23,-.72))
    jaw.value.copy(at(0,-.73-.18*power,.19))
    ribcage(breath)
    throat(head,skull.value,at(0,-.31,-.77))
    const limbs=hands.map(hand=>arm(hand,breath,first))
    finish()
    crossing(geometry.attributes.position)
    skin.uniforms.exposure.value=rise(-.32,.32,head.position.z)
    skin.uniforms.torso.value.copy(torso.matrixWorld).invert()
    limbs.forEach(({joint,elbow,wrist},i)=>{
      const bones=skin.uniforms.bones.value
      bones[i*3].copy(joint)
      bones[i*3+1].copy(elbow)
      bones[i*3+2].copy(wrist)
    })
    return limbs
  }
}

// Shade the entire surface in a common coordinate system. Anchor pores
// to the sternum, upper arm, forearm and palm instead of projecting a
// separate texture across every muscle.
export function createSkin() {
  return new T.ShaderMaterial({
    uniforms:{mineralMap:{value:mineral(3303)},t:{value:0},torso:{value:new T.Matrix4()},
      skull:{value:new V()},jaw:{value:new V()},exposure:{value:0},bones:{value:Array.from({length:6},()=>new V())}},
    vertexShader:`
      uniform mat4 torso;
      uniform vec3 bones[6],skull,jaw;
      uniform float exposure;
      varying vec3 world,N,stone,upper,lower;
      varying vec2 weights;
      varying float shadow,reveal;
      // Ease the wrist normal towards the plane of the same cross-section
      // on both the arm and the palm, even at maximum wrist flexion.
      void wrist(vec3 elbow,vec3 tip){
        vec3 axis=normalize(tip-elbow);
        vec3 q=world-tip;
        vec3 radial=q-dot(q,axis)*axis;
        float w=(1.-smoothstep(.18,.34,length(q)))*smoothstep(.06,.16,length(radial));
        N=normalize(mix(N,radial/max(.0001,length(radial)),w*.94));
      }
      vec3 anchored(vec3 p,vec3 a,vec3 b,vec3 c) {
        vec3 axis=normalize(b-a);
        vec3 tangent=normalize(cross(axis,c));
        return vec3(dot(tangent,p-a),dot(axis,p-a),dot(cross(tangent,axis),p-a));
      }
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        N=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
        stone=(torso*vec4(world,1.)).xyz;
        vec3 head=skull-world;
        vec3 light=normalize(vec3(-.45,1.,.42));
        vec3 d=head-max(0.,dot(head,light))*light;
        shadow=1.-.58*exp(-1.44*dot(d,d))*smoothstep(.12,.92,head.y);
        weights=vec2(0.);
        upper=lower=vec3(0.);
        vec3 chin=jaw-world;
        vec3 projected=chin-max(0.,dot(chin,light))*light;
        shadow*=1.-.62*exp(-2.92*dot(projected,projected))*smoothstep(-.31,.35,chin.y);
        reveal=1.;
        wrist(bones[1],bones[2]);
        wrist(bones[4],bones[5]);
        #ifdef HAND
          stone=position*1.36;
        #else
          for(int i=0;i<6;i+=3) {
            vec3 a=bones[i],b=bones[i+1],c=bones[i+2];
            vec3 bend=normalize(cross(b-a,c-b));
            float u=clamp(dot(world-a,b-a)/dot(b-a,b-a),0.,1.);
            float v=clamp(dot(world-b,c-b)/dot(c-b,c-b),0.,1.);
            float r=length(world-mix(a,b,u)),s=length(world-mix(b,c,v));
            float f=smoothstep(-.45,.45,v+u-1.);
            float influence=(1.-smoothstep(.57,.91,min(r,s)))*smoothstep(-.08,.57,u+v);
            if(influence>weights.x){
              upper=anchored(world,a,b,bend);
              lower=anchored(world,b,c,bend);
              weights=vec2(influence,f);
            }
          }
          reveal=mix(exposure,1.,weights.x);
        #endif
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform sampler2D mineralMap;
      uniform float t;
      float sat(float x){return clamp(x,0.,1.);}
      varying vec3 world,N,stone,upper,lower;
      varying vec2 weights;
      varying float shadow,reveal;
      float rock(vec3 p){
        return .48*texture2D(mineralMap,p.xy+.23*p.z).r
          +.31*texture2D(mineralMap,p.yz-.48*p.x).r+.21*texture2D(mineralMap,p.zx+.38*p.y).r;
      }
      // Cross-fade the grain itself across joints. Interpolating the
      // coordinates would stretch the pores into rings as the elbow bends.
      vec3 pores(vec3 p){
        float r=rock(p*.64);
        float fleck=rock(p*1.92);
        float crack=exp(-112.*abs(rock(p*.18+r*.026)-.568));
        return vec3(r,fleck,crack);
      }
      void main() {
        vec3 V=normalize(cameraPosition-world);
        vec3 nv=normalize(N);
        vec3 layers=mix(pores(stone),mix(pores(upper),pores(lower),weights.y),weights.x);
        float r=layers.x, fleck=layers.y, crack=layers.z;
        float detail=.022*r+.006*fleck-.004*crack;
        // Resolve the height gradient in the smooth tangent plane so small
        // features catch light without revealing the underlying triangles.
        vec3 dx=dFdx(world),dy=dFdy(world);
        vec3 u=cross(dy,nv),v=cross(nv,dx);
        vec3 slope=(u*dFdx(detail)+v*dFdy(detail))/max(dot(dx,u),1e-8);
        vec3 n=normalize(nv-.53*slope);
        vec3 key=normalize(vec3(-.68+.14*sin(t*.61),.84,.45));
        float sun=sat(dot(n,key)*.81+.19);
        float shine=pow(sat(dot(n,normalize(V+key))),22.);
        float edge=pow(1.-sat(dot(n,V)),3.);
        float moon=sat(dot(n,normalize(vec3(.86,.70,-.5))));
        float flame=pow(sat(dot(n,normalize(vec3(.93,.42,.26)))),4.);
        float pigment=clamp(.82+1.41*(r-.68)+.58*(fleck-.65)-.35*crack,.17,1.16);
        vec3 c=vec3(.81,.042,.018)*(.14+sun*.83)*pigment;
        c+=vec3(.74,.21,.115)*(.43*shine+.19*flame)*pigment;
        c*=shadow;
        float rim=pow(sat(dot(n,normalize(vec3(-.92,.26,-.47)))),1.85);
        c+=vec3(.22,.29,.89)*(.86*pow(moon,1.8)+.48*edge)*pigment;
        c+=vec3(.21,.48,.92)*rim*pigment;
        c+=vec3(.82,.044,.01)*crack*pow(sat(r-.15),5.);
        float border=world.z-.117+.15*(r-.68);
        float exposed=smoothstep(-.07,.57,border);
        c=mix(vec3(.019,.017,.054),c,exposed*(.10+.90*reveal));
        // A moving blue meniscus where the flesh breaks the surface.
        float foam=rock(world*.21+vec3(0.,-.19*t,.067*t));
        float water=1.-smoothstep(.02,.65,border+.49*(foam-.5));
        float light=.5+.5*smoothstep(.53,.68,foam);
        c=mix(c,vec3(.04,.066,.24),.46*water);
        c+=vec3(.15,.31,.69)*exp(-9.*abs(border+.18*(foam-.46)))*(.36+fleck)*light;
        c+=vec3(.039,.080,.24)*water*light;
        if(world.z<.117)discard;
        gl_FragColor=vec4(c,1.);
      }`
  })
}
