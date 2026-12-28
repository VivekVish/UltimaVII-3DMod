import {Float32BufferAttribute,MathUtils} from 'three';

// Procedural faces have a movable jaw but no cheek joints. Displace the
// corners in bind space, before skinning, so upper and lower lips still
// share a curve while talking. A negative weight turns it into a frown.
export function mouthCurve(mesh,height,width,front,head,jaw){
  const {position,skinIndex}=mesh.geometry.attributes;
  const delta=new Float32BufferAttribute(new Float32Array(position.count*3),3);
  const {smoothstep}=MathUtils;
  for(let i=0;i<position.count;i++){
    if(skinIndex){
      const bone=skinIndex.getX(i);
      if(bone!==head.userData.index&&bone!==jaw.userData.index)continue;
    }
    const z=position.getZ(i);
    if(z<=front)continue;
    const x=position.getX(i),u=Math.abs(x)/width,v=Math.abs(position.getY(i)-height)/width;
    const weight=(1-smoothstep(u,1,1.62))*(1-smoothstep(v,.32,1.08))*smoothstep(z,front,front+.02);
    const lift=smoothstep(u,.04,1);
    delta.setXYZ(i,.108*x*weight,width*(.36*lift-.06)*weight,0);
  }
  delta.name='smile';
  mesh.geometry.morphTargetsRelative=true;
  mesh.geometry.morphAttributes.position=[delta];
  mesh.updateMorphTargets();
  return amount=>{mesh.morphTargetInfluences[0]=amount;};
}
