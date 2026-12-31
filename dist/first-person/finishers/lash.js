import {Vector3,Quaternion,Matrix4,MathUtils,DynamicDrawUsage} from 'three'

const {sin,cos,PI}=Math
const {lerp,smoothstep}=MathUtils
const v=(...xyz)=>new Vector3(...xyz)

// The held model is wound for travel. Bend its leather, braided thread
// and brass tip together, leaving the grip rigid in the fighter's palm.
export function uncoil(item,group,target,hit){
  const {cord,braid,tip,sections}=item.userData.whip
  const geo=item.geometry,{position,normal}=geo.attributes
  position.setUsage(DynamicDrawUsage)
  normal.setUsage(DynamicDrawUsage)
  item.frustumCulled=false
  const strands=(braid-cord)/sections,threads=(tip-braid)/sections
  const rest=position.clone(),normals=normal.clone()
  const centers=Array.from({length:sections},(_,i)=>{
    const p=v()
    for(let j=0;j<strands;j++)p.add(v().fromBufferAttribute(rest,cord+i*strands+j))
    return p.divideScalar(strands)
  })
  const axes=centers.map((p,i)=>(centers[i+1]??p).clone().sub(centers[i-1]??p).normalize())
  const local=new Matrix4(),rotation=new Quaternion(),q=v()
  function bend(i,at,axis){
    rotation.setFromUnitVectors(axes[i],axis)
    function shift(start,end){
      for(let j=start;j<end;j++){
        q.fromBufferAttribute(rest,j).sub(centers[i]).applyQuaternion(rotation).add(at)
        position.setXYZ(j,q.x,q.y,q.z)
        q.fromBufferAttribute(normals,j).applyQuaternion(rotation)
        normal.setXYZ(j,q.x,q.y,q.z)
      }
    }
    shift(cord+i*strands,cord+(i+1)*strands)
    shift(braid+i*threads,braid+(i+1)*threads)
    if(i===sections-1)shift(tip,position.count)
  }
  return (t,hand,grip)=>{
    item.updateWorldMatrix(true,false)
    local.copy(item.matrixWorld).invert().multiply(group.matrixWorld)
    const p=hand.clone().addScaledVector(grip,.14)
    const aim=target.clone().sub(p)
    const length=lerp(1.32,aim.length(),smoothstep(t,hit-.19,hit)*(1-smoothstep(t,hit,hit+.24)))
    const pitch=Math.atan2(aim.y,Math.hypot(aim.x,aim.z)),yaw=Math.atan2(aim.z,aim.x)
    const dir=v(),at=v(),axis=v()
    // Propagate the reversal down the length of the whip. The last
    // section straightens on impact and trails the wrist on recovery.
    for(let i=0;i<sections;i++){
      const u=i/(sections-1),delay=.31*u
      const up=smoothstep(t-delay,.13,.63)
      const snap=smoothstep(t-delay,.76,hit-.31)
      const fall=smoothstep(t-delay,hit,hit+.51)
      const angle=lerp(lerp(-1.16,PI*.79,up),pitch,snap)-1.48*fall
      const side=lerp(.44+.25*sin(PI*u),yaw,snap)+.63*fall
      dir.set(cos(angle)*cos(side),sin(angle),cos(angle)*sin(side))
      if(i){
        p.addScaledVector(dir,length/(sections-1))
        p.y=Math.max(.018,p.y)
      }
      bend(i,at.copy(p).applyMatrix4(local),axis.copy(dir).transformDirection(local))
    }
    position.needsUpdate=normal.needsUpdate=true
    return p
  }
}
