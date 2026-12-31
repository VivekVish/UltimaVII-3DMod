import * as T from './lib/three.module.min.js'

// Each of the first four fracture frames now lasts 600 ms. Let the
// fissures widen and brighten between steps, but leave the flash and
// the switch to rubble entirely to the installed mesh.
export function fractureStage(shell,frame) {
  const stage=shell.uniforms.stage
  if(frame<1 || frame>4)return ()=>{stage.value=frame}
  const start=performance.now()
  return ()=>{
    const u=Math.min(1,(performance.now()-start)/600)
    stage.value=frame-(frame===1?.45:1)*(1-u)
  }
}

// Shared materials live as long as the architecture cache. Only the
// geometries belong to a streamed room. There is no animation timer to
// remove when the player leaves or the generator changes shape.
const fieldVertex=`
  varying vec3 p,eye;
  #include <fog_pars_vertex>
  void main(){
    p=position;
    eye=normalize(cameraPosition-(modelMatrix*vec4(position,1.)).xyz);
    vec4 mvPosition=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }`
const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`
export const turbulence=`
  float hash(vec2 p){
    vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  float fogNoise(vec2 p){
    vec2 k=floor(p),f=smoothstep(vec2(0.),vec2(1.),fract(p));
    return mix(mix(hash(k),hash(k+vec2(1,0)),f.x),
               mix(hash(k+vec2(0,1)),hash(k+vec2(1)),f.x),f.y);
  }
  float line(float x,float w){return 1.-smoothstep(w,w+max(fwidth(x),.001),abs(x));}
`
export function field(fragment,options={}) {
  const time={value:0}
  const uniforms=options.fog?T.UniformsUtils.clone(T.UniformsLib.fog):{}
  uniforms.time=time
  const material=new T.ShaderMaterial({
    uniforms,vertexShader:fieldVertex,
    fragmentShader:'uniform float time; varying vec3 p,eye;\n#include <fog_pars_fragment>\n'+fragment+finish,
    ...options
  })
  material.onBeforeRender=()=>{time.value=performance.now()*.001}
  return material
}
