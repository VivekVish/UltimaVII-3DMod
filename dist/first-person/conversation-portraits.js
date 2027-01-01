import * as T from 'three';
import {renderPortrait} from './inventory-art.js';

function halfHeight(data,actor,helm){
  if(actor?.shape===381)return .385;
  if(data.headPoint)return .89; // Long muzzles, horns and crests.
  if(!(data.rig||data.workBody||data.castId||data.talkingPortrait))return .46;
  if(helm)return helm===638?.38:.30;
  if(data.atelier)return .22;
  return actor?.shape===864?.16:.267;
}

// Photograph the actual fitted rig once per appearance. The inventory
// studio shares a single small render surface across all the previews.
export function createConversationPortraits(){
  const stage=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.02,15);
  const key=new T.DirectionalLight(0xffebcf,2.45);
  const rim=new T.DirectionalLight(0xb3ddff,3.2);
  const fill=new T.DirectionalLight(0xffdfc1,.76);
  key.castShadow=true;
  key.shadow.mapSize.set(512,512);
  Object.assign(key.shadow.camera,{left:-1,right:1,top:1,bottom:-1,near:3,far:10});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias=.002;
  key.shadow.bias=-.00022;
  rim.target=fill.target=key.target;
  stage.add(new T.HemisphereLight(0xe9f4ff,0xffd5b1,1.25),key,rim,fill,key.target);
  const painted=new WeakMap();

  function frame(model,actor,helm,identity,aspect){
    model.updateMatrixWorld(true);
    const data=model.userData,focus=key.target.position;
    // Follow the head joint when a seated speaker turns sideways.
    // One hydra actor supplies three distinct speakers.
    const hydra=actor?.shape===381&&model.getObjectByName(['Shandu','Shanda','Shando'][identity-280]);
    const head=hydra||data.rig?.head||(data.workBody&&model.children[0].skeleton.bones[2]);
    const direction=new T.Vector3(0,0,1).transformDirection((head||model).matrixWorld);
    if(hydra)focus.set(0,.08,.12).applyMatrix4(head.matrixWorld);
    else if(data.headPoint)focus.copy(data.headPoint).applyMatrix4(model.matrixWorld);
    else {
      focus.setFromMatrixPosition((head||model).matrixWorld);
      focus.y=model.matrixWorld.elements[13]+(data.eyeHeight??1.7);
    }
    const half=halfHeight(data,actor,helm);
    camera.zoom=1/half;
    camera.left=-aspect;camera.right=aspect;
    const tall=helm===638||actor?.shape===504;
    focus.y-=half*(tall?0:hydra?.15:.28);
    const angle=Math.atan2(direction.x,direction.z)-(data.headPoint?.58:.25);
    camera.position.set(3*Math.sin(angle),.09,3*Math.cos(angle)).add(focus);
    camera.lookAt(focus);
    camera.updateProjectionMatrix();
    key.position.set(-3.6,4.1,4.9).applyQuaternion(camera.quaternion).add(focus);
    rim.position.set(2,3,-4).applyQuaternion(camera.quaternion).add(focus);
    fill.position.set(3,1,4).applyQuaternion(camera.quaternion).add(focus);
  }

  return function draw(canvas,model,actor,identity){
    if(!canvas||!model||!canvas.width||!canvas.height)return false;
    const data=model.userData;
    if(data.castId&&!data.castFit?.fitted)return false;
    const previous=painted.get(canvas);
    const helm=actor?.outfit?.[0]||actor?.headgear;
    if(previous?.id===model.id&&previous.identity===identity&&previous.helm===helm&&
       previous.width===canvas.width&&previous.height===canvas.height&&
       (!previous.blink||previous.blink[2]>.15))return previous.ready;
    const shot={id:model.id,identity,helm,width:canvas.width,height:canvas.height,ready:false};
    painted.set(canvas,shot);
    const count=stage.children.length;
    try{
      frame(model,actor,helm,identity,canvas.width/canvas.height);
      // If the first page caught a blink, take one more picture when
      // the lids open. Never write to the actor's animation controls.
      model.traverseVisible(mesh=>{
        if(mesh.layers.isEnabled(0)&&mesh.morphTargetInfluences?.[2]>.15&&
          (mesh.userData.detailedSpeech!=null||mesh.name==='Cast face'||mesh.name==='Monster face'))
          shot.blink=mesh.morphTargetInfluences;
      });
      // Borrow the render list, leaving ownership and all world poses
      // intact, even if a wall has hidden the root in the overhead view.
      stage.children.push(...model.children);
      renderPortrait(stage,camera,canvas);
      shot.ready=true;
      window.invalidateOverlay?.();
    }catch(error){
      console.warn('Conversation portrait unavailable',error);
    }finally{
      stage.children.length=count;
    }
    return shot.ready;
  };
}
