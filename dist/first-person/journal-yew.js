import {beeMouth,honeyLead,hiveTurn,hiveExit,inBeeCave} from './bee-cave.js';
import {juliusReceipt} from './journal-britain.js';

const nastassia=[75,'Nastassia',{x:1461,y:1384,name:'Cove'}];
const garden=[114,'Abbey gardener',{x:329,y:377,name:'Abbey garden'}];
const healer=[108,'Reyna',{x:264,y:406,name:'Healer’s house'}];
const kreg=[245,'Kreg',{x:333,y:309,name:'Empath Abbey'}];
const grave={name:'Abbey cemetery',x:228,y:233};
const forestBook={name:'The Forest of Yew',x:344,y:301};
const courtBook={name:'High Court records',x:392,y:310};
const ranger=[10,'Forest ranger',{x:402,y:580,name:'Ranger’s hut'}];

export const yewFlags=[0xe0,0xe1,0xe2,0x129,0x128,0x139,0x15c,0x12f,0x159,0x152,0x2d3,0x2d4];

export function yewQuests(has,heard,add,step,packOf,partyHas,monk,emp){
  const visit=(text,contact)=>step(text,false,contact[2],contact);
  const done=text=>step(text,true);
  // The song, the request, the Emp's account and the return to Cove
  // are distinct. The player may have met the Emps before any of them.
  if(has(0xe0)||has(0xe2)){
    const asked=has(0xe2);
    const steps=[asked?done('Nastassia asked you to find out what happened to her father.'):
      visit(has(0xe1)?'Ask Nastassia about Yew.':'Ask Nastassia about Julius.',nastassia)];
    if(asked){
      const burial=heard(242,'brought to the Abbey to be buried');
      const stone=packOf?.read?.(715,0,3);
      const forest=packOf?.read?.(642,-1,58);
      const honey=partyHas(packOf,772);
      if(burial)steps.push(done('Taylor heard that Julius was buried at the abbey.'));
      if(stone)steps.push(done('Julius’s resting place is in the abbey cemetery.'));
      if(has(0x129)){
        steps.push(done('Trellek told you what happened to Julius.'));
        steps.push(heard(75,juliusReceipt)?
          done('Nastassia heard the truth about her father.'):
          visit('Bring the news of her father to Nastassia.',nastassia));
      }else if(has(0x154)){
        steps.push(visit('Ask the Emps in the Deep Forest about Julius.',emp));
      }else if(!burial&&!stone){
        steps.push({...visit('Ask about Julius at Empath Abbey in Yew. Ask the monk his name first.',monk),burial:true});
      }else if(forest&&(honey||heard(241,'We take honey when they sleep')||
        heard(241,'Bees let us have honey')||heard(10,'And I like their honey'))){
        // The book describes shy herbivores. A player who found the
        // honey independently needn't unlock Taylor's Wisps conversation.
        steps.push(honey?
          {...visit('Look for the Emps in the Deep Forest. Try offering them honey.',emp),honey:'return',carry:772}:
          {...step('The Emps shy away from people. Look for honey in Bee Cave to offer as a gift.',false,beeMouth),honey:'search'});
      }else if(has(0x138)){
        // Only Taylor's Wisps conversation opens the Emps topic.
        steps.push(honeyLead(step,heard,honey,monk,emp));
      }else if(forest){
        steps.push(visit('Taylor wrote about the Emps. Look for witnesses in the Deep Forest.',emp));
      }else if(!stone){
        steps.push(step('Look for Julius’s headstone in the abbey cemetery.',false,grave));
      }else{
        steps.push(step('Look for clues about the forest’s inhabitants in Taylor’s book at the abbey.',false,forestBook));
      }
    }
    add('julius','Nastassia’s father','Cove',steps);
  }

  if(has(0x128)){
    const steps=[done('Reyna wishes there were more flowers on her mother’s grave.')];
    // Her offer is spent even if the party declines aid. The original
    // acceptance of a bouquet remains in the conversation history.
    if(has(0x139)||heard(108,'Her eyes light up as she sees the bouquet of flowers')){
      steps.push(done('Reyna accepted the flowers for her mother.'));
      if(has(0x139))steps.push(done('Reyna offers half price on her next consultation. Declining aid uses the offer too.'));
    }else if(partyHas(packOf,999,4)){
      steps.push(visit('Bring the bouquet to Reyna.',healer));
    }else{
      steps.push(visit(has(0x15c)?'Recover the bouquet or ask the gardener for another.':
        'Ask the gardener at Empath Abbey about buying flowers for Reyna.',garden));
    }
    add('flowers','Flowers for Reyna','Yew',steps);
  }

  // The ranger can be the first lead. The couple keep their cover until
  // Papa answers the question unlocked by the conversation about caves.
  const babies=heard(241,'live in cave since babies');
  if(babies||has(0x152)||has(0x2d4)||has(0x2d3)){
    const steps=[];
    if(babies)steps.push(done('Papa says he and Mama have lived in Bee Cave since infancy.'));
    if(has(0x2d4)){
      steps.push(done('The two hermits came from Yew.'));
      if(heard(241,'My real name is Murray')||heard(241,'I am Murray')&&heard(255,'My name is Myrtle'))
        steps.push(done('Their names are Murray and Myrtle.'));
    }else if(has(0x2d3)){
      steps.push(step('Papa believes you hunt bees. He refuses to tell you more.',false));
    }else if(!has(0x152)){
      steps.push({...visit('Ask the forest ranger about the mountains and caves near his hut.',ranger),leaveHive:true});
    }else{
      if(heard(10,'former citizens of Yew'))steps.push(done('Tseramed thinks the hermits once lived in Yew.'));
      const hunting=packOf?.party?.has?.(10);
      steps.push({...step(hunting?'Speak to the two hermits without the bee hunter present.':
        'Find the hermits in Bee Cave. Ask how long they have lived there.',false,beeMouth),hermits:true,hunting});
    }
    add('hermits','The hermits of Bee Cave','Yew',steps);
  }

  const escaped=heard(245,'for helping in mine escape!');
  const exposed=heard(245,'Found me out, didst thou?');
  const records=has(0x159),request=has(0x12f);
  const knows=heard(245,'My name is Kreg')||request;
  if(request||records||escaped||exposed){
    const steps=[];
    if(request)steps.push(done('Kreg asked for a potion of invisibility for his studies.'));
    const aimi=heard(114,'I am afraid I do not know of such a person');
    const taylor=heard(242,'That name does not sound familiar');
    if(aimi)steps.push(done('Aimi has never heard of Kreg.'));
    if(taylor)steps.push(done('Taylor does not recognize Kreg’s name.'));
    if(records)steps.push(done('The High Court records list Kreg as an alias of Kellin, a wanted thief.'));
    if(escaped)steps.push(done('Kreg drank the potion and escaped.'));
    else if(exposed)steps.push(done('Kreg admitted his disguise when you confronted him.'));
    else if(records)steps.push(visit(knows?'Confront Kreg at the abbey.':'Look for Kreg at the abbey. Ask the monks their names.',kreg));
    else if(aimi||taylor)steps.push(step('Check the High Court records in Yew before giving Kreg anything.',false,courtBook));
    else if(partyHas(packOf,340,7))steps.push(visit('Decide whether to give Kreg the black potion. Speak to him again for “give potion” or ask the other monks about him first.',kreg));
    else{
      steps.push(visit('Ask the other monks about Kreg or seek an invisibility potion from Nicodemus.',garden));
    }
    add('kreg','Kreg’s studies','Yew',steps);
  }
}

export function hermitArrival(step,at){
  if(!inBeeCave(at)){
    if(step.hermits&&!at.dungeon&&Math.abs(at.x-beeMouth.x)<=7&&at.y>=560&&at.y<=569)
      step.localHint='Walk north into the cave.';
    return;
  }
  delete step.point;
  delete step.contact;
  if(step.leaveHive){
    step.caveTurn=hiveExit(at);
    step.localHint=at.y>=555&&Math.abs(at.x-392)<=4?'Walk south into the forest.':
      at.caveMarker?.name==='Cave marker'?'Clear your cave marker in J to retrace your path.':
      'Press P to retrace your path to the entrance.';
  }else if(step.hermits&&!step.hunting){
    const papa=(at.actors??at.objects)?.find(o=>o.npc===241&&Math.hypot(o.x-at.x,o.y-at.y)<8);
    if(papa||Math.max(Math.abs(at.x-408),Math.abs(at.y-502))<=3){
      step.localHint=papa?'Ask Papa about the cave, the bees and life with Mama.':'Look for Papa and Mama in this chamber.';
      step.caveTurn={pause:step.localHint,face:papa&&Math.atan2(papa.x-at.x,at.y-papa.y)};
    }else{
      step.localHint=at.walkingRoute?'Following the passage to the hermits.':
        'Press P to take the eastern passage to the hermits.';
      step.caveTurn=hiveTurn(at,true);
    }
  }
}
