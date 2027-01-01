// Only the host runs Exult. The wire carries the visible neighbourhood
// and player commands, never a campaign, installation file or engine heap.
// Keep the scene order (used by picking and construction) across deltas.
const fields=('x y z map revision radius inside dungeon skipLift day hour minute weather lightning fog overcast '+
  'hero ship moving hp maxHp weapon shield outfit outfitFrames combat torch magicLight locked vision '+
  'wizardEye boarding workItems lastFallenBody reunited').split(' ');
function environment(state){
  const data={};
  for(const key of fields)if(state[key]!==undefined)data[key]=state[key];
  return data;
}

export function worldHost(engine,send){
  let players=[],survey,previous=new Map(),sent=0,revision,wasPaused=false;
  const controls=new Map();
  function roster(next){
    for(const {slot} of players)if(slot&&!next.some(p=>p.slot===slot)){
      controls.delete(slot);
      if(revision!==undefined)engine._u7_fp_guest(slot,0,-1,0,0,0);
    }
    // A new arrival needs a complete baseline before receiving any deltas.
    if(next.some(p=>p.slot&&!players.some(old=>old.slot===p.slot)))survey=null;
    players=next;
  }
  function input(slot,data,now){
    if(!slot||!players.some(p=>p.slot===slot))return;
    let event;
    try{event=JSON.parse(data);}catch{return;}
    if(!Array.isArray(event)||event.length!==4||!event.every(Number.isInteger))return;
    const [heading,run,action,target]=event;
    if(heading< -1||heading>7||run<0||run>1||action<0||action>2||target<0||target>0x7fffffff)return;
    const last=controls.get(slot);
    // A later direction refresh must not consume a click between frames.
    controls.set(slot,{heading,run,now,action:action||last?.action||0,target:action?target:last?.target||0});
  }
  function sceneData(scene){
    const reset=!survey||survey.revision!==scene.revision||survey.map!==scene.map;
    const next=new Map(),changed=[],order=[];
    for(const o of scene.objects){
      if(o.actor)continue;
      const value=JSON.stringify(o);
      if(reset||previous.get(o.id)!==value)changed.push(o);
      next.set(o.id,value);
      order.push(o.id);
    }
    const cells=reset||scene.x!==survey.x||scene.y!==survey.y||
      scene.cells.some((cell,i)=>cell!==survey.cells[i])?Array.from(scene.cells):undefined;
    previous=next;
    survey=scene;
    return {reset,base:environment(scene),changed,order,cells};
  }
  function update(now,state,scene,paused,line){
    if(players.length<2||!state?.ready||!scene||scene.revision!==state.revision)return;
    if(survey&&paused===wasPaused&&sent<=now&&now-sent<(paused?500:70))return;
    wasPaused=paused;
    if(revision!==state.revision){
      controls.clear();
      revision=state.revision;
    }
    for(const {slot} of players)if(slot){
      const c=controls.get(slot);
      if(!paused&&c&&now-c.now<400){
        engine._u7_fp_guest(slot,1,c.heading,c.run,c.action,c.target);
        c.action=c.target=0;
      }else{
        controls.delete(slot);
        engine._u7_fp_guest(slot,1,-1,0,0,0);
      }
    }
    const packet={world:environment(state),objects:state.objects,paused,line};
    if(scene!==survey)packet.scene=sceneData(scene);
    send({type:'state',data:JSON.stringify(packet)});
    sent=now;
  }
  function identify(objects){
    for(const o of objects)if(o.guest){
      o.name=players.find(p=>p.slot===o.guest)?.name||'Traveller';
      o.weapon=599;
      if(o.outfit)o.outfit[3]=o.weapon;
    }
  }
  return {roster,input,update,identify,close:()=>roster([])};
}

// A guest keeps just one pending scene and the latest movement sample.
// Skip superseded frames without ever skipping a scenery delta.
export function worldGuest(slot,send){
  let items=new Map(),cells,scene,light,last,previous='',sent=-Infinity;
  function receive(data){
    const packet=JSON.parse(data);
    const {world,objects,paused,line}=packet;
    if(!world||!Number.isInteger(world.revision)||!Number.isFinite(world.x)||!Number.isFinite(world.y)||
        !Array.isArray(objects)||objects.length>50000)throw Error('Invalid multiplayer frame');
    if(packet.scene){
      const {base,reset,changed,order}=packet.scene;
      if(!Array.isArray(order)||order.length>50000||!Array.isArray(changed)||base.radius!==52||
          base.revision!==world.revision)throw Error('Invalid scene');
      if(reset){items.clear();cells=null;}
      if(packet.scene.cells){
        if(!Array.isArray(packet.scene.cells)||packet.scene.cells.length!==(base.radius*2+1)**2)
          throw Error('Invalid ground');
        cells=Uint16Array.from(packet.scene.cells);
      }
      if(!cells)return; // A late join can race a broadcast to existing players.
      for(const o of changed)items.set(o.id,o);
      const next=new Map();
      const scenery=order.map(id=>{
        const o=items.get(id);
        if(!o)throw Error('Missing scene object');
        next.set(id,o);
        return o;
      });
      items=next;
      scene={...base,terrain:[],cells,objects:scenery.concat(objects.filter(o=>o.actor))};
      scene.spikes=scenery.filter(o=>o.shape===756);
    }
    if(!cells)return;
    const self=objects.find(o=>o.guest===slot);
    const follow=!self||!world.hero||world.vision||world.ship;
    const state={...world,ready:1,terrain:[],objects,paused:!!paused,follow,
      caption:typeof line==='string'?line.slice(0,1000):''};
    if(!follow){
      state.objects=objects.filter(o=>o!==self);
      state.objects.push({...world.hero,aboard:0,party:1,host:1});
      Object.assign(state,{hero:{...self,portrait:'classic'},x:self.x,y:self.y,z:self.z,
        atEdge:Math.max(Math.abs(self.x-world.x),Math.abs(self.y-world.y))>=18,
        hp:self.hp,maxHp:self.maxHp,outfit:self.outfit,outfitFrames:self.outfitFrames,
        weapon:self.weapon,shield:0,reach:1,moving:!!last&&(self.x!==last.x||self.y!==last.y),
        combat:!!world.combat||(self.frame&15)===6,
        swing:((last?.swing||0)+Number((self.frame&15)===6&&(last?.hero?.frame&15)!==6)),
        attackDuration:600,attackMs:(self.frame&15)===6?420:0,impactMs:180});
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
