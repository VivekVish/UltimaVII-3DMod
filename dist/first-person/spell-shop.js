import {circles,spells} from './spells.js';
import {spellArt} from './spell-art.js';

// The game supplies the seller's prices and the contents of the book that
// will receive the spells. Nothing changes in the party while browsing.
export function openSpellShop({seller,offers,gold,avatarGold=gold,hasBook=true,submit}){
  const dialog=document.createElement('dialog');
  dialog.id='spellShop';
  dialog.setAttribute('aria-labelledby','spellShopTitle');
  dialog.innerHTML=`
    <h2 id="spellShopTitle"></h2>
    <div class="spell-stock"></div>
    <output aria-live="polite"></output>
    <footer>
      <span class="shop-keys">↑ ↓ Spell　← → Circle　Space Select</span>
      <button type="button">Cancel</button>
      <button type="button">Buy spells</button>
    </footer>`;
  dialog.querySelector('h2').textContent=seller?'Buy spells · '+seller:'Buy spells';
  const stock=dialog.querySelector('.spell-stock'),summary=dialog.querySelector('output');
  const [cancel,buy]=dialog.querySelectorAll('footer button');
  const selected=new Set();
  function update(){
    const cost=offers.reduce((sum,offer)=>sum+(selected.has(offer.id)?offer.price:0),0);
    buy.disabled=!hasBook||!selected.size||cost>gold;
    summary.classList.toggle('short',cost>gold);
    summary.replaceChildren();
    function add(text){
      const part=document.createElement('span');
      part.textContent=text;
      summary.append(part);
    }
    const left=cost>gold?(cost-gold)+' short':(gold-cost)+' left';
    add(selected.size+' selected · '+cost+' gold');
    // Avatar pays first. Show the combined balance only when companions
    // carry gold, so the available money is never counted twice.
    const shared=gold>avatarGold;
    add('Avatar · '+avatarGold+' gold · '+(shared?Math.max(0,avatarGold-cost)+' left':left));
    if(shared)add('Party · '+gold+' gold · '+left);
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
  function dismiss(){
    dialog.close();
    dialog.remove();
  }
  function finish(ids){
    if(!dialog.open)return;
    dismiss();
    submit(ids);
  }
  cancel.onclick=()=>finish([]);
  dialog.oncancel=event=>{event.preventDefault();finish([]);};
  buy.onclick=()=>{if(!buy.disabled)finish([...selected]);};
  function key(event){
    event.stopImmediatePropagation();
    const {code,repeat}=event;
    // Keep native button activation and Tab navigation. Holding a reply
    // key through the transition must not select or buy a spell.
    if(repeat&&['Space','Enter','Escape'].includes(code))return event.preventDefault();
    if(code==='Escape'){
      event.preventDefault();
      return finish([]);
    }
    if(code==='PageUp'||code==='PageDown'){
      event.preventDefault();
      stock.scrollTop+=stock.clientHeight*(code==='PageUp'?-.85:.85);
      return;
    }
    if(!code.startsWith('Arrow')&&code!=='Home'&&code!=='End')return;
    event.preventDefault();
    const active=document.activeElement;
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
  document.body.append(dialog);
  dialog.showModal();
  (groups[0]?.[0]??cancel).focus();
  return {dismiss,key};
}
