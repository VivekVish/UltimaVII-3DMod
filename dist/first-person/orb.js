// Black Gate 0x311 sets the gate quality from find_direction(Avatar,
// selected tile). Use the same integer slopes as Get_direction_NoWrap.
// Only the script checks placement, opens a gate and resolves travel.
const routes=['Britain','Jhelom','Yew','Minoc','Trinsic','New Magincia','Skara Brae',null];
const bearings=['N','NE','E','SE','S','SW','W','NW'];
// Script 0x823 redirects the NW gate after the Wisp's message (134).
function destination(i,heardMessage){
  if(i!==7)return routes[i];
  return heardMessage===true?'Shrine of Spirituality':heardMessage===false?'Moonglow':null;
}

export function orbDirection(place,heardMessage){
  return bearings.find((_,i)=>place&&destination(i,heardMessage)===place);
}

// A quest marker can be in the castle above Britain or across the
// channel from the western gate. The gate itself never moves to the pin.
export function orbRoute(here,there,heardMessage,contact){
  const landing=name=>name==='Castle Britannia'?'Britain':name;
  // The Wisp roams outside the Yew boundary. Only offer the connection
  // on the island, never send someone already in the forest back to town.
  if(here==='New Magincia'&&contact===256)return {name:'Yew',bearing:'E',index:2,via:true};
  if(here==='Moonglow'&&there==='Serpent’s Spine')
    return {name:'Britain',bearing:'N',index:0,via:true};
  // Paws has no gate. Offer Britain on the Orb dial while leaving
  // the continuous overland route available on foot.
  if(here==='Yew'&&there==='Paws'&&contact===173)
    return {name:'Britain',bearing:'N',index:0,optional:true};
  const name=landing(there);
  if(!name||landing(here)===name)return;
  const bearing=orbDirection(name,heardMessage);
  if(bearing)return {name,bearing,index:bearings.indexOf(bearing)};
}

export function orbStops(heardMessage){
  return bearings.map((bearing,i)=>({name:destination(i,heardMessage),bearing,angle:i*Math.PI/4}));
}

// A parked carpet can be in the trees beyond the Emp Village label.
// The east crossing lands at (519,491). Keep the last leg on foot, and
// don't suggest crossing back after leaving the gates on the Yew road.
export function forestCarpetGate(here,from,rug){
  if(!rug||rug.x<240||rug.x>1152||rug.y<336||rug.y>790)return;
  const island=['Moonglow','New Magincia','Jhelom','Skara Brae','Terfin','Spektran',
    'Serpent’s Hold','Meditation Retreat','Buccaneer’s Den','Isle of the Avatar'].includes(here);
  const leg=Math.hypot(rug.x-519,rug.y-491);
  if(here==='Yew'||!island&&Math.hypot(rug.x-from.x,rug.y-from.y)<leg+160)return;
  const gate=orbRoute(here,'Yew');
  return island?{...gate,via:true}:{...gate,optional:true};
}

export function stepOrb(aim,yaw,step){
  const index=aim?bearings.indexOf(aim.bearing):Math.round(yaw*4/Math.PI);
  return ((index+Math.sign(step))%8+8)%8;
}

// The two temporary gates in 0311 (0055..0089) are four tiles wide.
// Their southeast anchor is two tiles beyond the point we select. Prefer
// a level span and a clear approach in the requested direction, without
// moving any actor. The script still checks space and performs the walk.
export function gateSpot(index,state,footing){
  const angle=index*Math.PI/4,fx=Math.sin(angle),fy=-Math.cos(angle);
  const horizontal=index===0||index===4;
  const actors=state.objects.filter(o=>o.actor&&!o.invisible&&!o.hidden&&o.hp>0&&Math.abs(state.z-o.z)<4&&
    Math.abs(o.x-state.x)<=8&&Math.abs(o.y-state.y)<=8);
  const checked=new Map();
  function clear(x,y){
    const key=x+32*y;
    if(!checked.has(key))checked.set(key,footing(state.x+x,state.y+y,state.z)===state.z);
    return checked.get(key);
  }
  let choice,best=Infinity;
  for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++){
    const range=Math.hypot(dx,dy);
    if(range<2.75||range>5.5||orbBearing({dx,dy}).bearing!==bearings[index])continue;
    let score=Math.abs(range-3.6)+Math.abs(fx*dy-fy*dx)*.45;
    if(score>=best||!clear(dx,dy))continue;
    for(const side of [-1,1,2])if(!clear(dx+(horizontal?side:0),dy+(horizontal?0:side)))score+=5;
    for(let i=1,n=Math.max(Math.abs(dx),Math.abs(dy));i<n;i++)
      if(!clear(Math.round(dx*i/n),Math.round(dy*i/n)))score+=2;
    // A follower may be directly below the ray even if the floor at
    // the far end is clear. Prefer an unobscured view of the seal.
    for(const o of actors){
      const x=o.x-state.x,y=o.y-state.y,along=(x*dx+y*dy)/range;
      if(along>0&&along<range+.5){
        const offset=Math.abs(dx*y-dy*x)/range;
        score+=6*Math.max(0,1-offset/.7);
      }
    }
    if(score<best){choice={dx,dy};best=score;}
  }
  return choice;
}

export function orbBearing(ground,heardMessage){
  if(!ground||!ground.dx&&!ground.dy)return null;
  const {dx,dy}=ground;
  const slope=dx?Math.abs(Math.trunc(1024*dy/dx)):Infinity;
  const i=slope<=424?(dx>0?2:6):slope>2472?(dy>0?4:0):dy>0?(dx>0?3:5):(dx>0?1:7);
  return {dx,dy,bearing:bearings[i],name:destination(i,heardMessage)||'Unknown destination'};
}

// The native gate appears before the scripted walk. Observe that walk
// and 0x824's three-point cost without predicting its roll or moving anyone.
export function watchCrossing({x,y,hp,map},started){
  let opened=false;
  return (s,time)=>{
    if(time-started>6||s.combat||s.map!==map||Math.max(Math.abs(s.x-x),Math.abs(s.y-y))>6)return '';
    const gate=s.objects.some(o=>(o.shape===157||o.shape===779)&&
      Math.max(Math.abs(o.x-x),Math.abs(o.y-y))<=8);
    opened||=gate;
    if(opened&&s.hp===hp-3)return 'The moongate repelled you · 3 health lost';
    if(s.hp!==hp)return '';
    if(!opened&&!s.locked&&time-started>1.5)return 'No gate opened · Aim at clear ground';
    if(opened&&!gate&&!s.locked&&time-started>1.5)return 'Gate closed · Leave a clear path and try again';
    return null;
  };
}

// Observe the discontinuity after Exult has moved the party. A saved
// game, remote camera or ordinary step must never look like a portal.
export function caveCrossing(from,to){
  if(!from?.dungeon||!to.dungeon||from.map||to.map||from.revision!==to.revision||
      from.wizardEye||to.wizardEye||from.vision||to.vision||
      Math.max(Math.abs(from.x-to.x),Math.abs(from.y-to.y))<12)return null;
  // 06cf sends the whole group back to one specific point. Normal gates
  // and the later one-person entry into the Sphere have other endpoints.
  if(Math.abs(from.x-535)<=5&&Math.abs(from.y-1126)<=5&&
      Math.abs(to.x-535)<=1&&Math.abs(to.y-1161)<=1)return 'repelled';
  return 'crossed';
}

export function orbPrompt(box,aim,hp,route){
  const heading=document.createElement('strong'),hint=document.createElement('small');
  heading.textContent=aim?aim.name+' · '+aim.bearing:'Orb of the Moons';
  // 0x824 can repel the Avatar for three points of damage.
  if(!aim)hint.textContent='Aim down at open ground a few steps away. ';
  if(hp<=3){
    const warning=document.createElement('em');
    warning.textContent='A failed crossing can kill you. Rest first.';
    hint.append(warning);
  }else if(aim)hint.textContent='A failed crossing costs 3 health.';
  box.append(heading,hint);
  const actions=document.createElement('div');
  if(route&&aim?.bearing!==route.bearing){
    const shortcut=document.createElement('kbd');
    shortcut.textContent='P';
    actions.append(shortcut,' Aim for '+route.name+'  ');
  }
  if(aim)actions.insertAdjacentHTML('beforeend','<kbd>E</kbd> Open gate &nbsp; ');
  actions.insertAdjacentHTML('beforeend','<kbd>Esc</kbd> Cancel');
  box.append(actions);
}
