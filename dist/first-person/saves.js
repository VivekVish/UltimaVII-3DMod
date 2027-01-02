import {saveName,freeSlot,isCheckpoint,adventureProgress} from './save-store.js';

const pad=n=>String(n).padStart(2,'0');
const dateFormat=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
const date=time=>dateFormat.format(new Date(time));
const clock=entry=>pad(entry.hour)+':'+pad(entry.minute);
const node=(tag,cls,text)=>{
  const el=document.createElement(tag);
  el.className=cls;
  if(text!=null)el.textContent=text;
  return el;
};

export function createSaveGallery(store,{start,close,report}) {
  const dialog=node('dialog','save-gallery');
  dialog.id='saves';
  dialog.setAttribute('aria-labelledby','save-heading');
  dialog.innerHTML=`
    <div class="save-body">
      <header>
        <svg aria-hidden="true" viewBox="-32 -32 64 64" fill="none" stroke="currentColor">
          <circle r="24"/><circle r="20" stroke-dasharray="1 3"/>
          <path d="M0-31 6-7 27 0 6 7 0 31-6 7-27 0-6-7Z" fill="#132227"/>
          <path fill="currentColor" d="M0-31 6-7 0 0ZM27 0 6 7 0 0ZM0 31-6 7 0 0ZM-27 0-6-7 0 0Z"/>
        </svg>
        <h2 id="save-heading">Saved games</h2>
        <button data-action="close" aria-label="Close saved games" title="Close (Esc)">×</button>
      </header>
      <div class="save-main">
        <section class="save-index" aria-label="Save slots">
          <button data-action="new"><span aria-hidden="true">＋</span>New save</button>
          <div class="save-rows"></div>
        </section>
        <section class="save-detail">
          <div class="save-scene">
            <img alt="">
            <div><b></b><span></span></div>
          </div>
          <div class="save-facts"></div>
          <label>Save name<input name="title" autocomplete="off" spellcheck="false" maxlength="79"></label>
          <h3></h3>
          <div class="save-actions">
            <button data-action="remove">Delete</button>
            <button data-action="save"></button>
            <button data-action="load">Load</button>
          </div>
        </section>
      </div>
      <footer><span role="status"></span>
        <button data-action="exit">Save and return to title</button>
        <button data-action="back"><kbd>Esc</kbd> Back</button>
      </footer>
    </div>
    <div class="save-check" role="alertdialog" aria-labelledby="save-question" aria-describedby="save-warning" hidden>
      <section>
        <h3 id="save-question"></h3>
        <p id="save-warning"></p>
        <div><button data-action="cancel">Cancel</button><button data-action="confirm"></button></div>
      </section>
    </div>`;
  document.body.append(dialog);
  const find=q=>dialog.querySelector(q);
  const action=name=>find('[data-action="'+name+'"]');
  // The native launcher can close the player outright as well as
  // return to the title screen after a successful quicksave.
  const quit=window.ultimaSaveAndQuit?node('button','','Save and exit game'):null;
  if(quit){
    quit.dataset.action='quit';
    action('exit').after(quit);
  }
  const rows=find('.save-rows'),input=find('input'),status=find('[role=status]');
  const create=action('new'),save=action('save'),load=action('load'),remove=action('remove');
  const main=find('.save-body'),check=find('.save-check');
  let live,selection,list,waiting=false,confirmAction,previous,loadOnly=false,onPick;
  const buttons=()=>[create,...rows.children].filter(b=>!b.hidden);
  function select(entry,focus=false) {
    selection=entry;
    status.textContent='';
    const blank=entry===live,editable=live&&!loadOnly&&(blank||entry.slot>=0);
    for(const button of buttons()){
      const active=button===create?blank:Number(button.dataset.slot)===entry.slot;
      button.setAttribute('aria-pressed',String(active));
      button.tabIndex=active?0:-1;
      if(active&&focus){button.focus();button.scrollIntoView({block:'nearest'});}
    }
    const img=find('.save-scene img');
    img.hidden=!entry.image;
    if(entry.image)img.src=entry.image;
    else img.removeAttribute('src');
    const progress=onPick&&adventureProgress(entry);
    find('.save-scene b').textContent=progress||entry.location||'Britannia';
    const showClock=entry.day!=null&&entry.hour!=null&&entry.minute!=null;
    find('.save-scene span').textContent=showClock?(progress?'':'Day '+(entry.day+1)+'  ·  ')+clock(entry):'';
    const facts=find('.save-facts');
    facts.replaceChildren();
    if(entry.level)facts.append(node('b','', 'Level '+entry.level));
    if(isCheckpoint(entry.slot)&&entry.reason)facts.append(node('span','save-reason',entry.reason));
    if(entry.party?.length)facts.append(node('span','save-party',entry.party.join('  ·  ')));
    facts.append(node('span','save-date',blank?'Current game':date(entry.time)));
    input.closest('label').hidden=!!(!editable);
    input.value=entry.name;
    const caption=find('.save-detail h3');
    caption.hidden=!!editable;
    caption.textContent=entry.name;
    load.hidden=blank;
    remove.hidden=!editable||blank;
    save.hidden=!editable;
    save.textContent=blank?'Create save':'Overwrite';
    find('.save-detail').scrollTop=0;
  }
  function refresh(prefer,entries=store.entries()) {
    list=entries;
    rows.replaceChildren();
    create.hidden=!live||loadOnly||freeSlot(list)==null;
    action('exit').hidden=!live||loadOnly;
    if(quit)quit.hidden=action('exit').hidden;
    for(const entry of list) {
      const row=node('button','save-row'),box=node('span','save-thumb');
      row.classList.toggle('automatic',isCheckpoint(entry.slot));
      row.dataset.slot=entry.slot;
      if(entry.image){
        const img=node('img','');
        img.src=entry.image;img.alt='';
        box.append(img);
      } else box.textContent='✧';
      const label=node('span','save-caption');
      const summary=onPick&&adventureProgress(entry);
      label.append(node('b','',entry.name),node('small','',summary||date(entry.time)));
      row.append(box,label);
      row.onclick=()=>select(entry);
      row.ondblclick=()=>load.click();
      rows.append(row);
    }
    select(list.find(x=>x.slot===prefer)??(!create.hidden?live:list[0]),true);
  }
  function cancel(){
    if(waiting)return;
    confirmAction=null;
    main.inert=false;
    check.hidden=true;
    previous?.focus();
  }
  function back() {
    if(waiting)return;
    if(confirmAction)return cancel();
    dialog.close();
    if(onPick)onPick=null;
    else close(false);
  }
  function confirm(button,title,text,label,perform) {
    previous=button;
    confirmAction=perform;
    find('#save-question').textContent=title;
    find('#save-warning').textContent=text;
    action('confirm').textContent=label;
    check.hidden=false;
    main.inert=true;
    action('cancel').focus();
  }
  async function run(message,fn) {
    if(waiting)return;
    waiting=true;
    status.textContent=message;
    dialog.setAttribute('aria-busy','true');
    try{await fn();}
    catch(error){status.textContent=error.message||'Unable to update saves.';}
    finally{waiting=false;dialog.removeAttribute('aria-busy');}
  }
  action('cancel').onclick=cancel;
  action('confirm').onclick=()=>{
    const fn=confirmAction;
    cancel();
    fn?.();
  };
  action('back').onclick=action('close').onclick=back;
  const leave=(button,question,label,finish)=>confirm(button,question,
    'Your current game will replace the F5 quicksave. Named saves will stay available.',label,
    ()=>run('Saving…',async()=>{
      await store.request(-1,false,'Quicksave',live);
      finish();
    }));
  action('exit').onclick=()=>leave(action('exit'),'Return to the title screen?','Save and return',()=>location.reload());
  if(quit)quit.onclick=()=>leave(quit,'Save and exit the game?','Save and exit',window.ultimaSaveAndQuit);
  dialog.oncancel=e=>{e.preventDefault();back();};
  create.onclick=()=>{
    select(live);
    input.focus();input.select();
  };
  input.oninput=()=>{status.textContent='';};
  save.onclick=()=>{
    const name=saveName(input.value);
    if(!name){status.textContent='Give the save a name.';input.focus();return;}
    const fresh=selection===live;
    const slot=fresh?freeSlot(list):selection.slot;
    const write=()=>run('Saving…',async()=>{
      await store.request(slot,false,name,live);
      refresh(slot);
      status.textContent='Game saved';
    });
    if(fresh)write();
    else confirm(save,'Overwrite “'+selection.name+'”?','The current game will replace this save. Your F5 quicksave will stay separate.','Overwrite',write);
  };
  load.onclick=()=>{
    // The host chooses a slot before connecting. Only entering the room
    // should load the selected archive and start the game engine.
    if(onPick){
      const accept=onPick;
      onPick=null;
      dialog.close();
      accept(selection);
      return;
    }
    const read=()=>run('Loading…',async()=>{
      const result=store.request(selection.slot,true,'',selection);
      const startup=!live&&store.busy;
      if(startup)start();
      try{await result;}
      catch(error){
        // When the engine has started, closing the title menu must not
        // strand a running game behind a stale save selection.
        if(dialog.open&&!startup&&!error.restored)throw error;
        if(dialog.open){dialog.close();close(!!error.restored);}
        report(error.message);
        return;
      }
      if(dialog.open){dialog.close();close(true);}
    });
    if(live)confirm(load,'Load “'+selection.name+'”?','You will lose any unsaved progress in the current game.','Load',read);
    else read();
  };
  remove.onclick=()=>confirm(remove,'Delete “'+selection.name+'”?','This save and its preview will be permanently removed.','Delete',
    ()=>run('Deleting…',async()=>{await store.remove(selection.slot);refresh();status.textContent='Save deleted';}));
  window.addEventListener('keydown',event=>{
    if(!dialog.open||event.isComposing)return;
    event.stopImmediatePropagation();
    const key=event.code;
    if(waiting){event.preventDefault();return;}
    if(key==='Escape'||key==='F9'){
      event.preventDefault();
      if(!event.repeat)back();
    }else if(key==='F5'){
      event.preventDefault();
      if(!event.repeat&&live&&!loadOnly&&!confirmAction)run('Saving…',async()=>{
        await store.request(-1,false,'Quicksave',live);
        refresh(-1);status.textContent='Game saved';
      });
    }else if(onPick&&key==='Enter'&&event.target.parentElement===rows){
      event.preventDefault();
      if(!event.repeat)load.click();
    }else if(!confirmAction&&key==='Enter'&&event.target===input){
      event.preventDefault();
      if(!event.repeat)save.click();
    }else if(!confirmAction&&(key==='ArrowUp'||key==='ArrowDown')){
      event.preventDefault();
      const all=buttons(),at=all.findIndex(b=>b.getAttribute('aria-pressed')==='true');
      const next=all[(at+(key==='ArrowDown'?1:all.length-1))%all.length];
      select(next===create?live:list.find(x=>x.slot===Number(next.dataset.slot)),true);
    }
  },true);
  function show(snapshot,readOnly,pick) {
    const entries=store.entries();
    if(!snapshot&&!entries.length)return false;
    live=snapshot;
    loadOnly=readOnly;
    onPick=pick;
    find('h2').textContent=pick?'Choose a save':'Saved games';
    load.textContent=pick?'Select':'Load';
    dialog.showModal();
    refresh(undefined,entries);
    return true;
  }
  return {
    yieldToPrompt(){
      if(dialog.open&&store.yieldToPrompt()){
        dialog.close();
        close(true,true);
      }
    },
    open(snapshot,readOnly=false) {return show(snapshot,readOnly);},
    pick(onSelect) {return show(null,true,onSelect);},
    get visible(){return dialog.open;}
  };
}
