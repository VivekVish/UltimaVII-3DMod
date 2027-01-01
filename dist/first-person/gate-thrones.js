import {gateDirections} from './gate-route.js';

// 0124 moves the party between three copies of the hall. 080B adds
// a fourth destination after the Throne of Virtue is used. Coordinates
// distinguish the rooms even when the neighbouring hall is in view.
const first=[2704,2496,2815,2543],second=[2576,2496,2639,2559];
const third=[2688,2176,2783,2383],fourth=[2592,2432,2639,2495];
// Leave the hinge side of both north doors clear after they swing.
const hinges=(x,y)=>x===2777&&(y>=2194&&y<=2197||y>=2204&&y<=2207);
const route=(bounds,x,y)=>({bounds,goals:[[x,y]],blocked:bounds===third?hinges:undefined});
const seat=(bounds,x,y)=>route(bounds,x,y+2);
const arrival=seat(first,2791,2516),mine=seat(second,2615,2516);
const backpack=route(second,2604,2552);
const changes=seat(third,2727,2276),virtue=seat(third,2775,2180);
const locks=[2207,2197].map(y=>({y,north:route(third,2775,y+2),south:route(third,2775,y-2)}));
const exit=route(fourth,2600,2439);

export function thronePassage(step,at){
  const {x,y}=at;
  const {find,guide}=gateDirections(step,at);
  function approach(path,name,hint,object,dx,height){
    const [[u,v]]=path.goals;
    const focus=object&&{id:object.id,x:object.x+dx,y:object.y,height};
    const here=x===u&&y===v;
    step.localHint=here?hint:(at.walkingRoute?'Walking to the ':'Press P to reach the ')+name+'.';
    if(!at.dungeon){
      step.point={name,x:u,y:v};
      step.approach={...step.point,z:0,range:0,focus,turn:0};
      return;
    }
    if(here){
      step.caveTurn={pause:hint,focus,face:focus?Math.atan2(focus.x-x,y-focus.y):0};
      return;
    }
    guide(path,name);
  }
  function sit(path){
    const [[u,v]]=path.goals;
    const name=path===virtue?'Throne of Virtue':'Throne of Many Changes';
    const result=path===virtue?'Wait for the lightning.':'Wait for the room to change.';
    return approach(path,name,'Press E to sit on the '+name+'. '+result,find(292,u,v-2),.5,.85);
  }
  if(y>=2496){
    if(x>=2704)return sit(arrival);
    if(step.northKey||step.virtue)return sit(mine);
    return approach(backpack,'backpack in the south passage','Press E to open the backpack. Take the key.',
      find(801,2604,2550),-.5,.28);
  }
  if(y>=2432)return approach(exit,'teleporter beyond the northwest wall',
    'Walk north onto the teleporter to reach the Black Gate.');

  // Returning to the same seat advances to the fourth hall only after
  // Virtue. Without the key, cycle back to the hall with the backpack.
  const back=step.virtue||!step.northKey&&y>2197;
  for(const lock of back?[locks[1],locks[0]]:locks){
    if(back?y>=lock.y:y<=lock.y)continue;
    const door=find(270,2777,lock.y);
    if(!door)continue;
    const magic=door.magicLock||(door.frame&3)===3;
    const locked=door.locked||(door.frame&3)===2;
    return approach(back?lock.south:lock.north,magic?'magic lock':locked?'locked door':'door',
      magic?'Press U to cast Unlock Magic, then E to open the door.':locked?'Press E to use the key from the backpack.':
        'Press E to open the door.',door,-1.5,1.35);
  }
  return sit(back?changes:virtue);
}
