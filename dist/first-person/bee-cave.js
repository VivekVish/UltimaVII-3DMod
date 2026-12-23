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
    step.localHint=at.y>=555&&Math.abs(at.x-392)<=4?'Walk south into the forest.':
      at.caveMarker?.name==='Cave marker'?'Honey collected. Clear your marker in J to follow the exit route.':
      'Honey collected. Press P to retrace your path to the entrance.';
    return;
  }
  const close=at.objects?.some(o=>o.shape===772&&o.movable&&!o.hidden&&!o.invisible&&
    Math.hypot(o.x-at.x,o.y-at.y)<=5&&Math.abs(o.z-at.z)<=2);
  step.localHint=close?'Look down. Press E to take loose honey.':
    'Search the hive for loose honey. J shows the passages you’ve explored.';
}
