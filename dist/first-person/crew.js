import {localPlace} from './atlas.js';
import {playerColors} from './player-pins.js';
import {vehicleLabel} from './vehicle-markers.js';

const stops={ship:'Furl sails',cart:'Stop cart',carpet:'Land carpet'};
const seat=slot=>slot?'P'+(slot+1):'Host';
const flying=v=>v.kind==='carpet'&&v.z>0;

// Seats may be reused. Keep the vehicle and actor in the selection so a
// replacement never inherits a click intended for the previous occupant.
function manifest(vehicles){
  const sorted=[...vehicles].sort((a,b)=>a.id-b.id);
  return sorted.flatMap(v=>{
    const title=vehicleLabel(v,sorted);
    const place=v.map?'Map '+v.map:localPlace(v);
    const crew=[...v.crew].sort((a,b)=>Number(b.slot===v.pilot)-Number(a.slot===v.pilot)||a.slot-b.slot);
    return crew.map(p=>({
      key:[v.id,p.slot,p.id].join('/'),v,p,title,place,
      role:v.pilot===p.slot?'Pilot':v.request===p.slot?'Wants control':'Passenger'
    }));
  });
}

export function crewPanel({vehicles,slot,action,finish}){
  const dialog=document.createElement('dialog');
  dialog.id='crew';
  dialog.setAttribute('aria-labelledby','crewTitle');
  dialog.innerHTML=`
    <header><h2 id="crewTitle">Vehicles &amp; crew</h2><small></small></header>
    <div role="group" aria-label="Travellers aboard"></div>
    <p aria-live="polite"></p>
    <footer><button type="button" data-action="back">Back</button></footer>`;
  const find=s=>dialog.querySelector(s);
  const total=find('header small'),list=find('[role=group]'),hint=find('p');
  const back=find('button'),footer=find('footer');
  let entries=[],selection,signature,own;
  const rows=new Map();
  function close(){
    if(!dialog.open)return;
    dialog.close();
    dialog.remove();
    finish();
  }
  function commands(){
    const target=entries.find(r=>r.key===selection);
    for(const [key,row] of rows){
      row.setAttribute('aria-pressed',String(key===selection));
      row.tabIndex=key===selection||!target?0:-1;
    }
    footer.replaceChildren(back);
    if(!entries.length){
      hint.textContent='Press E at a mast, flying carpet or cart horse to pilot it. Ships and carts require the deed or title.';
      return;
    }
    if(!target){
      hint.textContent='That traveller has left. Choose someone else.';
      return;
    }
    const {v,p}=target;
    function button(verb,label){
      const b=document.createElement('button');
      b.type='button';
      b.dataset.action=verb;
      b.textContent=label;
      b.onclick=()=>{
        if(!dialog.open||!b.isConnected)return;
        const current=entries.find(r=>r.key===target.key);
        if(!current)return;
        close();
        if(verb==='give'||verb==='board'||verb==='gate')action(verb,current.v,current.p);
        else action(verb,current.v);
      };
      footer.append(b);
    }
    if(!own){
      hint.textContent=flying(v)?'Open a moongate to join the crew in flight.':
        'Board within three tiles or open a moongate to join this traveller from afar.';
      if(!flying(v))button('board','Board');
      button('gate','Open gate');
    }else if(own.v.id!==v.id){
      hint.textContent='Select your own crew and disembark before joining another vehicle.';
    }else if(v.pilot===slot){
      button('stop',stops[v.kind]);
      if(p.slot===slot){
        hint.textContent=v.crew.length===1?'You are piloting. Other players can join you through a moongate.':
          'Select a passenger to give them control. You will stay aboard.';
      }else{
        const who=p.slot?seat(p.slot):'The host';
        hint.textContent=(v.request===p.slot?who+' has asked to pilot. ':who+' will take control. ')+
          'You’ll stay aboard as a passenger.';
        button('give','Give control');
      }
    }else{
      if(!flying(v))button('leave','Disembark');
      const waiting=v.request===slot,busy=!waiting&&v.crew.some(p=>p.slot===v.request);
      if(!busy)button('request',waiting?'Withdraw':'Ask to pilot');
      hint.textContent=(waiting?'Waiting for the pilot to hand over. ':busy?'Another passenger has asked to pilot. ':
        'Ask the pilot for control. ')+
        (flying(v)?'Wait until landing to disembark.':'Disembark near safe ground.');
    }
    const primary=footer.lastElementChild;
    if(primary!==back&&primary.dataset.action!=='leave')primary.className='crew-primary';
  }
  function select(key){
    if(!rows.has(key))return;
    selection=key;
    commands();
    rows.get(key).focus();
  }
  function update(next=[]){
    entries=manifest(next);
    own=entries.find(r=>r.p.slot===slot);
    // Refresh coordinates for actions on every frame. Only replace controls
    // when seats or roles change so motion cannot interrupt a button press.
    const roster=JSON.stringify(entries.map(r=>[r.key,r.p.name,r.title,r.role,flying(r.v)]));
    let changed=roster!==signature;
    if(changed){
      signature=roster;
      const focus=dialog.open&&dialog.contains(document.activeElement)&&document.activeElement!==back;
      if(!selection)selection=(entries.find(r=>r.v.pilot===slot&&r.p.slot===r.v.request)??own??entries[0])?.key;
      total.textContent=next.length===1?'1 vehicle':next.length+' vehicles';
      list.replaceChildren();
      rows.clear();
      for(const {key,p,title,role} of entries){
        const row=document.createElement('button');
        row.type='button';
        row.dataset.color=playerColors[p.slot];
        row.style.setProperty('--seat',row.dataset.color);
        row.innerHTML='<span></span><b></b><strong></strong><small></small><em></em>';
        row.querySelector('span').textContent=seat(p.slot);
        row.querySelector('b').textContent=(p.slot===slot?'You · ':'')+p.name;
        row.querySelector('strong').textContent=title;
        row.querySelector('em').textContent=role;
        row.onclick=()=>select(key);
        list.append(row);
        rows.set(key,row);
      }
      commands();
      if(focus)(rows.get(selection)??back).focus();
    }
    for(const {key,place} of entries){
      const el=rows.get(key).querySelector('small');
      if(el.textContent!==place){el.textContent=place;changed=true;}
    }
    if(changed)window.invalidateOverlay?.();
  }
  function keydown(event){
    event.stopImmediatePropagation();
    const code=event.code;
    if(code==='Tab'||code==='Space'||code==='Enter'&&footer.contains(event.target))return;
    event.preventDefault();
    if(event.repeat&&!code.startsWith('Arrow'))return;
    if(code==='Escape'||code==='F6')return close();
    if(code==='Enter'||code==='KeyE')return footer.lastElementChild.focus();
    if(code.startsWith('Arrow')&&entries.length){
      const i=entries.findIndex(r=>r.key===selection),n=entries.length;
      const next=code==='ArrowUp'||code==='ArrowLeft'?-1:1;
      select(entries[i<0?0:(i+n+next)%n].key);
    }
  }
  back.onclick=close;
  dialog.oncancel=e=>{e.preventDefault();close();};
  dialog.onclick=e=>{e.stopPropagation();if(e.target===dialog)close();};
  update(vehicles);
  document.body.append(dialog);
  dialog.showModal();
  (rows.get(selection)??back).focus();
  return {close,update,keydown};
}
