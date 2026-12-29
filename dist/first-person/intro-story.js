import * as T from 'three'
import {buildCredit,buildLogo} from './intro-titles.js'
import {buildForest} from './intro-forest.js'
import {buildDesk} from './intro-desk.js'
import {buildClearing} from './intro-clearing.js'

// Match the installed 320 x 200 composition at z=0. The butterfly passes
// in front of the raised title, with the trunks and meadow behind it.
function titleCamera(){
  const camera=new T.PerspectiveCamera(2*Math.atan(.25)*180/Math.PI,1.6,.2,3000)
  camera.position.set(160,100,400)
  return camera
}

// Keep fades and the original narrative lettering independent of camera
// position, light sources, atmospheric fog and the dialogue subtitle option.
function overlay(art){
  const uniforms={words:{value:art.lettering()},fade:{value:0},lettering:{value:0}}
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 screen;
      void main(){screen=position.xy;gl_Position=vec4(screen,0.,1.);}`,
    fragmentShader:`
      varying vec2 screen;
      uniform sampler2D words;
      uniform float fade,lettering;
      vec4 glyph(vec2 q){
        vec2 p=clamp(q,vec2(.5),vec2(319.5,49.5));
        return texture2D(words,(p+vec2(0.,50.*(lettering-21.)))/vec2(320.,400.));
      }
      void main(){
        float vignette=smoothstep(.24,2.,dot(screen,screen));
        float light=(1.-.26*vignette)*fade;
        vec3 ink=vec3(0.);
        if(lettering>0.){
          vec2 q=(screen*vec2(160.,-100.))/.92+vec2(160.,100.);
          q.y-=(lettering==23.||lettering==24.)?0.:137.;
          if(q.x>=0.&&q.x<320.&&q.y>=0.&&q.y<50.){
            vec4 stroke=glyph(q);
            float mask=smoothstep(.24,.73,stroke.g);
            float shadow=glyph(q-vec2(.2,.8)).a;
            float halo=glyph(q+vec2(.45,0.)).a;
            light*=(1.-.83*max(halo,max(shadow,stroke.a)))*(1.-mask);
            ink=mask*fade*mix(vec3(.5,1.,.99),vec3(.11,.89,.96),smoothstep(0.,48.,q.y));
          }
        }
        float alpha=1.-light;
        gl_FragColor=vec4(ink/max(.0001,alpha),alpha);
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material)
  mesh.frustumCulled=false
  return mesh
}

export function buildShots(art){
  const shots={}
  function shot(name,build){
    const scene=new T.Scene()
    shots[name]={scene,...build(scene,art)}
  }
  shot('presents',scene=>{
    buildCredit(scene,art)
    return {camera:titleCamera()}
  })
  shot('forest',scene=>{
    const forest=buildForest(scene,art,titleCamera())
    buildLogo(scene,art)
    return forest
  })
  shot('desk',buildDesk)
  shot('gate',buildClearing)
  return shots
}

export function createStory(canvas,art){
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,depth:true})
  const screen=new T.Scene(),fixed=new T.Camera()
  const scenes=[screen]
  function dispose(){
    const resources=new Set()
    for(const scene of scenes)scene.traverse(o=>{
      if(o.isInstancedMesh)resources.add(o)
      if(o.geometry)resources.add(o.geometry)
      if(o.material)for(const m of [o.material].flat()){
        resources.add(m)
        for(const v of Object.values(m))if(v?.isTexture)resources.add(v)
        for(const u of Object.values(m.uniforms||{}))if(u.value?.isTexture)resources.add(u.value)
      }
    })
    for(const r of resources)r.dispose()
    art.dispose()
    renderer.dispose()
  }
  try{
    renderer.autoClear=false
    renderer.setClearColor(0x000000)
    renderer.debug.onShaderError=(gl,program,vs,fs)=>{
      throw new Error('Introduction shader: '+gl.getProgramInfoLog(program)+
        gl.getShaderInfoLog(vs)+gl.getShaderInfoLog(fs))
    }
    const mask=overlay(art)
    screen.add(mask)
    const shots=buildShots(art)
    for(const {scene,camera} of Object.values(shots)){
      scenes.push(scene)
      renderer.compile(scene,camera)
    }
    return {
      renderer,
      reset(){renderer.resetState()},
      draw(t,pose){
        renderer.clear()
        if(pose.fade>0&&pose.opening!==null){
          const {scene,camera,update}=shots[pose.chapter]
          update?.(t,pose)
          renderer.render(scene,camera)
        }
        const {fade,lettering}=mask.material.uniforms
        fade.value=pose.fade
        lettering.value=pose.caption
        renderer.render(screen,fixed)
      },
      dispose
    }
  }catch(error){
    dispose()
    throw error
  }
}
