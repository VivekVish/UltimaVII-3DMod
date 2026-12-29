import * as T from 'three'

// The same indexed Blender cage, view-dependent Cycles bakes and facial
// controls serve the original plasma sequence and the spatial Gate sequence.
const vertex = `
precision highp float;
precision highp int;
uniform highp sampler2DArray morphs;
uniform float weights[40];
uniform mat3 neck;
uniform vec4 motion;
uniform float purse;
in vec3 position,reference,restPoint,normal;
in vec2 orbit;
in vec4 detail;
out vec3 bpos, rpos, cpos, point, N, N0, core;
out vec2 atlas;
out float level;
flat out int surface;
#ifdef PORTRAIT
 uniform mat4 shot;
#else
 uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
 out vec3 world;
#endif
void main(){
 vec3 p=position;
 ivec2 texel=ivec2(gl_VertexID%256,gl_VertexID/256);
 for(int i=0;i<40;i++) {
   float w=weights[i];
   if(w!=0.){
     vec3 d=(texelFetch(morphs,ivec3(texel,i),0).xyz*255.-128.)/127.;
     p+=w*d*abs(d);
   }
 }
 if(detail.w<.5){
  vec3 local=(position-vec3(0.,-.025,-.075))/vec3(.052,.026,.018);
  float lips=exp(-dot(local,local));
  p.x-=.37*p.x*purse*lips;
  p.y-=.0038*purse*lips;
 }
 bpos=position;rpos=reference;cpos=restPoint;
 vec3 pivot=vec3(0.,.072,-.079);
 p=neck*(p-pivot)+pivot;
 p.z+=.58*motion.x;
 p.y-=motion.x*.8+.002*motion.y;
 N0=normal;N=neck*normal;point=p;
 surface=int(detail.w+.5);level=detail.z;core=vec3(orbit.x,0.,orbit.y);atlas=detail.xy;
 #ifdef PORTRAIT
   vec4 cp=shot*vec4(p,1.);
   cp.y-=.065*cp.w;
   cp.xy*=motion.z;
   gl_Position=cp;
 #else
   vec3 local=vec3(9.4*p.x,9.25*p.z+.24,.11-9.4*p.y);
   world=(modelMatrix*vec4(local,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 #endif
}`

const fragment = `
precision highp float;
precision highp int;
#ifdef PORTRAIT
 uniform highp sampler2DArray art;
 uniform float layer, face, emerge;
#else
 in vec3 world;
#endif

uniform sampler2D frontTex,leftTex,rightTex,closeTex,dental;
uniform mat4 frontP,leftP,rightP;
uniform float time;
uniform vec4 acting; // jaw, blink, lip height, smile
uniform vec4 gaze;
uniform vec4 motion;
in vec3 bpos,rpos,cpos,point,N,N0,core;
in vec2 atlas;
in float level;
flat in int surface;
out vec4 col;
float sat(float f){return clamp(f,0.,1.);}
float bell(float v){return exp(-v*v);}
float egg(vec2 v){return exp(-dot(v,v));}
vec2 project(mat4 m,vec3 p){vec4 t=m*vec4(p,1);return .5+.5*t.xy/t.w;}
float hash21(vec2 p){vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
float noise(vec2 p){vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);}
vec3 shade(){
 vec3 color=vec3(0.);
 vec3 n=normalize(N),nn=normalize(N0);float a=abs(bpos.x);
 float pulse=1.+.045*sin(8.3*time)+.025*sin(time*14.)+.055*motion.y;
 float shine=(1.-smoothstep(.29,.90,acting.y))*pulse;
 if(surface==3||surface==4){
  vec2 e=core.xz-gaze.xy;
  float f=noise(e*16.+vec2(time*.45,time*1.46))+.36*noise(e*52.-time*2.);
  float d=length(e)+.039*(f-.74);
  vec3 c=mix(vec3(1.,1.,.83),vec3(1.,.908,.68),smoothstep(.032,.19,d));
  c=mix(c,vec3(1.,.753,.38),smoothstep(.18,.28,d));
  c=mix(c,vec3(1.,.804,.439),smoothstep(.28,.345,d));
  c=mix(c,vec3(1.,.42,.145),smoothstep(.34,.62,d));
  c=mix(c,vec3(.65,.085,.013),smoothstep(.66,.91,d));
  c=mix(vec3(.12,.008,.003),c,sat(shine*1.09));
  c=mix(c,vec3(1.,.88,.78),.32*shine*sat(1.-d));
  color=c;
 }else if(surface==1){
  vec3 t=texture(dental,atlas).rgb;
  float enamel=smoothstep(.32,.514,t.g);
  vec3 l=normalize(vec3(-.31,-.9,.46));
  float diff=.53+.35*max(dot(n,l),0.)+.13*max(0.,-n.y);
  float edge=bell((bpos.z+.077)/.006);
  float coreLight=.51*level+.19*edge;
  vec3 ivory=vec3(.394,.024,.014)*(.38+t.g)*diff+vec3(.192,.022,.008)*edge;
  vec3 flesh=t*vec3(.48,.18,.095)*diff+vec3(.74,.119,.021)*coreLight;
  vec3 c=mix(flesh,ivory,enamel);
  c+=vec3(.43,.207,.132)*(pow(max(0.,dot(n,normalize(vec3(.3,-.93,.18)))),58.)+.4*pow(max(dot(n,l),0.),28.));
  c*=.07+.91*smoothstep(.022,.353,acting.x+acting.z*.285);
  c*=.72+.28*smoothstep(-.012,.023,-bpos.y);
  c+=vec3(.155,.053,.026)*bell((abs(bpos.x)-.013)*310.)*enamel*edge;
  color=c;
 }else{
 vec4 p0=texture(frontTex,project(frontP,rpos)),p1=texture(leftTex,project(leftP,rpos)),p2=texture(rightTex,project(rightP,rpos));
 vec4 rest=texture(closeTex,project(frontP,cpos));
 float x=rpos.x,ax=abs(x),z=rpos.z;
 vec4 profile=x>0.?p2:p1;
 float side=smoothstep(.067,.104,ax)*smoothstep(.005,.084,rpos.y)+.30*smoothstep(.052,.083,ax)*smoothstep(.08,.95,abs(nn.x));
 side*=1.-smoothstep(.182,.28,ax);
 side=max(side,(1.-p0.a));
 vec3 c=mix(p0.rgb,profile.rgb,sat(side)*smoothstep(.14,.91,profile.a));
 // Select soft-tissue shading near the lips. Each surface owns a fixed 3D bind position.
 float mouth=egg(vec2(ax/.061,(bpos.z+.076)/.029))*(1.-smoothstep(.0,.062,bpos.y));
 float shut=1.-smoothstep(.014,.225,acting.x+.174*acting.z+.075*acting.w);
 c=mix(c,rest.rgb,shut*smoothstep(.02,.42,mouth));
 vec3 ds=normalize(cross(dFdx(point),dFdy(point)));
 float lambert=dot(n,vec3(-.657,-.56,.507))-dot(nn,vec3(-.657,-.56,.507));
 c*=clamp(1.+.38*lambert,.78,1.25);
 float cool=max(0.,dot(n,vec3(.75,.43,.52)));
 c+=vec3(.027,.064,.11)*pow(cool,5.)*(.79+.21*sin(2.*time));
 float muscle=dot(ds-n,vec3(-.55,-.51,.66));
 c*=1.+clamp(muscle,-.42,.47)*(.09+.18*mouth);
 float hotLight=egg(vec2((a-.041)/.026,(bpos.z+.002)/.019))*(1.-smoothstep(.0,.039,bpos.y));
 c+=vec3(.093,.020,.001)*hotLight*shine*max(0.,.64+ds.z);
 c*=1.-.59*hotLight*(1.-sat(shine));
 c+=mouth*vec3(.093,.009,.000)*acting.x;
 if(!gl_FrontFacing) c*=.26;
 color=c;
 }
 return color;
}

void main(){
 // The apparition ends at the mandible. In the hall the nape overlaps
 // the articulated throat and is occluded by the same glass as the hands.
 float back=smoothstep(.002,.076,bpos.y);
 float cut=bpos.z+.144-.067*back-.042*smoothstep(.032,.08,abs(bpos.x));
 if(cut<0. && surface==0)discard;
 vec3 c=shade();
 float glow=(1.-smoothstep(.29,.90,acting.y))*(1.+.055*motion.y);
 vec2 socket=vec2(abs(point.x)-.042,point.z-.0005);
 socket+=vec2(.10*(point.y+.016),-.25*socket.x);
 float light=(.33*egg(socket/vec2(.018,.008))+.17*egg(socket/vec2(.030,.017))
              +.067*egg(socket/vec2(.057,.025)))*(1.-smoothstep(.015,.052,bpos.y));
 c+=vec3(.97,.345,.036)*glow*light;
 #ifdef PORTRAIT
   vec2 coords=(vec2(bpos.x*661.,-bpos.z*607.-8.)+vec2(72.5,76.5))/vec2(144.,180.);
   float reveal=1.;
   if(face<1.){
     float k=floor(layer);
     reveal=mix(texture(art,vec3(coords,k)).r,texture(art,vec3(coords,k+1.)).r,fract(layer));
     reveal+=.22*(noise(coords*79.+vec2(0.,time*1.35))-.5);
     if(layer>=21.){
       // The moving surface meets the bridge and brow first, and then
       // rolls round the temples. Keep the timing of the source masks.
       float mist=.61*noise(coords*6.5+time*.32)+.39*noise(coords*28.-time*.5);
       float z=.35+.27*bpos.y/.085+.12*abs(coords.x-.5)+.09*abs(coords.y-.5);
       float through=face-z+.48;
       reveal=.27*reveal+.73*through+.21*(mist-.5);
     }
     reveal=mix(reveal,1.,smoothstep(.75,1.,face));
     c+=vec3(.29,.55,1.)*bell((reveal-.43)*6.);
   }
   float ghost=.115*emerge*(1.-face)*(.64+.36*noise(coords*12.+time*.31));
   float alpha=max(ghost,smoothstep(.18,.66,reveal)*smoothstep(0.,.62,emerge));
   if(surface==0)alpha*=smoothstep(0.,.011,cut);
   col=vec4(c*(.86+.14*face),alpha);
 #else
   if(world.z<.117)discard;
   float border=world.z-.117;
   float rear=smoothstep(.096,.163,bpos.y);
   vec3 n=normalize(N);
   float rim=max(0.,dot(n,vec3(-.87,.36,.37)));
   vec3 scalp=vec3(.21,.018,.012)*(.5+.5*n.z)+vec3(.085,.20,.52)*rim*rim;
   c=mix(c,scalp,rear);
   c=mix(vec3(.019,.017,.054),c,smoothstep(-.07,.57,border));
   c+=vec3(.086,.121,.39)*exp(-14.*abs(border));
   col=vec4(c,1.);
 #endif
}`

function readFace(data) {
  // All offsets are relative to the aligned payload after the JSON header.
  const size=new DataView(data.buffer,data.byteOffset,data.byteLength).getUint32(0,true)
  const file=JSON.parse(new TextDecoder().decode(data.subarray(4,size+4)))
  if(file.version!==1 || file.targets.length!==40)throw Error('Unknown Guardian face data')
  const bytes=data.subarray(4+size)
  function view(Type,offset,length){
    if(offset<0||length<0||offset+length*Type.BYTES_PER_ELEMENT>bytes.length)throw Error('Incomplete Guardian data')
    return new Type(bytes.buffer,bytes.byteOffset+offset,length)
  }
  const geometry=new T.BufferGeometry()
  for(const [name,[channels,offset,length]] of Object.entries(file.attr))
    geometry.setAttribute(name,new T.BufferAttribute(view(Float32Array,offset,length),channels))
  geometry.setIndex(new T.BufferAttribute(view(Uint16Array,...file.index),1))
  const maps={}
  for(const [name,[w,h,z,off,n]] of Object.entries(file.maps)){
    const pixels=view(Uint8Array,off,n)
    const tex=z===1?new T.DataTexture(pixels,w,h):new T.DataArrayTexture(pixels,w,h,z)
    tex.generateMipmaps=z===1
    tex.magFilter=z===1?T.LinearFilter:T.NearestFilter
    tex.minFilter=z===1?T.LinearMipmapLinearFilter:T.NearestFilter
    tex.needsUpdate=true
    maps[name]={value:tex}
  }
  for(const clip of Object.values(file.clips))clip.frames=view(Float32Array,...clip.frames)
  return {geometry,maps,file}
}

function actor(parent,data,art) {
  const {geometry,maps,file}=readFace(data)
  const [frontP,leftP,rightP]=file.bakes.map(m=>({value:new T.Matrix4().fromArray(m)}))
  const mat=new T.Matrix4(),rotation=new T.Euler(0,0,0,'ZYX')
  const u={...maps,frontP,leftP,rightP,weights:{value:new Float32Array(40)},purse:{value:0},
    motion:{value:new T.Vector4()},acting:{value:new T.Vector4()},gaze:{value:new T.Vector4()},
    neck:{value:new T.Matrix3()},time:{value:0}}
  if(art)Object.assign(u,{art:{value:art},shot:{value:new T.Matrix4().fromArray(file.projection)},
    layer:{value:0},face:{value:0},emerge:{value:0}})
  const material=new T.RawShaderMaterial({glslVersion:T.GLSL3,defines:art?{PORTRAIT:1}:{},
    uniforms:u,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,transparent:!!art,
    depthWrite:true,forceSinglePass:true})
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.name='Guardian • MetaHuman'
  parent.add(mesh)
  const clip=art?file.clips.opening:file.clips.gate
  // 51 MetaHuman facial weights followed by yaw, pitch, roll, breathing,
  // zoom, speech energy, gaze and activity. The texture array stores only
  // the 40 targets that move. Decode and interpolate on the speech clock.
  const frame=new Float32Array(59)
  function animate(t){
    const sample=T.MathUtils.clamp((t-clip.start)*clip.fps,0,clip.count-1)
    const a=Math.floor(sample),b=Math.min(a+1,clip.count-1)
    for(let i=0;i<frame.length;i++)frame[i]=T.MathUtils.lerp(clip.frames[a*frame.length+i],clip.frames[b*frame.length+i],sample-a)
    const w=frame
    if(art && t < clip.start){
      const blink=.92*(1-T.MathUtils.smoothstep(t,-3.32,-2.84))
      w[0]=w[7]=blink
      w[6]=w[13]=.22*(1-blink)
    }
    const yaw=w[51],pitch=w[52],roll=w[53],power=w[56]
    const k=(art?1:.63)*Math.PI/180
    const wait=art?T.MathUtils.smoothstep(-t,1.1,3.7):0
    rotation.set((pitch-3*wait)*k,(roll+.57*wait)*k,(yaw+wait*2.6)*k)
    u.neck.value.setFromMatrix4(mat.makeRotationFromEuler(rotation))
    u.acting.value.set(w[17],.5*(w[0]+w[7]),.5*(w[38]+w[39]),w[22])
    u.motion.value.set(w[54],power,w[55],w[58])
    u.gaze.value.set(-.0098*yaw+.011*Math.sin(t*4.7),.009*pitch+.072*w[57],0,0)
    u.purse.value=T.MathUtils.smoothstep(w[19]+.43*w[18],.13,.72)
    for(let i=0;i<file.targets.length;i++)u.weights.value[i]=w[file.targets[i]]*file.scale[i]
    u.time.value=t+8.6
  }
  return {mesh,u,animate}
}

export function createHead(parent,data){
  const {mesh,animate}=actor(parent,data)
  return (head,pose)=>{
    mesh.position.copy(head.position)
    mesh.quaternion.copy(head.quaternion)
    animate(pose.t-pose.first)
  }
}

export function createPortrait(parent,data,art){
  const {mesh,u,animate}=actor(parent,data,art)
  // During the partial apparitions only the closest surface should blend
  // with the sky. Otherwise teeth and far cheek show through the skin.
  const depth=new T.Mesh(mesh.geometry,new T.RawShaderMaterial({
    uniforms:u,glslVersion:T.GLSL3,defines:{PORTRAIT:1},
    colorWrite:false,side:T.DoubleSide,vertexShader:vertex,
    fragmentShader:`precision highp float;
      in vec3 bpos;
      flat in int surface;
      out vec4 col;
      void main(){
        float cut=bpos.z+.144-.067*smoothstep(.002,.076,bpos.y)-.042*smoothstep(.032,.08,abs(bpos.x));
        if(cut<0. && surface==0)discard;
        col=vec4(0.);
      }`
  }))
  depth.renderOrder=1
  depth.frustumCulled=false
  parent.add(depth)
  return (time,pose)=>{
    mesh.visible=pose.emerge>.001
    depth.visible=mesh.visible&&pose.face<1
    if(!mesh.visible)return
    animate(time-8.6)
    u.face.value=pose.face
    u.layer.value=pose.layer
    u.emerge.value=pose.emerge
    const lift=T.MathUtils.smoothstep(time,5.05,8.57)
    u.motion.value.z=(.921+.105*lift)*(.73+.27*u.motion.value.z)*(.98+.02*pose.face)
  }
}
