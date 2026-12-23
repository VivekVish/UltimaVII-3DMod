import {relicName} from './relics.js';

// Black Gate 0x133 reads the four floor positions relative to the flame.
// It accepts the three different potions in any order. The game script
// alone determines success, consumes the ingredients and fills the vial.
const ports=[[-3,0],[-2,2],[0,3],[2,-2]];
const recipe=[2,7,8];
const bottles=[...recipe.map(frame=>({shape:340,frame})),{shape:754,frame:0}];
const matches=(a,b)=>a.shape===b.shape&&a.frame===b.frame;
const visible=o=>o.movable&&!o.hidden&&!o.invisible&&!o.actor;
const atHouse=o=>o.x>=287&&o.x<=303&&o.y>=1615&&o.y<=1628;
const onShelf=o=>o.shape===754&&o.frame===0&&o.x===288&&o.y===1481&&o.z===4;
export const caineDevice=o=>o?.shape===177&&o.x===297&&o.y===1482&&o.z===2;
export const bottlePort=o=>o.z===0?ports.findIndex(([dx,dy])=>o.x===296+dx&&o.y===1480+dy):-1;

// 0133 awards the flag before the timed pour. An unrelated empty vial
// dropped after completion must not take the compass back to the still.
export function mixingFormula(objects){
  const receiving=objects.find(o=>o.shape===754&&bottlePort(o)===3);
  return !!receiving&&receiving.frame<5&&(receiving.frame>0||
    objects.some(o=>o.shape===307&&o.x===296&&o.y===1480&&o.frame===1)||
    objects.filter(o=>o.shape===340&&bottlePort(o)>=0).length===3);
}

// Mordra names the ingredients. Only Caine explains the receiver.
// Read fitted bottles from the script's actual ports, including after F9.
export function formulaList(instructions,has,objects){
  const lab=instructions&&caineLab(objects.find(caineDevice),objects);
  return bottles.slice(0,instructions?4:3).map(b=>{
    const fitted=lab&&(b.shape===754?lab.vial:!lab.missing.has(b.frame));
    return {...b,name:relicName(b),status:fitted?'Fitted':has(b.shape,b.frame)?'In pack':'Missing'};
  });
}

export function formulaArrival(step,at){
  const wanted=step.formula.filter(b=>b.status==='Missing');
  const distance=o=>Math.hypot(o.x-at.x,o.y-at.y);
  const loose=at.objects?.filter(o=>visible(o)&&(atHouse(o)||onShelf(o))&&wanted.some(b=>matches(o,b)))
    .sort((a,b)=>distance(a)-distance(b))[0];
  if(loose){
    const name=relicName(loose);
    step.point={name,x:loose.x,y:loose.y};
    step.localHint='Take the '+name.toLowerCase()+' with R. '+(wanted.length===1?'One bottle left.':wanted.length+' bottles left.');
  }else if(wanted.length&&Math.hypot(at.x-295,at.y-1622)>16&&
      Math.hypot(at.x-295,at.y-1622)<60){
    step.point={name:'Mordra’s house',x:299,y:1623};
    step.localHint='Look for the remaining bottles in Mordra’s house.';
  }else if(step.formula.length===4&&at.objects){
    const lab=caineLab(at.objects.find(caineDevice),at.objects);
    if(!lab||lab.wrong)return false;
    // The body of the still prevents reaching through to the opposite
    // ports. Mark a standing position on the side that needs attention.
    const north=lab.empty.some(o=>o.y<=1480),south=lab.empty.some(o=>o.y>1480);
    const front=north===south?at.y<1481:north;
    // Leave a tile between the party formation and either set of ports.
    step.point={name:'Caine’s apparatus',x:295,y:front?1476:1485};
    if(lab.count===4)step.localHint='Press E at the apparatus to light the burner.';
    else if(!wanted.length&&front!==(at.y<1481))
      step.localHint='Press P to reach the '+(front?'north':'south')+' side of the apparatus. Use E to fit the remaining bottles.';
  }else return false;
  delete step.contact;
  return true;
}

export function formulaFocus(dest,objects){
  if(!dest)return;
  const o=dest.name==='Caine’s apparatus'?objects.find(caineDevice):
    objects.find(o=>o.x===dest.x&&o.y===dest.y&&(
    (o.shape===754&&o.frame===5&&dest.name==='Caine’s formula')||
    (visible(o)&&(atHouse(o)||onShelf(o))&&bottles.some(b=>matches(o,b))&&relicName(o)===dest.name)));
  if(o)return {x:o.x-(o.w-1)*.5,y:o.y-(o.d-1)*.5,height:o.z*.5+o.h*.28};
}

export function caineLab(device,objects){
  if(!caineDevice(device))return;
  const burner=objects.find(o=>o.shape===307&&o.frame===0&&o.x===296&&o.y===1480&&o.z===0);
  if(!burner)return;
  const missing=new Set(recipe),empty=[];
  let wrong=false,vial=false;
  for(const [i,[dx,dy]] of ports.entries()){
    const x=burner.x+dx,y=burner.y+dy,z=burner.z;
    const bottle=objects.find(o=>o.x===x&&o.y===y&&o.z===z&&(o.shape===340||o.shape===754));
    if(!bottle){
      const actor=objects.find(o=>o.actor&&o.x===x&&o.y===y&&o.z===z);
      empty.push({x,y,z,receiver:i===3,blocked:actor?.name});
    }
    else if(i===3){
      vial=bottle.shape===754&&bottle.frame===0;
      if(!vial)wrong=true;
    }else if(bottle.shape!==340||!missing.delete(bottle.frame))wrong=true;
  }
  return {burner,missing,empty,wrong,vial,count:3-missing.size+Number(vial)};
}

export function fitBottle(lab,items,place,avatar){
  if(lab.wrong)return {error:'Move the mismatched bottle with G. Use one of each potion and an empty vial.'};
  const potion=items.find(o=>o.shape===340&&lab.missing.has(o.frame));
  const vial=!lab.vial&&items.find(o=>o.shape===754&&o.frame===0);
  if(!potion&&!vial)return {error:'Check the party’s packs for the remaining bottles.'};
  // Both west tubes can be reached from a corner. Fill the closest
  // sockets first so crossing to the far side is only needed once.
  const distance=o=>Math.hypot(o.x-avatar.x,o.y-avatar.y);
  const open=avatar?[...lab.empty].sort((a,b)=>distance(a)-distance(b)):lab.empty;
  for(const {x,y,z,receiver} of open){
    const item=receiver?vial:potion;
    if(item&&place(item.id,x,y,z,0,1)===1)return {item};
  }
  const blocked=lab.empty.find(o=>o.blocked&&(o.receiver?vial:potion));
  if(blocked)return {error:blocked.blocked+' is blocking the '+(blocked.receiver?'nozzle':'tube')+'. Step aside to make room.'};
  return {error:'No clear spot within reach. Try the other side of the apparatus.'};
}
