import * as T from 'three';
import {gauntlet} from './arms-art.js';
import {offeredGem,etherMaterial} from './ether-gem.js';

// 06F6 uses three portraits. The daemon speaks from the glass, then
// from the little blue stone and finally from the bonded sword. Only the
// middle form should lift the gem into view.
export function gemPortrait(shot,dialogue){
  return shot===291&&!dialogue.lookAround;
}

export function createGemVoice(renderer){
  let scene,lens,hand,gem,light,joined,still,voice=0,last;
  function create(){
    scene=new T.Scene();
    lens=new T.PerspectiveCamera(43,1,.012,2);
    hand=gauntlet(true);
    hand.morphTargetInfluences[0]=.6;
    gem=offeredGem();
    gem.material=etherMaterial(true);
    gem.scale.setScalar(.048);
    light=new T.PointLight(0x64caff,.032,.38,2);
    const edge=new T.DirectionalLight(0xffcd99,1.62);
    edge.position.set(-.4,.6,-1);
    scene.add(hand,gem,light,edge,new T.HemisphereLight(0xd5e9fe,0x8f6147,1.14));
  }
  function draw(active,state,aspect,time,speech,reduce){
    if(!active){joined=last=undefined;voice=0;return;}
    if(!scene)create();
    // Avoid changing the pulsing material shared by inventory and the
    // room. A cloned shader has no animation callback.
    if(reduce&&!still)still=etherMaterial(true).clone();
    gem.material=reduce?still:etherMaterial(true);
    joined??=time;
    const age=time-joined,t=reduce?0:age;
    const enter=reduce?0:1-T.MathUtils.smoothstep(age,0,.32);
    const side=state.outfit?.[8]===760&&state.outfitFrames?.[8]===13?1:-1;
    // Pivot the existing first-person glove into an open palm. Keep the
    // sleeve below the question and the stone above the reply area.
    const y=.003*Math.sin(2*t)-.2*enter;
    hand.scale.x=side;
    hand.position.set(side*.008,y-.043,-.36);
    hand.rotation.set(.18,side*1.2,side*(-1.29+.019*Math.sin(t*1.7)),'YXZ');
    gem.position.set(0,y+.048+.005*Math.sin(t*3.1),-.348);
    gem.rotation.set(1.13+.092*Math.sin(t),t*.28,-.18,'ZXY');
    light.position.copy(gem.position);
    light.position.z+=.018;
    voice=reduce?0:T.MathUtils.damp(voice,speech||0,16,Math.max(0,time-(last??time)));
    last=time;
    light.intensity=.025+.013*Math.sin(t*2.76)+voice*.052;
    lens.aspect=aspect;
    lens.fov=T.MathUtils.clamp(43/Math.min(1,aspect),43,66);
    lens.updateProjectionMatrix();
    const clear=renderer.autoClear;
    try{
      renderer.autoClear=false;
      renderer.clearDepth();
      renderer.render(scene,lens);
    }finally{renderer.autoClear=clear;}
  }
  function clear(){
    // The jewel shares immutable geometry and material with the room
    // and turntable. Only the glove is owned by this shot.
    hand?.geometry.dispose();hand?.material.dispose();
    still?.dispose();
    scene=lens=hand=light=gem=joined=last=still=undefined;
    voice=0;
  }
  return {draw,clear};
}
