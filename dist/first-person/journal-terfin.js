import {lostForestItem} from './forest-items.js';

const keeper=[183,'Teregus',{x:2072,y:2768,name:'House of the Altars'}];
const trainer=[181,'Inforlem',{x:2100,y:2899,name:'Terfin training hall'}];
const hall={x:2150,y:2840,name:'Terfin Fellowship hall'};
const quan=[185,'Quan',hall];
const sarpling=[188,'Sarpling',{x:2179,y:2864,name:'Sarpling’s shop'}];
const runeb=[184,'Runeb',{x:2152,y:2851,name:hall.name}];
const chest={x:2194,y:2850,name:'Sarpling’s chest'};

export const terfinFlags=[0x23c,0x23f,0x240,0x241,0x242,0x253];

// Teregus checks whether the party read the note. The original narration
// assumes they also took it. Use the same account on screen and in N.
export function terfinStatement(face,text,engine){
  if(face===183&&text==="You hand him the note from Runeb that you found in Sarpling's shop."&&
    engine._u7_fp_party_count?.(797,-1,10)===0)
    return 'You recount the contents of the note from Runeb you found in Sarpling’s shop.';
  return text;
}

export function terfinQuest(has,heard,add,step,pack,partyHas){
  const safe=heard(183,'overjoyed to have avoided damage to the altars');
  if(!safe&&!terfinFlags.some(has))return;
  const visit=(text,person)=>step(text,false,person[2],person);
  const steps=[],done=text=>steps.push(step(text,true));
  const trouble=has(0x23c),rumors=has(0x253),lead=has(0x241);
  const read=has(0x23f),confession=has(0x240);
  const asked=heard(183,'To ask that you confront him with this evidence');
  if(rumors)done('Teregus fears someone plans to destroy the altars.');
  if(trouble)done('The Fellowship and the followers of the old ways are at odds.');
  if(lead)done('Quan named Sarpling among the Fellowship members.');
  if(read)done('The note in Sarpling’s shop links Runeb to the explosives.');
  if(has(0x242))done('Quan refused to believe the accusation.');
  if(confession)done('Sarpling said Runeb meant to frame Quan and take his place.');
  if(asked)done('Teregus asked you to confront Runeb.');

  // The admission, the threat and the award all precede the fight.
  // Only Teregus can confirm the outcome, even if Runeb died earlier.
  if(safe)done('Teregus confirmed that the altars are safe.');
  else if(heard(184,'To need now to kill you!')||pack?.dead?.(184))
    steps.push({...visit('After the fight, ask Teregus about his job, trouble and rumors.',keeper),confirmAltars:true});
  else if(asked)
    steps.push(visit(confession?'Ask Runeb his name, then confront him about framing Quan.':
      'Confront Runeb about the plan to destroy the altars.',runeb));
  else if(read&&!confession)
    steps.push(visit('Ask Sarpling his name, then press him about the note and the plot.',sarpling));
  else if(read&&rumors)
    steps.push(visit('Tell Teregus about the evidence you found in the shop.',keeper));
  else if(!rumors)
    steps.push(visit('Ask Teregus about his job, the trouble and the rumors.',keeper));
  else if(partyHas(pack,797,-1,10))
    steps.push({...step('Read the folded note in your inventory.',false),carry:'folded'});
  else if(pack?.leftItems?.folded)
    steps.push(lostForestItem('folded',pack.leftItems.folded));
  else if(heard(188,'To know nothing about the altars'))
    steps.push(step('Search Sarpling’s chest. You can read the note without taking it.',false,chest));
  else if(lead)
    steps.push(visit('Ask Sarpling about the altar conflicts.',sarpling));
  else if(trouble)
    steps.push(visit('Ask Quan about the Fellowship, the altar conflicts and its members.',quan));
  else steps.push(visit('Ask Inforlem about his job, the other residents and conflicts.',trainer));
  add('altars','The altars of Terfin','Terfin',steps);
}
