import {lostForestItem} from './forest-items.js';

const contact=(id,name,x,y,place)=>[id,name,{x,y,name:place}];
const commander=contact(195,'Lord John-Paul',1428,2742,'Serpent’s Hold');
const innkeeper=contact(199,'Sir Denton',1473,2760,'The Hallowed Dock');
const smith=contact(196,'Sir Richter',1446,2712,'Armoury');
const healer=contact(201,'Lady Leigh',1417,2729,'Healer’s quarters');
const captain=contact(197,'Sir Horffe',1420,2744,'Serpent’s Hold');
const tory=contact(200,'Lady Tory',1492,2727,'Lady Tory’s quarters');
const jordan=contact(198,'Sir Jordan',1441,2823,'Serpent’s Hold');
const provisioner=contact(194,'Lady Jehanne',1508,2729,'Provisions');
const knight=contact(193,'Sir Pendaran',1462,2779,'Serpent’s Hold');
const shrine={x:840,y:2552,name:'Shrine of Honor'};
const cradle={x:1489,y:2727,name:'Riky’s cradle'};
const recognition='set him back gently in the cradle';

export function rikyResting(child,objects,talks){
  if(child?.shape!==730||(child.frame&31)!==2||!onMattress(child))return false;
  return objects.some(isCradle)&&talks.some(t=>t.lines.some(l=>!l.reply&&l.face===200&&l.text.includes(recognition)));
}
const isCradle=o=>o.shape===992&&o.x===cradle.x&&o.y===cradle.y&&o.z===0;
const onMattress=o=>o.x>=1488&&o.x<=1489&&o.y>=2725&&o.y<=2727&&o.z===2;

// Remember an actual placement on the empty cradle when the room unloads.
// A loose child, the wrong frame and a bag on the same tile do not qualify.
export function checkCradle(spot,objects){
  if(!spot||spot.stored||spot.map||spot.dungeon||!onMattress(spot))return false;
  const bed=objects.find(isCradle);
  const child=objects.find(o=>o.shape===730&&(o.frame&31)===2&&o.x===spot.x&&o.y===spot.y&&o.z===spot.z);
  if(bed||child)spot.cradled=!!(bed&&child);
  return !!spot.cradled;
}

export function rikyQuest(has,heard,add,step,pack,partyHas,objects){
  if(!has(0x277))return;
  // Refusal and success both set 278. Only the latter includes the request
  // to put Riky down. The same baby stays in the party's belongings.
  const thanked=heard(200,recognition);
  if(has(0x278)&&!thanked)return;
  const steps=[step('Lady Tory said harpies took her son Riky.',true)];
  const held=partyHas(pack,730,2),spot=pack?.leftItems?.[730];
  const home=!held&&checkCradle(spot,objects);
  if(thanked)steps.push(step('Lady Tory recognized her son and asked you to lay him in his cradle.',true));
  if(home&&thanked)steps.push(step('Riky is back in his cradle.',true));
  else if(held&&thanked)steps.push({...step('Open Inventory, choose Place and set Riky gently in the cradle.',false,cradle),carry:730});
  else if(held)steps.push({...step('Tell Lady Tory you found Riky. Keep him with the party.',false,tory[2],tory),carry:730});
  else if(spot)steps.push(lostForestItem(730,spot));
  else if(thanked)steps.push(step('Return Riky to the cradle in Lady Tory’s quarters.',false,cradle));
  else steps.push(step('Search the Shrine of Honor for Riky. Watch for harpies.',false,shrine));
  add('riky','Lady Tory’s missing child','Serpent’s Hold',steps);
}

export const statueFlags=[0x259,0x25c,0x25d,0x25e,0x25f,0x260,0x261,0x262,0x265,0x276];

export function statueQuest(has,heard,add,step,pack,partyHas){
  if(!has(0x25e)&&!has(0x261))return;
  const lead=heard(199,'the one who searched the statue');
  const chips=has(0x259),blood=has(0x25f),wounded=has(0x265);
  const witness=has(0x25c),testimony=has(0x25d),confession=has(0x276),reported=has(0x261);
  // Saying no leaves 260 set even if the Avatar insists later.
  if(has(0x260)&&!heard(195,'best way to begin is by speaking with Sir Denton')&&
     !lead&&!chips&&!blood&&!witness&&!testimony&&!confession&&!reported)return;
  const steps=[],done=text=>steps.push(step(text,true));
  const visit=(person,text)=>steps.push(step(text,false,person[2],person));
  const advice=heard(199,'good idea to visit Lady Tory');
  const nervous=heard(200,'Sir Jordan becoming a bit nervous');
  done('Someone defaced Lord British’s statue in the commons.');
  if(lead)done('Denton said Richter searched the statue.');
  if(chips)done('Richter gave you the red-flecked stone chips.');
  if(blood)done('Leigh identified gargoyle blood on the fragments.');
  if(has(0x262))done('You accused Sir Horffe on the strength of the blood alone.');
  if(wounded)done('Horffe said he was wounded trying to stop the vandal.');
  if(heard(197,'scuffling with an armed knight'))done('In the dark Horffe made out an armed knight.');
  if(nervous)done('Tory noticed Sir Jordan seemed nervous.');
  if(witness)done('Jordan thinks he heard Lady Jehanne cry out that night.');
  if(testimony)done('Lady Jehanne said Sir Pendaran defaced the statue.');
  if(confession)done('Pendaran admitted defacing the statue in protest.');
  // Both replies about asking forgiveness follow the confession.
  // Jehanne’s evidence also allows a direct report without confronting him.
  if(reported){
    done('Lord John-Paul accepted your report and will reprimand Sir Pendaran.');
    if(heard(195,'Now I must apologize to Sir Horffe'))done('John-Paul said he owes Horffe an apology.');
  }else if(confession)visit(commander,'Report Sir Pendaran to Lord John-Paul and name the witness.');
  else if(testimony)visit(knight,'Confront Sir Pendaran about the statue, or report Lady Jehanne’s account to Lord John-Paul.');
  else if(witness)visit(provisioner,'Ask Lady Jehanne about the commons.');
  else if(nervous)visit(jordan,'Ask Sir Jordan about the statue and what he heard that night.');
  else if(advice)visit(tory,'Ask Lady Tory what she noticed after the statue was damaged.');
  else if(wounded)visit(innkeeper,'Tell Denton about the fragments and the gargoyle blood.');
  else if(blood)visit(captain,'Ask Sir Horffe about the statue and the blood on the fragments.');
  else if(chips){
    if(partyHas(pack,815,4))
      steps.push({...step('Ask Lady Leigh about her job, then have her examine the stone chips.',false,healer[2],healer),carry:815});
    else steps.push(lostForestItem(815,pack?.leftItems?.[815]));
  }else if(lead)visit(smith,'Ask Sir Richter about the statue and the evidence he found.');
  else visit(innkeeper,'Ask Sir Denton his name, then ask for help investigating the statue.');
  add('statue','The defaced statue','Serpent’s Hold',steps);
}
