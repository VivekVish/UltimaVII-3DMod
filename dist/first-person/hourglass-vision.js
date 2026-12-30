import * as T from 'three';
import {createTimeLord} from './arch-timelord.js';

// 0269 also speaks when the Avatar is far from the shrine. Only show the
// image in response to the original speaker and never move a world actor.
export function remoteCounsel(shot,dialogue,atShrine){
  return shot===284&&dialogue.freed&&!dialogue.lookAround&&!atShrine;
}

// The dial echoes the divisions on the lid of the enchanted hourglass.
// Draw the live rig into its own depth buffer so that the image can appear
// even when the summoner is looking directly at a wall or a companion.
function projection(compact){
  const room=new T.Scene(),lens=new T.PerspectiveCamera(37,1,.1,6);
  const lord=createTimeLord({x:0,y:0,z:0},{x:0,y:3});
  room.add(lord,new T.HemisphereLight(0xbcdcff,0x645676,1.35));
  const light=(color,power,x,y,z)=>{
    const source=new T.DirectionalLight(color,power);
    source.position.set(x,y,z);
    room.add(source);
  };
  light(0xffe1b5,2.15,-1,.4,1.7);
  light(0x6be3ff,4.8,1,1,-1);
  const size=compact?384:768;
  const portrait=new T.WebGLRenderTarget(size,size,{samples:compact?0:2});
  const overlay=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,2);
  camera.position.z=1;
  const uniforms={portrait:{value:portrait.texture},age:{value:0},size:{value:new T.Vector2()}};
  const veil=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:false,
    vertexShader:`
      uniform vec2 size;
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=vec4(position.xy*size+vec2(0.,.327),0.,1.);
      }
    `,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D portrait;
      uniform float age;
      float band(float d,float w){return 1.-smoothstep(w,w+.004,abs(d));}
      float hash(vec2 p){return fract(sin(dot(p,vec2(23.2,78.3)))*4321.94);}
      void main(){
        vec2 p=coord*2.-1.;
        float r=length(p),a=atan(p.y,p.x);
        float t=age*.18;
        float pulse=sin(5.*a+2.*t)+.45*sin(9.*a-t)+.25*sin(15.*a+5.*t);
        float fog=exp(-9.*abs(r-.693+.024*pulse));
        vec4 actor=texture2D(portrait,coord);
        vec3 glass=vec3(.009,.024,.083)+vec3(.026,.16,.39)*fog;
        // The mask softens the lower edge of the mantle while keeping
        // the hood and hands solid enough to read the gestures.
        float solid=actor.a*smoothstep(-.71,-.26,p.y)*(1.-smoothstep(.71,.835,r));
        vec3 colour=mix(glass,actor.rgb*vec3(.77,.95,1.12)+glass*.25,solid);
        float dial=band(r-.79,.002)+.45*band(r-.851,.001);
        float tick=abs(fract(a*3.819719+.5)-.5);
        float star=abs(fract(a*1.909859+.5)-.5);
        dial+=band(r-.82,.014)*(1.-smoothstep(.008,.024,tick));
        dial+=band(abs(r-.818)+star*.42-.047,.003)*step(star,.12);
        float flare=pow(max(0.,cos(3.*a+t*2.)),24.);
        colour+=vec3(1.,.673,.266)*dial*(.46+.36*flare);
        colour+=vec3(.2,.65,1.)*exp(-abs(r-.745-.009*pulse)*68.)*(.24+flare*.38);
        vec2 dust=vec2(a*13.,r*19.-age*.61);
        float seed=hash(floor(dust));
        float mote=exp(-length(fract(dust)-.5)*19.)*step(.69,seed);
        colour+=vec3(.68,.87,1.)*mote*(1.+sin(seed*49.+age*2.))*smoothstep(.5,.74,r);
        float fade=1.-smoothstep(.72,.986,r);
        float reveal=smoothstep(0.,.31,age);
        float alpha=max(max(dial*.87,fade*.89),solid);
        gl_FragColor=vec4(colour,clamp(alpha,0.,1.)*reveal);
        #include <colorspace_fragment>
      }
    `});
  const plane=new T.PlaneGeometry(2,2);
  overlay.add(new T.Mesh(plane,veil));
  const clearColor=new T.Color();
  return {
    get ready(){return lord.userData.castReady;},
    draw(renderer,aspect,age,speaking,delivery){
      lens.position.set(.054*Math.sin(age*.52),1.74+.017*Math.sin(age*.68),2.22);
      lens.lookAt(0,1.72,0);
      lord.userData.animate(age,lens.position,speaking,delivery);
      if(lord.userData.castId&&!lord.userData.castFit?.fitted)return;
      uniforms.age.value=age;
      const size=Math.min(.742,aspect*.97);
      uniforms.size.value.set(size/aspect,size);
      const target=renderer.getRenderTarget(),clear=renderer.autoClear,alpha=renderer.getClearAlpha();
      renderer.getClearColor(clearColor);
      try{
        renderer.setRenderTarget(portrait);
        renderer.setClearColor(0,0);
        renderer.autoClear=true;
        renderer.render(room,lens);
        renderer.setRenderTarget(target);
        renderer.autoClear=false;
        renderer.render(overlay,camera);
      }finally{
        renderer.autoClear=clear;
        renderer.setRenderTarget(target);
        renderer.setClearColor(clearColor,alpha);
      }
    },
    dispose(){
      lord.userData.dispose?.();
      portrait.dispose();plane.dispose();veil.dispose();
    }
  };
}

export function hourglassVision(renderer,compact){
  let image,started;
  function clear(){
    image?.dispose();
    image=undefined;
  }
  function update(enabled,aspect,time,speaking,delivery){
    if(!enabled){
      if(image)clear();
      return;
    }
    if(!image){
      image=projection(compact);
      started=time;
    }
    image.draw(renderer,aspect,time-started,speaking,delivery);
  }
  return {update,clear,get ready(){return image?.ready;}};
}
