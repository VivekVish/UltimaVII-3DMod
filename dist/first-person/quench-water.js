import * as T from './lib/three.module.min.js';

// Reflect only the workpiece and the tool moving it. A low resolution
// colour pass is sufficient under ripples, even at native resolution.
export function quenchWater(hat,world){
  const mirror=new T.WebGLRenderTarget(512,320);
  const reflection=new T.Scene(),image=hat.clone();
  reflection.background=new T.Color(0);
  reflection.environment=world.environment;
  reflection.environmentIntensity=.32;
  const rim=new T.DirectionalLight(0xb5dbff,3.5);
  rim.position.set(-1,1,2);
  reflection.add(image,rim,new T.HemisphereLight(0xd2e7ff,0xffdcc1,1.5));
  image.scale.y=-1;
  const clock={value:0};
  const material=new T.ShaderMaterial({
    uniforms:{clock,reflection:{value:mirror.texture}},
    vertexShader:`
      varying vec3 surface;
      varying vec3 screen;
      void main(){
        surface=position;
        vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
        screen=p.xyw;
        gl_Position=p;
      }`,
    fragmentShader:`
      varying vec3 surface;
      varying vec3 screen;
      uniform sampler2D reflection;
      uniform float clock;
      float pulse(float r,float t){
        float d=r-.49*t;
        return smoothstep(0.,.18,t)*exp(-13.*abs(d)-.84*t)*sin(d*67.);
      }
      float water(vec2 p){
        float r=length(p);
        float waves=pulse(r,clock-.26)+.7*pulse(r,clock-.66)+pulse(r,clock-1.18)+.43*pulse(r,clock-1.77);
        return .005*waves+.0015*sin(19.*p.x-10.*p.y+clock*2.8)
          +.0011*sin(27.*p.y+7.*p.x+clock*1.6)+.00031*sin(55.*p.x+cos(89.*p.y+clock*2.2));
      }
      void main(){
        vec2 p=surface.xz;
        float h=water(p);
        vec2 slope=vec2(water(p+vec2(.004,0.))-h,water(p+vec2(0.,.004))-h)*190.;
        vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
        vec3 reflected=reflect(normalize(surface-cameraPosition),n);
        vec2 uv=screen.xy/screen.z*.5+.5+slope*.24;
        float shade=smoothstep(0.,.28,.68-abs(p.y))*smoothstep(0.,.5,1.71-abs(p.x));
        vec3 cool=vec3(.015,.046,.054)+vec3(.084,.14,.184)*smoothstep(.33,.88,reflected.y);
        float window=pow(max(0.,dot(reflected,normalize(vec3(-.53,.58,-.82)))),59.);
        float glow=pow(max(0.,dot(reflected,normalize(vec3(.38,.69,-.74)))),51.);
        vec3 pigment=cool+vec3(.58,.8,1.)*window+vec3(1.,.41,.14)*glow;
        vec3 ghost=texture2D(reflection,uv).rgb;
        pigment=mix(pigment,ghost*.82+.012,.77*smoothstep(.008,.063,length(ghost)));
        pigment*=.32+.68*shade;
        gl_FragColor=vec4(pigment,.85);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent:true,depthWrite:false
  });
  function update(renderer,camera,t){
    clock.value=t;
    image.position.set(hat.position.x,1.64-hat.position.y,hat.position.z);
    const q=hat.quaternion;
    image.quaternion.set(-q.x,q.y,-q.z,q.w);
    image.visible=hat.position.y>.875;
    const prev=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(mirror);
      renderer.render(reflection,camera);
    }finally{renderer.setRenderTarget(prev);}
  }
  return {material,update};
}
