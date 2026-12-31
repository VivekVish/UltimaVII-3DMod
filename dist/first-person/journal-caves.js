import {destard,destardArrival,inDestard,inUnicornCave,unicornEntrance} from './journal-destard.js';
import {caveTerrain} from './atlas-caves.js';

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

const cosmo={bounds:[640,1825,721,1887],goals:[[651,1864]]};
const lasher={bounds:[800,2176,863,2255],goals:[[839,2203]]};
const unicornExit={bounds:lasher.bounds,goals:[[823,2255]]};
// The sliding metal walls in the north room are a dead end. Take the
// lower doorway and skirt the caltrops along the west edge of the hall.
const garok={bounds:[724,800,927,1023],goals:[[734,899]],
  blocked:(x,y)=>x>=789&&x<=794&&y>=903&&y<=904||
    y>=870&&y<=873&&(x===758||x===765||x===771)};
const passage={bounds:[868,668,977,853],goals:[[919,852]]};
const lever={bounds:passage.bounds,goals:[[871,790]]};
const stop=(pause,face)=>({pause,face});
const near=(at,x,y,r)=>Math.max(Math.abs(at.x-x),Math.abs(at.y-y))<=r;

// The schedule gives the chamber, not a fixed speaker location. Switch
// to the current position only on connected floor. Never walk onto an NPC.
export function caveContact(at,point,text){
  const chart=at.caveMap;
  if(!point||!near(at,point.x,point.y,20))return;
  const {x,y}=point;
  const floor=(i,j)=>!chart||['floor','trail'].includes(caveTerrain(chart,i,j));
  if(!floor(x,y)||chart&&!chart.connected(at,(i,j)=>i===x&&j===y,20))return;
  const walk={x,y,range:1,rejoin:true};
  const dx=x-at.x,dy=y-at.y,distance=Math.max(Math.abs(dx),Math.abs(dy));
  if(distance>3)return walk;
  // A short route around a column is still too far to talk through it.
  for(let i=1;i<distance;i++)
    if(!floor(at.x+Math.round(dx*i/distance),at.y+Math.round(dy*i/distance)))return walk;
  return stop(text,Math.atan2(dx,at.y-y));
}

function garokTurn(at){
  const {x,y,objects=[]}=at;
  if(x<868||y>857)return at.caveGuide?.(at,garok);
  // The north entry is separated from the mage by a sliding wall
  // and a water channel. Don't assume a switch was pulled or a board
  // is still in place merely because the party crossed here before.
  if((x<876||x<908&&(y>=804||y<783))&&objects.some(o=>o.x===876&&(o.y===791||o.y===795)&&o.shape===303&&o.solid)){
    if(near(at,869,790,4))return stop('Use the switch on the west wall with E, then press P.',Math.atan2(869-x,y-790));
    return at.caveGuide?.(at,lever);
  }
  if(near(at,919,852,2))return stop('Cross the water to the south, then press P on the far bank.',Math.PI);
  return at.caveGuide?.(at,passage);
}

export function caveArrival(step,at,locate){
  if(!step?.seeking||at?.map!==0||!at.dungeon||at.wizardEye||at.vision||at.ship)return;
  const id=step.seeking,south=id===254,mage=id===110;
  const northCave=inDestard(at),southCave=inUnicornCave(at);
  const {x,y}=at;
  if(mage?(x<724||x>977||y<668||y>1023):!northCave&&!southCave)return;
  delete step.point;
  if(at.caveMarker||at.z!==0)return;
  // Destard's two entrances have no connecting passage. In the wrong
  // chamber, lead back out before switching to the other surface pin.
  const leaving=!mage&&south!==southCave;
  if(leaving){
    step.localHint=south?'Ask Lasher about Cosmo. Leave Destard and take the southern entrance.':
      'Leave the unicorn cave to the south. Look for Cosmo inside the northern entrance to Destard.';
    if(southCave)step.caveTurn=y===2255&&x>=822&&x<=825?stop(step.localHint,Math.PI):at.caveGuide?.(at,unicornExit);
  }else{
    const name=mage?'Garok':south?'Lasher':'Cosmo';
    const pos=locate(id);
    const point=Number.isInteger(pos)&&pos>=0&&{x:pos%4096,y:Math.floor(pos/4096),name};
    step.localHint=mage?'Follow the passages to Garok.':south?'Ask Lasher about Cosmo. Go north into the cavern and look to the east.':
      'Look for Cosmo and his friends. Take the west passage near the northern entrance, then turn south.';
    if(point&&(mage||(south?inUnicornCave:inDestard)({...point,dungeon:true,map:0}))){
      step.caveTurn=caveContact(at,point,step.text||'Speak to '+name+'.');
      if(step.caveTurn){
        step.point=point;
        step.contact=[id,name,point];
        step.localHint=step.text||step.localHint;
        return;
      }
    }
    const route=mage?garok:south?lasher:cosmo;
    if(near(at,...route.goals[0],3))step.caveTurn=stop('Look for '+name+' in this chamber.');
    else if(mage)step.caveTurn=garokTurn(at);
    else if(south||x<722&&y>=1828)step.caveTurn=at.caveGuide?.(at,route);
  }
  if(northCave&&!step.caveTurn){
    const home={destard:'report'};
    destardArrival(home,{...at,destardSearched:true});
    step.caveTurn=home.caveTurn;
  }
  step.caveTurn??=stop('No connected passage here. Check the cave map with J.');
  if(step.caveTurn.pause)step.localHint=step.caveTurn.pause;
}
