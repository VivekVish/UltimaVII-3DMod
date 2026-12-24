import {lostForestItem} from './forest-items.js';

export const jhelomFlags=[0x164,0x165,0x167,0x168,0x16a,0x16e,0x16f,0x170,0x17a,0x186];
const inn={x:235,y:2550,name:'The Bunk and Stool'};
const bar={...inn,x:275,y:2588};
const field={x:401,y:2509,name:'Duelling field'};
const sprell=[124,'Sprellic',inn],kliftin=[121,'Kliftin',{x:405,y:2537,name:'Kliftin’s shop'}];
const syria=[126,'Syria',field],ophelia=[122,'Ophelia',bar],daphne=[123,'Daphne',bar];
const visit=(step,person,text)=>step(text,false,person[2],person);

function commission(step,elapsed){
  // 0479 tests timer zero > 2 in whole game hours. A missing timer has
  // unpredictable results in usecode, so never promise a collection time.
  const remaining=3-elapsed;
  const text=elapsed==null||elapsed<0?'Ask Kliftin about the false flag.':
    remaining<=0?'Ask Kliftin for the finished false flag.':
    'Kliftin is sewing. Wait '+remaining+(remaining===1?' hour':' hours')+' with K, then ask about the false flag.';
  return visit(step,kliftin,text);
}

export function jhelomQuests(has,heard,add,step,pack,partyHas,nearby){
  // Daphne has no equivalent of Ophelia’s 165. Her receipt line follows
  // delivery of the red markers. Loose markers alone prove no wager.
  const red=has(0x17a)||heard(123,'exchange this marker for thy winnings');
  const blue=has(0x165)||has(0x16f);
  const peace=has(0x16a)&&has(0x164);
  const story=has(0x186),pledged=has(0x170),crafted=has(0x168),ordered=has(0x167);
  const lead=has(0x16e)||story||pledged||ordered||crafted||peace;
  if(!lead&&!red&&!blue)return;
  const dead=id=>!!pack?.dead?.(id);
  const fallen=dead(124),won=[125,126,127].every(dead);
  if(lead){
    const steps=[step('Three fighters challenged Sprellic over a missing honor flag.',true)];
    if(pledged)steps.push(step('You agreed to stand as Sprellic’s champion.',true));
    if(ordered)steps.push(step('Kliftin agreed to make a duplicate of the flag.',true));
    if(crafted)steps.push(step('You collected the replacement flag from Kliftin.',true));
    if(peace)steps.push(step('Syria took the flag and called off the duels.',true));
    else if(won)steps.push(step('All three challengers are dead.',true));
    if(fallen)steps.push(step('Sprellic is dead.',true));
    else if(peace||won){
      if(heard(124,'forever in thy debt'))steps.push(step('Sprellic thanked you for saving his life.',true));
      else steps.push({...visit(step,sprell,'Tell Sprellic he is safe now.'),safe:true});
    }else if(crafted){
      if(!partyHas(pack,286))steps.push(lostForestItem(286,pack?.leftItems?.[286]));
      else steps.push({...visit(step,syria,'Return the honor flag to Syria before fighting.'),carry:286});
    }else if(ordered)steps.push(commission(step,pack?.elapsed?.(0)));
    else if(pledged){
      const challengers=[syria,[127,'Timmons',field],[125,'Vokes',field]].filter(([id])=>!dead(id));
      const opponent=challengers.find(([id])=>nearby.some(o=>o.npc===id&&o.hostile&&o.hp>0));
      if(opponent)steps.push(step('Defend Sprellic against '+opponent[1]+'. Use Y in combat to lock on.',false));
      else if(challengers.some(([id])=>nearby.some(o=>o.npc===id&&o.hp<=0)))
        steps.push(step('A challenger is unconscious. The contest remains unsettled.',false));
      else steps.push(visit(step,challengers[0],'Speak to '+challengers[0][1]+' at the duelling field between noon and 3 pm. The challenge is to the death.'));
    }else if(story)steps.push(visit(step,kliftin,'Ask Kliftin about Sprellic and how to dissuade the fighters, or offer to be Sprellic’s champion.'));
    else steps.push(visit(step,sprell,'Ask Sprellic what happened and hear his story.'));
    add('sprellic','Sprellic’s duels','Jhelom',steps);
  }
  function wager(person,color,frame,paid,eligible,condition){
    const name=person[1],carry=frame?'redBet':'blueBet';
    const steps=[step('You wagered with '+name+' that '+condition+'.',true)];
    if(paid)steps.push(step(name+' paid your winnings.',true));
    else if(peace&&!eligible)steps.push(step('The duels were called off. There are no winnings to collect.',true));
    else if(!frame&&fallen&&!eligible)steps.push(step('Sprellic died before his challengers.',true));
    else if(frame&&won&&!eligible)steps.push(step('Sprellic survived the duels.',true));
    else if(!partyHas(pack,921,frame))steps.push(lostForestItem(carry));
    else if(eligible)steps.push({...visit(step,person,'Take all your '+color+' markers to '+name+' and ask about winnings. Collect 20 gold per marker in one payment.'),carry});
    else steps.push({...step('Keep the '+color+' markers until the outcome is known. Each winning marker pays 20 gold.',false),carry});
    add('wager-'+name.toLowerCase(),name+'’s wager','Jhelom',steps);
  }
  if(blue)wager(ophelia,'blue',0,has(0x16f),won,'Sprellic would defeat all three challengers');
  if(red)wager(daphne,'red',1,has(0x17a),fallen,'Sprellic would die');
}
