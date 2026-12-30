import {Frustum,Matrix4,Vector3} from './lib/three.module.min.js';

// Three already tests every shadow caster against the light's box. Its
// world-space sphere can also rule out shadows that never reach the view.
// Only extend this sun's test. Leave the camera, other lights and objects
// with frustum culling disabled alone.
export function shadowView(sun,camera){
  const light=sun.shadow.getFrustum(),inLight=light.intersectsSphere;
  const view=new Frustum(),projection=new Matrix4(),towardsSun=new Vector3();
  const slope=new Float64Array(6);

  function reachesView(sphere){
    if(!inLight.call(light,sphere))return false;
    const {center,radius}=sphere;
    // Allow a whole tile for wind, depth bias, filtering and the light
    // shafts starting at the eye, just short of the near plane.
    const extent=radius+1;
    // The shafts sample a clamped texture. Keep the map's outer texels
    // even for a high or distant camera looking beyond the light box.
    for(let i=0;i<4;i++)if(light.planes[i].distanceToPoint(center)<=extent)return true;

    // Sweep the sphere away from the sun. Each camera plane clips the
    // interval along that ray. A caster behind the player can still throw
    // a long shadow across the road ahead, so never cap the ray's length.
    let enter=0,exit=Infinity;
    for(let i=0;i<6;i++){
      const d=view.planes[i].distanceToPoint(center)+extent,k=slope[i];
      if(k>0)exit=Math.min(exit,d/k);
      else if(k<0)enter=Math.max(enter,d/k);
      else if(d<0)return false;
      if(enter>exit)return false;
    }
    return true;
  }

  function restore(){
    const limited=light.intersectsSphere===reachesView;
    light.intersectsSphere=inLight;
    return limited;
  }
  function update(mirrors){
    // Reflections reuse the preceding shadow map from a different lens.
    if(mirrors||!sun.shadow.autoUpdate){
      restore();
      return;
    }
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    towardsSun.subVectors(sun.position,sun.target.position).normalize();
    for(let i=0;i<6;i++)slope[i]=view.planes[i].normal.dot(towardsSun);
    light.intersectsSphere=reachesView;
  }
  return {update,restore};
}
