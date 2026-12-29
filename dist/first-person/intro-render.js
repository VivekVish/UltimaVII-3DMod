import {guardianGrain,grainNoise,mineralGrain,enamel,expressionLayout,skinRelief,innerLight} from './guardian-expression.js'
import {storyFragment,setupStory} from './intro-story.js'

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

${grainNoise}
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
  gl_Position=vec4(vec2(pos.x*1.065/1.77778,-pos.y)*zoom/94.,-pos.z/150.,1.);
}`

const material = `
in vec3 world;
in vec3 local;
in vec2 surface;
in float baked;
out vec4 color;

${mineralGrain}

${enamel}

void main(){
  vec2 p=local.xy;
${expressionLayout}

  vec2 uv=(surface*vec2(144.,180.)-vec2(72.5,76.5));
${skinRelief}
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
${innerLight}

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
  color=vec4(c,alpha);
}`

function guardianIndices() {
  const indices = new Uint32Array(320*420*6)
  for (let y = 0, k = 0; y < 420; ++y) for (let x = 0; x < 320; ++x) {
    const i = y*321+x
    indices.set([i,i+321,i+1,i+1,i+321,i+322],k)
    k+=6
  }
  return indices
}

export function createRenderer(canvas, portrait, storyArt) {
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
    return handle
  }
  function portraitProgram(vertex, fragment) {
    const handle = program(vertex, fragment)
    const loc = name => gl.getUniformLocation(handle,name)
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
    const fullScreen = 'out vec2 uv;\n'+screen
    const background = portraitProgram(fullScreen,sky)
    const head = portraitProgram(geometry,material)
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
    texture(3,gl.TEXTURE_2D,gl.CLAMP_TO_EDGE)
    const story = setupStory(gl,program(fullScreen,storyFragment),storyArt)

    const indices = guardianIndices()
    const index = gl.createBuffer()
    cleanup.push(() => gl.deleteBuffer(index))
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
    return {dispose, story(t,pose) {
      gl.disable(gl.DEPTH_TEST)
      gl.disable(gl.BLEND)
      story(t,pose)
      gl.drawArrays(gl.TRIANGLES,0,3)
    }, draw(t,pose) {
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
