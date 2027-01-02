import {destinationPanel} from './virtue-stones.js';
import {drawStoneMap,stoneLocation,stonePlace} from './stone-map.js';
import {playerColors} from './player-pins.js';

export function gateError(result){
  if(result===-1)return 'That player is no longer available.';
  if(result===-3)return 'No safe landing near that player.';
  return 'Cannot open a moongate right now.';
}

// Follow the selected actor while they move. If their seat is reused, the
// replacement must be chosen explicitly, even if both names are identical.
export function playerGate({players,atlas,travel,aim,finish}){
  const {dialog,find,list,map,name,place,hint,cancel,cast}=destinationPanel('player');
  dialog.id='playerGate';
  find('h2').textContent='Orb of the Moons';
  list.setAttribute('aria-label','Other players');
  cancel.textContent='Cancel';
  cast.textContent='Open gate';
  let selected=players[0],signature,position;
  const rows=new Map();
  const label=p=>(p.slot?'P'+(p.slot+1):'Host')+' · '+p.name;
  function close(){
    if(!dialog.open)return;
    dialog.close();
    dialog.remove();
    finish();
  }
  if(aim){
    const button=document.createElement('button');
    button.dataset.action='aim';
    button.textContent='Aim Orb';
    button.onclick=()=>{close();aim();};
    cast.before(button);
  }
  function select(id){
    selected=players.find(p=>p.id===id);
    paint();
  }
  function paint(){
    const current=players.find(p=>p.id===selected?.id&&p.slot===selected.slot);
    for(const [id,row] of rows){
      const active=current?.id===id;
      row.setAttribute('aria-pressed',String(active));
      row.tabIndex=active||!current?0:-1;
    }
    cast.disabled=!current;
    if(!current){
      position=null;
      name.textContent='Destination unavailable';
      place.textContent='';
      map.hidden=true;
      hint.textContent='This player is unavailable. Choose another destination.';
      return;
    }
    const where=[current.id,current.x,current.y,current.z,current.map,current.dungeon,current.name,current.vehicle].join();
    if(where===position)return;
    position=where;
    map.hidden=false;
    name.textContent=label(current);
    place.textContent=stoneLocation(current);
    hint.textContent=current.vehicle?'Open a moongate to join this player aboard as a passenger.':
      'Open a moongate to travel to this player. They stay where they are.';
    drawStoneMap(map,current,atlas);
    map.setAttribute('aria-label','Moongate to '+current.name+' · '+place.textContent);
  }
  function update(next){
    if(!next.length){close();return;}
    players=next;
    const roster=JSON.stringify(next.map(p=>[p.slot,p.id,p.name]));
    if(roster!==signature){
      signature=roster;
      const focused=list.contains(document.activeElement);
      rows.clear();
      list.replaceChildren();
      for(const p of players){
        const row=document.createElement('button');
        row.className='stone-row';
        row.dataset.color=playerColors[p.slot];
        row.style.setProperty('--gem',row.dataset.color);
        const title=document.createElement('b');
        title.textContent=label(p);
        row.append(title,document.createElement('small'));
        row.onclick=()=>select(p.id);
        list.append(row);
        rows.set(p.id,row);
      }
      if(focused)(rows.get(selected?.id)??list.firstElementChild).focus();
    }
    for(const p of players){
      const row=rows.get(p.id),where=(p.vehicle?'Aboard · ':'')+stonePlace(p);
      if(row.lastChild.textContent!==where)row.lastChild.textContent=where;
    }
    paint();
  }
  cast.onclick=()=>{
    if(!dialog.open||cast.disabled)return;
    const {slot,id}=selected;
    close();
    travel(slot,id);
  };
  cancel.onclick=()=>close();
  dialog.oncancel=e=>{e.preventDefault();close();};
  dialog.onclick=e=>{e.stopPropagation();if(e.target===dialog)close();};
  function keydown(event){
    event.stopImmediatePropagation();
    const code=event.code;
    if(code==='Tab'||code==='Space'||code==='Enter'&&event.target?.matches('[data-action]'))return;
    event.preventDefault();
    if(event.repeat&&!code.startsWith('Arrow'))return;
    if(code==='Escape'||code==='KeyO')return close();
    if(code==='Enter'||code==='KeyE')return cast.click();
    if(code.startsWith('Arrow')){
      const delta=code==='ArrowUp'||code==='ArrowLeft'?-1:1;
      const index=players.findIndex(p=>p.id===selected?.id);
      select(players[(index+delta+players.length)%players.length].id);
      const row=rows.get(selected.id);
      row.focus();
      row.scrollIntoView({block:'nearest'});
    }
  }
  update(players);
  document.body.append(dialog);
  dialog.showModal();
  list.firstElementChild.focus();
  return {close,update,keydown};
}
