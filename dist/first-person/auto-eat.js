import {foodValue,hunger} from './party-state.js';
import {label} from './inventory.js';

// A hungry traveller needs at most ten food points. Group servings by
// value and try them largest first so each combination appears once.
function mealsFor(need,stock){
  const options=[],bites=[];
  function add(left,limit){
    for(let value=limit;value>0;value--){
      if(!stock[value])continue;
      stock[value]--;
      bites.push(value);
      if(value>=left)options.push({bites:[...bites],extra:value-left});
      else add(left-value,value);
      bites.pop();
      stock[value]++;
    }
  }
  add(need,stock.length-1);
  return options.sort((a,b)=>a.extra-b.extra||a.bites.length-b.bites.length);
}

function portion(rations,hungry){
  if(!rations.length)return;
  const stock=new Array(32).fill(0);
  for(const r of rations)stock[r.value]+=r.left;
  const menus=hungry.map(p=>mealsFor(10-p.food,stock));
  // Minimize excess food across the whole party, then the number of
  // servings. Limit work per frame for unusually large, varied packs.
  let best,budget=4096;
  function share(i,extra,count,first){
    if(i===menus.length){best={extra,count,first};return;}
    for(const meal of menus[i]){
      if(--budget<0)return;
      const cost=extra+meal.extra,n=count+meal.bites.length;
      if(best&&(cost>best.extra||cost===best.extra&&n+menus.length-i-1>=best.count))break;
      let fits=true;
      for(const v of meal.bites)if(--stock[v]<0)fits=false;
      if(fits)share(i+1,cost,n,first??meal.bites[0]);
      for(const v of meal.bites)stock[v]++;
    }
  }
  share(0,0,0);
  // If supplies cannot cover everyone, feed the hungriest traveller
  // first, using the largest available portion if even that falls short.
  const value=best?.first??menus[0][0]?.bites[0]??stock.findLastIndex(n=>n>0);
  return rations.find(r=>r.value===value).item;
}

function collect(items,rations){
  for(const item of items){
    if(item.locked)continue;
    // Garlic doubles as a spell reagent. Leave its use to the player.
    if(item.shape===377&&item.quantity>0&&foodValue(item))
      rations.push({item,value:foodValue(item),left:item.quantity});
    if(item.contents)collect(item.contents,rations);
  }
}

export function createAutoEat({snapshot,feed,count}){
  let next=0;
  function tick(state,now){
    if(now<next||!state?.ready||state.locked||state.combat||state.dialog||state.gump||
       state.loot||state.spellbook||state.spellPending||state.waitHours||state.recovery||
       state.jump||state.boarding||state.wizardEye||state.vision||state.dead)return;
    const hungry=state.companions?.filter(p=>p.near&&p.hp>0&&!p.asleep&&!p.paralyzed&&
      !p.charmed&&hunger(p.food));
    if(!hungry?.length)return;
    // Packs include sprite data. Avoid requesting them on every frame if
    // food runs out or the remaining supplies are out of reach.
    next=now+2000;
    if(count&&!count())return;
    hungry.sort((a,b)=>a.food-b.food);
    const rations=[];
    for(const p of state.companions)if(p.near)collect(snapshot(p.id)?.items??[],rations);
    const person=hungry[0],item=portion(rations,hungry);
    // The engine rechecks the carrier and recipient, then runs the actual
    // food script once. Always choose again from fresh packs and hunger.
    if(!item||!feed(item.id,person.id))return;
    next=now+350;
    return {traveller:person.name,food:label(item)};
  }
  return {tick,reset(){next=0;}};
}
