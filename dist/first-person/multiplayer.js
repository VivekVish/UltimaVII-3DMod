import {sceneSnapshot} from './scene-snapshot.js';
import {hearingDistance,speechLifetime} from './nearby-speech.js';

export const transferVerb=37;

// Only the host runs Exult. Send each player their own neighbourhood,
// never the campaign, installation files or engine heap.
const fields=('x y z map revision radius inside dungeon skipLift day hour minute weather lightning fog overcast '+
  'hero ship moving hp maxHp weapon shield outfit outfitFrames combat torch magicLight locked vision '+
  'wizardEye boarding workItems lastFallenBody reunited reach ranged mana maxMana sextant flags '+
  'waitHours waitReason asleep poisoned paralyzed charmed food moongates ritualItems').split(' ');
const itemFlags=[3,4,5,0x12b,0x1af,0x317,0x32f,0x330,0x333,0x338];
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

export function worldHost(engine,send,remote,changed,journal){
  let players=[],revision,nearby=[];
  const controls=new Map(),views=new Map();
  // Use the complete host roster even when two players are outside each
  // other's scenery snapshots. Never forward a connection's saved identity.
  function locations(state,except=0){
    const result=[];
    for(const {slot,name} of players){
      if(slot===except)continue;
      const at=state?.players?.find(p=>p.slot===slot);
      if(!at?.id)continue;
      const {id,x,y,z,map,dungeon,inside,aboard,vehicle}=at;
      result.push({slot,name,id,x,y,z,map,dungeon,inside,aboard,vehicle});
    }
    return result;
  }
  function vehicles(state){
    return (state?.vehicles??[]).map(v=>({...v,crew:v.crew.flatMap(({slot,id})=>{
      const seat=players.find(p=>p.slot===slot);
      return seat?[{slot,id,name:seat.name}]:[];
    })})).filter(v=>v.parked||v.crew.length);
  }
  function travel(slot,target,id,state){
    if(!locations(state,slot).some(p=>p.slot===target&&p.id===id&&(!p.aboard||p.vehicle)))return -1;
    controls.delete(slot);
    return engine._u7_fp_travel_to(slot,target,id);
  }
  function travelVehicle(slot,id,state){
    if(!state?.vehicles?.some(v=>v.id===id&&v.parked&&v.pilot<0&&!v.crew.length))return -1;
    controls.delete(slot);
    return engine._u7_fp_vehicle_gate(slot,id);
  }
  function roster(next){
    nearby=[];
    if(!!players.length!==!!next.length)engine._u7_fp_coop?.(next.length?1:0);
    const replaced=new Set();
    for(const {slot,identity} of players)if(slot){
      const current=next.find(p=>p.slot===slot);
      if(current&&current.identity===identity)continue;
      if(current)replaced.add(slot);
      views.delete(slot);
      controls.delete(slot);
      if(revision!==undefined)engine._u7_fp_guest(slot,0,-1,0,0,0);
    }
    // The bridge may replace a guest without sending an empty slot first.
    // End that slot's conversations before the new player can see them.
    if(replaced.size)remote?.roster(next.filter(p=>!replaced.has(p.slot)));
    remote?.roster(next);
    players=next;
    journal?.roster(next);
  }
  function input(slot,data,now){
    if(!slot||!players.some(p=>p.slot===slot))return;
    let event;
    try{event=JSON.parse(data);}catch{return;}
    if(event?.type==='reply')return remote?.reply(slot,event);
    if(event?.type==='wake'){
      const view=views.get(slot);
      if(view?.sleeping&&!view.follow)engine._u7_fp_wait_hours(-1);
      return;
    }
    if(event?.type==='packClosed'){
      const view=views.get(slot);
      if(view)view.openPack=null;
      return;
    }
    if(event?.type==='act'){
      const view=views.get(slot),{serial,verb,id,arg,x,y,z}=event;
      if(!view||view.work||![serial,verb,id,arg,x,y,z].every(n=>Number.isInteger(n)&&Math.abs(n)<=0x7fffffff)||
          ![1,2,3,4,5,6,7,8,12,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,transferVerb,38].includes(verb)||serial<1||id<0||
          serial<=view.lastRequest||view.follow)return;
      view.lastRequest=serial;
      view.work={serial,verb,id,arg,x,y,z,now};
      controls.delete(slot);
      return;
    }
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
      if(o.guest&&o.outfit)o.outfit[3]=o.weapon;
    }
  }
  function sample(slot,view,now,state,scene,paused,line){
    const guest=JSON.parse(engine.ccall('u7_fp_guest_state','string',['number','number'],[slot,0]));
    if(guest.ready&&guest.revision!==state.revision)return;
    // Before spawning or while recovering, spectate the host.
    const follow=!guest.ready,live=follow?state:guest;
    view.sleeping=!!live.waitHours;
    let prompt=remote?.snapshot(slot);
    if(view.sleeping&&prompt?.kind==='map'&&prompt.local){
      remote.reply(slot,{type:'reply',serial:prompt.serial,cancel:true});
      prompt=null;
    }
    let receipt,pack;
    const readPack=()=>engine.ccall('u7_fp_guest_pack','string',['number'],[slot]);
    if(follow||view.sleeping||prompt?.slot===slot)view.openPack=null;
    if(view.work?.verb===29||view.work?.verb===36){
      const {serial,verb,id,arg}=view.work;
      const result=follow||paused||prompt||guest.locked||now-view.work.now>=2000?-2:
        verb===36?travelVehicle(slot,id,state):travel(slot,arg,id,state);
      receipt={serial,verb,result};
      view.work=null;
    }else if(view.work){
      const {serial,verb,id,arg,x,y,z,queued}=view.work;
      if(!queued&&!follow&&!paused&&!prompt&&!guest.locked&&now-view.work.now<2000){
        view.work.queued=!!engine._u7_fp_guest_request(slot,serial,verb,id,arg,x,y,z);
      }
      if(!view.work.queued||follow||guest.ack===serial){
        const result=!follow&&guest.ack===serial?guest.result:-5;
        receipt={serial,verb,result};
        if(verb===20&&result===3)receipt.bed=id;
        if(!follow&&(verb<=8||verb===22||verb===38||guest.loot)){
          const contents=readPack();
          receipt.pack=JSON.parse(contents);
          if(view.openPack||result>0&&(verb===22||receipt.pack?.loot)){
            view.openPack=contents;
            view.checked=now;
          }
        }
        if(verb===23||verb===7&&!receipt.pack?.loot)view.openPack=null;
        if(!follow&&result>0&&guest.spellbook&&[7,20,26].includes(verb)){
          receipt.book=JSON.parse(engine.ccall('u7_fp_guest_grimoire','string',['number','number'],[slot,guest.spellbook]));
          if(verb===26&&arg===1)receipt.bookmark=true;
        }
        if(verb===27)receipt.spell=x;
        if(result>0&&verb!==22&&verb!==23){
          changed?.();
          for(const v of views.values())v.poll=-Infinity;
        }
        view.work=null;
      }
    }else if(view.openPack&&!guest.locked&&now-view.checked>=600){
      // A gift, a shared chest or another player's script may change an
      // open pack. Send only the changed contents to its owner.
      view.checked=now;
      const contents=readPack();
      if(contents!==view.openPack){
        view.openPack=contents;
        pack=JSON.parse(contents);
      }
    }
    if(!follow){
      identify(live.objects);
      if(engine._u7_fp_flag)live.flags=Object.fromEntries(itemFlags.map(id=>[id,engine._u7_fp_flag(id)]));
    }
    const old=view.survey;
    const reset=!old||view.follow!==follow||old.map!==live.map||old.ship?.id!==live.ship?.id;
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
    const packet={world:environment(live),follow,objects:actors.changed,order:actors.order,paused,
      players:locations(state,slot),vehicles:vehicles(state),talks:journal?.share(view),
      line:engine._u7_fp_talking?.(0)||remote?.owned?'':line,receipt,pack,
      prompt:prompt?.slot===slot?prompt:undefined};
    // Only the guest's own active party belongs in their controls. Never
    // inherit the host's roster from a scenery refresh or spectator view.
    if(!follow)packet.world.companions=guest.companions;
    const heard=!follow&&remote?.nearby?.(slot,live,state.players,now);
    if(heard?.length)packet.nearby=heard;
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
    nearby=[];
    if(players.length<2||!state?.ready||!scene||scene.revision!==state.revision)return;
    if(revision!==state.revision){
      if(revision!==undefined)remote?.clearNearby?.();
      controls.clear();
      views.clear();
      revision=state.revision;
    }
    nearby=remote?.nearby?.(0,state,state.players,now)??[];
    for(const {slot,name,identity} of players)if(slot){
      let view=views.get(slot);
      if(!view){
        view={lastRequest:0};
        views.set(slot,view);
        if(engine._u7_fp_guest_name)engine.ccall('u7_fp_guest_name',null,['number','string','string'],[slot,name,identity||'']);
      }
      if(paused===view.paused&&now>=view.sent&&now-view.sent<(paused?500:70))continue;
      view.sent=now;
      view.paused=paused;
      const c=controls.get(slot);
      if(!paused&&c&&now-c.now<400){
        engine._u7_fp_guest(slot,1,c.heading,c.run,c.action,c.target);
        if(c.action)c.action=c.target=0;
      }else{
        controls.delete(slot);
        engine._u7_fp_guest(slot,1,-1,0,0,0);
      }
      sample(slot,view,now,state,scene,paused,line);
    }
  }
  return {roster,input,update,identify,locations,vehicles,travel:(target,id,state)=>travel(0,target,id,state),
    get nearby(){return nearby;},
    travelVehicle:(id,state)=>travelVehicle(0,id,state),close:()=>roster([])};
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
  let serial=0,pending=0,receipt,pack;
  let talks=[];
  function command(message){
    send({type:'input',data:JSON.stringify(message)});
  }
  function request(verb,id=0,arg=-1,x=0,y=0,z=0){
    if(pending)return false;
    pending=++serial;
    command({type:'act',serial,verb,id,arg,x,y,z});
    return true;
  }
  function receive(data){
    const packet=JSON.parse(data);
    const {world,paused,line,follow}=packet;
    if(!world||!Number.isInteger(world.revision)||!Number.isFinite(world.x)||!Number.isFinite(world.y)||
        (!follow&&world.hero?.guest!==slot))throw Error('Invalid multiplayer frame');
    if(last&&(world.revision!==last.revision||follow&&!last.follow)){
      if(world.revision!==last.revision)talks=[];
      pending=0;
      receipt=null;
      pack=null;
    }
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
    if(packet.talks)talks.push(packet.talks);
    if(pending&&packet.receipt?.serial===pending){
      receipt=packet.receipt;
      pack=null;
      pending=0;
    }
    if(!pending&&packet.pack)pack=packet.pack;
    actors=merge(actors,packet.objects,packet.order);
    const objects=Array.from(actors.values());
    if(packet.scene){
      const scenery=Array.from(items.values());
      scene={...packet.scene.base,terrain:[],cells,objects:scenery.concat(objects.filter(o=>o.actor))};
      scene.spikes=scenery.filter(o=>o.shape===756);
    }
    const state={...world,ready:1,terrain:[],objects,paused:!!paused,follow:!!follow,prompt:packet.prompt??null,
      nearby:!follow&&Array.isArray(packet.nearby)?packet.nearby.slice(0,6).filter(row=>
        row&&row.slot!==slot&&Number.isInteger(row.slot)&&row.slot>=0&&row.slot<4&&
        Number.isInteger(row.serial)&&Number.isInteger(row.statementId)&&
        typeof row.speaker==='string'&&typeof row.text==='string'&&typeof row.line==='string'&&
        typeof row.statement==='string'&&typeof row.reply==='boolean'&&
        Number.isFinite(row.statementAge)&&row.statementAge>=row.age&&row.age>=0&&row.age<speechLifetime(row)&&
        row.map===world.map&&Number.isFinite(hearingDistance(world,row))&&actors.get(row.id)?.actor):[],
      players:Array.isArray(packet.players)?packet.players.filter(p=>p&&p.slot!==slot).slice(0,3):[],
      // Six ships, two carts and one carpet, including unattended ones.
      vehicles:Array.isArray(packet.vehicles)?packet.vehicles.filter(v=>v?.id&&Array.isArray(v.crew)).slice(0,9):[],
      caption:typeof line==='string'?line.slice(0,1000):''};
    if(!follow){
      const self=world.hero,strike=(self.frame&15)===6;
      Object.assign(state,{hero:{...self,portrait:'classic'},reach:world.reach||1,
        moving:!!last&&(self.x!==last.x||self.y!==last.y),
        swing:((last?.swing||0)+Number(strike&&(last?.hero?.frame&15)!==6)),
        attackDuration:600,attackMs:strike?420:0,impactMs:180});
    }
    last=light=state;
  }
  function read(){
    if(!light)return;
    const sample={scene,light,receipt,pack,talks};
    talks=[];
    receipt=pack=null;
    scene=light=null;
    return sample;
  }
  function drive(now,heading,run,action=0,target=0){
    const key=heading+','+run+','+(action?0:target);
    if(key===previous&&!action&&now-sent<140)return;
    previous=key;
    sent=now;
    send({type:'input',data:JSON.stringify([heading,+run,action,target])});
  }
  return {slot,receive,read,drive,request,command,get pending(){return !!pending;}};
}
