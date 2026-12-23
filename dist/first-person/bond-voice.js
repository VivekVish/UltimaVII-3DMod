import * as T from 'three';
import {gauntlet,heldItem} from './arms-art.js';
import {etherMaterial} from './ether-gem.js';

// 06F6 still shows the jewel portrait for the three binding directions.
// Wait for the script. Refusing the bond or being short of a component
// should leave the gem alone in the hand.
function direction(line){
  if(/^As the gem touches the crosspiece/i.test(line))return 'join';
  if(/^Slowly, the sword settles/i.test(line))return 'settle';
  if(/^There is a flash of what can only/i.test(line))return 'fall';
}
export const bondPortrait=(shot,dialogue)=>!dialogue.lookAround&&
  (shot===292||shot===291&&!!direction(dialogue.line));

// A soft pool of light around the crystal follows the speaker's voice.
// This is a lens effect on the close shot alone.
function glimmer(){
  return new T.Mesh(new T.PlaneGeometry(.22,.22),new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,
    uniforms:{strength:{value:0}},
    vertexShader:`
      varying vec2 q;
      void main(){
        q=uv*2.-1.;
        vec4 origin=modelViewMatrix*vec4(0.,0.,0.,1.);
        origin.xy+=position.xy;
        gl_Position=projectionMatrix*origin;
      }`,
    fragmentShader:`
      varying vec2 q;
      uniform float strength;
      void main(){
        float d=length(q);
        float pool=pow(max(0.,1.-d),3.);
        float ray=exp(-128.*abs(q.y+.13*q.x))*(1.-smoothstep(0.,.95,d));
        gl_FragColor=vec4(.21,.61,1.,strength*(pool+.24*ray));
      }`
  }));
}

export function createBondVoice(renderer){
  let scene,lens,pivot,hand,item,light,gem,halo,still,joined,last,voice=0;
  let armed=1,event,since;
  const socket=new T.Vector3(),cut=new T.Quaternion(),entry=new T.Quaternion(),inverse=new T.Quaternion();
  const rise=new T.Vector3(),home=new T.Vector3();
  function create(){
    scene=new T.Scene();
    lens=new T.PerspectiveCamera(44,1,.014,3);
    pivot=new T.Group();
    item=heldItem(707,false,false,true);
    gem=item.getObjectByName('Bound Ether Gem');
    socket.copy(gem.position);cut.copy(gem.quaternion);
    item.position.y=-gem.position.y;
    home.copy(item.position);
    hand=gauntlet(true);
    hand.name='Arcadion portrait glove';
    hand.position.copy(item.position);
    light=new T.PointLight(0x4dbfff,.013,.34,2);
    light.position.set(.004,0,.064);
    halo=glimmer();
    halo.position.z=gem.position.z;
    pivot.add(item,hand,light,halo);
    const sky=new T.DirectionalLight(0xe2f3ff,2.35);
    sky.position.set(-.4,.5,1);
    const rim=new T.DirectionalLight(0xffbc76,3.6);
    rim.position.set(.56,.5,-.75);
    scene.add(pivot,sky,rim,new T.HemisphereLight(0xb2c9ff,0xe39965,1.34));
  }
  function draw(active,state,aspect,time,speech,reduce,dialogue){
    // By the time the first direction is displayed the script has
    // removed both components. Remember the wrist from the preceding line.
    if(state?.outfit?.[3]===668)armed=1;
    else if(state?.outfit?.[8]===668)armed=-1;
    if(!active){event=joined=last=undefined;voice=0;return;}
    if(!scene)create();
    if(reduce&&!still)still=etherMaterial(true).clone();
    gem.material=reduce?still:etherMaterial(true);
    const cue=dialogue?.face===291?direction(dialogue.line):undefined;
    if(cue!==event){event=cue;since=time;}
    joined??=time;
    const age=time-joined,t=reduce?0:age;
    const progress=reduce?2:time-(since??time);
    const smooth=T.MathUtils.smoothstep;
    const enter=reduce?0:1-smooth(age,0,.38);
    const free=cue==='join'?1-smooth(progress,.08,.84):0;
    const burst=cue==='join'?smooth(progress,.52,.84)*(1-smooth(progress,.85,1.44)):0;
    const drop=cue==='fall'?smooth(progress,.13,.53):0;
    const right=state.outfit?.[8]===707,side=cue?armed:right?-1:1;
    const worn=!!cue||right||state.outfit?.[3]===707;
    hand.visible=worn;
    hand.morphTargetInfluences[0]=drop;
    hand.scale.x=side;
    const wide=smooth(aspect,.68,1.6);
    hand.rotation.set(.28,(-.72-.34*wide)*side,-.15*side);
    const tilt=.29+.84*wide;
    pivot.position.set(side*wide*.074,.032+.003*Math.sin(t*2)-.28*enter,-.638);
    pivot.rotation.set(-.976+.41*wide+.022*Math.sin(t*1.2)-.28*enter,side*(-.19+.075*Math.sin(.97*t)),
      side*(tilt+.016*Math.sin(t*1.48)+burst*.017*Math.sin(t*29)),'ZXY');
    // Move the cut itself from the previous portrait to the socket in
    // the rotating object's coordinates. A fast click settles it at once.
    gem.position.copy(socket);gem.quaternion.copy(cut);
    inverse.copy(pivot.quaternion).invert();
    if(free){
      rise.set(0,.054+.038*Math.sin(free*Math.PI),-.37).sub(pivot.position).applyQuaternion(inverse).sub(home);
      gem.position.lerp(rise,free);
      entry.setFromAxisAngle(rise.set(1,0,0),1.13).premultiply(inverse);
      gem.quaternion.slerp(entry,free);
    }
    item.position.copy(home).add(rise.set(0,-.73*drop*drop,0).applyQuaternion(inverse));
    item.rotation.z=side*drop*.54;
    // On the full-pack branch let the dark artifact fall out of shot.
    item.visible=halo.visible=drop<1;
    halo.position.copy(gem.position).applyQuaternion(item.quaternion).add(item.position);
    light.position.copy(halo.position);
    light.position.z+=.04;
    if(burst)light.position.y+=.78*smooth(progress,.81,1.43);
    voice=reduce?0:T.MathUtils.damp(voice,speech||0,15,Math.max(0,time-(last??time)));
    last=time;
    light.intensity=.014+.004*Math.sin(t*2.76)+.035*voice+.124*burst;
    halo.material.uniforms.strength.value=.29+.075*Math.sin(t*2.76)+.23*voice+.61*burst;
    lens.aspect=aspect;
    // The tip swings through the top corners on almost-square screens.
    lens.fov=Math.min(78,(51-7*wide)/Math.min(1,aspect));
    lens.updateProjectionMatrix();
    const clear=renderer.autoClear;
    try{
      renderer.autoClear=false;
      renderer.clearDepth();
      renderer.render(scene,lens);
    }finally{renderer.autoClear=clear;}
  }
  function clear(){
    for(const mesh of [hand,item,halo]){
      mesh?.geometry.dispose();mesh?.material.dispose();
    }
    // The inset gem uses the same immutable cut and shader as the mirror.
    still?.dispose();
    scene=lens=pivot=hand=item=light=gem=halo=still=joined=last=undefined;
    event=undefined;armed=1;voice=0;
  }
  return {draw,clear};
}
