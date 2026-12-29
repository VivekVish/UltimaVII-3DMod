import * as T from 'three'
import {createPortrait} from './guardian-head.js'
import {guardianGrain,grainNoise} from './guardian-expression.js'

const common = `precision highp float;
uniform float t, emerge, face, layer, off;
uniform bool snow;
uniform sampler2D grain;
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

// Share the story renderer and let it own GL state, including after seeking
// back from the monitor. The sky still uses the game's original plasma pass.
export function createApparition(renderer,portrait,data) {
  const scene=new T.Scene(),camera=new T.Camera()
  const grain=new T.DataTexture(guardianGrain(),256,256)
  grain.magFilter=grain.minFilter=T.LinearFilter
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.needsUpdate=true
  const {width,height,layers}=portrait
  const pixels=new Uint8Array(width*height*layers.length)
  layers.forEach((a,i)=>pixels.set(a,width*height*i))
  const art=new T.DataArrayTexture(pixels,width,height,layers.length)
  art.format=T.RedFormat
  art.magFilter=art.minFilter=T.LinearFilter
  art.needsUpdate=true
  const uniforms={grain:{value:grain},t:{value:0},snow:{value:false},
    layer:{value:0},face:{value:0},off:{value:-1},emerge:{value:0}}
  const material=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms,depthTest:false,depthWrite:false,
    vertexShader:'precision highp float; out vec2 uv;\n'+screen,fragmentShader:common+sky})
  const tri=new T.BufferGeometry()
  tri.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3))
  const skyMesh=new T.Mesh(tri,material)
  skyMesh.frustumCulled=false
  scene.add(skyMesh)
  const perform=createPortrait(scene,data,art)
  return {
    draw(t,pose){
      for(const key of ['layer','face','off','emerge','snow'])uniforms[key].value=pose[key]
      uniforms.t.value=t
      perform(t,pose)
      renderer.clear()
      renderer.render(scene,camera)
    },
    dispose(){
      // The depth pass and the portrait share their geometry and textures.
      const resources=new Set()
      for(const mesh of scene.children){
        resources.add(mesh.geometry)
        resources.add(mesh.material)
        for(const u of Object.values(mesh.material.uniforms))if(u.value?.isTexture)resources.add(u.value)
      }
      for(const resource of resources)resource.dispose()
    }
  }
}
