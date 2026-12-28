// Coordinates are the cells read by the Black Gate settlement scripts.
// The tables are anchored at their southeast corner. The rat counters
// sit above the board, so the ray must meet the tabletop, not their box.
export const gamingHall=s=>!s.map&&!s.dungeon&&!s.ship&&!s.vision&&!s.wizardEye&&s.z<=2&&
  s.x>=1504&&s.x<=1556&&s.y>=1948&&s.y<=1984;
export function gamingDoor(mark,objects){
  if(mark?.name!=='Gaming room door'||mark.x!==1512||mark.y!==1965)return;
  const door=objects?.find(o=>o.door&&!o.z&&o.shape===270&&o.x===1513&&o.y===1967);
  if(door)return {...mark,z:0,range:0,focus:{id:door.id,x:1511.5,y:1967,height:1.4}};
}
export function gamePiece(o){
  if(!o||o.actor)return;
  const {shape,x,y,z}=o;
  if(shape===725&&x===1544&&y===1970&&z===0)return 'wheel';
  if(shape===809&&x>=1515&&x<=1517&&y===1958&&z===0)return 'reel';
  if(shape===764&&x===1545&&y>=1954&&y<=1957&&z===2)return 'runner';
}
export function gameTable(o){
  if(!o||o.actor||o.z!==0)return;
  const {shape,x,y}=o;
  if(shape===520&&x===1545&&y===1966)return 'roulette';
  if(shape===814&&x===1530&&y===1960)return 'triples';
  if(shape===763&&(x===1542||x===1546)&&y===1957)return 'race';
  if(shape===818&&x===1518&&y===1959)return 'lever';
}
const colors=['Blue','Yellow','Red','Green','Orange','Purple','White','Black'];
export function wagerCell(x,y){
  if(!Number.isInteger(x)||!Number.isInteger(y))return;
  if(x>=1542&&x<=1545&&y>=1965&&y<=1966)
    return {game:'roulette',name:colors[x-1542+(y-1965)*4]};
  if(x===1541&&y>=1954&&y<=1957)return {game:'race',name:'Lane '+(y-1953)};
  if(x<1524||x>1530||y<1958||y>1960)return;
  // For 4, 5, 7 and 8 only the end cell is a winning position. The
  // middle line between those pairs has no winning result.
  const name=['Triple 3',y===1958?'Total 7':y===1960?'Total 8':'','Triple 2','Any triple',
    'One of each',y===1958?'Total 4':y===1960?'Total 5':'','Triple 1'][x-1524];
  if(name)return {game:'triples',name};
}

export function wagerGold(o){
  return o.shape===644&&o.z===2&&!o.actor&&wagerCell(o.x,o.y);
}
export function tableAction(o,ray,objects){
  const pile=wagerGold(o);
  if(pile)return {kind:'take',game:pile.game,coin:o,x:o.x,y:o.y,label:'Take '+o.quantity+' gold · '+pile.name};
  const type=gameTable(o)||gamePiece(o);
  if(!type)return;
  const game=type==='wheel'?'roulette':type==='lever'||type==='reel'?'triples':type==='runner'?'race':type;
  const launch=(name,target=o)=>target&&{kind:'play',game,id:target.id,label:name};
  if(type==='wheel')return launch('Spin Virtue Roulette');
  if(type==='lever'||type==='reel'){
    const reel=type==='reel'?o:objects.find(p=>gamePiece(p)==='reel'&&p.x===1517);
    return reel&&launch('Play Triples',reel);
  }
  const {origin,direction}=ray;
  const t=(1-origin.y)/direction.y;
  const x=Math.round(origin.x+direction.x*t),y=Math.round(origin.z+direction.z*t);
  const cell=direction.y<0&&t>0&&wagerCell(x,y);
  if(cell&&(type===cell.game||type==='runner'&&cell.game==='race')){
    const coin=objects.find(p=>p.x===x&&p.y===y&&wagerGold(p));
    if(coin)return {kind:'take',game,coin,x,y,label:'Take '+coin.quantity+' gold · '+cell.name};
    return {kind:'stake',game,x,y,label:'Bet gold · '+cell.name};
  }
  if(type==='runner'||type==='race'){
    const board=type==='race'?o:objects.find(p=>gameTable(p)==='race'&&x>p.x-p.w&&x<=p.x);
    return board&&launch('Start the Rat Race',board);
  }
  return {kind:'hint',label:type==='roulette'?'Aim at a color · Spin the wheel to play':
    'Aim at a number · Pull the lever to play'};
}

const names={race:'Rat Race',triples:'Triples',roulette:'Virtue Roulette'};
export function gamePrompt(action,objects,attendant,hour,playing=false){
  if(!action?.game)return action;
  const bets=objects.filter(o=>wagerGold(o)?.game===action.game);
  if(!bets.length)return action;
  if(playing||bets.some(o=>o.theft))
    return {kind:'hint',locked:true,label:names[action.game]+' · Bets in play'};
  if(action.kind!=='play'||action.game==='roulette')return action;
  const status=attendant();
  if(status===1)return action;
  if(status===2)return {kind:'call',label:'Call the attendant · '+names[action.game]};
  return {kind:'hint',label:status===3?'The attendant is on the way.':
    hour>=3&&hour<15?'Attendant on duty from 15∶00 · K to wait':'Wait for the attendant or take back your gold.'};
}

// Use only changes made by the engine. A wager becomes property of
// the house during play. An unattended game returns it unchanged.
export function settlement(){
  const running=new Map();
  let reelsUntil=0;
  function sample(state,now){
    if(!gamingHall(state)){running.clear();return;}
    const gold=state.objects.filter(wagerGold);
    // A Triples play can leave the take flag set. A settled reel has
    // an exact symbol (frames 0, 8 or 16). Bridge the brief pauses
    // between these frames and the native settlement callback.
    const spinning=state.objects.some(o=>gamePiece(o)==='reel'&&o.frame%8);
    if(spinning&&!running.has('triples')){
      const prior=gold.filter(o=>wagerGold(o).game==='triples');
      if(prior.length)running.set('triples',new Set(prior.map(o=>o.id)));
    }
    if(spinning)reelsUntil=now+1800;
    for(const o of gold)if(o.theft){
      const {game}=wagerGold(o);
      if(!running.has(game))running.set(game,new Set());
      running.get(game).add(o.id);
    }
    for(const [game,ids] of running){
      const left=gold.filter(o=>wagerGold(o).game===game);
      if(left.some(o=>o.theft)||game==='triples'&&(spinning||
          now<reelsUntil&&left.some(o=>ids.has(o.id))))continue;
      running.delete(game);
      if(left.some(o=>ids.has(o.id)))continue;
      if(!left.length)return names[game]+' · No winning bet';
      const amount=left.reduce((sum,o)=>sum+o.quantity,0);
      const place=left.length===1?wagerGold(left[0]).name:names[game];
      return place+' · Collect '+amount+' gold at the table';
    }
  }
  sample.playing=game=>running.has(game);
  return sample;
}

// A square holds one physical stack. Prefer the Avatar, then the first
// reachable purse that can cover the chosen amount. A larger stack later
// in the list can raise the limit without changing who pays smaller bets.
function offer(action,state,carried,place){
  const cell=wagerCell(action.x,action.y);
  if(!cell||cell.game!==action.game)return {kind:'hint',label:'Aim at an empty betting square.'};
  const coins=carried.filter(item=>item.shape===644&&item.quantity>0);
  if(!coins.length)return {kind:'hint',label:'You need a gold coin to bet.'};
  const sources=[];
  let max=0;
  for(const item of coins){
    if(item.quantity<=max)continue;
    if(place(item.id,action.x,action.y,2,0,0,Number(item.quantity>1))!==1)continue;
    const payer=state.companions.find(p=>p.id===item.carrier)?.name||'Avatar';
    sources.push({...item,payer});
    max=Math.min(item.quantity,100);
    if(max===100)break;
  }
  if(!sources.length)return {kind:'hint',label:'Move closer to an empty betting square.'};
  const first=sources[0];
  return {...action,sources,max,title:names[cell.game]+' · '+cell.name,
    label:action.label+(first.carrier?' · '+first.payer:'')};
}

export function stakeSource(offer,amount){
  if(offer?.kind==='stake'&&Number.isInteger(amount)&&amount>=1&&amount<=offer.max)
    return offer.sources.find(item=>item.quantity>=amount);
}

export function putStake(offer,amount,carried,place){
  const item=stakeSource(offer,amount);
  if(!item)return {error:'Choose an available amount of gold.'};
  const cell=wagerCell(offer.x,offer.y);
  if(!cell||cell.game!==offer.game)return {error:'Aim at an empty betting square.'};
  // Never silently switch to a different purse after confirmation.
  if(!carried.some(o=>o.shape===644&&o.id===item.id&&o.carrier===item.carrier&&o.quantity===item.quantity))
    return {error:'The gold moved. Aim at the square again.'};
  if(place(item.id,offer.x,offer.y,2,0,1,item.quantity===1?0:amount)!==1)
    return {error:'Move closer to an empty betting square.'};
  return {item:{...item,quantity:amount,wager:'Bet '+amount+' gold · '+cell.name}};
}

export function wagerPrompt(read,place){
  let previous,until=0;
  return (action,state,time)=>{
    if(action?.kind!=='stake'){previous=null;return action;}
    const key=[state.revision,state.x,state.y,action.x,action.y].join();
    if(!previous||previous.key!==key||time>=until){
      previous={...offer(action,state,read(),place),key};
      until=time+.32;
    }
    return previous;
  };
}
