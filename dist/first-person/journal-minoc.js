import {lostForestItem} from './forest-items.js';

const jakher=[95,'Jakher',{x:1544,y:420,name:'The Checquered Cork'}];
const karl=[89,'Karl',{x:1812,y:629,name:'Minoc mountains'}];
const julia=[8,'Julia',{x:1649,y:343,name:'Julia’s workshop'}];
const mayor=[91,'Burnside',{x:1571,y:277,name:'Mayor’s house'}];
const shipwright=[90,'Owen',{x:1411,y:504,name:'Minoc shipyard'}];
const plans={x:1826,y:659,name:'Owen’s ship plans'};

export const monumentFlags=[0xf8,0x10b,0x120,0xfd,0xf7];

const artisan=[86,'Xanthia',{x:1572,y:388,name:'Artists’ Guild'}];
const branch=[81,'Elynor',{x:1493,y:371,name:'Minoc Fellowship hall'}];
const master=[119,'De Snel',{x:457,y:2505,name:'Library of Scars'}];
export const sawmillFlags=[0x122,0x125,0x16c];

// The approach egg unlocks Xanthia's question even if the site has since
// been cleared. Neither taking the lamp nor examining the pictures is a
// prerequisite. Keep this evidence separate from Rutherford's Hook lead.
export function sawmillQuests(has,heard,add,step,pack,partyHas,objects){
  const seen=pack?.sawmill??[],identified=has(0x125),confronted=has(0x16c);
  if(!has(0x122)&&!identified&&!confronted&&!seen.length)return;
  const done=text=>step(text,true);
  const visit=(person,text)=>step(text,false,person[2],person);
  const steps=[];
  if(heard(91,'Frederico and Tania were not actually residents'))
    steps.push(done('Mayor Burnside named the victims as Frederico and Tania.'));
  if(seen.includes('north'))steps.push(done('You examined the man in the purple sash at the north end of the mill.'));
  if(seen.includes('south'))steps.push(done('You examined the woman in the blue skirt at the south end of the mill.'));
  if(identified){
    steps.push(done('Xanthia recognized her work. The Fellowship commissioned the candelabra.'));
    if(heard(81,'Hook and Forskis are getting careless'))
      steps.push(done('Elynor admitted the candelabra was left behind by mistake and named Hook and Forskis.'));
    else if(heard(81,'Its design incorporates our three tenets'))
      steps.push(done('Elynor confirmed the design stands for Unity, Trust and Worthiness.'));
    else steps.push(visit(branch,'Ask Elynor about the candelabra at the sawmill.'));
  }else if(has(0x122)){
    const floor=objects.find(o=>o.shape===636&&o.x===1663&&o.y===479&&o.z===0&&!o.hidden&&!o.invisible);
    if(floor&&!partyHas(pack,636)){
      steps.push(step('Examine the scene. Take the serpentine dagger west of the bodies with R before the mill is cleared.',
        false,{x:floor.x,y:floor.y,name:'Serpentine dagger'}));
    }else steps.push(visit(artisan,'Ask Xanthia about her job, the candelabras and the Fellowship. Describe the one at the murder site.'));
  }
  add('sawmill','Evidence at the sawmill','Minoc',steps);

  // 0477 checks for any 636 in the party. Other copies exist, so never
  // attribute a particular weapon to the mill merely from its shape.
  const held=partyHas(pack,636),spot=pack?.leftItems?.[636];
  if(!confronted&&!held&&!spot)return;
  const blade=[done('A snake is engraved on the blade of the serpentine dagger.')];
  if(confronted)blade.push(done('De Snel said the dagger was stolen from the Library of Scars. He turned on you.'));
  else if(!held)blade.push(lostForestItem(636,spot));
  else blade.push({...visit(master,'Ask De Snel about his job, the Library of Scars and its weaponry. Visit the school in the morning or after 3 pm. Prepare for a fight.'),carry:636});
  add('serpentine','The serpentine dagger','Jhelom',blade);
}

export function monumentQuest(has,heard,add,step,pack,partyHas){
  const visit=(text,person)=>step(text,false,person[2],person);
  const done=text=>step(text,true);
  const loss=has(0xf8),lead=has(0x10b),offered=has(0x120);
  const review=has(0xfd),cancelled=has(0xf7);
  const dispute=heard(95,'statue to be built of Owen')||heard(91,'plans for a monument of Owen')||
    heard(8,'wanted to build a statue of Owen')||heard(90,'building a monument here in mine honor');
  if(!dispute&&!loss&&!lead&&!offered&&!review&&!cancelled)return;
  const steps=[];
  if(dispute)steps.push(done('Minoc plans to put up a statue of Owen, the shipwright.'));
  if(loss)steps.push(done('Jakher said Karl’s brother died aboard a ship Owen built.'));
  if(lead)steps.push(done('Karl kept the plans for the ships that sank.'));
  if(review)steps.push(done('Julia found a flaw that could make the ships capsize.'));
  if(cancelled){
    // The mayor's decision opens a conversation. Only the last part of
    // that conversation ends the story, with no separate completion flag.
    steps.push(done('Mayor Burnside has called off the statue.'));
    steps.push(heard(90,'the greatest shipwright who ever lived, is dead')?
      done('Owen took his own life after hearing the news.'):
      visit('Tell Owen about the mayor’s decision. Ask about the deaths, then decide whether to discuss the tribute.',shipwright));
  }else if(review){
    // Burnside relies on Julia’s judgment even if she has since left
    // the party or the player put the plans away.
    steps.push(visit('Tell Mayor Burnside what Julia found in the plans.',mayor));
  }else if(lead&&partyHas(pack,797,-1,11)){
    const together=pack?.party?.has?.(8);
    const action=together?step('Speak to Julia in your party about the plans.',false):
      visit('Ask Julia to examine the ship plans.',julia);
    steps.push({...action,carry:'plans'});
  }else if(offered){
    const spot=pack?.leftItems?.plans;
    steps.push(spot?lostForestItem('plans',spot):
      step('Collect the plans in Karl’s cabin southeast of the BMC office.',false,plans));
  }else if(lead||loss){
    steps.push(visit(lead?'Ask Karl about Julia and where to find the plans.':
      'Ask Karl about his brother and Owen’s ships.',karl));
  }else{
    steps.push(visit('Ask Jakher about the monument. Choose “name”, then “Minoc” and “Owen”.',jakher));
  }
  add('monument','Owen’s monument','Minoc',steps);
}
