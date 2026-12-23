import * as T from './lib/three.module.min.js';
import {construction} from './arch-geometry.js';
import {path} from './arch-cube-walkways.js';
import {cubeSpan} from './cube-spans.js';
import {insideCube} from './cube.js';

// The masonry is built asynchronously. Keep the script-controlled spans
// in a small separate batch so the visible floor always matches collision.
export function cubeCrossings(scene,addGeometry){
  const deck=new T.Group(),pulses=[];
  deck.name='Cube · moving bridges';
  let signature='';
  function clear(){
    for(const part of deck.children)part.geometry.dispose();
    deck.clear();
    deck.removeFromParent();
    signature='';
  }
  function remove(i){
    const [light]=pulses.splice(i,1);
    light.removeFromParent();
    light.geometry.dispose();
    light.material.dispose();
  }
  function reset(){
    clear();
    while(pulses.length)remove(0);
  }
  function highlight(change,time){
    const {x,y,vertical,kind}=change;
    // A ripple runs out along the inlay. When the floor vanishes only
    // the two broken lines of light remain, falling below foot level.
    const opening=kind==='open';
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
      uniforms:{age:{value:0},opening:{value:opening}},
      vertexShader:`
        varying vec2 v;
        void main(){
          v=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 v;
        uniform float age;
        uniform bool opening;
        void main(){
          float rail=abs(abs(v.y)-.44);
          float wave=1.-smoothstep(.015,.44,abs(abs(v.x)-age*3.4));
          float line=exp(-rail*14.)+.22*exp(-rail*3.);
          float fade=1.-smoothstep(.18,1.,age);
          float light=opening ? line*(.48+wave)+.34*wave :
            line*step(.3,fract((v.x+.14)*3.))*1.25;
          float edge=(1.-smoothstep(.48,.75,abs(v.y)))*(1.-smoothstep(1.85,2.,abs(v.x)));
          gl_FragColor=vec4(vec3(.29,.79,1.),light*fade*edge);
        }`
    });
    const light=new T.Mesh(new T.PlaneGeometry(4,1.5),material);
    light.name='Cube · '+kind;
    light.userData.start=time;
    light.rotation.set(-Math.PI/2,vertical?-Math.PI/2:0,0,'YXZ');
    light.position.set(x,.53,y);
    pulses.push(light);
    scene.add(light);
  }
  function survey(state,changes,time){
    if(!insideCube(state)||state.vision){
      if(signature||pulses.length)reset();
      return false;
    }
    const spans=state.objects.filter(cubeSpan);
    const next=spans.map(o=>(o.y*4096+o.x)*2+(o.d===4)).sort().join(',');
    if(signature!==next){
      clear();
      if(spans.length){
        const b=construction();
        for(const o of spans){
          b.origin(o.x-(o.w-1)/2,0,o.y-(o.d-1)/2,o.d===4?-Math.PI/2:0);
          path(b,o);
        }
        addGeometry(deck,b.finish());
        scene.add(deck);
        signature=next;
      }
    }
    if(changes)for(const change of changes){
      for(let i=pulses.length-1;i>=0;i--){
        const p=pulses[i].position;
        if(p.x===change.x&&p.z===change.y)remove(i);
      }
      highlight(change,time);
    }
    return true;
  }
  function animate(time,reduced){
    for(let i=pulses.length-1;i>=0;i--){
      const light=pulses[i],u=light.material.uniforms;
      const age=(time-light.userData.start)/(u.opening.value?1.6:.85);
      if(reduced||age>=1){remove(i);continue;}
      u.age.value=age;
      if(!u.opening.value)light.position.y=.48-2.4*age*age;
    }
  }
  return {survey,animate,reset};
}
