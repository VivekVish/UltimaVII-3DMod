import {markSpell,recallSpell} from './spells.js';
import {drawStoneMap,stoneLocation,stonePlace} from './stone-map.js';

// Frame order in SHAPES.VGA. The colour identifies the stone, never its destination.
const colours=['Yellow','Red','Blue','Orange','Green','Purple','Black','White'];
const tints=['#ffcf2f','#ed464f','#5982ff','#ff8e35','#43c477','#bc5bcb','#434459','#e1efff'];
const stoneName=item=>colours[item.frame&7]+' stone';
export const markedStone=item=>item?.shape===330&&!!item.destination;

export function carriedStones(items,spell){
  const stones=[];
  function visit(list){
    for(const item of list){
      if(item.locked)continue;
      if(item.shape===330&&(spell===markSpell||spell===recallSpell&&markedStone(item)))stones.push(item);
      if(item.contents)visit(item.contents);
    }
  }
  visit(items);
  // Offer blank stones first so a new mark needn't replace a destination.
  return stones.sort((a,b)=>Number(!!a.destination)-Number(!!b.destination)||a.frame-b.frame);
}

// Both kinds of destination use the same map preview and native layout.
export function destinationPanel(mode){
  const dialog=document.createElement('dialog');
  dialog.className='stone-dialog';
  dialog.dataset.mode=mode;
  dialog.setAttribute('aria-labelledby','stone-title');
  dialog.innerHTML=`
    <h2 id="stone-title"></h2>
    <div class="stone-body">
      <div class="stone-list" role="group" aria-label="Carried Virtue Stones"></div>
      <section class="stone-preview" aria-live="polite">
        <h3 class="stone-name"></h3>
        <canvas class="stone-map" role="img"></canvas>
        <p class="stone-place"></p>
        <p class="stone-hint"></p>
      </section>
    </div>
    <footer><button data-action="cancel"></button><button data-action="cast"></button></footer>`;
  const find=s=>dialog.querySelector(s),list=find('.stone-list'),map=find('canvas');
  const name=find('h3'),place=find('.stone-place'),hint=find('.stone-hint');
  const cancel=find('[data-action=cancel]'),cast=find('[data-action=cast]');
  return {dialog,find,list,map,name,place,hint,cancel,cast};
}

// Browsing only changes the preview. The engine receives a handle exactly
// once, on explicit confirmation, and still owns the original spell script.
export function openStoneDialog({stones,atlas,spell,select,onClose}){
  const inspect=spell==null,mark=spell===markSpell;
  const action=mark?'Mark':'Recall';
  const {dialog,find,list,map,name,place,hint,cancel,cast}=destinationPanel(inspect?'inspect':action.toLowerCase());
  find('h2').textContent=inspect?'Recall destination':mark?'Mark a Virtue Stone':'Recall with a Virtue Stone';
  list.hidden=cast.hidden=hint.hidden=inspect;
  cancel.textContent=inspect?'Close':'Cancel';
  cast.textContent=action;
  let index;
  function tint(el,item){
    el.dataset.color=tints[item.frame&7];
    el.style.setProperty('--gem',el.dataset.color);
  }
  const rows=inspect?[]:stones.map((item,i)=>{
    const row=document.createElement('button');
    row.className='stone-row';
    tint(row,item);
    const label=document.createElement('b'),where=document.createElement('small');
    label.textContent=stoneName(item);
    where.textContent=item.destination?stonePlace(item.destination):'Unmarked';
    row.append(label,where);
    row.onclick=()=>preview(i);
    list.append(row);
    return row;
  });
  function preview(i){
    if(i===index)return;
    index=i;
    const stone=stones[i],dest=stone.destination;
    rows.forEach((row,n)=>{
      row.setAttribute('aria-pressed',String(n===i));
      row.tabIndex=n===i?0:-1;
    });
    name.textContent=stoneName(stone);
    tint(name,stone);
    place.textContent=dest?stoneLocation(dest):'Unmarked';
    hint.textContent=inspect?'':!mark?'Recall takes your party here.':
      dest?'Mark replaces this destination with your current location.':'Mark saves your current location on this stone.';
    map.hidden=!dest;
    if(dest)drawStoneMap(map,dest,atlas);
    else dialog.style.setProperty('--gem',name.dataset.color);
    window.invalidateOverlay?.();
  }
  function close(confirmed=false){
    if(!dialog.open)return;
    dialog.close();
    dialog.remove();
    onClose?.(confirmed);
  }
  function keydown(event){
    event.stopImmediatePropagation();
    const code=event.code;
    if(code==='Tab'||code==='Space'||code==='Enter'&&event.target?.matches('[data-action]'))return;
    event.preventDefault();
    if(event.repeat&&!code.startsWith('Arrow'))return;
    if(code==='Escape'||inspect&&['KeyF','KeyE','Enter'].includes(code))return close();
    if(inspect)return;
    if(code==='Enter'||code==='KeyE')return cast.click();
    if(code.startsWith('Arrow')){
      const step=code==='ArrowUp'||code==='ArrowLeft'?-1:1;
      preview((index+step+rows.length)%rows.length);
      rows[index].focus();
      rows[index].scrollIntoView({block:'nearest'});
    }
  }
  cancel.onclick=()=>close();
  cast.onclick=()=>{
    if(!inspect&&dialog.open&&select(stones[index].id))close(true);
    else hint.textContent='This stone is no longer available. Choose another or cancel.';
  };
  dialog.oncancel=e=>{e.preventDefault();close();};
  dialog.onclick=e=>{e.stopPropagation();if(e.target===dialog)close();};
  preview(0);
  document.body.append(dialog);
  dialog.showModal();
  (rows[0]??cancel).focus();
  return {close,keydown,get open(){return dialog.open;}};
}
