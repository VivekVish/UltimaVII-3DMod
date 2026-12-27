// WebGL 2. An orthographic portrait built on the original scan-line profile.
// The two passes share the same lighting clock and seeded noise, so a seek
// reconstructs the same picture, including the interference and particles.
const common = `precision highp float;
uniform float t, zoom, emerge, face, layer, off, emphasis;
uniform bool snow;
uniform vec3 eyes;
uniform vec4 mouth;
uniform sampler2D grain, profile;
uniform highp sampler2DArray art;

float sat(float x) {return clamp(x,0.,1.);}
float sq(float x) {return x*x;}
float bell(vec2 p) {return exp(-dot(p,p));}
float bump(float x) {return exp(-x*x);}
float hash(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
vec4 noise4(vec2 p) {
  vec2 a=floor(p), b=fract(p);
  return textureLod(grain,(a+b*b*(3.-2.*b)+.5)/256.,0.);
}
float n(vec2 p) {return noise4(p).r;}
const mat2 turn=mat2(.8,.6,-.6,.8);
float mist(vec2 p) {
  float f=0.;
  float amp=.5;
  for(int i=0;i<6;i++){
    f+=amp*n(p);
    p=2.07*turn*p+14.33;
    amp*=.5;
  }
  return f;
}
float flicker() {return .89+.06*sin(t*4.)+.05*sin(13.5*t)+.035*sin(24.1*t);}
`

const screen = `void main() {
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(2.*p-1.,0.,1.);
  uv=p*2.-1.;
}`

const sky = `
in vec2 uv;
out vec4 color;

// Soft motes drift across the much slower, domain-warped plasma.
float motes(vec2 p, float density) {
  vec2 cell=p*density;
  cell.y+=t*.41;
  vec2 id=floor(cell);
  vec4 seed=textureLod(grain,(id+.5)/256.,0.);
  vec2 q=fract(cell)-.2-.6*seed.xy;
  q.x+=.13*sin(t*.53+seed.b*48.);
  float pulse=.5+.5*sin(t*1.7+seed.w*26.);
  return seed.z*seed.z*pulse*(bell(q*82.)+.16*bell(q*19.));
}
void main() {
  vec2 p=uv*vec2(1.77778,1.);
  float grit=hash(gl_FragCoord.xy+floor(t*48.)*215.);
  if(off>=0.){
    float h=exp(-off*36.);
    float light=bump(p.y/.008)*bump(p.x/(h*1.4+.008));
    float dotGlow=bell(p*24.)+.10*bell(p*6.);
    color=vec4(vec3(.69,.89,1.)*(light+dotGlow*.58)*(1.-smoothstep(.3,.92,off)),1.);
    return;
  }
  if(snow){
    float bands=noise4(vec2(floor(t*42.),uv.y*35.)).r;
    float v=pow(grit,5.)*(bands*.72+.28);
    color=vec4(vec3(.82,.91,1.)*(v+.022)*(1.-.54*dot(uv,uv)*.5),1.);
    return;
  }

  vec2 center=vec2(layer<10.5?-.28:.28,.28)*(1.-smoothstep(20.,22.,layer));
  float energy=emerge*(1.-face);
  vec2 delta=p-center;
  float pulse=length(delta)-.82*emerge;
  p+=delta*energy*bump(pulse*6.)*.24;
  float r=length(p*vec2(.93,.82));
  vec2 q=p*1.76+vec2(.06*t,-.035*t);
  vec2 w=vec2(mist(q+.047*t),mist(q*1.37+4.7-.064*t));
  vec2 b=p*2.1+1.86*(w-.5);
  float cloud=mist(b+vec2(.067*t,.046*t));
  float filament=mist(b*2.6-vec2(.027*t,.054*t));
  float rim=bump((r-.77+.27*(w.x-.5))/.46);
  float swirl=.70*cloud+.30*filament;
  float veins=pow(sat(1.-abs(swirl-.52)*6.),7.);
  float gas=smoothstep(.27,.84,swirl)*(.52+rim*.78);
  vec3 c=vec3(.006,.009,.038)+mix(vec3(.114,.027,.30),vec3(.017,.20,.64),w.y)*gas*1.46;
  c+=vec3(.09,.42,.79)*pow(gas,3.)*.68;
  c+=vec3(.08,.24,.54)*veins*rim*(.18+emerge*.52)*smoothstep(.28,.7,filament);
  c+=vec3(.06,.21,.57)*rim*(.3+.63*emerge)*(.25+.75*cloud);
  c+=vec3(.22,.009,.064)*emerge*bell(p*vec2(1.55,1.2));
  c+=vec3(.47,.78,1.)*(motes(p,8.)+motes(p+5.,17.)*.83);
  c*=.83-.69*smoothstep(.56,1.93,r);
  c+=vec3(.28,.51,1.)*energy*(bump(pulse*9.)+.30*bump(pulse*18.-2.8))*(.4+.6*filament);
  c+=vec3(.23,.31,.68)*energy*bump(pulse*3.);
  c+=.024*(grit-.5);
  color=vec4(c,1.);
}`

const geometry = `
#ifdef GATE
uniform mat4 modelViewMatrix, projectionMatrix, modelMatrix;
out float clearance;
#endif
out vec3 world;
out vec3 local;
out vec2 surface;
out float baked;

void main(){
  // A curved, continuous mesh. Concentrate vertices at the silhouette.
  float u=sin((float(gl_VertexID%321)/320.-.5)*3.14159);
  float v=float(gl_VertexID/321)/420.;
  float y=15.5-87.5*cos(v*3.14159265);
  float width=0.;
  // Interpolate across several original rows to avoid hard steps in
  // the normals, and round off the ends of the cropped silhouette.
  for (int i=-7;i<=7;i++) {
    float k=floor(y)+float(i);
    width+=texelFetch(profile,ivec2(clamp(int(k)+76,0,179),0),0).r*bump((k-y)/3.1);
  }
  width*=127.5/5.4916;
  float crown=sqrt(max(0.,1.-sq((y+28.)/44.)));
  float base=sqrt(max(0.,1.-sq((y-66.)/37.)));
  width=mix(55.8*crown,width,smoothstep(-63.,-53.,y));
  width=mix(width,35.*base,smoothstep(70.,93.,y));
  float x=u*width;
  float a=sqrt(x*x+5.);
  vec2 p=vec2(x,y);
  surface=(p+vec2(72.5,76.5))/vec2(144.,180.);
  baked=textureLod(art,vec3(surface,0.),0.).r;

  float jaw=mouth.x;
  float chin=smoothstep(12.,33.,y);
  float cheek=bell(vec2((a-41.)/19.,(y+11.+(a-42.)*.30)/10.));
  float dome=sqrt(max(0.,1.-u*u));
  float cap=mix(crown,1.,smoothstep(-55.,-35.,y)) * mix(1.,base,smoothstep(56.,80.,y));
  float z=38.*dome*cap-23.-11.*sq((y+7.)/92.);
  z-=23.*smoothstep(56.,96.,y);
  z+=cheek*11.;
  z-=9.*bell(vec2((a-40.)/12.,(y-11.)/12.));

  // Recessed orbits, a heavy moving supraorbital ridge, and nasal bridge.
  float brow=-31.8-.30*a+eyes.y*(-4.8+.091*a);
  z-=13.*bell(vec2((a-25.)/19.,(y+24.)/9.));
  z+=13.*bell(vec2((a-21.)/28.,(y-brow)/6.8));
  z+=2.4*bell(vec2((a-26.)/21.,(y-brow+3.)/2.5));
  z+=2.1*bell(vec2((a-7.-.36*(-34.-y))/3.5,(y+36.)/8.));
  z+=17.*bell(vec2(x/6.8,(y+15.)/16.));
  z+=11.*bell(vec2(x/7.3,(y+7.)/6.5));
  z+=8.1*bell(vec2((a-9.7)/4.,(y+10.)/4.6));
  z-=3.*bell(vec2((a-7.7)/2.6,(y+6.)/1.5));

  // Broad muzzle and a hinged jaw. Keep the chin texture attached to the
  // bone as it rotates below the upper teeth.
  z+=6.*bell(vec2(x/29.,(y-12.)/10.));
  z-=2.6*bell(vec2((a-23.-.81*y+.015*y*y)/3.8,(y-7.)/10.));
  z+=1.2*bell(vec2((a-25.-.81*y+.017*y*y)/2.,(y-8.)/10.));
  z+=1.5*bell(vec2((a-4.)/2.8,(y-9.)/6.));
  z-=1.5*bell(vec2((a-30.)/8.,(y-19.+1.8*mouth.y)/3.5));
  z-=2.5*bell(vec2(x/25.,(y-29.)/5.));
  z+=11.*bell(vec2(x/31.,(y-48.)/17.));
  z-=chin*jaw*.36;
  z-=1.25*bell(vec2(x/4.,(y-48.)/7.));
  float py=y-21.*smoothstep(48.,103.,y)+chin*jaw*.62;
  local=vec3(x,py,z);
  vec2 angle=vec2(.063*sin(.92*t)+.045*sin(.41*t)+.013*sin(t*2.15),
                  .044*sin(.68*t)+.022*cos(1.36*t)+.054*emphasis-.20*(1.-face)-.045*eyes.z);
  vec3 pos=local;
  pos.xz=mat2(cos(angle.x),-sin(angle.x),sin(angle.x),cos(angle.x))*pos.xz;
  pos.yz=mat2(cos(angle.y),-sin(angle.y),sin(angle.y),cos(angle.y))*pos.yz;
  pos.y+=1.24*sin(t*1.37)+1.05*cos(t*.58)-5.-2.85*emphasis;
  pos.x+=1.5*sin(t*.67);
  world=pos;
  #ifdef GATE
  vec4 vertex=vec4(pos*vec3(1.065,-1.,1.)/80.,1.);
  clearance=(modelMatrix*vertex).z-.117;
  gl_Position=projectionMatrix*modelViewMatrix*vertex;
  #else
  gl_Position=vec4(vec2(pos.x*1.065/1.77778,-pos.y)*zoom/94.,-pos.z/150.,1.);
  #endif
}`

const material = `
in vec3 world;
in vec3 local;
in vec2 surface;
in float baked;
#ifdef GATE
in float clearance;
#endif
out vec4 color;

// Broken mineral grain, with fine, branching fissures along cell edges.
vec2 stone(vec2 p) {
  vec2 cell=floor(p), f=fract(p);
  float d1=4., d2=4.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y);
    vec2 seed=textureLod(grain,(cell+g+.5)/256.,0.).zw;
    vec2 delta=g+.09+.82*seed-f;
    float d=dot(delta,delta);
    d2=min(d2,max(d,d1));
    d1=min(d1,d);
  }
  return vec2(sqrt(d1),sqrt(d2)-sqrt(d1));
}

// Two uneven, staggered rows of dark enamel lit from inside the throat.
vec3 teeth(vec3 fire, vec2 p, float side, float heat) {
  float x=p.x+side*.84+.42*sin(p.x*.45)+.16*sin(p.x*1.6+side);
  float id=floor(x/7.3);
  float seed=hash(vec2(id,side));
  float a=abs(x/7.3-id-.5)*2.;
  float depth=side*p.y;
  float fang=bump((abs(id+.5)-2.5)*1.5);
  float len=5.+seed*3.6+4.2*fang;
  float contour=len*(1.-pow(a,1.5+.7*seed)*(.36+.47*fang))-depth-.8*n(p*.69);
  float coverage=min(contour,(1.-a)*3.65-.14-.06*depth);
  float edge=exp(-max(0.,coverage)*2.);
  vec3 enamel=vec3(.055,.002,.009)+vec3(.25,.019,.009)*sat(.8-.65*a+.24*n(p*.5))*heat;
  enamel+=heat*vec3(1.,.19,.015)*(.79*edge+.04*depth+.067*noise4(p*3.).x);
  enamel+=vec3(.15,.056,.044)*bump((a-.55)*7.)*seed;
  return mix(fire,enamel,smoothstep(-.17,.17,coverage));
}

void main(){
  vec2 p=local.xy;
  float a=abs(p.x);
  float y=p.y;
  float lid=eyes.x;
  float brow=eyes.y;
  float grin=mouth.y;
  float jaw=mouth.x;
  float width=20.+mouth.z*.44;
  float arch=pow(sat(1.-pow(a/width,2.65)),.74);
  float line=20.3+.0012*a*a+.16*sin(p.x*.43)+.12*sin(p.x*.72);
  float top=line-arch*(.76*mouth.w+2.2*grin)-1.1*grin*bump(a/7.);
  float bottom=line+arch*(.65*jaw+6.*grin+.06)+grin*1.5*bump(a/14.);
  float lip=min(min(y-top,bottom-y),width-a);
  float socket=bell(vec2((a-25.)/20.,(y+24.8)/9.));
  vec2 o=vec2(a-24.5,y+25.3);
  float floorY=6.65-sq(o.x/4.25)-.065*o.x;
  float edgeY=-(4.9+1.82*brow)-(.27-.17*brow)*o.x+.014*sq(o.x);
  float orb=length(o*vec2(.90,1.)) - 9.6;
  float eyeEdge=min(-orb,min(floorY-o.y,o.y-mix(floorY,edgeY,lid)));
  float iris=bell((o-vec2(0.,eyes.z*3.3))*vec2(.112,.16));
  float light=flicker();

  vec2 uv=(surface*vec2(144.,180.)-vec2(72.5,76.5));
  vec2 rock=uv*vec2(1.+.22*sq(uv.x/60.),1.+.12*sq(uv.y/77.));
  vec2 warp=noise4(rock*.22).xy+.35*noise4(rock*.7).xy+.08*noise4(rock*2.74).xy;
  vec2 cell=stone(rock*.074+.23*warp);
  vec2 small=stone(rock*.38+.25*warp);
  float rough=mist(rock*.37);
  float dust=n(rock*4.7);
  float pores=n(rock*1.9);
  float split=(1.-smoothstep(.002,.034,cell.y))*smoothstep(.27,.64,n(rock*.113));
  float micro=(1.-smoothstep(.007,.15,small.y))*rough;
  float wrinkle=abs(a-4.2-.36*(-33.-y));
  float fold=bump(wrinkle*.88)*bump((y+37.)/8.);
  float crease=bump((y+50.+.096*a+.0018*a*a+.25*warp.x)*1.37)*bump(a/30.);
  float lids=bump((eyeEdge+1.5)/1.15)*bump(o.x/14.);
  float lower=bump((floorY+3.6-o.y)*1.02)*bump(o.x/12.);
  float bag=bump((floorY+6.2-o.y)*.70)*bump(o.x/10.);
  float rim=bump((lip+1.)/1.24);
  float h=.23*rough+.042*pores+.014*dust-.12*split-.038*micro-.18*fold-.12*crease+.57*lids+.45*rim-.3*lower+.24*bag;
  vec3 q=world+vec3(0.,0.,h);
  vec3 N=normalize(cross(dFdy(q),dFdx(q)));
  vec3 V=vec3(0.,0.,1.);
  vec3 K=normalize(vec3(-.64+.18*sin(t*.64),-.80,.32));
  vec3 R=normalize(vec3(.96,-.64,-.49));
  vec3 B=normalize(vec3(-.91,-.24,-.5));
  float lambert=sat(dot(N,K)*.72+.28);
  float spec=pow(sat(dot(N,normalize(K+V))),17.);
  float glint=pow(sat(dot(N,normalize(K+V))),64.);
  float fresnel=pow(1.-sat(N.z),3.);
  float occlusion=sat(.14+1.27*baked)*(1.-.48*socket);
  float skin=sat(.61+rough*.52+.16*pores-.16*cell.x-.61*split-.28*micro-.24*fold-.22*crease);
  vec3 red=vec3(.79,.023,.015)*(.31+.78*skin);
  vec3 c=red*(.24+lambert*.77)*occlusion;
  c+=vec3(.71,.27,.155)*(.43*spec+.23*glint)*skin*occlusion;
  c+=vec3(.27,.027,.045)*sat(-dot(N,K))*.20*skin;
  float backlight=mix(.18,1.35,smoothstep(23.,57.,a+max(-y-40.,0.)));
  c+=vec3(.21,.28,.91)*(pow(sat(dot(N,R)),1.65)+.37*fresnel)*skin*backlight;
  c+=vec3(.22,.55,1.)*pow(sat(dot(N,B)),1.52)*skin*backlight;
  c+=vec3(.91,.12,.026)*pow(sat(dot(N,normalize(vec3(.73,-.52,.4)))),5.)*.32*skin;
  c+=vec3(.93,.042,.009)*split*pow(sat(1.35*n(rock*.12+3.)-.31),4.)*(.42+.58*light);
  float nostril=bell(vec2((a-7.8)/3.,(y+5.6-.24*(a-8.))/1.47));
  c*=1.-.97*nostril;
  c*=1.-.42*bell(vec2(a/12.,(y+1.)/4.5));

  // Eyes act as two light sources, with a bright core, molten outer
  // surface, and reflected light on the lower lid and cheek.
  float e=smoothstep(.0,.23,lid);
  float halo=bell(o/vec2(16.,10.))*lid;
  c*=1.-.66*socket-.12*lower;
  c+=vec3(.98,.091,.004)*halo*(.47+.76*lids)*light;
  c+=vec3(.49,.053,.004)*lid*bell(o/vec2(25.,17.))*sat(-N.y+.08+.32*abs(N.x));
  c*=1.-.25*lower;
  vec3 eye=vec3(1.,.032,.006)+vec3(1.,1.12,.43)*pow(iris,1.36)*light;
  eye+=vec3(.22,.23,.12)*smoothstep(.19,.73,iris)*mist(o*.75+vec2(0.,t*1.9));
  c=mix(c,eye,smoothstep(-.19,.19,eyeEdge)*e);
  c+=vec3(1.,.44,.018)*iris*lid*.44;
  c+=vec3(.64,.155,.02)*lid*light*bell(o/vec2(43.,.39))*.26;

  // The inner light follows the installed mouth shapes. Close the lips
  // over the teeth between words, leaving a thin dark seam.
  float heat=sat(grin*2.9);
  float glow=bump((y-mix(top,bottom,.5))/15.)*bump(a/34.)*heat;
  c*=1.-.90*bump((lip+.14)/.57)*(1.-smoothstep(width-4.,width+1.,a));
  c+=vec3(1.,.077,.012)*(glow*.32+heat*.32*rim)*light;
  c*=1.-.66*bump((a-width)/4.)*bump((y-line)/3.6);
  if(lip>-.26 && heat>0.){
    vec2 f=vec2(p.x*.16,y*.22+2.*t);
    vec3 fire=vec3(.79,.007,.004)+vec3(.82,.54,.076)*(.38+.55*mist(f))*bump(a/23.)*light;
    fire=teeth(fire,vec2(p.x,y-line+4.5+mouth.w*.04),1.,heat);
    fire=teeth(fire,vec2(p.x,y-line-.67*jaw-7.-grin),-1.,heat);
    fire*=.36+.64*smoothstep(-.25,3.4,lip);
    fire+=vec3(.32,.035,.012)*bump(a/24.)*heat*light;
    c=mix(c,fire,smoothstep(-.26,.22,lip)*sat(grin*22.));
    c+=vec3(.88,.088,.009)*sat(grin*2.)*bump(lip*2.4)*.36;
  }

  // Reproject each of the original apparitions onto the sculpt. Only
  // the portion that crosses the moving plasma surface is visible.
  float reveal=1.;
  if(face<1.){
    float k=floor(layer);
    reveal=mix(texture(art,vec3(surface,k)).r,texture(art,vec3(surface,k+1.)).r,fract(layer));
    reveal+=.3*(rough-.5)+.12*(n(uv*.4+vec2(0.,t*2.))-.5);
    reveal=mix(reveal,1.,smoothstep(.75,1.,face));
    c+=vec3(.24,.54,1.)*bump((reveal-.43)*6.);
  }
  float ghost=.21*emerge*(1.-face)*(.64+.36*mist(uv*.08+vec2(t*.23,0.)));
  float alpha=max(ghost,smoothstep(.20,.58,reveal)*smoothstep(0.,.62,emerge));
  c*=.86+.14*face;
  #ifdef GATE
  // The same light falls across the brow and the body as the Guardian
  // pushes through the plane of the Gate.
  c=mix(vec3(.019,.017,.054),c,smoothstep(.0,.46,clearance));
  c+=vec3(.086,.121,.39)*exp(-14.*abs(clearance));
  #endif
  color=vec4(c,alpha);
}`

// Use the same moving surface and materials when the Guardian leans
// through the Gate. Only the camera and projection differ.
export const guardianShaders = {common, geometry, material}

export function guardianIndices() {
  const indices = new Uint32Array(320*420*6)
  for (let y = 0, k = 0; y < 420; ++y) for (let x = 0; x < 320; ++x) {
    const i = y*321+x
    indices.set([i,i+321,i+1,i+1,i+321,i+322],k)
    k+=6
  }
  return indices
}

export function guardianGrain() {
  let seed = 59137
  const noise = new Uint8Array(256*256*4)
  for (let i = 0; i < noise.length; ++i) {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0
    noise[i] = seed >>> 24
  }
  return noise
}

export function createRenderer(canvas, portrait) {
  const gl = canvas.getContext('webgl2', {alpha:false, antialias:true, depth:true})
  if (!gl) throw new Error('WebGL 2 is required for the introduction')
  const cleanup = []
  function dispose() {
    gl.useProgram(null)
    for (const free of cleanup.splice(0)) free()
  }
  function compile(type, text) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, '#version 300 es\n' + common + text)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader)
      gl.deleteShader(shader)
      throw new Error(log)
    }
    return shader
  }
  function program(vertex, fragment) {
    const handle = gl.createProgram()
    cleanup.push(() => gl.deleteProgram(handle))
    for (const [type,text] of [[gl.VERTEX_SHADER, vertex],[gl.FRAGMENT_SHADER, fragment]]) {
      const shader = compile(type,text)
      gl.attachShader(handle, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(handle)
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(handle))
    gl.useProgram(handle)
    const loc = name => gl.getUniformLocation(handle,name)
    gl.uniform1i(loc('grain'),0)
    gl.uniform1i(loc('profile'),1)
    gl.uniform1i(loc('art'),2)
    const fields = ['zoom','emerge','layer','face','off','emphasis'].map(key => [key,loc(key)])
    const time = loc('t'), snow = loc('snow'), eyes = loc('eyes'), mouth = loc('mouth')
    return (t, pose) => {
      gl.useProgram(handle)
      gl.uniform1f(time,t)
      gl.uniform1i(snow,pose.snow)
      gl.uniform3fv(eyes,pose.eyes)
      gl.uniform4fv(mouth,pose.mouth)
      for (const [key,location] of fields) gl.uniform1f(location,pose[key])
    }
  }
  function texture(unit, target, wrap) {
    const tex = gl.createTexture()
    cleanup.push(() => gl.deleteTexture(tex))
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(target,tex)
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap)
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrap)
  }

  try {
    const background = program('out vec2 uv;\n'+screen,sky)
    const head = program(geometry,material)
    const {width,height,layers,profile} = portrait
    const noise = guardianGrain()
    texture(0,gl.TEXTURE_2D,gl.REPEAT)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,noise)
    texture(1,gl.TEXTURE_2D,gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,profile.length,1,0,gl.RED,gl.UNSIGNED_BYTE,profile)
    const atlas = gl.TEXTURE_2D_ARRAY
    texture(2,atlas,gl.CLAMP_TO_EDGE)
    gl.texStorage3D(atlas,1,gl.R8,width,height,layers.length)
    layers.forEach((pixels,i) => gl.texSubImage3D(atlas,0,0,0,i,width,height,1,gl.RED,gl.UNSIGNED_BYTE,pixels))

    const indices = guardianIndices()
    const index = gl.createBuffer()
    cleanup.push(() => gl.deleteBuffer(index))
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
    return {dispose, draw(t,pose) {
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.disable(gl.DEPTH_TEST)
      gl.disable(gl.BLEND)
      background(t,pose)
      gl.drawArrays(gl.TRIANGLES,0,3)
      if (pose.emerge > .001) {
        gl.enable(gl.DEPTH_TEST)
        gl.enable(gl.BLEND)
        head(t,pose)
        gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0)
      }
    }}
  } catch (err) {
    dispose()
    throw err
  }
}
