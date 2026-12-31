import {foodValue} from './party-state.js';
import {spells,requirements,spellStatus} from './spells.js';
import {spellArt} from './spell-art.js';
import {el,label,sprite} from './inventory.js';

export const keyCount=6;
export const shortcutIndex=code=>/^Digit[1-6]$/.test(code)?Number(code[5])-1:-1;
// Yellow potion, Heal, Great Heal and Restoration. Cure clears poison.
export const healsWounds=slot=>slot?.kind==='spell'?[25,44,63].includes(slot.spell):
  slot?.kind==='use'&&slot.shape===340&&slot.frame===1;

// Only descriptions travel between worlds. The engine gives every
// instance a new handle on load, and a stack can split or disappear.
export function itemShortcut(item,usable=item?.usable){
  if(!item||item.keyId||item.contents||item.container||item.locked||item.body||
      [641,644].includes(item.shape))return null;
  const kind=foodValue(item)?'eat':item.gearSlot!=null?'gear':'use';
  if(kind==='use'&&!usable)return null;
  return {kind,name:label(item),shape:item.shape,frame:item.stackFrames?-1:item.frame&31,
    variant:item.quality??item.variant??null};
}
export const spellShortcut=id=>Number.isInteger(id)&&spells[id]?{kind:'spell',spell:id,name:spells[id][0]}:null;
export function loadShortcuts(raw){
  return Array.from({length:keyCount},(_,i)=>{
    const slot=Array.isArray(raw)&&raw[i];
    if(!slot)return null;
    if(slot.kind==='spell')return spellShortcut(slot.spell);
    const {kind,name,shape,frame,variant}=slot;
    if(!['use','gear','eat'].includes(kind)||typeof name!=='string'||!name||
      !Number.isInteger(shape)||shape<0||shape>=1024||[641,644].includes(shape)||
      !Number.isInteger(frame)||frame< -1||frame>31||variant!==null&&!Number.isInteger(variant))return null;
    return {kind,name:name.slice(0,100),shape,frame,variant};
  });
}
export function sameShortcut(a,b){
  return !!a&&!!b&&a.kind===b.kind&&(a.kind==='spell'?a.spell===b.spell:
    a.shape===b.shape&&a.frame===b.frame&&a.variant===b.variant);
}
export function assign(slots,index,choice){
  if(index<0||index>=keyCount||!Number.isInteger(index))return slots;
  const remove=sameShortcut(slots[index],choice);
  return slots.map((slot,i)=>i===index?(remove?null:choice):sameShortcut(slot,choice)?null:slot);
}

// Gear can be readied on the belt as well as in the fighting hand.
// With two copies prefer the one actively worn. For consumables count
// every matching stack in unlocked bags, then use just one real object.
export function findSupply(slot,items){
  let item,count=0,worn=false;
  function visit(list){
    for(const entry of list){
      if(entry.locked)continue;
      if(entry.contents){visit(entry.contents);continue;}
      if(entry.shape!==slot.shape||entry.keyId||entry.shape===641||
         (entry.stackFrames?-1:entry.frame&31)!==slot.frame||
         (entry.quality??entry.variant??null)!==slot.variant)continue;
      const gear=entry.gearSlot!=null;
      if((foodValue(entry)?'eat':gear?'gear':'use')!==slot.kind)continue;
      const active=gear&&(entry.slot===entry.gearSlot||entry.gearSlot===4&&entry.slot===7);
      if(!item||active&&!worn){item=entry;worn=active;}
      count+=entry.quantity;
    }
  }
  visit(items);
  return {item,worn,count};
}

const verbs={gear:'Equip',use:'Use',eat:'Eat',spell:'Cast'};
export function createShortcuts(engine,hud,readPack){
  let slots=loadShortcuts(),dirty=true,next=0;
  const bar=el('div','quick-bar');
  bar.hidden=true;
  bar.setAttribute('role','group');
  bar.setAttribute('aria-label','Quick slots');
  hud.append(bar);
  const supplies=()=>JSON.parse(engine.ccall('u7_fp_supplies','string',[],[]));
  const hasItems=()=>slots.some(s=>s&&s.kind!=='spell');
  const cells=slots.map((_,i)=>{
    const c=el('div','quick-cell');
    c.setAttribute('role','img');
    c.dataset.quick=i+1;
    c.hidden=true;
    c.append(el('b','',i+1),el('i'),el('small'));
    bar.append(c);
    return c;
  });
  function icon(target,slot,match,pack){
    const art=target.querySelector('i');
    if(slot?.kind==='spell')art.innerHTML=spellArt(slot.spell);
    else if(match?.item)art.replaceChildren(sprite(match.item,pack.palette));
    else art.textContent=slot?slot.name[0]:'';
  }
  function refreshArt(){
    const pack=hasItems()?readPack():null;
    slots.forEach((slot,i)=>{
      const c=cells[i];
      c.hidden=!slot;
      const match=slot&&slot.kind!=='spell'&&findSupply(slot,pack?.items||[]);
      icon(c,slot,match,pack);
    });
    dirty=false;
  }
  function update(time,visible,combat){
    if(!visible||!slots.some(Boolean)){bar.hidden=true;return;}
    if(bar.hidden){bar.hidden=false;next=0;}
    bar.classList.toggle('battle',!!combat);
    if(time<next&&!dirty)return;
    if(dirty)refreshArt();
    next=time+.65;
    const items=hasItems()?supplies():[];
    slots.forEach((slot,i)=>{
      if(!slot)return;
      const c=cells[i];
      let count,worn=false;
      if(slot.kind==='spell'){
        const status=spellStatus(engine,slot.spell);
        count=status?.learned?requirements(status,status).count:0;
      }else{
        ({count,worn}=findSupply(slot,items));
        if(count&&!c.querySelector('canvas')&&c.classList.contains('spent'))dirty=true;
      }
      const remaining=!Number.isFinite(count)||count===1&&(slot.kind==='gear'||slot.kind==='use')?'':String(count);
      if(c.lastChild.textContent!==remaining)c.lastChild.textContent=remaining;
      c.classList.toggle('spent',!count);
      c.classList.toggle('worn',worn);
      c.classList.toggle('healing',!!count&&healsWounds(slot));
      c.setAttribute('aria-label',(i+1)+' · '+slot.name+(worn?' · Equipped':remaining?' · '+remaining:''));
    });
  }
  function pulse(index){
    const c=cells[index];
    for(const a of c.getAnimations())a.cancel();
    c.animate([{backgroundColor:'#d8ac62c7',borderColor:'#fff2be'},{backgroundColor:'#091116cc'}],420);
    next=0;
  }

  // Each modal owns its focus and selected item. Clicking, dragging and
  // the keyboard all change the same array without moving any inventory.
  function editor(host,blocked=()=>false){
    const group=el('div','quick-editor');
    group.setAttribute('role','group');
    group.setAttribute('aria-label','Assign quick slots');
    const caption=el('div','quick-caption');
    const hint=el('span');
    caption.append(el('strong','','Quick slots'),hint);
    const row=el('div','quick-row');
    const message=el('span','quick-message');
    message.setAttribute('role','status');
    group.append(caption,row,message);
    host.append(group);
    let choice,pack;
    function set(i,clear=false){
      if(blocked()||!clear&&!choice)return;
      const old=slots[i];
      slots=assign(slots,i,clear?null:choice);
      dirty=true;
      draw();
      message.textContent=slots[i]?'Slot '+(i+1)+' · '+slots[i].name:old?'Cleared slot '+(i+1):'';
    }
    const buttons=slots.map((_,i)=>{
      const btn=el('button','quick-cell');
      btn.type='button';
      btn.dataset.quick=i+1;
      btn.append(el('b','',i+1),el('i'));
      btn.onclick=()=>set(i);
      btn.oncontextmenu=e=>{e.preventDefault();set(i,true);};
      row.append(btn);
      return btn;
    });
    function draw(){
      hint.textContent=choice?'Shift + 1–6 · '+verbs[choice.kind]:'';
      slots.forEach((slot,i)=>{
        const btn=buttons[i],current=sameShortcut(slot,choice);
        const match=slot&&slot.kind!=='spell'&&findSupply(slot,pack?.items||[]);
        if(btn.bound!==slot||btn.pack!==pack){
          icon(btn,slot,match,pack);
          btn.bound=slot;btn.pack=pack;
        }
        btn.classList.toggle('empty',!slot);
        btn.classList.toggle('spent',!!match&&!match.count);
        btn.setAttribute('aria-pressed',String(current));
        const title='Slot '+(i+1)+' · '+(slot?.name||'Empty');
        btn.title=title+(choice&&!current?'\nAssign '+choice.name:'')+(slot?'\nRight-click or Delete to clear':'');
        btn.setAttribute('aria-label',title+(current?' · Clear':choice?' · Assign '+choice.name:''));
        btn.disabled=!slot&&!choice;
      });
    }
    return {
      reset(){pack=null;},
      clearKey(event){
        if(!buttons.includes(event.target)||!['Delete','Backspace'].includes(event.code))return false;
        event.preventDefault();
        set(buttons.indexOf(event.target),true);
        return true;
      },
      select(value,inventory,hidden=false){
        group.hidden=hidden;
        if(hidden)return;
        pack=inventory||pack||(hasItems()?readPack():null);
        choice=value;
        draw();
        message.textContent=choice?'Click to assign · Right-click to clear':'Select an item or spell to assign.';
      },
      set,
      get active(){return !!choice&&!group.hidden;}
    };
  }
  return {editor,update,pulse,itemShortcut,shortcutIndex,
    restore(raw){slots=loadShortcuts(raw);dirty=true;next=0;bar.hidden=true;},
    snapshot(){return slots;},
    get(index){return slots[index];},
    supply(slot){return findSupply(slot,supplies());},
    invalidate(){next=0;},
  };
}
