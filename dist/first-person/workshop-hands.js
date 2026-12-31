import * as T from 'three';
import {construction} from './arch-geometry.js';
import {addGeometry} from './architecture.js';
import {furnish} from './arch-props.js';
import {tableSetting} from './provisions.js';
import {doughMesh} from './bake-tools.js';
import {bakeMotion} from './bake-motion.js';
import {tradeMotion} from './trade-motion.js';
import {harvestField} from './harvest-motion.js';
import {workPose} from './work-pose.js';

const {sin,cos,atan2,hypot,min,max,exp}=Math;
const point=o=>new T.Vector3(o.x-((o.w||1)-1)*.5,o.z*.5,o.y-((o.d||1)-1)*.5);
const nearby=(o,s)=>Math.abs(o.x-s.x)<=18&&Math.abs(o.y-s.y)<=18;
const cloth=new Set([653,654,851,249,738,698]);

// Mirror the short-range object list in the movement snapshot. Leave
// stationary scenery batched in rooms without an active workshop.
function category(o){
  if(o.actor||o.aboard)return 0;
  if(o.shape===658||o.shape===377&&o.frame<=6||o.shape===863&&[0,13,14].includes(o.frame))return 1;
  if(cloth.has(o.shape))return 2;
  return o.shape===340?4:0;
}
function mode(s){
  if(!s.workItems||s.vision||s.map)return 0;
  let mask=0;
  for(const o of s.objects)if(o.work)
    mask|=o.schedule===18?1:o.schedule===19?2:o.schedule===21?4:0;
  return mask;
}

function stock(item,ground){
  if(item.shape===658&&item.frame===2)return doughMesh(true,ground);
  const b=construction(),group=new T.Group();
  const {w=1,h=1,d=1}=item;
  b.origin(0,0,0,d>w?-Math.PI/2:0);
  if(!ground)b.shade=()=>{};
  furnish(b,item,(item.name||'').toLowerCase(),max(w,d),h*.5,min(w,d));
  addGeometry(group,b.finish());
  return group;
}

function discard(group){
  group.removeFromParent();
  group.traverse(m=>m.geometry?.dispose());
}

// Smooth out Exult's whole-tile stopping distances. The logical anchor,
// path, interaction permissions and saved position stay on the original tile.
function stance(worker,model,o,move,dt){
  const base=model.position.clone(),yaw=model.rotation.y;
  const {offset}=worker;
  let planted=false;
  function step(x,z,angle,weight,seated){
    planted=true;
    const distance=hypot(x,z);
    const amount=min(1,1.55/max(.01,distance))*weight;
    const dx=x*amount-offset.x,dz=z*amount-offset.z;
    const fraction=min(1-exp(-16*dt),3.8*dt/max(.001,hypot(dx,dz)));
    offset.x+=dx*fraction;
    offset.z+=dz*fraction;
    if(seated)offset.set(0,0,0);
    model.position.copy(base).add(offset);
    const delta=angle-worker.yaw;
    worker.yaw+=atan2(sin(delta),cos(delta))*(1-exp(-17*dt));
    model.rotation.y=move.yaw=worker.yaw;
    // Advance boot plants for the last half-step to the table as well.
    if(!seated&&worker.last){
      const distance=model.position.distanceTo(worker.last);
      if(distance<.6){
        move.travel=distance>.001?distance:0;
        if(move.travel)move.bearing=atan2(model.position.x-worker.last.x,model.position.z-worker.last.z)-worker.yaw;
      }
    }
    return weight;
  }
  function stand(target,distance,{weight=1,shift=0,yaw:look,seated=false}={}){
    const angle=look??atan2(target.x-o.x,target.z-o.y);
    const x=target.x-distance*sin(angle)+shift*cos(angle)-o.x;
    const z=target.z-distance*cos(angle)-shift*sin(angle)-o.y;
    const k=weight*T.MathUtils.smoothstep(2.05-hypot(base.x-o.x,base.z-o.y),0,1.78);
    return step(x,z,yaw+k*atan2(sin(angle-yaw),cos(angle-yaw)),k,seated);
  }
  function finish(){
    if(!planted){
      if(offset.lengthSq()>.000001)step(0,0,yaw,0,false);
      else worker.yaw=yaw;
    }
    worker.last??=new T.Vector3();
    worker.last.copy(model.position);
  }
  return {stand,finish};
}

export function workshopHands(scene){
  const field=harvestField(scene);
  const floor=new Map(),workers=new Map(),hidden=new Set();
  let mask=0,revision,map,objects=[];
  const managed=o=>!!(mask&category(o));
  function drop(actor){
    const worker=workers.get(actor);
    if(!worker)return;
    for(const group of worker.props.values())discard(group);
    workers.delete(actor);
  }
  function reset(){
    field.reset();
    for(const actor of workers.keys())drop(actor);
    for(const {group} of floor.values())discard(group);
    floor.clear();hidden.clear();mask=0;objects=[];
  }
  function sync(state,full){
    if(!mask)return;
    const seen=new Set();
    for(const item of state.objects){
      if(!managed(item))continue;
      seen.add(item.id);
      let entry=floor.get(item.id);
      const before=entry?.item;
      if(entry?.rest&&before.shape===item.shape&&before.frame===item.frame&&
        before.x===item.x&&before.y===item.y&&before.z===item.z){
        entry.item=item;
        continue;
      }
      if(!before||entry.rest||before.shape!==item.shape||before.frame!==item.frame){
        if(entry)discard(entry.group);
        const group=stock(item,true);
        scene.add(group);
        floor.set(item.id,entry={group});
      }
      entry.item=item;
      const p=point(item),rest=item.shape===377&&tableSetting(item,objects);
      if(rest){p.y=rest.base;p.x+=rest.dx||0;}
      entry.group.rotation.y=rest?.yaw||0;
      entry.group.position.copy(p);
    }
    for(const [id,{item,group}] of floor){
      if(!seen.has(id)&&(full||nearby(item,state))){
        discard(group);floor.delete(id);
      }
    }
  }
  function survey(state){
    if(revision!==state.revision||map!==state.map){
      reset();revision=state.revision;map=state.map;
    }
    objects=state.objects;
    const next=mode(state),changed=next!==mask;
    if(changed&&!next){
      for(const {group} of floor.values())discard(group);
      floor.clear();
    }
    field.survey(state);
    mask=next;
    sync(state,true);
    return changed;
  }
  function sample(state){
    if(state.workItems)sync(state,false);
  }
  function begin(time){
    field.step(time);
    hidden.clear();
    for(const worker of workers.values()){
      worker.seen=false;
      for(const group of worker.props.values())group.visible=false;
    }
  }
  function perform(entry,context,state,time,dt,blocked){
    const {o,model,walking,seat}=entry,{move}=context;
    if(!o.work||blocked||o.party||o.hostile||!model.visible||context.battle||o.asleep||o.incapacitated||
      o.hp<=0||o.z>=state.skipLift||context.distance>20||move.warp||state.vision||state.map)return;
    let worker=workers.get(model);
    if(worker&&worker.schedule!==o.schedule){drop(model);worker=null;}
    if(!worker){
      worker={schedule:o.schedule,mem:{},props:new Map(),offset:new T.Vector3(),yaw:model.rotation.y};
      workers.set(model,worker);
    }
    worker.seen=true;
    const hide=item=>{if(item?.id!=null)hidden.add(item.id);};
    function prop(key,source){
      const custom=typeof source==='function';
      const signature=custom?key:source.dye==null?source.shape*256+source.frame:
        `${source.shape}/${source.frame}/${source.dye}`;
      let group=worker.props.get(key);
      if(group&&group.userData.stockId!==signature){discard(group);group=null;}
      if(!group){
        group=custom?source():stock(source,false);
        group.userData.stockId=signature;
        worker.props.set(key,group);
        scene.add(group);
      }
      group.visible=true;
      if(!custom)hide(source);
      return group;
    }
    // Keep a tool where the fingers let go. Its Exult ID remains the
    // interaction target until a move, a new frame, or a world reset.
    function settle(item,group){
      const entry=floor.get(item.id);
      if(!entry||item.held)return false;
      for(const [key,held] of worker.props){
        if(held!==group)continue;
        worker.props.delete(key);
        discard(entry.group);
        entry.group=group;
        group.updateWorldMatrix(true,true);
        entry.rest=new T.Box3().setFromObject(group);
        entry.rest.expandByScalar(.024);
        if(entry.target)entry.target.copy(entry.rest);
        hidden.delete(item.id);
        return true;
      }
      return false;
    }
    const {stand,finish}=stance(worker,model,o,move,dt);
    const ctx={o,model,walking,seat,state,objects,time,dt,mem:worker.mem,point,stand,prop,hide,settle,field};
    context.work=o.schedule===18?bakeMotion(ctx):tradeMotion(ctx);
    finish();
  }
  function end(state){
    for(const [model,worker] of workers){
      if(!worker.seen)drop(model);
      else if(!model.visible)for(const group of worker.props.values())group.visible=false;
    }
    for(const [id,{item,group}] of floor)
      group.visible=item.z<state.skipLift&&!hidden.has(id);
  }
  return {survey,sample,begin,perform,end,managed,reset,drop,
    pose(model,context){if(context.work)workPose(model,context.work);},
    changed:state=>mode(state)!==mask,
    targets(solids,box){
      for(const entry of floor.values()){
        const o=entry.item;
        entry.target=entry.rest??box(o,objects);
        solids.push({o,active:true,box:entry.target,workItem:true});
      }
    }
  };
}
