import {gateChamber} from './atlas.js';

// The chamber has no dungeon ceiling. Approach each socket from the
// floor outside the triangular barrier. Leave the raised portal alone.
const sockets=[
  {x:2600,y:2588,stand:[2600,2586],name:'spherical'},
  {x:2593,y:2600,stand:[2591,2600],name:'cube-shaped'},
  {x:2607,y:2600,stand:[2609,2600],name:'tetrahedral'}
];
// If a roof covers the room, guide the cave walker around the raised
// platform too. The barrier itself is absent from the static map.
const paths=sockets.map(({stand})=>({bounds:[2585,2585,2614,2627],goals:[stand],
  blocked:(x,y)=>x>=2593&&x<=2607&&y>=2587&&y<=2601}));
const inRoom=o=>gateChamber({x:o.x,y:o.y,z:o.z,map:0});
const pedestal=(o,frame)=>o.shape===577&&o.z===1&&!o.actor&&o.frame===frame&&
  o.x===sockets[frame].x&&o.y===sockets[frame].y;

// 03d5 places a specific prism on a specific socket. 082e checks the
// coordinates, two lifts of separation, and the frame, then removes
// 168 only when all three match. A loose item next to a base isn't set.
export function mountedPrism(objects,frame){
  const {x,y}=sockets[frame];
  return objects.some(o=>pedestal(o,frame))&&objects.some(o=>o.shape===981&&o.z===3&&
    o.frame===frame&&o.x===x&&o.y===y&&!o.actor);
}

export function chamberPassage(step,at){
  const {objects=[],actors=objects}=at;
  const gap=(x,y)=>Math.max(Math.abs(at.x-x),Math.abs(at.y-y));
  function stop(pause,focus){
    step.localHint=pause;
    if(at.dungeon)step.caveTurn={pause,focus};
    else step.routePause=pause;
  }
  function approach(name,x,y,action,focus,range=0,path){
    const here=gap(x,y)<=range;
    const hint=here?action:(at.walkingRoute?'Walking to the ':'Press P to approach the ')+name+'.';
    step.localHint=hint;
    if(at.dungeon){
      if(here)return stop(action,focus);
      const turn=path&&at.caveGuide?.(at.z?{...at,z:0}:at,path);
      step.caveTurn=turn??{x,y,range};
    }else{
      step.point={x,y,name};
      step.approach={...step.point,z:0,range,focus};
    }
  }
  // Hook's death advances 01fa. An unconscious guard can remain in
  // the room after the confrontation is over.
  const hook=actors.find(o=>o.npc===291&&o.shape===506&&o.hostile&&inRoom(o));
  if(hook?.asleep)return stop('Hook is down but still alive. Use Y to lock on to him and X to strike.');
  const batlin=actors.some(o=>o.actor&&o.shape===403&&inRoom(o));
  if(actors.some(o=>o.hostile&&inRoom(o)&&(o.hp??1)>0&&(batlin||hook||gap(o.x,o.y)<=5)))
    return stop(hook?'Defeat Hook and defend your party at the Black Gate.':'Defend yourself against the attackers at the Black Gate.');
  // The arrival is inside both 0608 and 06a9. If the party stepped
  // away early, return to their overlap south of the raised platform.
  if(!step.threshold||batlin){
    const hint='Confront the Fellowship at the Black Gate.';
    if(gap(2600,2603)<=4)return stop(hint);
    return approach('Fellowship',2600,2607,hint);
  }
  if(at.combat)return stop('Leave combat with C to fit the prisms.');
  // Keep the order stable as the party walks around the barrier.
  const vacant=[1,0,2].filter(i=>!mountedPrism(objects,i));
  if(vacant.length){
    const loose=i=>objects.find(o=>o.shape===981&&o.frame===i&&!o.actor&&!o.hidden&&!o.invisible&&inRoom(o));
    for(const i of vacant){
      const base=objects.find(o=>pedestal(o,i));
      if(!base)continue;
      const {name,stand}=sockets[i];
      if(!step.prisms?.[i]){
        const item=loose(i);
        if(!item)continue;
        return approach(name+' prism',item.x,item.y,'Press R to pick up the '+name+' prism.',
          {id:item.id,x:item.x,y:item.y,height:item.z*.5+.21},2);
      }
      return approach(name+' prism socket',stand[0],stand[1],
        (3-vacant.length)+' / 3 prisms fitted. Press E to fit the '+name+' prism.',
        {id:base.id,x:base.x,y:base.y,height:1.24},0,paths[i]);
    }
    return stop('Find the missing '+sockets[vacant[0]].name+' prism for the empty socket.');
  }
  if(objects.some(o=>o.shape===168&&inRoom(o)))return stop('All three prisms are in place. Wait for the barrier to fall.');
  // Both 0303 and the portal crossing (06dc) can end the story.
  // Never pin a destination or aim at either choice here.
  return stop(step.wand&&step.advice&&objects.some(o=>o.shape===305&&o.x===2601&&o.y===2594)?
    'To destroy the Gate, aim at it and press E to ready Rudyom’s Wand. You can also choose Use in your inventory.':
    'The way is clear. Decide what to do at the Black Gate.');
}
