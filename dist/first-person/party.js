import {el, icon, possessions, sprite} from './inventory.js';
import {insideCube} from './cube.js';
import {canNavigate} from './atlas.js';
import {playerColors} from './player-pins.js';
import {blockers, canEat, canTreat, clockAt, conditions, foodValue, hunger, partyRows, sleepReason, treatments} from './party-state.js';

function meter(amount, max) {
  const bar=el('i','company-meter');
  bar.style.setProperty('--amount',Math.min(100,Math.max(0,amount/Math.max(1,max)*100))+'%');
  return bar;
}

const paths={
  heart:'M12 21C-3 12 1 3 7 4Q10 4 12 7Q14 4 17 4C23 3 27 12 12 21Z',
  wheat:'M4 21L17 8M8 17Q2 17 4 10Q9 12 8 17Q14 15 15 20Q10 22 8 17ZM13 12Q8 11 10 5Q14 7 13 12Q19 10 20 15Q15 17 13 12ZM16 9Q15 3 21 2Q22 8 16 9Z'
};

function gauge(name, value, max, type) {
  const wrap=el('span','company-stat '+type);
  wrap.innerHTML=icon(paths[type]);
  wrap.append(meter(value,max),value+' / '+max);
  wrap.setAttribute('aria-label',name+' '+value+' of '+max);
  wrap.title=name+' '+value+' / '+max;
  return wrap;
}

// The sun moves clockwise through the day. Noon is at the top.
function dial() {
  let ticks='';
  for(let i=0;i<24;i++)ticks+='<path transform="rotate('+i*15+')" d="M0 -89v'+(i%6?4:9)+'"/>';
  return '<svg viewBox="-94 -94 188 188" class="day-ring" fill="none" stroke="currentColor" aria-hidden="true">'+
    '<circle r="91"/><circle r="75" opacity=".38"/><circle r="71" opacity=".15"/>'+ticks+
    '<path d="M-75 0a75 75 0 0 1 150 0" stroke="#f4b55c" opacity=".55" stroke-width="2"/>'+
    '<path d="M-75 0a75 75 0 0 0 150 0" stroke="#7b97b5" stroke-width="2"/>'+
    '<circle class="day-now" cy="-75" r="3.5" fill="#091b22"/>'+
    '<g class="day-then" fill="#fddd91"><path d="M0-88L3-78 13-75 3-72 0-62 -3-72 -13-75 -3-78Z"/><circle cy="-75" r="4" fill="#673c17"/></g></svg>';
}

// Player locations on the map use absolute coordinates, even across a seam.
function nearby(live,player){
  const gap=d=>Math.min(Math.abs(d),3072-Math.abs(d));
  return !player.aboard&&!player.vehicle&&player.map===live.map&&Math.abs(player.z-live.z)<5&&
    Math.hypot(gap(player.x-live.x),gap(player.y-live.y))<=8;
}

export function createParty({open, finish, snapshot, feed, wait, status, treat, fitParty, followers, transfer}) {
  const hud=document.getElementById('hud'), strip=el('aside','company-strip');
  const hotkey=el('button','company-key');
  hotkey.innerHTML='<kbd>K</kbd> Party';
  hotkey.onclick=open;
  const list=el('div');
  const progress=el('div','time-lapse');
  progress.hidden=strip.hidden=true;
  strip.append(list,hotkey);hud.append(strip,progress);
  const panel=el('dialog');
  panel.id='company';
  panel.setAttribute('aria-labelledby','company-title');
  panel.innerHTML=`
    <header><h2 id="company-title">Party</h2><span></span><button><kbd>Esc</kbd> Close</button></header>
    <section>
      <div class="company-left">
        <div class="company-head"><span>Traveller</span><span>Health</span><span>Food</span></div>
        <div class="company-members" role="group" aria-label="Choose a party member"></div>
        <div class="company-follow" role="group" aria-label="Choose a new leader" hidden></div>
        <div class="company-care" role="group" aria-label="Treatment spells"></div>
        <div class="supply-heading"><h3></h3><span></span></div>
        <div class="company-supplies"></div>
        <p class="company-tip"></p>
      </div>
      <div class="company-time">
        <div class="company-dial">${dial()}<div><small>Wait until</small><output></output><span></span></div></div>
        <label for="company-hours"></label>
        <input id="company-hours" aria-label="Hours to wait" type="range" min="1" max="12" step="1" value="1">
        <button class="gold">Wait</button><p role="status"></p>
        <div class="company-helmets" hidden>
          <div><span></span><strong>Caddellite helmets<small></small></strong></div>
          <button class="gold" aria-label="Equip party"><kbd>E</kbd> Equip party</button>
        </div>
      </div>
    </section>`;
  document.body.append(panel);
  const find=s=>panel.querySelector(s), hours=find('input'), begin=find('.gold');
  const supplies=find('.company-supplies'), people=find('.company-members');
  const follow=find('.company-follow');
  const care=find('.company-care');
  const helmets=find('.company-helmets'),equip=helmets.querySelector('button');
  const message=find('[role=status]');
  let signature='', selected=0, state, food, advancing=false;
  let shared=false,visitor=false,bed=0,place='',lastCheck,reason;
  let latest,followKey;
  function close(){
    if(!panel.open)return;
    panel.close();
    people.replaceChildren();supplies.replaceChildren();care.replaceChildren();
    follow.replaceChildren();follow.hidden=true;followKey=null;
    state=food=latest=null;
    finish();
  }
  panel.oncancel=e=>{e.preventDefault();close();};
  find('header button').onclick=close;
  function preview() {
    const n=+hours.value;
    const [time,nextDay]=clockAt(state,n).split(' ');
    find('output').textContent=time;
    find('.company-dial span').textContent=nextDay?'Tomorrow':'Today';
    find('label').textContent=n+' hour'+(n===1?'':'s');
    const angle=(state.hour+state.minute/60-12)*15;
    find('.day-now').style.transform='rotate('+angle+'deg)';
    find('.day-then').style.transform='rotate('+(angle+n*15)+'deg)';
  }
  hours.oninput=preview;
  function updateRest(live,initial=false){
    lastCheck=performance.now();
    const blocked=visitor?(live.food<=0?7:live.food<=9?6:0):wait(0);
    if(!initial&&blocked===reason)return;
    reason=blocked;
    const shortWait=blocked===6;
    message.textContent=shared?sleepReason(blocked)||'Everyone sleeps in place and uses food. Danger wakes the group.':
      shortWait?'Hungry travellers won’t heal. You can wait up to three hours or until someone starts starving.':
      blockers[blocked]||'Waiting restores health over time and uses food. You stop when anyone gets hungry.';
    begin.disabled=hours.disabled=!!blocked&&!shortWait;
    begin.textContent=shared?'Sleep together':shortWait?'Wait hungry':'Wait';
    hours.max=shortWait?'3':'12';
    if(initial)hours.value=bed&&!shortWait?'8':'1';
    else if(shortWait&&+hours.value>3)hours.value='3';
    preview();
  }
  function heading(){
    find('header span').textContent=place+'  ·  Day '+(state.day+1)+'  ·  '+clockAt(state);
  }
  begin.onclick=()=>{
    if(begin.disabled)return;
    const result=wait(+hours.value,bed);
    if(result){message.textContent=shared?sleepReason(result):blockers[result];return;}
    // Guests wait for the host's authoritative sleep state.
    advancing=!visitor;
    close();
  };
  function leaders(){
    if(!shared||!followers||!transfer)return;
    const member=latest.companions?.find(p=>p.id===state.companions[selected]?.id);
    const players=!latest.follow&&state.companions.length>1?followers(latest)??[]:[];
    const targets=players.filter(player=>nearby(latest,player));
    const prompt=!players.length?'':!member?.id?'Choose a companion to send with another player.':
      latest.ship||latest.boarding?'Disembark before sending a companion.':
      latest.combat?'Leave combat before sending a companion.':
      member.hp<=0||member.asleep||member.paralyzed||member.charmed?member.name+' cannot travel right now.':
      !member.transferNear?'Move within 8 tiles of '+member.name+'.':
      !targets.length?'Stand within 8 tiles of another player on foot.':'';
    const choices=prompt?[]:targets;
    const key=JSON.stringify([member?.id,member?.name,prompt,choices.map(p=>[p.slot,p.id,p.name])]);
    if(key===followKey)return;
    followKey=key;
    follow.hidden=!players.length;
    follow.replaceChildren();
    if(prompt)follow.append(el('p','',prompt));
    else if(choices.length){
      const label='Send '+member.name+' with';
      follow.append(el('strong','',label));
      for(const player of choices){
        const name=(player.slot?'P'+(player.slot+1):'Host')+' · '+player.name;
        const button=el('button','',name);
        button.setAttribute('aria-label',label+' '+name);
        button.title=label+' '+name;
        button.style.setProperty('--seat',playerColors[player.slot]);
        button.onclick=()=>{
          // Slots are reused on reconnect. A new player must never inherit
          // a click on the person who was standing here a moment ago.
          if(!panel.open||!button.isConnected)return;
          leaders();
          if(!button.isConnected)return;
          close();
          transfer(member,player);
        };
        follow.append(button);
      }
    }
    window.invalidateOverlay?.();
  }
  function choose(i) {
    const p=state.companions[i];
    if(!p)return;
    selected=i;
    leaders();
    Array.from(people.children).forEach((node,n)=>node.setAttribute('aria-pressed',i===n));
    care.replaceChildren();
    if(visitor){
      find('h3').textContent='Rest together';
      find('.supply-heading span').textContent='';
      find('.company-tip').textContent='Choose how long everyone sleeps. Each player wakes where they fell asleep.';
      return;
    }
    for(const spell of treatments(p,status)){
      const button=el('button');
      const label=spell.name+' '+p.name;
      button.setAttribute('aria-label',label);
      button.disabled=!!spell.reason;
      const cost=spell.cost+' mana';
      const details=[cost,...spell.ingredients].join(' · ');
      button.title=spell.reason||details;
      button.append(el('span','',label),el('small','',spell.reason||cost));
      button.onfocus=button.onmouseenter=()=>{find('.company-tip').textContent=button.title;};
      button.onblur=button.onmouseleave=()=>{find('.company-tip').textContent=tip;};
      button.onclick=()=>{
        if(button.disabled||!panel.open)return;
        close();
        treat(p,spell.id);
      };
      care.append(button);
    }
    find('h3').textContent='Feed '+p.name;
    find('.supply-heading span').textContent=food.length?'Party supplies':'';
    supplies.replaceChildren();
    const warning=!p.near?'Move closer to feed '+p.name+'.':p.food==null?p.name+' needs no food.':
      !canEat(p.food)?p.name+' is full.':!food.length?'Nobody nearby is carrying food.':'';
    if(!warning)for(const {item,owner,name,palette,count} of food) {
      const button=el('button');
      button.title=name+' · +'+foodValue(item)+' food · '+owner+(count>1?' × '+count:'');
      button.setAttribute('aria-label','Feed '+p.name+' · '+button.title);
      button.append(sprite(item,palette));
      if(count>1)button.append(el('small','company-count','×'+count));
      button.append(el('small','','+'+foodValue(item)));
      button.onfocus=button.onmouseenter=()=>{find('.company-tip').textContent=button.title;};
      button.onblur=button.onmouseleave=()=>{find('.company-tip').textContent=tip;};
      button.onclick=()=>{
        if(!feed(item.id,p.id))return void(find('.company-tip').textContent='Food unavailable.');
        close();
      };
      supplies.append(button);
    }
    const tip=warning||'Choose one ration from any nearby pack.';
    find('.company-tip').textContent=tip;
  }
  function roster(live,previous) {
    if(visitor)live={...live,companions:[{id:0,name:'You',hp:live.hp,maxHp:live.maxHp,food:live.food,
      near:true,poisoned:live.poisoned,paralyzed:live.paralyzed,charmed:live.charmed},
      ...(live.companions??[]).filter(p=>p.id&&!live.follow)]};
    state=live;food=[];
    let helmet,palette;
    const unprotected=live.companions.filter(p=>p.headgear!==638);
    people.replaceChildren();
    for(const [i,p] of state.companions.entries()) {
      if(!visitor&&p.near) {
        const pack=snapshot(p.id);
        if(pack)for(const {item,name,equipped} of possessions(pack.items)){
          // A real, reachable helmet identifies the gear action. Zorn
          // can hand all the spares to a companion, even in a nested bag.
          if(item.shape===638&&(!helmet||!equipped)){
            helmet=item;
            palette=pack.palette;
          }
          if(!foodValue(item))continue;
          // Group only matching rations from the same pack. The script
          // still acts on one real object, never on the displayed total.
          const stack=food.find(r=>r.carrier===p.id&&r.item.shape===item.shape&&r.item.frame===item.frame);
          if(stack)stack.count+=item.quantity;
          else food.push({item,name:item.shape===842?'Garlic (spell reagent)':name,
            owner:p.name,carrier:p.id,palette:pack.palette,count:item.quantity});
        }
      }
      const row=el('button'), title=el('span');
      title.append(el('kbd','',i+1),p.name);
      const status=conditions(p,insideCube(state),canNavigate(state));
      if(p.hp>0 && p.hp<=p.maxHp*.35)status.unshift('Critical');
      if(status.length)title.append(el('small','',status.join(' · ')));
      row.append(title,gauge('Health',p.hp,p.maxHp,'heart'),p.food==null?el('span','','—'):gauge('Food',p.food,31,'wheat'));
      row.onclick=()=>choose(i);people.append(row);
    }
    helmets.hidden=!helmet;
    if(helmet){
      const total=live.companions.length,missing=unprotected.find(p=>!p.near);
      helmets.querySelector('span').replaceChildren(sprite(helmet,palette));
      helmets.querySelector('small').textContent=unprotected.length?
        (total-unprotected.length)+' / '+total+' protected'+(missing?' · Regroup with '+missing.name:''):'All '+total+' protected';
      equip.hidden=!unprotected.length;
      equip.onclick=()=>{
        if(!panel.open||equip.hidden)return;
        if(!fitParty(helmet.id))return void(helmets.querySelector('small').textContent='Finish your current action first.');
        close();
      };
    }
    const hungry=state.companions.findIndex(p=>p.near&&hunger(p.food));
    const poisoned=state.companions.findIndex(p=>p.poisoned&&canTreat(p));
    if(previous!=null)choose(Math.max(0,state.companions.findIndex(p=>p.id===previous)));
    else choose(poisoned>=0?poisoned:hungry<0?0:hungry);
  }
  function show(live,where,options={}) {
    shared=!!options.shared;
    visitor=!!options.visitor;
    bed=options.bed||0;
    place=where;
    latest=live;
    roster(live);
    heading();
    find('.company-dial small').textContent=shared?'Sleep until':'Wait until';
    updateRest(live,true);
    panel.showModal();
    people.children[selected].focus();
  }
  function key(event) {
    if(!panel.open)return false;
    event.stopImmediatePropagation();
    const code=event.code;
    if(code==='Tab')return true;
    if(code==='Enter'||code==='Space') {
      if(event.repeat)event.preventDefault();
      return true;
    }
    event.preventDefault();
    if(!event.repeat&&(code==='KeyK'||code==='Escape'||code==='F5'))close();
    else if(!event.repeat&&code==='KeyE'&&!helmets.hidden&&!equip.hidden)equip.click();
    else if(/^Digit[1-9]$/.test(code)){
      choose(Number(code.slice(-1))-1);people.children[selected].focus();
    }else if(!hours.disabled&&(code==='ArrowRight'||code==='ArrowLeft')){
      hours.value=Number(hours.value)+(code==='ArrowLeft'?-1:1);preview();
    }
    return true;
  }
  function update(s, targeting,waiting) {
    const rows=partyRows(s.companions||[],targeting,waiting,insideCube(s),canNavigate(s));
    const id=JSON.stringify([targeting,rows]);
    if(signature===id)return;
    signature=id;
    strip.hidden=!rows.length;
    hotkey.hidden=targeting;
    list.replaceChildren();
    for(const p of rows) {
      const row=el('div',p.critical?'critical':'');
      if(targeting)row.append(el('kbd','',p.key));
      row.append(el('strong','',p.name),el('span','',p.hp+' / '+p.maxHp));
      if(p.status)row.append(el('small','',p.status));
      row.append(meter(p.hp,p.maxHp));list.append(row);
    }
  }
  function tick(s,cooperative=false) {
    if(cooperative&&s.waitHours){
      shared=advancing=true;
      close();
    }else if(shared&&panel.open){
      latest=s;
      if(state.hour!==s.hour||state.minute!==s.minute||state.day!==s.day){
        Object.assign(state,{hour:s.hour,minute:s.minute,day:s.day});
        heading();
        preview();
      }
      // Another player can send a companion while this menu is open.
      // Rebuild the roster only on membership changes, preserving rest hours.
      const before=state.companions;
      if(followers&&s.companions?.length&&!s.follow&&(before.length!==s.companions.length||
          before.some((p,i)=>p.id!==s.companions[i].id))){
        const focus=people.contains(document.activeElement)||follow.contains(document.activeElement);
        roster(s,before[selected]?.id);
        if(focus)people.children[selected].focus();
      }else leaders();
      if(performance.now()-lastCheck>=500)updateRest(s);
    }
    if(!advancing)return;
    if(!s.waitHours){
      advancing=false;
      progress.hidden=true;
      if(shared)return sleepReason(s.waitReason)||clockAt(s)+' · Everyone is awake';
      return blockers[s.waitReason]||clockAt(s)+' · Wait complete';
    }
    progress.hidden=false;
    progress.textContent=clockAt(s)+(shared?'   ·   Sleeping   ·   Esc to wake':'   ·   Waiting   ·   Esc to stop');
  }
  function stop(){
    wait(-1);advancing=false;progress.hidden=true;
  }
  return {show,close,key,update,tick,stop,get open(){return panel.open;},get advancing(){return advancing;}};
}
