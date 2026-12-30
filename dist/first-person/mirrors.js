import * as T from 'three';

// Frames and silver backing stay in the static building batches. Only the
// glass needs its own draw and texture. The worker supplies its exact pose.
export function addMirrors(group,mirrors){
  group.userData.mirrors=mirrors.map(({center,yaw=0,pitch=0,width,height,oval})=>{
    const geometry=oval?new T.CircleGeometry(.5,64).scale(width,height,1):new T.PlaneGeometry(width,height);
    const target=new T.WebGLRenderTarget(1,1,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
    // The virtual camera looks out of the pane, reversing its local X axis.
    target.texture.repeat.x=-1;
    target.texture.offset.x=1;
    const material=new T.MeshBasicMaterial({map:target.texture,color:0xe5edf4,fog:false});
    const pane=new T.Mesh(geometry,material);
    pane.name='Mirror glass';
    pane.position.fromArray(center);
    pane.rotation.set(pitch,yaw,0,'YXZ');
    pane.updateMatrixWorld();
    pane.visible=false;
    pane.userData.dispose=()=>{
      target.dispose();
      material.dispose();
      geometry.dispose();
    };
    group.add(pane);
    return {pane,width,height,target,lens:new T.PerspectiveCamera()};
  });
}

const view=new T.Matrix4(),frustum=new T.Frustum(),local=new T.Vector3();
const ray=new T.Ray(),hit=new T.Vector3();
const mirrorRange=18;

// A reflection reuses last frame's shadow map. Restore the full map a
// few steps before a pane comes into range, even when facing away.
export function nearMirror(mirrors,eye){
  return mirrors?.some(({pane})=>pane.position.distanceToSquared(eye)<=(mirrorRange+4)**2);
}

// A mirror can be inside the camera frustum but in the next room. Only
// reject it if a solid wall covers the centre and all four corners.
function hidden({pane,width,height},eye,solids){
  ray.origin.copy(eye);
  function blocked(x,y){
    ray.direction.set(x*width,y*height,0).applyMatrix4(pane.matrixWorld).sub(eye);
    const distance=ray.direction.length();
    ray.direction.normalize();
    return solids.some(({o,box})=>o.solid&&o.name==='wall'&&ray.intersectBox(box,hit)&&
      eye.distanceTo(hit)<distance-.1);
  }
  return blocked(0,0)&&blocked(-.5,-.5)&&blocked(-.5,.5)&&blocked(.5,-.5)&&blocked(.5,.5);
}

export function visibleMirrors(mirrors,camera,solids){
  frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  return mirrors.filter(mirror=>{
    const {pane,lens,width,height}=mirror;
    // All panes stay hidden until the last reflection has finished. A
    // second mirror shows its backing, never a recursive render or stale view.
    pane.visible=false;
    if(pane.position.distanceToSquared(camera.position)>mirrorRange**2||!frustum.intersectsObject(pane))return false;
    const {x,y,z}=pane.worldToLocal(local.copy(camera.position));
    if(z<=.025||solids&&hidden(mirror,camera.position,solids))return false;

    // Reflect the eye through the glass, then use the pane itself as an
    // off-axis near plane. This clips the wall behind the mirror and keeps
    // the image registered to its edges as the viewer moves or turns.
    lens.position.set(x,y,-z).applyMatrix4(pane.matrixWorld);
    lens.quaternion.copy(pane.quaternion);
    lens.rotateY(Math.PI);
    lens.near=z;
    lens.far=camera.far;
    lens.projectionMatrix.makePerspective(x-width/2,x+width/2,height/2-y,-height/2-y,z,lens.far);
    lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
    lens.updateMatrixWorld();
    return true;
  });
}

export function reflectMirrors(renderer,scene,mirrors,people,compact){
  const previous=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate;
  const cutaways=[];
  try{
    // Companions hidden only to clear the player's lens are still in the room.
    for(const {model,cutaway} of people.values())if(cutaway&&!model.visible){
      cutaways.push(model);
      model.visible=true;
    }
    renderer.shadowMap.autoUpdate=false;
    for(const {lens,pane,target,width,height} of mirrors){
      const distance=lens.position.distanceTo(pane.position);
      const size=(compact?448:1024)/(distance>8?4:distance>4?2:1);
      target.texture.type=compact?T.UnsignedByteType:T.HalfFloatType;
      target.setSize(Math.ceil(size*width/height),size);
      renderer.setRenderTarget(target);
      renderer.render(scene,lens);
    }
    for(const {pane} of mirrors)pane.visible=true;
  }finally{
    for(const model of cutaways)model.visible=false;
    renderer.shadowMap.autoUpdate=shadows;
    renderer.setRenderTarget(previous);
  }
}
