import {sceneSnapshot} from './scene-snapshot.js';

// Only the host runs Exult. Send each player their own neighbourhood,
// never the campaign, installation files or engine heap.
const fields=('x y z map revision radius inside dungeon skipLift day hour minute weather lightning fog overcast '+
  'hero ship moving hp maxHp weapon shield outfit outfitFrames combat torch magicLight locked vision '+
  'wizardEye boarding workItems lastFallenBody reunited').split(' ');
function environment(state){
  const data={};
  for(const key of fields)if(state[key]!==undefined)data[key]=state[key];
  return data;
}

// Preserve order for picking and construction. Even a light snapshot can
// have dozens of stationary actors and doors. Send each just once until
// it changes, and keep the moving and scenery histories independent.
function delta(objects,previous){
  const next=new Map(),changed=[],order=[];
  for(const o of objects){
    const value=JSON.stringify(o);
    if(previous?.get(o.id)!==value)changed.push(o);
    next.set(o.id,value);
    order.push(o.id);
  }
  return {next,changed,order};
}

export function worldHost(engine,send){
  let players=[],revision;
  const controls=new Map(),views=new Map();
  function roster(next){
    for(const {slot} of players)if(slot&&!next.some(p=>p.slot===slot)){
      views.delete(slot);
      controls.delete(slot);
      if(revision!==undefined)engine._u7_fp_guest(slot,0,-1,0,0,0);
    }
    players=next;
  }
  function input(slot,data,now){
    if(!slot||!players.some(p=>p.slot===slot))return;
    let event;
    try{event=JSON.parse(data);}catch{return;}
    if(!Array.isArray(event)||event.length!==4||!event.every(Number.isInteger))return;
    const [heading,run,action,target]=event;
    if(heading< -1||heading>7||run<0||run>1||action<0||action>3||target<0||target>0x7fffffff)return;
    const last=controls.get(slot);
    // A later direction refresh must not consume a click between frames.
    controls.set(slot,{heading,run,now,action:action||last?.action||0,target:action?target:last?.target||0});
  }
  function identify(objects){
    for(const o of objects)if(o.guest||o.host){
      o.name=players.find(p=>p.slot===(o.guest||0))?.name||'Traveller';
      if(o.guest){
        o.weapon=599;
        if(o.outfit)o.outfit[3]=o.weapon;
      }
    }
  }
  function sample(slot,view,now,state,scene,paused,line){
    const guest=JSON.parse(engine.ccall('u7_fp_guest_state','string',['number','number'],[slot,0]));
    if(guest.ready&&guest.revision!==state.revision)return;
    // Before spawning, while recovering or aboard ship, spectate the host.
    const follow=!guest.ready,live=follow?state:guest;
    if(!follow)identify(live.objects);
    const old=view.survey;
    const reset=!old||view.follow!==follow||old.map!==live.map;
    const moved=reset||old.dungeon!==live.dungeon||old.inside!==live.inside||
      Math.max(Math.abs(old.x-live.x),Math.abs(old.y-live.y))>=8;
    let survey;
    if(follow){
      if(reset||old!==scene)survey=scene;
    }else if(moved||(!paused&&(now-view.poll>=2200||live.lastFallenBody!==old.lastFallenBody))){
      survey=sceneSnapshot(engine,slot);
      if(!survey.ready||survey.revision!==live.revision)return;
      survey.cells=engine.fpGround;
    }
    const actors=delta(live.objects,reset?null:view.actors);
    const packet={world:environment(live),follow,objects:actors.changed,order:actors.order,paused,line};
    if(survey){
      const scenery=delta(survey.objects.filter(o=>!o.actor),reset?null:view.items);
      const cells=reset||survey.x!==old.x||survey.y!==old.y||
        survey.cells.some((cell,i)=>cell!==old.cells[i])?Array.from(survey.cells):undefined;
      packet.scene={reset,base:environment(survey),changed:scenery.changed,order:scenery.order,cells};
      view.survey=survey;
      view.poll=now;
      view.items=scenery.next;
    }
    view.actors=actors.next;
    view.follow=follow;
    const data=JSON.stringify(packet);
    // The bridge has its own heartbeat. Idle rooms need no game traffic.
    if(!survey&&!actors.changed.length&&data===view.previous)return;
    view.previous=survey?null:data;
    send({type:'state',slot,data});
  }
  function update(now,state,scene,paused,line){
    if(players.length<2||!state?.ready||!scene||scene.revision!==state.revision)return;
    if(revision!==state.revision){
      controls.clear();
      views.clear();
      revision=state.revision;
    }
    for(const {slot} of players)if(slot){
      let view=views.get(slot);
      if(!view){view={};views.set(slot,view);}
      if(paused===view.paused&&now>=view.sent&&now-view.sent<(paused?500:70))continue;
      view.sent=now;
      view.paused=paused;
      const c=controls.get(slot);
      if(!paused&&c&&now-c.now<400){
        engine._u7_fp_guest(slot,1,c.heading,c.run,c.action,c.target);
        c.action=c.target=0;
      }else{
        controls.delete(slot);
        engine._u7_fp_guest(slot,1,-1,0,0,0);
      }
      sample(slot,view,now,state,scene,paused,line);
    }
  }
  return {roster,input,update,identify,close:()=>roster([])};
}

function merge(previous,changed,order){
  if(!Array.isArray(order)||order.length>50000||!Array.isArray(changed)||changed.length>50000)
    throw Error('Invalid scene');
  for(const o of changed)previous.set(o.id,o);
  const next=new Map();
  for(const id of order){
    const o=previous.get(id);
    if(!o)throw Error('Missing scene object');
    next.set(id,o);
  }
  return next;
}

// Keep just the latest movement sample and one pending scene. Apply every
// ordered delta even when the renderer skips an intermediate frame.
export function worldGuest(slot,send){
  let items=new Map(),actors=new Map(),cells,scene,light,last,previous='',sent=-Infinity;
  function receive(data){
    const packet=JSON.parse(data);
    const {world,paused,line,follow}=packet;
    if(!world||!Number.isInteger(world.revision)||!Number.isFinite(world.x)||!Number.isFinite(world.y)||
        (!follow&&world.hero?.guest!==slot))throw Error('Invalid multiplayer frame');
    if(packet.scene){
      const {base,reset,changed,order}=packet.scene;
      if(base.radius!==52||base.revision!==world.revision||base.map!==world.map)throw Error('Invalid scene');
      if(reset){items.clear();actors.clear();cells=null;last=null;}
      if(packet.scene.cells){
        if(!Array.isArray(packet.scene.cells)||packet.scene.cells.length!==(base.radius*2+1)**2)
          throw Error('Invalid ground');
        cells=Uint16Array.from(packet.scene.cells);
      }
      if(!cells)return;
      items=merge(items,changed,order);
    }
    if(!cells)return;
    actors=merge(actors,packet.objects,packet.order);
    const objects=Array.from(actors.values());
    if(packet.scene){
      const scenery=Array.from(items.values());
      scene={...packet.scene.base,terrain:[],cells,objects:scenery.concat(objects.filter(o=>o.actor))};
      scene.spikes=scenery.filter(o=>o.shape===756);
    }
    const state={...world,ready:1,terrain:[],objects,paused:!!paused,follow:!!follow,
      caption:typeof line==='string'?line.slice(0,1000):''};
    if(!follow){
      const self=world.hero,strike=(self.frame&15)===6;
      Object.assign(state,{hero:{...self,portrait:'classic'},reach:1,
        moving:!!last&&(self.x!==last.x||self.y!==last.y),
        swing:((last?.swing||0)+Number(strike&&(last?.hero?.frame&15)!==6)),
        attackDuration:600,attackMs:strike?420:0,impactMs:180});
    }
    last=light=state;
  }
  function read(){
    if(!light)return;
    const sample={scene,light};
    scene=light=null;
    return sample;
  }
  function drive(now,heading,run,action=0,target=0){
    const key=heading+','+run;
    if(key===previous&&!action&&now-sent<140)return;
    previous=key;
    sent=now;
    send({type:'input',data:JSON.stringify([heading,+run,action,target])});
  }
  return {receive,read,drive};
}
