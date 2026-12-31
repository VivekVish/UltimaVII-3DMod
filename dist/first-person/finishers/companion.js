import {createPerson} from '../people.js'
import {heldItem} from '../arms-art.js'
import {restHand} from '../people-gear.js'

// The ordinary party animator holds props in trunk space. On the private
// replay copy put the actual weapon on the wrist so the contact solver
// works for every arm length, including Spark and the winged rig.
export function companionFighter(actor,weapon,shield,archer){
  const model=createPerson({...actor,finisher:true})
  const rig=model.userData.rig
  const items=[]
  function dispose(){
    model.removeFromParent()
    for(const mesh of items){
      mesh.removeFromParent()
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    model.userData.dispose()
  }
  try{
    if(!rig)throw new Error('No arm rig for companion '+actor.npc)
    for(const side of rig.sides){
      const {fore,k}=side
      side.palm??=restHand(k,rig.body).sub(fore.pivot)
      const shape=k<0?weapon:shield
      if(!shape)continue
      const item=heldItem(shape,k<0&&archer,k>0)
      item.userData.shape=shape
      item.castShadow=true
      item.position.copy(side.palm)
      fore.add(item)
      items.push(item)
    }
    return {model,dispose,palms:()=>rig.sides.map(s=>s.fore.localToWorld(s.palm.clone()))}
  }catch(error){
    dispose()
    throw error
  }
}
