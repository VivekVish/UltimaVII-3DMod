import {circles,ingredients,spells,requirements} from './spells.js';
import {spellArt} from './spell-art.js';
import {thumbnail} from './inventory-art.js';
import {shortcutIndex,spellShortcut} from './shortcuts.js';

const roman=['Linear','I','II','III','IV','V','VI','VII','VIII'];
const ribbon='<svg aria-hidden="true" viewBox="0 0 18 24"><path d="M2 2H16V21L9 16L2 21Z"/></svg>';
const node=(type,cls,text)=>{
  const el=document.createElement(type);
  el.className=cls;
  if(text!=null)el.textContent=text;
  return el;
};
const zodiac=Array.from({length:72},(_,i)=>{
  const angle=i*5;
  return '<path transform="rotate('+angle+')" d="M0 -99v'+(i%6?3:8)+'"/>';
}).join('');
const orbit='<svg aria-hidden="true" viewBox="-110 -110 220 220"><g fill="none" stroke="currentColor" stroke-width=".85">'+
  '<circle r="101"/><circle r="87"/>'+zodiac+'</g></svg>';
const title=page=>page?circles[page]+' Circle':'Linear spells';

export function createGrimoire({finish,paper,shortcuts}) {
  const dialog=node('dialog','grimoire');
  dialog.setAttribute('aria-label','Spellbook');
  dialog.innerHTML=`
    <div class="binding">
      <header>
        <h2>Spellbook</h2>
        <span class="caster-level"></span>
        <div class="caster-mana"><span>Mana</span><b></b><i></i></div>
        <button type="button" data-action="close" title="Close (Esc)" aria-label="Close spellbook">×</button>
      </header>
      <nav class="circle-pages" aria-label="Spell circles"></nav>
      <div class="leaves">
        <section class="spell-index">
          <div class="chapter"><h3></h3><span></span><span class="cast-label" title="Available casts with your current supplies">Casts</span></div>
          <div class="spell-list" role="group" aria-label="Learned spells"></div>
        </section>
        <section class="spell-detail" aria-live="polite">
          <div class="spell-emblem">${orbit}<div></div></div>
          <h3></h3>
          <div class="words"></div>
          <p class="purpose"></p>
          <div class="spell-cost"></div>
          <div class="ingredients"></div>
          <span class="spell-error" aria-live="polite"></span>
        </section>
      </div>
      <footer>
        <div class="spell-help"><span><kbd>←</kbd> <kbd>→</kbd> Circle</span><span><kbd>↑</kbd> <kbd>↓</kbd> Spell</span><span><kbd>L</kbd> Cast bookmark on foot</span></div>
        <div class="spell-actions">
          <button type="button" data-action="mark">${ribbon}<span>Bookmark</span><kbd>F</kbd></button>
          <button type="button" data-action="cast">Cast <kbd>Enter</kbd></button>
        </div>
      </footer>
    </div>`;
  document.body.append(dialog);
  const find=s=>dialog.querySelector(s);
  const list=find('.spell-list'),pages=find('.circle-pages'),detail=find('.spell-detail');
  const mark=find('[data-action=mark]'),cast=find('[data-action=cast]');
  let book,words,current,bookmark,page,group;
  let quick;
  const available=i=>book.spells.filter(s=>Math.floor(s.id/8)===i);
  function choose(s,focus=false) {
    current=s;
    quick?.select(spellShortcut(s?.id));
    const selected=s&&s.id===bookmark;
    mark.disabled=!s;
    mark.setAttribute('aria-pressed',String(!!selected));
    mark.querySelector('span').textContent=selected?'Bookmarked':'Bookmark';
    mark.title=selected?'Remove bookmark (F)':'Bookmark (F) to cast with L on foot';
    cast.disabled=!s?.ready;
    for(const item of list.querySelectorAll('button')){
      const id=Number(item.dataset.spell);
      item.setAttribute('aria-pressed',String(s?.id===id));
      item.classList.toggle('bookmarked',id===bookmark);
      item.tabIndex=id===s?.id?0:-1;
      if(focus&&id===s?.id)item.focus();
    }
    for(const item of pages.children)item.classList.toggle('marked',Number(item.dataset.circle)===Math.floor(bookmark/8));
    const [name,description]=s?spells[s.id]:['Reagents',''];
    const {needs,reason}=s?requirements(book,s):{
      needs:ingredients.map((name,frame)=>({name,frame,have:book.reagents[frame]})),reason:''
    };
    find('.spell-emblem div').innerHTML=s?spellArt(s.id,true):'';
    if(!s)find('.spell-emblem div').textContent=roman[page];
    find('.spell-detail h3').textContent=name;
    find('.words').textContent=s?words[s.id]||'':'';
    find('.purpose').textContent=description;
    find('.spell-cost').textContent=!s?'':(s.cost?s.cost+' mana':'No mana')+'  ·  '+
      (!needs.length?'No reagents':book.unlimited?'Unlimited reagents':needs.length+' reagent'+(needs.length===1?'':'s')+' · Nearby packs');
    const tray=find('.ingredients');
    tray.replaceChildren();
    for(const r of needs) {
      const row=node('div','ingredient');
      row.classList.toggle('missing',!!s&&!r.have&&!book.unlimited);
      const icon=thumbnail({shape:842,frame:r.frame});
      if(icon) {icon.className='ingredient-art';row.append(icon);}
      row.append(node('span','',r.name),node('b','',book.unlimited?'∞':r.have));
      tray.append(row);
    }
    const error=find('.spell-error');
    error.textContent=reason;
    error.classList.toggle('needs-stone',!!s?.needsStone);
    if(s?.needsStone)detail.scrollTop=0;
    cast.title=s?reason||'Cast '+name+' (Enter)':'No spells learned in this circle';
  }
  function chapter(i,focus=false) {
    const turn=i!==page;
    if(turn&&page!=null)paper(false);
    group=available(i);
    page=i;
    for(const tab of pages.children)tab.setAttribute('aria-pressed',String(Number(tab.dataset.circle)===i));
    find('.chapter h3').textContent=title(i);
    find('.chapter span').textContent=group.length+' / 8 learned';
    find('.cast-label').hidden=!group.length;
    list.replaceChildren();
    for(const s of group) {
      const item=node('button','spell-row'),name=spells[s.id][0];
      const {count,reason}=requirements(book,s);
      item.type='button';
      item.dataset.spell=s.id;
      item.classList.toggle('unavailable',!s.ready);
      item.setAttribute('aria-label',name);
      item.title=reason||(!Number.isFinite(count)?'No cost':count+' cast'+(count===1?'':'s')+' available');
      const art=node('i','spell-glyph');
      art.innerHTML=spellArt(s.id);
      const flag=node('i','row-flag');flag.innerHTML=ribbon;
      item.append(art,node('span','',name),flag,node('small','',Number.isFinite(count)?count:'∞'));
      item.onclick=()=>choose(s);
      list.append(item);
    }
    if(!group.length)list.append(node('p','blank-page','No spells learned in this circle.'));
    choose(group.find(s=>s.id===bookmark)??group[0],focus);
    if(!group.length&&focus)pages.children[page].focus();
    if(turn)detail.scrollTop=0;
  }
  function done(spell=-1,save=false) {
    if(!dialog.open)return;
    if(!finish(book.id,bookmark,spell,save)) {
      find('.spell-error').textContent='Cannot cast now.';
      return;
    }
    dialog.close();
    book=null;
  }
  function toggle(){
    if(!current)return;
    bookmark=bookmark===current.id?-1:current.id;
    choose(current);
  }
  mark.onclick=toggle;
  cast.onclick=()=>{if(current?.ready)done(current.id);};
  find('[data-action=close]').onclick=()=>done();
  dialog.oncancel=event=>{event.preventDefault();done();};
  dialog.onclick=e=>{if(e.target===dialog)done();};
  window.addEventListener('keydown',e=>{
    if(!dialog.open||e.altKey||e.metaKey||e.ctrlKey)return;
    e.stopImmediatePropagation();
    if(quick?.clearKey(e))return;
    if(e.code==='Tab'||e.code==='Space')return;
    if(e.code==='Enter'&&e.target.matches('button:not(.spell-row)'))return;
    e.preventDefault();
    if(e.repeat&&!e.code.startsWith('Arrow'))return;
    if(e.code==='Escape'||e.code==='KeyB')done();
    else if(e.code==='F5')done(-1,true);
    else if(e.code==='KeyF')toggle();
    else if(e.code==='ArrowLeft'||e.code==='ArrowRight')chapter((page+(e.code==='ArrowLeft'?8:1))%9,true);
    else if(e.code==='ArrowUp'||e.code==='ArrowDown'){
      if(group.length)choose(group[(group.indexOf(current)+(e.code==='ArrowDown'?1:group.length-1))%group.length],true);
    } else if(e.code==='Enter'||e.code==='KeyE')cast.click();
    else if(quick&&e.shiftKey&&shortcutIndex(e.code)>=0)quick.set(shortcutIndex(e.code));
    else if(/^Digit[0-8]$/.test(e.code))chapter(Number(e.code.slice(5)),true);
  },true);
  return {
    get open(){return dialog.open;},
    show(data,incantations,guest=false) {
      if(!guest)quick??=shortcuts?.editor(detail);
      quick?.reset();
      book=data;words=incantations;page=null;
      bookmark=book.spells.some(s=>s.id===book.mark)?book.mark:-1;
      find('.caster-level').textContent='Level '+book.level;
      find('.caster-mana b').textContent=book.mana+' / '+book.maxMana;
      find('.caster-mana i').style.setProperty('--mana',Math.max(0,Math.min(1,book.mana/Math.max(1,book.maxMana)))*100+'%');
      pages.replaceChildren();
      roman.forEach((label,i)=>{
        const button=node('button','',label);
        button.type='button';
        button.setAttribute('aria-label',title(i));
        button.dataset.circle=i;
        button.title=title(i)+' ('+i+')';
        if(!available(i).length)button.classList.add('empty');
        button.onclick=()=>chapter(i,true);
        pages.append(button);
      });
      chapter(Math.floor((bookmark>=0?bookmark:book.spells[0]?.id??0)/8));
      dialog.showModal();
      (find('.spell-row[aria-pressed=true]')||pages.children[page]).focus();
      paper(true);
    },
    dismiss(){dialog.close();}
  };
}
