import {Vector3} from 'three'
import {weaponClips} from './weapon-motion-data.js'

export {weaponClips}

// Finite takes, unlike the looping locomotion samples. Time is normalized
// so the first cut, final contact or arrow release can meet the game cues.
export function weaponMotion(id,u){
  const clip=weaponClips[id]
  if(!clip)return
  const {frames}=clip
  const stride=25,last=frames.length/stride-1
  const frame=Math.min(1,Math.max(0,u))*last
  const i=Math.floor(frame),x=frame-i
  const a=i*stride,b=Math.min(i+1,last)*stride
  const prev=Math.max(0,a-stride),next=Math.min(last*stride,b+stride)
  // Catmull-Rom, including the weight transfer between captured poses.
  const m=.5*x*(1-x),p=-m*(1-x),q=-m*x
  const w=x*x*(3-2*x)
  function value(j){
    return .001*(p*frames[prev+j]+(1-w-q)*frames[a+j]+(w-p)*frames[b+j]+q*frames[next+j])
  }
  function vector(j){return new Vector3(value(j),value(j+1),value(j+2))}
  const axis=vector(9).normalize(),edge=vector(12)
  edge.addScaledVector(axis,-axis.dot(edge)).normalize()
  // +X forward, +Z to the fighter's right. Positions are relative to
  // the floor beneath the current hips. Root is travel since frame zero.
  return {
    root:vector(0),hand:vector(3),off:vector(6),axis,edge,
    rightFoot:vector(15),leftFoot:vector(18),
    turn:value(21),twist:value(22),lean:value(23),roll:value(24)
  }
}
