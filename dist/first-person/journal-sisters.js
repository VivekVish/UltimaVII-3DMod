import {inDeceit,deceitMeadow} from './atlas.js';
import {caveTerrain} from './atlas-caves.js';
import {deceit as entrance,deceitApproach,deceitPassage} from './deceit-trail.js';

export const sistersFlags=[0x2db,0x2dc,0x2dd,0x2de];
const names={15:'Eiko',48:'Amanda',107:'Iskander'};

export function sistersQuest(has,heard,add,step){
  const eiko=has(0x2dd),amanda=has(0x2de),restored=has(3);
  const tale=heard(48,"trail of our father's murderer")||heard(48,'a vicious and terrible cyclops');
  // Older notebooks can have the full answer without the native flag.
  const learned=has(0x2dc)||has(0x2db)&&heard(107,'I killed Kalideth in self-defense');
  if(!tale&&!has(0x2db)&&!learned&&!eiko&&!amanda)return;
  const steps=[],done=text=>steps.push(step(text,true));
  function seek(id,text){steps.push({...step(text,false,entrance),witness:id});}
  if(tale)done('Amanda and her half-sister are hunting the cyclops who killed their father.');
  if(has(0x2db))done('Eiko named Iskander Ironheart as the killer.');
  if(learned)done('Iskander said Kalideth attacked him in a fit of mage madness. He fought back in self-defense.');
  if(eiko)done('Eiko agreed to give up her revenge.');
  if(amanda)done('Amanda agreed to reconsider her quest for vengeance.');
  if(eiko&&amanda){
    if(heard(15,'We are leaving this dungeon'))done('Eiko said the sisters were ready to leave Deceit.');
  }else if(!has(0x2db))seek(15,'Ask Eiko about the sisters’ quest.');
  else if(!learned)seek(107,'Ask Iskander why he killed their father. Find the meadow beyond the second magic gate in Deceit.');
  else if(!eiko)seek(15,'Tell Eiko why Iskander fought her father. Return to the camp south of the arrow gallery.');
  else if(!restored)steps.push({...step('Destroy the Tetrahedron in Deceit to end mage madness before speaking to Amanda. Follow the Time Lord’s mission.',
    false,entrance),restoreEther:true});
  else seek(48,'Tell Amanda what happened to her father and the source of mage madness.');
  add('sisters','The daughters of Kalideth','Dungeon Deceit',steps);
}

export function sistersArrival(step,at,locate){
  if(!step||!at||at.map||at.wizardEye||at.vision||at.ship)return;
  const id=step.witness;
  if(deceitMeadow(at)){
    if(id===107){
      const pos=locate(id);
      if(Number.isInteger(pos)&&pos>=0){
        step.point={x:pos%4096,y:Math.floor(pos/4096),name:names[id]};
        step.contact=[id,names[id],step.point];
      }else delete step.point;
      step.localHint='Look for the cyclops in the meadow. Ask about Eiko and Amanda, then their father.';
    }else leaveMeadow(step);
    return;
  }
  if(!inDeceit(at)){
    if(!at.dungeon&&step.point?.name===entrance.name)deceitApproach(step,at);
    return;
  }
  delete step.point;
  if(step.restoreEther){
    if(!at.caveMarker){
      const route=at.etherealRing&&deceitPassage(at,'generator');
      if(route)return Object.assign(step,route);
      step.caveTurn={pause:'Track the Time Lord’s mission in N to restore the ether.'};
    }
    step.localHint=step.text;
    return;
  }
  if(id){
    const route=deceitPassage(at,id===107?'meadow':'camp');
    if(route){
      Object.assign(step,route);
      if(route.caveTurn.pause&&id!==107&&at.x<2624&&at.y>=1093){
        const npc=(at.actors??at.objects)?.find(o=>o.npc===id);
        step.localHint=step.caveTurn.pause='Speak to '+names[id]+' in the sisters’ camp.';
        if(npc)step.caveTurn.face=Math.atan2(npc.x-at.x,at.y-npc.y);
      }
      return;
    }
  }
  if(id===107){
    step.localHint=at.y<946&&at.x>=2660?
      'Take the east passage beyond the double gate, then go south into the meadow.':
      'Go north past the arrow gallery to the second magic gate. Turn east just beyond the gate.';
  }else if(id)step.localHint=at.x<2638&&at.y>=1075?
    'Speak to '+names[id]+' in the sisters’ camp.':'Follow the west passage south past the arrow gallery to the sisters’ camp.';
  else step.localHint=step.text;
}

export function leaveMeadow(step){
  step.point={x:2695,y:944,name:'North passage'};
  step.approach={...step.point,z:0,range:0,turn:0};
  delete step.contact;
  step.localHint='Leave the meadow through the narrow pass to the north.';
}

// Walk only to previously charted ground, without replacing a player pin.
export function sistersTrail(chart,at,step){
  if(!step?.witness||!inDeceit(at)||at.vision||at.wizardEye||at.z!==0)return;
  const back=step.witness!==107;
  const name=back?'Sisters’ camp':'Meadow passage';
  let leg=at.caveMarker;
  // The journal refreshes while walking. Retain that same temporary
  // destination all the way in, and never replace a player's marker.
  if(leg){
    if(!leg.instruction||leg.name!==name)return;
  }else{
    // Row 944 is a cave mouth. Stop on its north side so the player
    // can make the crossing into the meadow.
    const [x,y]=back?[2616,1096]:[2695,943];
    if(Math.max(Math.abs(x-at.x),Math.abs(y-at.y))<=(back?8:1))return;
    const walked=(u,v)=>(back?Math.max(Math.abs(u-x),Math.abs(v-y))<=5:
      v===y&&u>=2694&&u<=2697&&caveTerrain(chart,u,v+1)==='threshold')&&caveTerrain(chart,u,v)==='trail';
    let known=false;
    for(let i=x-5;i<=x+5&&!known;i++)for(let j=y-5;j<=y+5;j++)
      if(walked(i,j)){known=true;break;}
    if(!known)return;
    leg=chart.connected(at,(u,v)=>walked(u,v)&&{x:u,y:v,dungeon:true,name,turn:Math.PI,
      instruction:back?'Look for '+names[step.witness]+' in the sisters’ camp.':'Walk south into the meadow.'});
  }
  if(leg){
    step.leg=leg;
    step.localHint=at.x===leg.x&&at.y===leg.y?leg.instruction:
      (at.walkingRoute?'Following the trail':'Press P to follow the trail')+
      (back?' to the sisters’ camp. Watch for arrows.':' to the meadow passage.');
  }
}
