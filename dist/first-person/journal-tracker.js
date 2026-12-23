import {samePoint,activeStep,locateSpeaker} from './chronicle.js';

// A journal pin belongs to the adventure. It temporarily takes precedence
// over a manually chosen route until tracking ends or the player marks
// another destination in the atlas.
export function createTracker(history,atlas,readQuests,notify,guide){
  let last='',prior=null,tracked=null,list=[],next=0,destination,local=false;
  // A search inside the current room has no map pin. An unrelated waypoint
  // would steer the player out of the room before the search is finished.
  const searchHere=step=>!!(step?.localHint&&!step.point);
  function set(id,point){
    history.choose(id,point);
    tracked=list.find(q=>q.id===id)??null;
    local=searchHere(activeStep(tracked));
    atlas.pin(point??null,local);
    destination=atlas.destination;
  }
  function update(now,force=false){
    const fresh=history.takeRestore();
    if(!force&&!fresh&&now<next)return;
    next=now+480;
    if(fresh){
      prior=null;last='';local=false;
      atlas.pin(history.point);
      destination=atlas.destination;
    }else if((history.point||history.track)&&!samePoint(destination,atlas.destination)){
      // A manual atlas edit wins, even while the objective is unchanged.
      history.choose(null,null);
      tracked=null;local=false;
    }
    list=readQuests();
    const id=history.track;
    if(id){
      const quest=list.find(q=>q.id===id);
      const step=activeStep(quest);
      if(!quest||quest.complete||!step)set(null,null);
      else if(!samePoint(history.point,step.point)||local!==searchHere(step))set(id,step.point);
      else tracked=quest;
    }else{
      tracked=null;
      if(history.point?.npc){
        const latest=locateSpeaker(history.point,guide);
        if(!samePoint(history.point,latest))set(null,latest);
      }
    }
    // A moving witness steers the compass without creating new alerts.
    // Spending a reward (e.g. Reyna's offer) can change the notes on a
    // completed quest. Only the transition to completion merits a toast.
    const changes=new Map(list.map(q=>[q.id,q.complete?'complete':JSON.stringify(q.steps,['text','done'])]));
    const signature=JSON.stringify([...changes]);
    if(prior&&last!==signature){
      const q=list.find(q=>prior.get(q.id)!==changes.get(q.id));
      if(q)notify(q.complete?'Quest complete':prior.has(q.id)?'Quest updated':'New quest',q.title);
    }
    prior=changes;
    last=signature;
  }
  return {
    update,
    get quests(){return list;},
    get tracked(){return tracked;},
    toggleQuest(quest){
      history.carpet?.select(false);
      if(history.track===quest.id)set(null,null);
      else set(quest.id,activeStep(quest)?.point);
    },
    togglePlace(point){
      history.carpet?.select(false);
      if(!history.track&&samePoint(history.point,point))set(null,null);
      else set(null,point);
    }
  };
}
