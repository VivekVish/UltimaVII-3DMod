import {lostForestItem} from './forest-items.js';

const rankin=[250,'Rankin',{x:2776,y:1491,name:'Moonglow Fellowship hall'}];
const clerk=[156,'Balayna',{x:2760,y:1499,name:'Moonglow Fellowship hall'}];
export const rankinFlags=[0x1d8,0x20a,0x20b,0x20c,0x20d,0x20e,0x20f,0x210];

export function rankinQuest(has,heard,add,step,pack,partyHas){
  const warned=has(0x1d8),reported=has(0x20a),missing=has(0x20c);
  const died=has(0x20d),sent=has(0x20e),told=has(0x210);
  if(!warned&&!reported&&!missing&&!died&&!sent&&!told)return;
  const steps=[];
  const done=text=>steps.push(step(text,true));
  const ask=text=>steps.push(step(text,false,rankin[2],rankin));
  if(warned)done('Balayna overheard Rankin question the Fellowship’s motives.');
  if(reported)done('You told Rankin about Balayna’s doubts.');
  if(sent)done('Rankin gave you a vial of liqueur for Balayna.');
  // The script can remove the clerk while the party still holds the
  // vial. Distinguish that disappearance from witnessing her death.
  if(died||told){
    done('Balayna died after opening the vial.');
    if(told){
      done('You told Rankin that Balayna died.');
      if(has(0x20f)){
        done('Rankin suggested investigating the merchant.');
        ask('Decide what to tell Rankin about the travelling merchant.');
      }else if(heard(250,'the murder has been avenged')){
        done('Rankin accepted your report about the merchant.');
      }
    }else ask('Ask Rankin about Balayna and the liqueur.');
  }else if(missing){
    done('Balayna has disappeared.');
    if(heard(250,'She has conveniently stopped breathing'))
      done('The Cube compelled Rankin to admit that Balayna is dead.');
    else if(heard(250,'She has left for Britain on important business'))
      done('Rankin claims she left for Britain on business.');
    else if(heard(250,'Actually, I know exactly where she is'))
      ask('Ask Rankin where Balayna is.');
    else if(heard(250,'I have not seen her in some time'))
      done('Rankin claims he has not seen Balayna lately.');
    else ask('Ask Rankin what happened to Balayna.');
  }else if(sent){
    if(partyHas(pack,749,30)){
      steps.push({...step('Decide whether to give Balayna the liqueur.',false,clerk[2],clerk),carry:749});
    }else steps.push(lostForestItem(749,pack?.leftItems?.[749]));
  }else if(!reported){
    if(heard(250,'when she is not around'))ask('Rankin will only discuss the accusation away from Balayna.');
    else ask(has(0x20b)?'Decide whether to tell Rankin what Balayna heard.':
      'Ask Rankin his name before deciding whether to share Balayna’s warning.');
  }
  add('balayna','Balayna’s warning','Moonglow',steps);
}
