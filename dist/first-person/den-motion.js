import * as T from './lib/three.module.min.js';
import {construction} from './arch-geometry.js';
import {denMoving,wheelBase,wheelRotor} from './arch-den-house.js';
import {tableGold} from './arch-den-gold.js';
import {gamePiece,gamingHall,tableAction,wagerGold} from './den-games.js';

// The engine advances a 32-position wheel in discrete steps. Keep the
// case and pointer still and turn only the drum. Never predict a
// position past the most recent engine result.
function roulette(o,addGeometry){
  const group=new T.Group(),rotor=new T.Group();
  const base=construction(),drum=construction();
  wheelBase(base);
  wheelRotor(drum);
  addGeometry(group,base.finish());
  addGeometry(rotor,drum.finish());
  group.add(rotor);
  group.position.set(o.x-1,0,o.y-1);
  group.name='House of Games · wheel';
  rotor.name='Roulette rotor';
  group.userData.id=o.id;
  let frame=o.frame&31,from=frame,to=frame,changed=-Infinity,period=.2;
  rotor.rotation.y=-frame*Math.PI/16;
  group.userData.animate=time=>{
    // Stay linear through a normal tick. Ease to a stop if the engine
    // pauses or the spin ends. Over the final 20% of a tick, speed
    // falls linearly to zero, so total travel is 1.1 times tick speed.
    const u=Math.max(0,(time-changed)/period);
    const blend=u<=1?u/1.1:1-Math.max(0,1.2-u)**2/.44;
    const position=from+(to-from)*blend;
    rotor.rotation.y=-position*Math.PI/16;
    const next=group.userData.frame;
    if(next===frame)return;
    const step=(next-frame+32)%32;
    // The script slows from three positions per tick to two, and
    // eventually one, at increasing intervals.
    period=step===3?.2:step===1?Math.min(.8,Math.max(.4,time-changed)):.4;
    from=position;
    to+=step;
    frame=next;
    changed=time;
  };
  return group;
}

// Batch each mechanism separately from the building. Only rebuild its
// moving parts on a real frame change. The engine still chooses every
// symbol, animates the runners and creates or removes the winnings.
export function denMotion(scene,addGeometry){
  const groups=new Map();
  let stakes='',focus,action;
  function discard(group){
    group.traverse(child=>child.geometry?.dispose());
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
      if(kind==='wheel'){
        const o=parts[0];
        let wheel=groups.get(kind);
        if(!wheel||wheel.userData.id!==o.id){
          if(wheel)discard(wheel);
          wheel=roulette(o,addGeometry);
          groups.set(kind,wheel);
          scene.add(wheel);
        }
        wheel.userData.frame=o.frame&31;
        continue;
      }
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
  function animate(time){
    groups.get('wheel')?.userData.animate(time);
  }
  return {reset,survey,sample,animate,aim,get action(){return action;}};
}
