import {destinationPanel} from './virtue-stones.js';
import {drawStoneMap,stoneLocation,stonePlace} from './stone-map.js';
import {playerColors} from './player-pins.js';
import {vehicleLabel} from './vehicle-markers.js';
import {vehicleIcon} from './vehicle-pins.js';

export function gateError(result,vehicle=false){
  if(result===-1)return vehicle?'That vehicle is no longer available.':'That player is no longer available.';
  if(result===-3)return vehicle?'No safe place to board that vehicle.':'No safe landing near that player.';
  return 'Cannot open a moongate right now.';
}

// A player and a parked vehicle can have the same numeric handle. Include
// the kind of destination and the seat or deed in the selection.
function destinations(players,vehicles){
  const choices=players.map(p=>({
    key:['player',p.slot,p.id].join('/'),at:p,label:(p.slot?'P'+(p.slot+1):'Host')+' · '+p.name
  }));
  for(const v of vehicles){
    if(!v.parked||v.crew?.length||v.pilot>=0)continue;
    choices.push({key:['vehicle',v.id,v.kind,v.quality].join('/'),at:v,parked:true,label:vehicleLabel(v,vehicles)});
  }
  return choices;
}

export function playerGate({players=[],vehicles=[],selectedVehicle,atlas,travel,travelVehicle,aim,finish}){
  const {dialog,find,list,map,name,place,hint,cancel,cast}=destinationPanel('player');
  dialog.id='playerGate';
  find('h2').textContent='Orb of the Moons';
  list.setAttribute('aria-label','Players and empty vehicles');
  cancel.textContent='Cancel';
  cast.textContent='Open gate';
  let choices,selected,signature,position;
  const rows=new Map();
  const selection=()=>choices.find(c=>c.key===selected);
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
  function select(key){
    selected=key;
    paint();
  }
  function paint(){
    const current=selection();
    for(const [key,row] of rows){
      const active=current?.key===key;
      row.setAttribute('aria-pressed',String(active));
      row.tabIndex=active||!current?0:-1;
    }
    cast.disabled=!current;
    if(!current){
      selected=null;
      position=null;
      name.textContent='Destination unavailable';
      place.textContent='';
      map.hidden=true;
      hint.textContent='Choose a different player or an empty vehicle.';
      return;
    }
    const {at,label,parked}=current;
    const where=[selected,at.x,at.y,at.z,at.map,at.dungeon,label,at.vehicle].join();
    if(where===position)return;
    position=where;
    map.hidden=false;
    name.textContent=label;
    place.textContent=stoneLocation(at);
    hint.textContent=parked?'Open a moongate to board this empty vehicle and take control.':
      at.vehicle?'Open a moongate to join this player aboard as a passenger.':
      'Open a moongate to travel to this player. They stay where they are.';
    drawStoneMap(map,at,atlas);
    map.setAttribute('aria-label','Moongate to '+(parked?label:at.name)+' · '+place.textContent);
  }
  function update(next=[],fleet=[]){
    choices=destinations(next,fleet);
    if(!choices.length&&dialog.open){close();return;}
    if(signature===undefined){
      selected=selectedVehicle==null?choices[0]?.key:choices.find(c=>c.parked&&c.at.id===selectedVehicle)?.key;
    }
    const roster=JSON.stringify(choices.map(c=>[c.key,c.label]));
    if(roster!==signature){
      signature=roster;
      const focused=list.contains(document.activeElement);
      rows.clear();
      list.replaceChildren();
      for(const {at,key,label,parked} of choices){
        const row=document.createElement('button');
        row.className='stone-row';
        row.dataset.color=parked?'#ffda8c':playerColors[at.slot];
        row.style.setProperty('--gem',row.dataset.color);
        if(parked){
          row.dataset.vehicle=at.kind;
          row.innerHTML=vehicleIcon(at.kind);
        }
        const title=document.createElement('b');
        title.textContent=label;
        row.append(title,document.createElement('small'));
        row.onclick=()=>select(key);
        list.append(row);
        rows.set(key,row);
      }
      if(focused)(rows.get(selected)??list.firstElementChild).focus();
    }
    for(const {at,key,parked} of choices){
      const row=rows.get(key),where=(parked?'Empty · ':at.vehicle?'Aboard · ':'')+stonePlace(at);
      if(row.lastChild.textContent!==where)row.lastChild.textContent=where;
    }
    paint();
  }
  cast.onclick=()=>{
    if(!dialog.open||cast.disabled)return;
    const {at,parked}=selection();
    close();
    if(parked)travelVehicle(at);
    else travel(at.slot,at.id);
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
    if(code.startsWith('Arrow')&&choices.length){
      const delta=code==='ArrowUp'||code==='ArrowLeft'?-1:1;
      const index=choices.findIndex(c=>c.key===selected);
      const start=index<0&&delta<0?0:index;
      select(choices[(start+delta+choices.length)%choices.length].key);
      const row=rows.get(selected);
      row.focus();
      row.scrollIntoView({block:'nearest'});
    }
  }
  update(players,vehicles);
  document.body.append(dialog);
  dialog.showModal();
  (rows.get(selected)??list.firstElementChild??cancel).focus();
  return {close,update,keydown};
}
