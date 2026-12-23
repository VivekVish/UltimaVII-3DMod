// The Black Gate scripts still choose the outcome. 02f0 plays in place,
// 02eb asks for the Well or the sleeping Liche, and 02f2 accepts either
// the captured Liche or the cage around him.
const tower=o=>o.x>=139&&o.x<=199&&o.y>=1338&&o.y<=1412;
const well=o=>o.shape===748&&o.x===169&&o.y===1365&&o.z===0;
const liche=o=>o.npc===141&&o.shape===519;
const sleeping=o=>liche(o)&&o.schedule===14&&(o.frame&15)===13;
const bedside='Liche’s bedside';
export function towerArrival(step,at){
  if(!tower(at))return;
  const captive=step.tower==='pour';
  const master=at.actors?.find(liche);
  const inBed=master?.x===168&&master.y===1386&&master.z===1;
  if(inBed&&(captive||sleeping(master))){
    step.point={name:bedside,x:168,y:1388};
    step.localHint=captive?'Press E on the cage to pour Caine’s formula.':
      'Approach the foot of the central bed. Press E on the sleeping Liche to use the Soul Cage.';
  }else if(!captive&&at.hour>=12){
    const hours=24-at.hour;
    step.localHint='Press K to wait until midnight ('+hours+(hours===1?' hour':' hours')+'). Watch the party’s food.';
  }
}
export const isBedside=mark=>mark?.name===bedside&&mark.x===168&&mark.y===1388;
export function skaraAction(s,o,flag,has,following=false){
  if(!o||s.map||s.dungeon||s.ship||s.wizardEye||s.vision||s.combat||
     !tower(o)||Math.max(Math.abs(o.x-s.x),Math.abs(o.y-s.y))>6||
     Math.abs(o.z-s.z)>2||o.z>=s.skipLift)return;
  if(o.npc===144){
    if(flag(0x1aa)||flag(0x1a9)||!has(752,-1,-1))return;
    if(!flag(0x1b3))return {hint:'Cast Seance before playing the music box'};
    return {key:'R',shape:752,label:'Play music box',follow:following};
  }
  // 0493 runs the final conversation when the mayor is a follower.
  // 088b needs the actual pool within ten tiles when he volunteers.
  if(well(o)&&o.frame===1&&flag(0x1a2)&&!flag(0x1a3)){
    const mayor=s.objects?.find(p=>p.npc===147&&p.party&&!p.asleep&&!p.paralyzed&&p.hp>0&&
      p.z===s.z&&Math.hypot(p.x-s.x,p.y-s.y)<=5);
    if(mayor)return {key:'E',speaker:mayor,label:'Talk to Forsythe'};
  }
  if(well(o)&&has(747,1,-1))
    return {key:'E',shape:747,frame:1,label:'Empower Soul Cage',target:o.id};
  if(flag(0x1aa))return;
  if(flag(0x1af)&&(liche(o)||o.shape===747&&o.frame===0)&&has(754,5,-1))
    return {key:'E',shape:754,frame:5,label:'Pour Caine’s formula',target:o.id};
  if(sleeping(o)&&has(747,0,-1)&&!flag(0x1af))
    return {key:'E',shape:747,frame:0,label:'Capture sleeping Liche',target:o.id};
}

export function skaraFocus(dest,objects){
  if(!dest||!objects||dest.x>345||dest.y<1338||dest.y>1700)return;
  // Horance lies on the eastern pillow. The other half picks the bed.
  if(isBedside(dest))return {x:168,y:1384,height:.99};
  const object=objects.find(o=>{
    if(o.hidden||o.invisible||o.actor)return false;
    if(dest.name==='Well of Souls')return well(o);
    if(o.x!==dest.x||o.y!==dest.y)return false;
    switch(dest.name){
      case 'Music box':return o.shape===752;
      case 'Wedding ring':return o.shape===295&&o.quality===0;
      case 'Town cemetery':return o.shape===264;
      case 'Soul Cage':return o.shape===747&&o.frame===1;
    }
    return false;
  });
  if(!object)return;
  const {x,y,z,w,d,h}=object;
  // One of the bent bars overlaps the west cemetery wall. Aim into
  // the exposed half so the wall itself cannot count as an arrival.
  const inset=object.shape===264&&x===273&&y===1651?.34:0;
  return {id:object.id,x:x-(w-1)*.5+inset,y:y-(d-1)*.5,height:z*.5+(object.shape===295?.04:Math.min(.72,h*.22))};
}
