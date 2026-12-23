import {inDeceit,deceitMeadow} from './atlas.js';
import {caveTerrain} from './atlas-caves.js';

export const sistersFlags=[0x2db,0x2dc,0x2dd,0x2de];
const entrance={x:2711,y:1111,name:'Dungeon Deceit'};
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
  else if(!restored)steps.push(step('Destroy the Tetrahedron in Deceit to end mage madness before speaking to Amanda. Follow the Time Lord’s mission.',false,entrance));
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
  if(!inDeceit(at))return;
  delete step.point;
  if(id===107){
    step.localHint=at.y<946&&at.x>=2660?
      'Take the east passage beyond the double gate, then go south into the meadow.':
      'Go north past the arrow gallery to the second magic gate. Turn east just beyond the gate.';
  }else if(id)step.localHint=at.x<2638&&at.y>=1075?
    'Speak to '+names[id]+' in the sisters’ camp.':'Follow the west passage south past the arrow gallery to the sisters’ camp.';
  else step.localHint=step.text;
}

export function leaveMeadow(step){
  step.point={x:2695,y:946,name:'North passage'};
  delete step.contact;
  step.localHint='Leave the meadow through the narrow pass to the north.';
}

// Walk only to previously charted ground, without replacing a player pin.
export function sistersTrail(chart,at,step){
  if(!step?.witness||!inDeceit(at)||at.vision||at.wizardEye||at.z!==0||at.caveMarker)return;
  const back=step.witness!==107;
  const [x,y]=back?[2616,1096]:[2695,947];
  if(Math.max(Math.abs(x-at.x),Math.abs(y-at.y))<=(back?8:4))return;
  const r=back?5:2;
  let known=false;
  for(let i=x-r;i<=x+r&&!known;i++)for(let j=y-r;j<=y+r;j++)
    if(caveTerrain(chart,i,j)==='trail'){known=true;break;}
  if(!known)return;
  const leg=chart.connected(at,(u,v)=>Math.max(Math.abs(u-x),Math.abs(v-y))<=r&&
    caveTerrain(chart,u,v)==='trail'&&{x:u,y:v,dungeon:true,name:back?'Sisters’ camp':'Meadow passage'});
  if(leg){
    step.leg=leg;
    step.localHint=(at.walkingRoute?'Following the trail':'Press P to follow the trail')+
      (back?' to the sisters’ camp. Watch for arrows.':' to the meadow passage.');
  }
}
