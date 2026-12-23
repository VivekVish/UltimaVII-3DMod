import * as T from './lib/three.module.min.js';
import {construction,batchGeometry} from './arch-geometry.js';

// Result codes come from the completed native action. A failed reach,
// an empty pack and a key used from inventory never spend a pick here.
export function pickOutcome(result,before,after){
  if(!(before>0)||after<0||(result!==1&&result!==6))return;
  const opened=result===1,broken=after<before;
  return {opened,broken,left:after,detail:(broken?'Pick broke · ':'')+
    after+(after===1?' lockpick left':' lockpicks left')};
}

const clamp=x=>Math.max(0,Math.min(1,x));
function ease(x){const a=clamp(x);return a*a*(3-2*a);}
export function lockPose({opened,broken},age,reduced){
  const t=reduced?1.4:Math.max(0,age);
  const tension=ease((t-.055)/.23),pop=ease((t-.29)/.15),release=ease((t-.434)/.26);
  const turn=opened?-(.44*tension+1.13*pop):-.38*tension*(1-pop);
  return {turn,lift:opened?.423*pop:0,swing:opened?-1.88*release:0,
    shake:opened?0:Math.sin(74*t)*.052*pop*(1-release),
    fall:broken?2.3*clamp((t-.31)/.58)**2:0,
    tool:t<.88,withdraw:ease((t-.56)/.32),scale:reduced?1:ease((t+.04)/.16)*(1-ease((t-2.18)/.22))};
}

// A small, non-modal result above the notice. Batch each moving piece
// by material, share the game's context and leave the camera untouched.
export function lockFeedback(renderer){
  let active,studio;
  function build(){
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,10);
    camera.position.z=4;
    const key=new T.DirectionalLight(0xffe2af,3.6),rim=new T.DirectionalLight(0xa0dfff,3.1);
    key.position.set(-2,4,3);rim.position.set(3,2,-1);
    scene.add(new T.HemisphereLight(0xfff0dc,0x9b826f,1.49),key,rim);
    const root=new T.Group();
    scene.add(root);
    const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.26});
    const signal=new T.MeshBasicMaterial({color:0xffd87a});
    const gold=0xeab968,bronze=0x9b5b29,steel=0xb7cbda,iron=0x34353e,dark=0x100e12;
    const half=Math.PI/2;
    function part(parent,draw){
      const group=new T.Group(),b=construction();
      draw(b);
      for(const batch of b.finish())group.add(new T.Mesh(batchGeometry(batch),batch.finish==='lit'?signal:metal));
      parent.add(group);
      return group;
    }
    const shackle=part(root,b=>{
      const arc=new T.TorusGeometry(.407,.104,10,32,Math.PI);
      b.primitive(arc)('metal',steel,.407,.398,0,1,1,1);
      for(const x of [0,.814]){
        b.cylinder('metal',steel,x,x?.157:-.059,0,.208,x?.49:.924,.208);
        for(const y of [.22,.276])b.tower('metal',bronze,x,y,0,.212,.037,.212);
      }
    });
    shackle.position.x=-.407;
    part(root,b=>{
      b.beam('metal',iron,0,-.34,0,1.39,.958,.43);
      for(const y of [.068,-.747]){
        b.beam('metal',bronze,0,y,0,1.423,.159,.499);
        b.block('metal',gold,0,y+.027,.251,1.38,.051,.035);
      }
      for(const side of [-1,1]){
        b.beam('metal',gold,side*.558,-.338,.21,.096,.729,.087);
        for(const y of [-.138,-.56])b.ball('metal',steel,side*.555,y,.263,.104,.104,.07);
      }
      b.tower('metal',bronze,0,-.34,.25,.928,.113,.928,0,half);
      b.cylinder('metal',dark,0,-.34,.315,.831,.035,.831,0,half);
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8;
        b.block(i%4?'metal':'lit',gold,.36*Math.cos(a),-.34+.36*Math.sin(a),.345,.07,.037,.023,a);
      }
    });
    const drum=part(root,b=>{
      b.cylinder('metal',gold,0,0,.36,.607,.076,.607,0,half);
      b.cylinder('metal',bronze,0,0,.408,.489,.024,.489,0,half);
      b.cylinder('metal',dark,0,.059,.429,.219,.026,.219,0,half);
      b.block('metal',dark,0,-.086,.431,.104,.2,.024);
    });
    drum.position.y=-.34;
    const tool=part(drum,b=>{
      b.cylinder('metal',steel,0,.044,.595,.048,.31,.048,0,half);
      b.block('metal',steel,.136,.044,.74,.307,.067,.062);
    });
    const handle=part(tool,b=>{
      b.beam('metal',gold,.55,.044,.74,.636,.1,.125);
      for(let i=0;i<4;i++)b.block('metal',iron,.447+i*.08,.044,.74,.036,.109,.129);
    });
    return {scene,camera,root,drum,shackle,tool,handle,signal};
  }
  return {
    show(outcome,time){active=outcome&&{...outcome,time};},
    draw(time,aspect,reduced){
      if(!active)return;
      const age=time-active.time;
      if(age>=2.4){active=null;return;}
      const {scene,camera,root,drum,shackle,tool,handle,signal}=studio??=build();
      const pose=lockPose(active,age,reduced);
      camera.left=-aspect;camera.right=aspect;camera.updateProjectionMatrix();
      root.position.set(pose.shake,-.465,0);
      root.scale.setScalar(.105*pose.scale);
      root.rotation.set(.065,-.18,.03);
      drum.rotation.z=pose.turn;
      shackle.position.y=pose.lift;
      shackle.rotation.y=pose.swing;
      tool.visible=pose.tool&&!reduced;
      tool.position.z=pose.withdraw*.32;
      tool.position.x=pose.withdraw*.52;
      handle.position.y=-pose.fall;
      handle.rotation.z=-pose.fall*.58;
      signal.color.setHex(active.opened?0x79edcb:0xff8350);
      const clear=renderer.autoClear;
      try{
        renderer.autoClear=false;
        renderer.clearDepth();
        renderer.render(scene,camera);
      }finally{renderer.autoClear=clear;}
    }
  };
}
