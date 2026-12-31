// The location given by Taylor in 04f2. The tunnel and the forest above
// it use the same map coordinates.
export const beeMouth={name:'Bee Cave',x:392,y:563};
export const inBeeCave=({map,dungeon,x,y})=>!map&&!!dungeon&&x>=164&&x<=427&&y>=451&&y<=560;

// Only 0138 is latched by the engine. The Emps and Bee Cave topics can be
// passed over entirely, so use the recorded answers for those two leads.
export function honeyLead(step,heard,carrying,monk,emp){
  const directions=heard(242,'Bee Cave is located to the southwest of the Abbey.');
  const story=directions||heard(242,'honey in my pack')||heard(242,'The honey from the caves');
  if(carrying)return {...step(story?'Bring honey to the Emps in the Deep Forest.':
    'Find the Emps in the Deep Forest.',false,emp[2],emp),honey:'return',carry:story?772:undefined};
  if(directions)return {...step('Collect honey for the Emps in Bee Cave.',false,beeMouth),honey:'search'};
  return step(story?'Ask the monk about “Emps” again, then “Bee Cave”.':
    'Ask the monk about the Emps.',false,monk[2],monk);
}

// This shortcut is offered only on a direct aim in the hive. A lock on
// an enemy takes priority because it already uses U to change targets.
export function hiveTarget(state,hover,focused){
  if(focused||!hover||hover.pickable||hover.fleeing||state.ship||state.map)return false;
  if(!hover.actor)return !!hover.movable&&hover.shape===772&&inBeeCave(state);
  return hover.shape===494&&(inBeeCave(state)||
    Math.hypot(state.x-beeMouth.x,state.y-beeMouth.y)<=10);
}

// The entrance meets a fork. The hermits live off the east branch,
// while the honey galleries are beyond several more forks to the west.
// Give the walker one bend at a time. It still has to chart the floor
// and check each step, including the loose rocks in the narrow turns.
const trail=[
  [200,457],[200,487],[312,487],[312,504],[330,504],
  [330,520],[376,520],[376,536],[408,536],[408,502]
].map(([x,y])=>({x,y,range:1}));
export function hiveTurn({x,y},east){
  // The middle of a bend may be occupied. Once alongside it, aim
  // down the next lane instead of insisting on that exact square.
  const here=trail.findIndex(p=>Math.max(Math.abs(p.x-x),Math.abs(p.y-y))<=p.range);
  if(here>=0)return trail[here+(east?1:-1)];
  if(y>=540&&x>=380)return {x:392,y:536,range:1};
  if(x>=404&&y<532)return east?trail.at(-1):trail.at(-2);
  if(x>=380&&y>=516&&y<524)return trail[6];
  // The three blind cross-passages end beside other tunnels. Rejoin
  // the long gallery before turning along it in either direction.
  if(x>=228&&x<308&&y>=468&&(y<484||y>=492))return {x,y:487,range:1};
  if(x>=212&&x<220&&y>=460&&y<476)return {x:216,y:457,range:1};
  // The east edge of the west honey chamber extends one tile farther
  // at its southern end. Round the divider on the north side first.
  if(x<=188&&y>=460&&east)return {x:176,y:457,range:1};
  if(x<196||y<460&&x>=204)return east?trail[0]:undefined;
  // Snap to the nearest straight leg. At a shared endpoint prefer the
  // outgoing leg, including when resuming after combat at a corner.
  let nearest=Infinity,turn;
  for(let i=1;i<trail.length;i++){
    const a=trail[i-1],b=trail[i],goal=east?b:a;
    const gap=Math.hypot(Math.max(a.x-x,0,x-b.x),
      Math.max(Math.min(a.y,b.y)-y,0,y-Math.max(a.y,b.y)));
    if(gap<nearest||east&&gap===nearest){nearest=gap;turn=goal;}
  }
  return turn;
}

const entrance={bounds:[164,451,427,559],goals:[[392,559]]};
export function hiveExit(at){
  if(at.caveMarker)return;
  if(at.y===559&&at.x>=390&&at.x<=393)return {pause:'Walk south into the forest.',face:Math.PI};
  return at.caveGuide?.(at,entrance);
}

export function honeyArrival(step,at){
  if(!inBeeCave(at)){
    if(step.honey==='search'&&!at.dungeon&&!at.ship&&Math.abs(at.x-beeMouth.x)<=8&&at.y>=560&&at.y<=570)
      step.localHint='Walk north through the cave mouth.';
    return;
  }
  // A forest bearing cuts straight through the rock. Stay on the explored
  // cave chart until the party is outdoors again.
  delete step.point;
  delete step.contact;
  if(step.honey==='return'){
    step.caveTurn=hiveExit(at);
    step.localHint=at.y>=555&&Math.abs(at.x-392)<=4?'Walk south into the forest.':
      at.caveMarker?.name==='Cave marker'?'Honey collected. Clear your marker in J to follow the exit route.':
      'Honey collected. Press P to retrace your path to the entrance.';
    return;
  }
  const honey=at.objects?.filter(o=>o.shape===772&&o.movable&&!o.hidden&&!o.invisible&&Math.abs(o.z-at.z)<=2);
  const close=honey?.find(o=>Math.hypot(o.x-at.x,o.y-at.y)<=5);
  if(close){
    step.localHint='Look down. Press E to take loose honey.';
    step.caveTurn={pause:step.localHint,focus:{x:close.x,y:close.y,id:close.id,height:.2}};
    return;
  }
  step.caveTurn=hiveTurn(at,false);
  if(!step.caveTurn){
    // Both honey chambers are visible to the engine from the fork.
    // If the nearer one is empty, take the western passage instead.
    let goal={x:228,y:457};
    if(at.x<=188)goal=at.y<460?{x:176,y:468}:{x:171,y:468};
    else if(!honey?.some(o=>o.x>=224)&&honey?.some(o=>o.x<176))goal={x:176,y:457};
    if(goal.x===at.x&&goal.y===at.y){
      step.localHint='Search this chamber for loose honey.';
      step.caveTurn={pause:step.localHint};
      return;
    }
    step.caveTurn=goal;
  }
  step.localHint=at.walkingRoute?'Following the passages to the honey galleries.':
    'Press P to follow the passages to the honey galleries.';
}
