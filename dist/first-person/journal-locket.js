import {lostForestItem} from './forest-items.js';

const local=(id,name,x,y,place='New Magincia')=>[id,name,{x,y,name:place}];
const henry=local(132,'Henry',2153,2211,'Henry’s house');
const constance=local(133,'Constance',2136,2247,'Constance’s house');
const robin=local(134,'Robin',2244,2348),battles=local(135,'Battles',2242,2346);
const boris=local(130,'Boris',2035,2177,'The Modest Damsel');
const magenta=local(131,'Magenta',2137,2162,'Mayor’s office');
export const locketFlags=[0x17d,0x17e,0x17f,0x184,0x185,0x1cd];

export function locketQuest(has,heard,add,step,pack,partyHas,nearby){
  const returned=has(0x1cd),exposed=has(0x184),found=has(0x17f);
  if(!has(0x17d)&&!found&&!returned&&!exposed)return;
  const steps=[],done=text=>steps.push(step(text,true));
  const visit=(person,text,carry)=>steps.push({...step(text,false,person[2],person),...(carry?{carry}:{})});
  const sale=heard(134,'sell a gold locket');
  const warned=heard(133,'were scoundrels with intent')||heard(133,'my rightful place is with Henry');
  const told=heard(133,'how could I ever have doubted');
  const together=heard(133,'mine heart belongs to only thee');
  const ambush=heard(134,'simply killing thee and taking it')||heard(134,'kill thee dead to protect our secret');
  const rival=nearby.find(o=>[134,135,136].includes(o.npc)&&o.hostile&&o.hp>0);
  done('Henry lost his gift for Constance after speaking to three strangers.');
  if(sale)done('Robin hoped to sell a gold locket to pay for passage.');
  if(has(0x185))done('Battles saw the locket with Robin before they drank at the Modest Damsel.');
  if(has(0x17e))done('Boris kept the locket behind the bar. His hiding place is empty.');
  if(found)done('Magenta gave you the gold locket.');
  if(exposed)done('Robin revealed his plan to sell Constance in Buccaneer’s Den.');
  if(warned)done('You warned Constance about Robin and his men.');
  if(returned)done('You returned the locket to Henry.');
  if(together)done('Henry offered the locket to Constance and she declared her love.');
  else if(told)done('Constance knows Henry kept his promise.');
  // Robin must see the actual locket before Henry takes it. The player
  // can skip that confrontation and still deliver the gift and report it.
  if(ambush&&rival)steps.push(step('Defend yourself against Robin’s band. Use Y in combat to lock on.',false));
  else if(returned){
    if(!told&&!together)visit(constance,'Tell Constance the locket was found.'+(exposed&&!warned?' Ask about the scoundrels, too.':'')+
      ' To catch them together, visit her home between 18∶00 and 21∶00.');
    else if(exposed&&!warned)visit(constance,'Warn Constance about the scoundrels.');
  }else if(found){
    const held=partyHas(pack,955,2);
    if(!held)steps.push(lostForestItem('locket',pack?.leftItems?.locket));
    else if(!exposed&&!pack?.dead?.(134))
      visit(robin,'Show Robin the locket before returning it to Henry if you want to learn his plans.','locket');
    else if(exposed&&!ambush&&!pack?.dead?.(134))
      visit(robin,'Ask Robin about the boat. Be ready for a fight, or take the locket straight to Henry.','locket');
    else visit(henry,'Tell Henry you found the locket. Keep it with the party.','locket');
  }else if(has(0x17e))visit(magenta,'Ask Magenta about the locket and explain that it was stolen.');
  else if(has(0x185))visit(boris,'Ask Boris about the locket at the Modest Damsel.');
  else if(sale||pack?.dead?.(134))visit(battles,'Ask Battles when he last saw the locket.');
  else visit(robin,'Ask the three strangers about the gold locket. Start with Robin.');
  add('locket','Henry’s lost locket','New Magincia',steps);
}
