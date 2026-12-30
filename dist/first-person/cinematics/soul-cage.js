// arch-skara places the brass lock .7 north of the centre of the cage.
const lock={x:225.5,y:1,z:1578.8}
const impact=.6
function ease(t,a,b){
  const u=Math.max(0,Math.min(1,(t-a)/(b-a)))
  return u*u*(3-2*u)
}

// Borrow the weakest local light for the hot iron. Keep the lantern and
// shader light count intact, even when the scene ends on the flash.
function hotIron(scene,age){
  if(age<0 || age>2.26)return
  const light=scene.children.filter(o=>o.isPointLight && o.visible).slice(1)
    .reduce((a,b)=>!a || b.intensity<a.intensity ? b : a,null)
  if(!light)return
  const {intensity,distance}=light,position=light.position.clone(),color=light.color.clone()
  light.position.set(lock.x-.16,lock.y+.54,lock.z+.28)
  light.color.setHex(0xff8536)
  light.intensity=14*Math.exp(-age*17)+3.7*(1-ease(age,0,2.26))
  light.distance=5
  return ()=>{
    light.position.copy(position)
    light.color.copy(color)
    light.intensity=intensity
    light.distance=distance
  }
}

export function finalBlow(ctx,trent,event,t){
  const age=t-impact
  const work={
    lift:ease(t,-.18,.34)*(1-ease(t,.38,impact)),
    drive:ease(t,.4,impact)*(1-ease(age,.1,.72)),
    look:ease(t,3.02,3.94),
    nod:ease(t,4.12,4.41)*(1-ease(t,4.41,4.93))+.72*ease(t,6.19,6.56)*(1-ease(t,6.56,7)),
    settle:ease(t,3.64,5.21),
    breath:.015*Math.sin(t*2.8)
  }
  // Cut on the downswing. Track back along the new rails before coming
  // up to his eyes on the last part of the handoff to Mordra.
  let eye,target,fov
  if(t<.48){
    const u=ease(t,0,.62)
    eye=[226.71+.19*u,1.63+.07*u,1581.05]
    target=[226.13,1.88+.12*u,1578.75]
    fov=30
  }else if(t<3.16){
    const u=ease(t,.66,2.99)
    eye=[224.37+3.12*u,1.77+1.87*u,1580.37+5.65*u]
    target=[225.54+.32*u,1.04-.46*u,1578.8+1.36*u]
    fov=33+16*u
  }else{
    const u=ease(t,3.16,event.duration)
    eye=[224.93+.29*u,1.88+.06*u,1580.48-.53*u]
    target=[226.48+.08*work.look,1.66+.12*work.look,1578.85]
    fov=31-6*u
  }
  const lens={eye,target,fov,subject:event.cage,close:true,pose(_T,scene){
    const restore=trent.model.userData.finishCage(lock,work)
    const hidden=[]
    let reset
    try{
      reset=hotIron(scene,age)
      // Companions often crowd around the cage after following the Avatar.
      for(const {o,model} of ctx.people.values()){
        if(!o.party || !model.visible)continue
        if(Math.abs(model.position.x-lock.x)<2.65 && model.position.z>lock.z-1 && model.position.z<1586.6){
          hidden.push(model)
          model.visible=false
        }
      }
      return undo
    }catch(error){undo();throw error}
    function undo(){
      for(const model of hidden)model.visible=true
      reset?.()
      restore()
    }
  }}
  if(age>=0 && !event.struck){
    event.struck=true
    lens.impact=lock
  }
  return lens
}
