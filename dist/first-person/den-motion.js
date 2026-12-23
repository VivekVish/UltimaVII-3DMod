import * as T from './lib/three.module.min.js';
import {construction} from './arch-geometry.js';
import {denMoving} from './arch-den-house.js';
import {tableGold} from './arch-den-gold.js';
import {gamePiece,gamingHall,tableAction,wagerGold} from './den-games.js';

// Batch each mechanism separately from the building. Only rebuild its
// moving parts on a real frame change. The engine still chooses every
// symbol, animates the runners and creates or removes the winnings.
export function denMotion(scene,addGeometry){
  const groups=new Map();
  let stakes='',focus,action;
  function discard(group){
    for(const child of group.children)child.geometry.dispose();
    group.clear();
    group.removeFromParent();
  }
  function reset(){
    for(const group of groups.values())discard(group);
    groups.clear();
    if(focus){
      focus.removeFromParent();focus.geometry.dispose();focus.material.dispose();focus=null;
    }
    stakes='';action=null;
  }
  function paint(objects){
    const pieces=new Map();
    for(const o of objects){
      const kind=gamePiece(o)||(wagerGold(o)&&'gold');
      if(!kind)continue;
      if(!pieces.has(kind))pieces.set(kind,[]);
      pieces.get(kind).push(o);
    }
    for(const [kind,group] of groups)if(!pieces.has(kind)){
      discard(group);
      groups.delete(kind);
    }
    for(const [kind,parts] of pieces){
      const key=parts.sort((a,b)=>a.id-b.id).map(o=>[o.id,o.frame,o.quantity,o.x,o.y].join('-')).join();
      const group=groups.get(kind)||new T.Group();
      if(group.userData.key===key)continue;
      discard(group);
      const b=construction();
      for(const o of parts)(kind==='gold'?tableGold:denMoving)(b,o);
      addGeometry(group,b.finish());
      group.userData.key=key;
      group.name='House of Games · '+kind;
      groups.set(kind,group);
      scene.add(group);
    }
  }
  function coins(objects){
    return objects.filter(wagerGold).map(o=>[o.id,o.x,o.y,o.quantity,o.theft].join(':')).sort().join();
  }
  function survey(state){
    if(state.map||!state.objects.some(gamePiece)){
      if(groups.size||focus)reset();
      return;
    }
    paint(state.objects);
    stakes=coins(state.objects);
  }
  function sample(state){
    if(!gamingHall(state)||!groups.size)return false;
    paint(state.objects);
    return stakes!==coins(state.objects);
  }
  function aim(hover,ray,state,objects){
    action=hover&&gamingHall(state)&&!state.combat&&!state.targeting&&!state.locked?
      tableAction(hover,ray,objects):null;
    if(!Number.isInteger(action?.x)){
      if(focus)focus.visible=false;
      return;
    }
    if(!focus){
      focus=new T.Mesh(new T.RingGeometry(.56,.61,4,1,Math.PI/4),
        new T.MeshBasicMaterial({color:0xffedaf,transparent:true,opacity:.93,depthWrite:false}));
      focus.rotation.x=-Math.PI/2;
      focus.name='Betting square';
      scene.add(focus);
    }
    focus.visible=true;
    focus.position.set(action.x,1.012,action.y);
  }
  return {reset,survey,sample,aim,get action(){return action;}};
}
