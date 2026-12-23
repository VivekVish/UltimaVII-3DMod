const zelda=[152,'Zelda',{x:2703,y:1541,name:'Lycaeum'}];
const brion=[248,'Brion',{x:2872,y:1487,name:'Observatory'}];
const nelson=[249,'Nelson',{x:2710,y:1568,name:'Lycaeum'}];
const phearcy=[163,'Phearcy',{x:2843,y:1646,name:'The Friendly Knave'}];

export const scholarsFlags=[0x1d9,0x1da,0x1db,0x1dc,0x1e3,0x1fa];

export function scholarsQuest(has,heard,add,step,pack,partyHas){
  const visit=(text,person)=>step(text,false,person[2],person);
  const done=text=>step(text,true);
  const asked=has(0x1da),declined=has(0x1db),admitted=has(0x1dc),willing=has(0x1e3);
  const askZelda='Ask Zelda about her work as advisor, the townspeople and Brion.';

  // 04a3 offers the meal in dialogue only. Phearcy can ask for the
  // story as soon as Zelda confides in us, even without an earlier deal.
  const offer=heard(163,'Find out what their story is');
  const paid=has(0x1d9);
  if(offer||paid||asked&&heard(163,'Hast thou discovered the reason for Zelda')){
    const steps=[];
    if(offer)steps.push(done('Phearcy offered a meal and drinks for news of Zelda and Brion.'));
    if(paid)steps.push(done('Phearcy heard the story and rewarded the party.'));
    else if(!asked)steps.push(visit(askZelda,zelda));
    else steps.push(visit(heard(163,'When thou art carrying less weighty things')?
      'Make room for the meal and drinks, then return to Phearcy.':
      'Decide what to tell Phearcy. He serves at the Friendly Knave from noon to 9 pm.',phearcy));
    add('gossip','A meal at the Friendly Knave','Moonglow',steps);
  }

  // The two brothers can be approached in either order. Zelda's reply
  // to Brion and Nelson's final thanks have no corresponding flag.
  const request=heard(152,'Wilt thou agree to tell him for me');
  const praise=heard(249,'I think she is quite beautiful');
  if(!request&&!asked&&!declined&&!praise&&!admitted&&!willing)return;
  const toldZelda=declined&&heard(152,'I thank thee for trying');
  const toldNelson=willing&&heard(249,'for bringing this joyful message');
  const steps=[];
  if(asked)steps.push(done('Zelda asked you to speak to Brion for her.'));
  else if(request)steps.push(done('Zelda confided that she likes Brion.'));
  if(declined)steps.push(done('Brion has time only for his observations.'));
  if(toldZelda)steps.push(done('Zelda thanked you for trying.'));
  if(admitted)steps.push(done('Nelson admitted his feelings for Zelda.'));
  if(willing)steps.push(done('Zelda is willing to give Nelson a chance.'));
  if(toldNelson)steps.push(done('Zelda’s answer delighted Nelson.'));

  if(asked&&!declined)steps.push(visit('Ask Brion his name, then tell him how Zelda feels.',brion));
  else if(declined&&!toldZelda)steps.push(visit('Tell Zelda what Brion said.',zelda));
  else if(willing){
    if(!toldNelson)steps.push(visit('Tell Nelson how Zelda responded.',nelson));
  }else if(admitted)steps.push(visit(has(0x1fa)?'Tell Zelda how Nelson feels.':
    'Ask Zelda her name, then tell her how Nelson feels.',zelda));
  else if(praise||toldZelda)steps.push(visit(praise?
    'Ask Nelson about Zelda and why he calls her beautiful.':
    'Ask the head of the Lycaeum about his assistant, Zelda.',nelson));
  else steps.push(visit(askZelda,zelda));
  add('scholars','Zelda and the scholars','Moonglow',steps);
}
