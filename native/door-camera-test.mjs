// A hinged door has a four-tile gameplay footprint. At either end of a
// swing the camera must still collide with the thinner rendered leaf.
import test from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {registerModules} from './modules.mjs'

registerModules(resolve(import.meta.dirname,'../dist'))
const {doorMotion,leafPose}=await import('../dist/first-person/door-motion.js')
const {createChase}=await import('../dist/first-person/chase.js')
const dt=1/60

function doorway(vertical,far){
  const [across,along]=far?[270,376]:[432,433]
  const closed={id:1,door:true,solid:true,shape:vertical?along:across,frame:0,x:0,y:0,z:0,
    w:vertical?1:4,d:vertical?4:1,h:5}
  const open={...closed,shape:vertical?across:along,frame:1,w:closed.d,d:closed.w,
    x:!vertical&&!far?-3:0,y:vertical&&!far?-3:0}
  return {closed,open}
}

function swing(from,to,walls=[]){
  const motion=doorMotion(),chase=createChase(motion)
  motion.survey([from,...walls],true)
  const door=motion.survey([to,...walls]).get(to.id)
  chase.rebuild([to,...walls])
  const end=Number(door.open)
  function settle(eye,yaw){
    let camera=chase.pose(eye,yaw,-.06)
    for(let frame=0;frame<40;frame++){
      motion.advance(dt,camera,yaw)
      const next=chase.pose(eye,yaw,-.06)
      if(door.phase===end)return {before:camera,after:next}
      camera=next
    }
    assert.fail('the leaf did not settle')
  }
  return {settle,pose:leafPose(door,end),chase}
}

test('the shoulder stays out when the open door stops beside its jamb',()=>{
  const {closed,open}=doorway(false,true)
  const walls=[-4,1].map((x,i)=>({name:'wall',shape:161,id:i+2,x,y:0,z:0,w:1,d:1,h:5,solid:true}))
  const {before,after}=swing(closed,open,walls).settle({x:1,y:1.72,z:1},2*Math.PI/3)
  assert.ok(before.visible&&before.distance>3.5)
  assert.ok(after.visible&&Math.abs(after.distance-before.distance)<.1)
})

for(const vertical of [false,true])for(const far of [false,true]){
  const {closed,open}=doorway(vertical,far)
  for(const [from,to] of [[closed,open],[open,closed]]){
    test('camera clears the hinge as door '+closed.shape+(to===open?' opens':' closes'),()=>{
      const {settle,pose,chase}=swing(from,to)
      const c=Math.cos(pose.yaw),s=Math.sin(pose.yaw)
      // Aim the camera arm back across the hinge, just beyond the
      // rendered end. Cancel the normal shoulder offset at a 65° FOV.
      const yaw=Math.PI+.2-pose.yaw
      const eye={x:pose.x-2.15*c+s,y:1.72,z:pose.z+2.15*s+c}
      const {before,after}=settle(eye,yaw)
      assert.ok(before.visible&&before.distance>4)
      assert.ok(after.visible&&Math.abs(after.distance-before.distance)<.1)

      // A second sweep through the middle of the resting leaf must stop.
      chase.reset()
      const blocked=chase.pose({x:pose.x+s,y:1.72,z:pose.z+c},yaw,-.06)
      assert.equal(blocked.visible,false)
      assert.equal(blocked.distance,0)
    })
  }
}
