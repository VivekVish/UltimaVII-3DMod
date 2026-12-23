import {destard,inDestard,inUnicornCave,unicornEntrance} from './journal-destard.js';

export const caveFlags=[0x2d0,0x2d1,0x2d7,0x2e0];
const northDespise={name:'Northern entrance to Despise',x:887,y:816};

export function caveQuests(has,heard,add,step){
  // 04fd clears the refusal when it is reported. Only the explanation
  // of the test unlocks the new topic with Lasher. His own question
  // about the Avatar is independent of Cosmo's request.
  const refused=has(0x2d0),willing=has(0x2d1),proof=has(0x2e0);
  const reported=heard(253,'Nothing shall keep me from my beloved Ophelia');
  const search=heard(253,'I am looking for a way to -prove-');
  if(has(0x2d7)||search||refused||reported||willing||proof){
    const steps=[],done=text=>steps.push(step(text,true));
    if(proof)done('Cosmo wants to prove his virtue to Ophelia by touching a unicorn.');
    else if(search)done('Cosmo is searching for a way to prove his virtue.');
    if(refused||reported)done('Lasher refused to help the men searching for him.');
    if(reported)done('Cosmo heard Lasher’s refusal and vowed to keep looking.');
    if(willing)done('Lasher agreed to help Cosmo if he proves sincere.');
    else if(!proof)steps.push({...step((refused?'Tell Cosmo about Lasher’s refusal. ':'')+
      'Ask Cosmo about his search with Cairbre nearby, then ask about proof and purity.',false,destard),seeking:253});
    else steps.push({...step('Ask Lasher about bachelorhood and explain why Cosmo wants the test. Use the southern entrance to Destard.',false,unicornEntrance),seeking:254});
    add('cosmo','Cosmo and the unicorn','Dungeon Destard',steps);
  }

  // 046e has only a greeting flag. Use Garok's own account, including
  // the separate decisions about directions and the reagent offer.
  const lost=heard(110,'lost in this dungeon')||heard(110,'and now I am lost')||
    heard(110,'cannot find my way out')||heard(110,'Dost thou know the way out?');
  const directions=heard(110,'You tell Garok how to get out of the dungeon.');
  const vanished=heard(110,'Garok turns, intones a spell, and vanishes.');
  if(lost||directions||vanished){
    const steps=[step('Garok Al-Mat lost his way in the mountains.',true)];
    if(directions)steps.push(step('You gave Garok directions out of the dungeon.',true));
    if(heard(110,'Good. One less thing I have to carry.'))steps.push(step('Garok gave you his spare reagents.',true));
    else if(heard(110,'Thou dost not have the room.'))steps.push(step('There was no room for Garok’s reagents.',true));
    else if(heard(110,'Suit thyself. Thanks anyway.'))steps.push(step('You declined Garok’s reagents.',true));
    if(vanished)steps.push(step('Garok cast a spell and vanished.',true));
    else if(directions)steps.push(step('Answer Garok’s offer of reagents.',false));
    else steps.push({...step('Ask Garok about being lost and the way out of the dungeon.',false,northDespise),seeking:110});
    add('garok','Garok’s way home','Dungeon Despise',steps);
  }
}

export function caveArrival(step,at,locate){
  if(!step||!at||at.map!==0||at.wizardEye||at.vision||at.ship)return;
  if(step.seeking===110){
    if(!at.dungeon)return;
    delete step.point;
    const pos=locate(110);
    if(Number.isInteger(pos)&&pos>=0){
      const x=pos%4096,y=Math.floor(pos/4096);
      if(Math.max(Math.abs(at.x-x),Math.abs(at.y-y))<=20){
        step.point={x,y,name:'Garok'};
        step.contact=[110,'Garok',step.point];
      }
    }
    return;
  }
  if(!step.seeking)return;
  const south=step.seeking===254;
  const northCave=inDestard(at),southCave=inUnicornCave(at);
  if(!northCave&&!southCave)return;
  // The chambers have no connecting passage. Never point through the
  // rock at the other party or substitute a nearby surface position.
  delete step.point;
  if(south!==southCave){
    step.localHint=south?'Ask Lasher about Cosmo. Leave Destard and take the southern entrance.':
      'Leave the unicorn cave to the south. Look for Cosmo inside the northern entrance to Destard.';
    return;
  }
  const pos=locate(step.seeking);
  if(Number.isInteger(pos)&&pos>=0){
    const point={x:pos%4096,y:Math.floor(pos/4096),name:south?'Lasher':'Cosmo'};
    const distance=Math.max(Math.abs(at.x-point.x),Math.abs(at.y-point.y));
    if(distance<=20&&(south?inUnicornCave:inDestard)({...point,dungeon:true,map:0})){
      step.point=point;
      step.contact=[step.seeking,point.name,point];
      step.localHint=step.text;
      return;
    }
  }
  step.localHint=south?'Ask Lasher about Cosmo. Go north into the cavern and look to the east.':
    'Look for Cosmo and his friends. Take the west passage near the northern entrance, then turn south.';
}
