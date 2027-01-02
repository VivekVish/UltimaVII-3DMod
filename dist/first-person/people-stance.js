// Ground contact for large creatures. Rig coordinates are in tiles here.
import * as T from 'three'
import {blankBody,harpiePlinth,shrineHarpieRest,fallVariant,articulatedRemains} from './arch-remains.js'

const {sin,cos,PI,sqrt,max}=Math
const {clamp,lerp}=T.MathUtils

// A sleep spell can put a healthy creature down. Use the same resting
// posture as a knockout, leaving combat eligibility to the engine.
export const isProne=actor=>actor.hp<=0||!!actor.asleep

// The tailor trims the index. Ignore unused vertices and hidden equipment
// both when fitting a saved body and when picking one that has just fallen.
export function fallenBounds(model,relativeTo,stride=1){
  model.updateMatrixWorld(true)
  const inverse=relativeTo?.matrixWorld.clone().invert()
  const box=new T.Box3(),p=new T.Vector3()
  const measure=mesh=>{
    if(!mesh.isMesh||!mesh.layers.isEnabled(0))return
    const {index,attributes:{position},drawRange:{start,count}}=mesh.geometry
    const end=Math.min(start+count,index?.count??position.count)
    const transform=inverse?mesh.matrixWorld.clone().premultiply(inverse):mesh.matrixWorld
    const seen=index&&new Uint8Array(position.count)
    for(let i=start;i<end;i+=stride){
      const j=index?index.getX(i):i
      if(seen){
        if(seen[j])continue
        seen[j]=1
      }
      box.expandByPoint(mesh.getVertexPosition(j,p).applyMatrix4(transform))
    }
  }
  // The camera can temporarily hide the entire actor on a different
  // floor. Still measure its visible parts when the engine replaces it.
  if(model.isMesh)measure(model)
  for(const child of model.children)child.traverseVisible(measure)
  return box
}

// The removal script can leave both objects in the same snapshot. Transfer
// the settled rig once, keyed by Exult's actor and container handles. Keeping
// its actual transform also preserves half tiles and the direction of the head.
export function keepFallenPoses(objects,people,fallen,dispose){
  const current=new Set(),finished=new Map()
  // A finisher also has the container's exact handle, even after a reload.
  for(const [id,pose] of fallen)if(pose.finisher)finished.set(pose.body.id,id)
  for(let i=0;i<objects.length;i++){
    const o=objects[i]
    if(!o.body)continue
    const id=finished.get(o.id)??o.fallenActor
    if(!id)continue
    let pose=fallen.get(id)
    if(!pose?.finisher&&(harpiePlinth(o)||shrineHarpieRest(o,objects)))continue
    if(pose){
      if(o.id!==pose.body.id||o.fallenActor&&o.fallenActor!==id)continue
      if(!pose.finisher&&(o.liveNpc!==pose.body.liveNpc||o.liveShape!==pose.body.liveShape))continue
      // A death script can reveal the body several ticks into the fall.
      if(pose.finisher&&pose.body.shape==null)pose.body=o
      else if(blankBody(pose.body)&&o.shape===pose.body.shape&&
        o.x===pose.body.x&&o.y===pose.body.y&&o.z===pose.body.z)pose.body=o
    }else{
      const entry=people.get(id)
      if(!entry||entry.o.aboard||entry.o.z!==o.z)continue
      const {model,o:actor}=entry
      const collapse=model.userData.collapse
      if(!collapse&&(!actor.downed||o.liveNpc||blankBody(o)))continue
      if(o.liveNpc&&(o.liveNpc!==actor.npc||o.liveShape!==actor.shape))continue
      // The loot container may have been forced into a different square.
      // Keep the established handoff for a prone, unnumbered creature.
      const shift=max(Math.abs(o.x-actor.x),Math.abs(o.y-actor.y))
      if((o.liveNpc||!actor.downed)&&shift>(entry.sleeping?0:1))continue
      let box
      if(collapse){
        box=collapse(fallVariant(blankBody(o)?{...o,liveShape:actor.shape}:o),o.z*.5)
        // A sleeper is already lying down. Skip the standing fall.
        if(entry.sleeping)model.userData.falling?.(1)
        if(entry.prints)for(const {patch} of entry.prints)patch.visible=false
        if(entry.contact)entry.contact.visible=true
      }else if(articulatedRemains(actor.shape)){
        model.userData.animate(0,false,0,13,false,{actor:{...actor,hp:0,fallVariant:fallVariant(o)}})
        box=new T.Box3()
        const ground=()=>{
          box.copy(fallenBounds(model))
          const dy=o.z*.5+.012-box.min.y
          model.position.y+=dy
          box.min.y+=dy
          box.max.y+=dy
        }
        ground()
        model.userData.monsterReady?.then(ok=>{
          if(ok&&fallen.get(id)?.entry===entry)ground()
        })
      }else{
        model.updateMatrixWorld(true)
        box=new T.Box3().setFromObject(model,true)
      }
      pose={entry,body:o,box}
      people.delete(id)
      fallen.set(id,pose)
    }
    // Moving, transforming or removing a body ends the handoff. The usual
    // body art then follows its new location, including after a restore.
    const b=pose.body
    if(o.id!==b.id||o.shape!==b.shape||o.frame!==b.frame||o.x!==b.x||o.y!==b.y||o.z!==b.z)continue
    current.add(id)
    const {model,o:actor}=pose.entry
    // Only plain coordinates go to the scenery worker, never a live rig.
    objects[i]={...o,fallenActor:id,fallPose:{x:model.position.x,y:model.position.z,tx:actor.x,ty:actor.y}}
  }
  for(const [id,pose] of fallen)if(!current.has(id)){
    dispose(pose.entry)
    fallen.delete(id)
  }
}

// Anchor a foot in world space during stance. Each swing seeks a point
// half a stance ahead along the actual direction of travel.
export function stepFoot(leg,phase,pace,dt,move,turn,travel,distance,stride){
  const {anchor,rest}=leg
  const step=clamp((phase-.54)/.46,0,1),arc=sin(step*PI)**2*pace
  if(move?.warp){anchor.copy(rest);leg.swing=0}
  else if(distance>.0001){
    const bearing=(move?.heading??move?.yaw??0)-(move?.yaw??0)
    const dx=travel*sin(bearing),dz=travel*cos(bearing)
    const c=cos(turn),sn=sin(turn)
    const x=c*anchor.x-sn*anchor.z-dx,z=sn*anchor.x+c*anchor.z-dz
    const swing=step*step*(3-2*step)
    const follow=swing<leg.swing?1:clamp((swing-leg.swing)/max(.001,1-leg.swing),0,1)
    const stepAhead=stride*.27/distance
    anchor.x=rest.x+clamp(lerp(x-rest.x,dx*stepAhead,follow),-.29*stride,.29*stride)
    anchor.z=rest.z+clamp(lerp(z-rest.z,dz*stepAhead,follow),-.345*stride,.345*stride)
    leg.swing=swing
  }else if(arc>.02)anchor.lerp(rest,1-Math.exp(-dt*11))
  leg.foot.position.copy(anchor)
  leg.foot.rotation.x=.21*arc*sin(2*PI*step)
  return arc
}

// Each long bone runs along local -Y. Solve the hinge in the chosen
// bending plane and let both links stretch a little at full reach.
export function legSolver(){
  const down=new T.Vector3(0,-1,0),axis=new T.Vector3()
  const knee=new T.Vector3(),bend=new T.Vector3()
  function connect(link,a,b,length){
    link.position.copy(a)
    axis.subVectors(b,a)
    link.scale.y=axis.length()/length
    link.quaternion.setFromUnitVectors(down,axis.normalize())
  }
  return ({thigh,shin},hip,ankle,a,b,x,z,clearance=0)=>{
    axis.subVectors(ankle,hip)
    const span=max(.001,axis.length())
    const along=(span*span+a*a-b*b)/(2*span)
    const lift=sqrt(max(Math.min(.016,(a*.21)**2),a*a-along*along))
    axis.normalize()
    bend.set(x,0,z)
    bend.addScaledVector(axis,-bend.dot(axis)).normalize()
    knee.copy(hip).addScaledVector(axis,along).addScaledVector(bend,lift)
    knee.y=max(knee.y,clearance)
    connect(thigh,hip,knee,a)
    connect(shin,knee,ankle,b)
  }
}
