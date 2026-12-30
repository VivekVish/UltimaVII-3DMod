import {circles,ingredients,spells} from './spells.js';
import {spellArt} from './spell-art.js';

// Both shops use the same party purse. Only the stock area scrolls.
function shopDialog({seller,gold,avatarGold=gold,submit},kind,keys){
  const dialog=document.createElement('dialog');
  dialog.id=kind+'Shop';
  dialog.className='magic-shop';
  dialog.setAttribute('aria-labelledby',dialog.id+'Title');
  dialog.innerHTML=`
    <h2 id="${dialog.id}Title"></h2>
    <div class="${kind}-stock"></div>
    <output aria-live="polite"></output>
    <footer>
      <span class="shop-keys">${keys}</span>
      <button type="button">Cancel</button>
      <button type="button">Buy ${kind}s</button>
    </footer>`;
  const stock=dialog.querySelector('.'+kind+'-stock'),summary=dialog.querySelector('output');
  const [cancel,buy]=dialog.querySelectorAll('footer button');
  dialog.querySelector('h2').textContent=buy.textContent+(seller?' · '+seller:'');
  function tally(count,cost,valid){
    buy.disabled=!valid||!count||cost>gold;
    summary.classList.toggle('short',cost>gold);
    summary.replaceChildren();
    function add(text){
      const part=document.createElement('span');
      part.textContent=text;
      summary.append(part);
    }
    const left=cost>gold?(cost-gold)+' short':(gold-cost)+' left';
    add(count+' selected · '+cost+' gold');
    // Avatar pays first. Show the combined balance only when companions
    // carry gold, so the available money is never counted twice.
    const shared=gold>avatarGold;
    add('Avatar · '+avatarGold+' gold · '+(shared?Math.max(0,avatarGold-cost)+' left':left));
    if(shared)add('Party · '+gold+' gold · '+left);
  }
  function dismiss(){
    dialog.close();
    dialog.remove();
  }
  function finish(order){
    if(!dialog.open)return;
    dismiss();
    submit(order);
  }
  cancel.onclick=()=>finish([]);
  dialog.oncancel=event=>{event.preventDefault();finish([]);};
  function open(first,order,navigate){
    buy.onclick=()=>{if(!buy.disabled)finish(order());};
    document.body.append(dialog);
    dialog.showModal();
    (first??cancel).focus();
    function key(event){
      event.stopImmediatePropagation();
      const {code,repeat}=event;
      // Holding a reply key through the transition must never buy anything.
      if(repeat&&['Space','Enter','NumpadEnter','Escape'].includes(code))return event.preventDefault();
      if(code==='Escape'){
        event.preventDefault();
        return finish([]);
      }
      if(code==='PageUp'||code==='PageDown'){
        event.preventDefault();
        stock.scrollTop+=stock.clientHeight*(code==='PageUp'?-.85:.85);
        return;
      }
      navigate(event,document.activeElement);
    }
    return {dismiss,key};
  }
  return {stock,summary,cancel,buy,tally,finish,open};
}

// The game supplies the seller's prices and the contents of the book that
// will receive the spells. Nothing changes in the party while browsing.
export function openSpellShop(options){
  const {offers,hasBook=true}=options;
  const {stock,summary,cancel,buy,tally,open}=shopDialog(options,'spell','↑ ↓ Spell　← → Circle　Space Select');
  const selected=new Set();
  function update(){
    const cost=offers.reduce((sum,offer)=>sum+(selected.has(offer.id)?offer.price:0),0);
    tally(selected.size,cost,hasBook);
  }
  const groups=[];
  circles.forEach((name,circle)=>{
    const entries=offers.filter(o=>Math.floor(o.id/8)===circle).sort((a,b)=>a.id-b.id);
    if(!entries.length)return;
    const section=document.createElement('section'),heading=document.createElement('h3');
    heading.textContent=circle?name+' Circle':'Linear spells';
    section.append(heading);
    stock.append(section);
    const choices=[];
    for(const {id,price,owned} of entries){
      const [title,hint]=spells[id];
      const button=document.createElement('button');
      button.type='button';
      button.dataset.spell=id;
      button.title=hint;
      button.innerHTML=spellArt(id)+'<span></span><small></small>';
      button.querySelector('span').textContent=title;
      button.querySelector('small').textContent=owned?'Owned':price+' gold';
      button.setAttribute('aria-pressed','false');
      section.append(button);
      if(owned){
        button.disabled=true;
        continue;
      }
      button.onclick=()=>{
        if(!selected.delete(id))selected.add(id);
        button.setAttribute('aria-pressed',String(selected.has(id)));
        update();
      };
      choices.push(button);
    }
    if(choices.length)groups.push(choices);
  });
  if(!hasBook||!groups.length){
    const note=document.createElement('p');
    note.className='spell-requirement';
    note.textContent=hasBook?'You know every spell on offer.':'Carry a spellbook to buy spells.';
    summary.before(note);
  }
  function navigate(event,active){
    const {code}=event;
    if(!code.startsWith('Arrow')&&code!=='Home'&&code!=='End')return;
    event.preventDefault();
    const buttons=groups.flat().concat(cancel,buy.disabled?[]:buy);
    const dir=code==='ArrowUp'||code==='ArrowLeft'?-1:1;
    const group=groups.findIndex(choices=>choices.includes(active));
    let next;
    if(code==='Home')next=buttons[0];
    else if(code==='End')next=buttons.at(-1);
    else if(group>=0&&(code==='ArrowLeft'||code==='ArrowRight')){
      const choices=groups[(group+dir+groups.length)%groups.length];
      next=choices[groups[group].indexOf(active)]??choices.at(-1);
    }else next=buttons[(buttons.indexOf(active)+dir+buttons.length)%buttons.length];
    next.focus();
    next.scrollIntoView({block:'nearest'});
  }
  update();
  return open(groups[0]?.[0],()=>[...selected],navigate);
}

export function openReagentShop(options){
  const {offers,thumbnail,canHaggle}=options;
  const {stock,summary,buy,tally,finish,open}=shopDialog(options,'reagent','Tab Next　↑ ↓ Quantity　Enter Review');
  const head=document.createElement('div');
  head.className='reagent-head';
  head.innerHTML='<span>Reagent</span><span>In party</span><span>Each</span><span>Quantity</span><span>Cost</span>';
  stock.before(head);
  let haggle;
  if(canHaggle){
    haggle=document.createElement('button');
    haggle.className='reagent-haggle';
    haggle.type='button';
    haggle.textContent='Haggle individually';
    haggle.onclick=()=>{if(!haggle.disabled)finish('haggle');};
    summary.before(haggle);
  }
  const rows=offers.map(({frame,price,owned,max})=>{
    const row=document.createElement('div'),name=ingredients[frame];
    row.dataset.frame=frame;
    row.innerHTML=`
      <span class="reagent-name">${name}</span>
      <span class="reagent-owned">${owned}</span>
      <span class="reagent-price">${price} gold</span>
      <div class="reagent-quantity">
        <button type="button" tabindex="-1" aria-label="Decrease ${name}">−</button>
        <input type="number" inputmode="numeric" required min="0" max="${max}" step="1" value="0"
          aria-label="${name} to buy, 0 to ${max}" title="Enter 0 to ${max}">
        <button type="button" tabindex="-1" aria-label="Increase ${name}">+</button>
      </div>
      <span class="reagent-cost"></span>`;
    const icon=thumbnail?.({shape:842,frame});
    if(icon){
      icon.className='ingredient-art';
      row.querySelector('.reagent-name').prepend(icon);
    }
    const [less,more]=row.querySelectorAll('button'),field=row.querySelector('input');
    function adjust(delta){
      field.value=Math.min(max,Math.max(0,Math.trunc(Number(field.value)||0)+delta));
      update();
      field.focus();
      field.select();
    }
    less.onclick=()=>adjust(-1);
    more.onclick=()=>adjust(1);
    field.onfocus=()=>field.select();
    field.oninput=update;
    stock.append(row);
    return {row,frame,price,max,less,more,field,adjust,cost:row.querySelector('.reagent-cost')};
  });
  let order;
  function update(){
    order=[];
    let count=0,total=0,valid=true;
    for(const {row,frame,price,max,less,more,field,cost} of rows){
      const quantity=Number(field.value);
      const ok=field.value!==''&&Number.isInteger(quantity)&&quantity>=0&&quantity<=max;
      field.setAttribute('aria-invalid',String(!ok));
      row.classList.toggle('invalid',!ok);
      row.classList.toggle('selected',ok&&quantity>0);
      less.disabled=quantity<=0;
      more.disabled=quantity>=max;
      cost.textContent=!ok?'0–'+max:quantity?price*quantity+' gold':'—';
      if(!ok){valid=false;continue;}
      if(!quantity)continue;
      order.push({frame,quantity});
      count+=quantity;
      total+=price*quantity;
    }
    if(haggle){
      haggle.disabled=!valid||count>0;
      haggle.title=haggle.disabled?'Clear all quantities to haggle.':'Negotiate one price at a time.';
    }
    tally(count,total,valid);
  }
  function navigate(event,active){
    const item=rows.find(r=>r.field===active);
    if(!item)return;
    const {code}=event;
    if(code==='ArrowUp'||code==='ArrowDown'){
      event.preventDefault();
      item.adjust(code==='ArrowUp'?1:-1);
    }else if(code==='Enter'||code==='NumpadEnter'){
      event.preventDefault();
      if(!buy.disabled)return buy.focus();
      const {field}=rows.find(r=>r.row.classList.contains('invalid'))??item;
      field.focus();
      field.select();
    }
  }
  update();
  return open(rows[0]?.field,()=>order,navigate);
}
