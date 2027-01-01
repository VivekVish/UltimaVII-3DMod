// The world object and the Avatar are distinct owners. Opening a corpse
// or chest never selects, or even displays, a carried item by default.
import {el, icon, label, possessions, itemTiles, weight,compareGear,giveControl} from './inventory.js';
import {isInamo} from './stable-layout.js';
import {destardRemains} from './relics.js';
import {fallenGolem,stoneHeart} from './castambre.js';
import {animalRemains} from './arch-remains.js';

const skull = 'M7 17C4 16 3 14 3 10a9 8 0 1 1 18 0c0 4-1 6-4 7l-1 4H8z M6 10q1 5 4 2v-2z M18 10q-1 5-4 2v-2z M11 16l1-2 1 2 M11 19v2 M14 19v2';
const chest = 'M2 10V8q0-4 5-4h10q5 0 5 4v11H2z M2 10h20M6 5v14M18 5v14M10 10v4h4v-4';
const pack = 'M9 6V4q3-3 6 0v2 M5 10q0-5 7-5t7 5v9q0 2-2 2H7q-2 0-2-2z M5 10q7 4 14 0 M12 11v3 M8 18h8';
const scales = 'M12 2v17M7 21h10 M3 7l9-3 9 3 M5 7l-4 8h8z M19 7l-4 8h8z M1 15q4 5 8 0 M15 15q4 5 8 0';
const search = 'M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0 M15 15l6 6';

function sourceName(source) {
  if (source.body&&animalRemains(source)) return label(source);
  if (isInamo(source)) return 'Inamo’s body';
  if (source.body && /^body$|^corpse$/i.test(source.name)) return 'Body';
  return label(source);
}

export function openLoot({snapshot,action,close,atlas,recipients=[]}) {
  const dialog = el('dialog','inventory loot-window');
  dialog.setAttribute('aria-labelledby','loot-title');
  dialog.innerHTML = `
    <section class="loot-panel loot-source" aria-labelledby="loot-title">
      <header>
        <span class="loot-seal"></span>
        <div><h4>Searching</h4><h2 id="loot-title"></h2></div>
        <button class="inv-close" aria-label="Close loot"><kbd>Esc</kbd> Close</button>
      </header>
      <div class="loot-content">
        <div class="loot-legend"><span></span><span class="loot-count"></span></div>
        <div class="inv-grid" role="group"></div>
        <div class="loot-empty" hidden><strong>Nothing to take</strong><span></span></div>
        <div class="loot-selection"></div>
      </div>
      <footer>
        <button class="loot-toggle" aria-controls="loot-pack" aria-expanded="false"><kbd>I</kbd> Your inventory</button>
        <button class="loot-transfer" data-action="heart" hidden>Place heart</button>
        <button class="inv-take-all" data-action="takeAll"><kbd>Space</kbd> <span></span></button>
      </footer>
    </section>
    <section class="loot-panel loot-player" id="loot-pack" aria-label="Your inventory" hidden>
      <header>
        <span class="loot-seal">${icon(pack)}</span>
        <div><h4></h4><h2>Your inventory</h2></div>
      </header>
      <div class="loot-content">
        <label class="inv-search">${icon(search)}
          <input type="search" aria-label="Search your inventory" placeholder="Search your inventory" autocomplete="off">
        </label>
        <div class="inv-grid" role="group" aria-label="Your items"></div>
        <div class="loot-selection"></div>
      </div>
    </section>
    <div class="loot-status">
      <span class="loot-weight">${icon(scales)}<span></span></span>
      <span class="inv-message" role="status"></span>
    </div>`;
  const find = selector => dialog.querySelector(selector);
  const source = find('.loot-source'), player = find('.loot-player');
  const toggle = find('.loot-toggle'), takeAll = find('.inv-take-all'), filter = find('input');
  const chosen = new Map();
  const tiles=itemTiles(dialog,()=>pending,atlas);
  const {makeTile,hide}=tiles;
  let avatar, name, found, carried, pending = false, dragging, lastAction, previousId, recipient;

  function send(verb,id,slot=-1) {
    if (pending || !dialog.open) return;
    pending = true;
    lastAction = verb;
    // Remember the preceding tile in display order, including items inside bags.
    const index = verb === 'take' ? found.findIndex(row=>row.item.id===id) : -1;
    previousId = index > 0 ? found[index-1].item.id : undefined;
    recipient = verb==='givePlayer' ? recipients.find(p=>p.id===slot)?.name :
      verb==='give' ? avatar.party.find(p=>p.id===slot)?.name : '';
    dialog.setAttribute('aria-busy','true');
    for (const b of dialog.querySelectorAll('[data-action]')) b.disabled = true;
    action(verb,id,slot);
  }
  function select(panel, row) {
    const summary = panel.querySelector('.loot-selection');
    const old = chosen.get(panel);
    if (old) {
      old.tile.setAttribute('aria-pressed','false');
      old.tile.tabIndex = -1;
    }
    summary.replaceChildren();
    summary.hidden = !row;
    chosen.set(panel,row);
    if (!row) return;
    row.tile.setAttribute('aria-pressed','true');
    row.tile.tabIndex = 0;
    const {item} = row;
    const info = el('div','loot-item-info');
    const amount = item.quantity > 1 ? item.quantity + ' × ' : '';
    const path = row.location === 'Carried' || row.location === name ? '' : row.location + ' · ';
    info.append(el('strong','',amount + row.name),el('span','',path + weight(item.weight) + ' st'));
    const taking = panel === source;
    const verb = taking ? 'take' : 'store';
    const button = el('button','loot-transfer',taking ? (item.theft ? 'Steal' : 'Take') : 'Store');
    if (taking && item.theft) {
      button.classList.add('inv-warning');
      info.append(el('span','inv-warning','Moving this counts as theft.'));
    }
    button.dataset.action = verb;
    button.disabled = pending;
    button.onclick = () => send(verb,item.id);
    button.title = taking ? 'Move to your inventory' : 'Move to ' + name;
    summary.append(tiles.art(row,avatar.palette,true),info);
    if(taking&&item.shape===797){
      const actions=el('div','loot-document');
      const read=el('button','loot-transfer','Read');
      read.dataset.action='read';
      read.title='Read without taking the scroll';
      read.disabled=pending;
      read.onclick=()=>send('use',item.id);
      actions.append(read,button);
      summary.append(actions);
    }else summary.append(button);
    if(taking && item.movable!==false){
      const options=el('div','loot-options');
      const give=giveControl(avatar.party||[],0,row.name,(id,verb)=>send(verb,item.id,id),item.theft,recipients);
      if(give)options.append(give);
      const drop=el('button','','Drop on floor');
      drop.dataset.action='drop';
      drop.title='Set down beside the Avatar';
      drop.onclick=()=>send('drop',item.id);
      options.append(drop);
      for(const control of options.children){
        control.disabled=pending;
        if(item.theft)control.classList.add('inv-warning');
      }
      summary.append(options);
    }
  }
  function draw(panel, rows) {
    const grid = panel.querySelector('.inv-grid');
    const oldId = chosen.get(panel)?.item.id;
    grid.replaceChildren();
    for (const row of rows) {
      const {item} = row;
      const button = makeTile(row,avatar.palette);
      button.draggable = true;
      if (item.theft && panel === source) button.classList.add('owned');
      button.onclick = () => select(panel,row);
      button.ondblclick = () => {
        if (!item.theft) send(panel === source ? 'take' : 'store',item.id);
      };
      button.ondragstart = event => {
        if (pending) return event.preventDefault();
        dragging = {panel,row};
        select(panel,row);
        event.dataTransfer.setData('text/plain',row.name);
        event.dataTransfer.effectAllowed = 'move';
      };
      grid.append(button);
    }
    if (!rows.length && panel === player)
      grid.append(el('p','inv-empty',filter.value ? 'No matching items' : 'No items carried'));
    // Keep a selection that survived the transfer. Otherwise step back after
    // a take, preserving the safe default when opening a chest.
    select(panel,rows.find(row=>row.item.id===oldId) ||
      (panel===source && previousId!=null && rows.find(row=>row.item.id===previousId)) ||
      (panel===source&&rows.find(row=>!row.item.theft)) || rows[0]);
  }
  for (const panel of [source,player]) {
    panel.ondragover = event => {
      if (!dragging || dragging.panel === panel) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      panel.classList.add('inv-target');
    };
    panel.ondragleave = event => {
      if (!panel.contains(event.relatedTarget)) panel.classList.remove('inv-target');
    };
    panel.ondrop = event => {
      event.preventDefault();
      if (dragging && dragging.panel !== panel)
        send(panel === player ? 'take' : 'store',dragging.row.item.id);
      dialog.ondragend();
    };
  }
  dialog.ondragend = () => {
    dragging = null;
    for (const panel of [source,player]) panel.classList.remove('inv-target');
  };
  function drawPack() {
    const q = filter.value.trim().toLocaleLowerCase();
    draw(player,carried.filter(r=>r.name.toLocaleLowerCase().includes(q)));
  }
  function showPack() {
    hide();
    player.hidden = !player.hidden;
    toggle.setAttribute('aria-expanded',String(!player.hidden));
    toggle.lastChild.textContent = player.hidden ? ' Your inventory' : ' Hide inventory';
    if (!player.hidden) drawPack();
    else toggle.focus();
  }
  function refresh(text='') {
    hide();
    // Disabling the Take button can clear browser focus before the refresh.
    const focus = document.activeElement?.closest('.loot-panel') || (lastAction === 'take' && source);
    pending = false;
    dialog.removeAttribute('aria-busy');
    avatar = snapshot();
    if (!avatar?.loot) return close();
    const loot = avatar.loot;
    if (lastAction === 'takeAll' && !loot.items.length && player.hidden) return close();
    name = sourceName(loot);
    const body = loot.body || isInamo(loot) || destardRemains(loot);
    const title = body ? 'On the body' : 'Inside';
    find('#loot-title').textContent = name;
    find('.loot-source .loot-seal').innerHTML = icon(body ? skull : chest);
    find('.loot-player h4').textContent = avatar.name || 'Avatar';
    find('.loot-weight span').textContent = 'Your carry weight  ' + weight(avatar.weight) + ' / ' + avatar.capacity + ' st';
    find('.loot-legend span').textContent = title;
    find('.loot-source .inv-grid').setAttribute('aria-label',title);
    carried = possessions(avatar.items);
    found = possessions(loot.items,name);
    for (const row of [...found,...carried]) row.comparison=compareGear(row.item,avatar.items);
    const empty = !found.length;
    const heart = fallenGolem(loot) && !found.some(r=>stoneHeart(r.item)) &&
      carried.find(r=>stoneHeart(r.item));
    const place = find('[data-action="heart"]');
    place.hidden = place.disabled = !heart;
    place.onclick = heart ? () => send('store',heart.item.id) : null;
    const theft = found.some(row=>row.item.theft);
    find('.loot-count').textContent = found.length + (found.length === 1 ? ' item' : ' items');
    find('.loot-legend').hidden = empty;
    find('.loot-source .inv-grid').hidden = empty;
    find('.loot-empty').hidden = !empty;
    find('.loot-empty span').textContent = heart ? 'You have a stone heart in your inventory.' :
      body ? 'There are no items on this body.' : 'This container is empty.';
    takeAll.hidden = empty;
    takeAll.disabled = empty;
    takeAll.classList.toggle('inv-warning',theft);
    takeAll.querySelector('span').textContent = theft ? 'Steal all' : 'Take all';
    draw(source,found);
    if (!player.hidden) drawPack();
    find('.inv-message').textContent = text==='Transferred' && recipient ? 'Given to '+recipient : text;
    if (focus) (chosen.get(focus)?.tile || toggle).focus();
  }
  function keydown(event) {
    if (!dialog.open || event.ctrlKey || event.altKey || event.metaKey) return;
    if (tiles.key(event)) return;
    event.stopImmediatePropagation();
    const code = event.code;
    if (code === 'Escape') {
      event.preventDefault();
      if (!event.repeat) close();
      return;
    }
    if (event.target === filter || event.target.matches('select')) return;
    if (code === 'Space' && event.target.closest('.loot-document,.loot-options')) return;
    if (code === 'KeyE' && !player.contains(event.target)) {
      event.preventDefault();
      if (!event.repeat) source.querySelector('[data-action="read"]')?.click();
      return;
    }
    if (code==='KeyF') {
      event.preventDefault();
      if (!event.repeat) tiles.examine(chosen.get(event.target.closest('.loot-panel')||source));
      return;
    }
    if (code === 'Space' || code === 'KeyI') {
      event.preventDefault();
      if (!event.repeat && !pending) {
        if (code === 'KeyI') showPack();
        else if (!takeAll.hidden) takeAll.click();
      }
      return;
    }
    const tile = event.target.closest('.inv-slot');
    if (!tile) return;
    if (code === 'Enter') {
      event.preventDefault();
      if (!event.repeat) tile.closest('.loot-panel').querySelector('.loot-selection .loot-transfer')?.click();
    } else if (code.startsWith('Arrow')) {
      event.preventDefault();
      const grid = tile.parentElement;
      const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      const offset = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols}[code];
      const next = grid.children[[...grid.children].indexOf(tile)+offset];
      if (next) {next.focus();next.click();}
    }
  }
  filter.oninput = drawPack;
  toggle.onclick = showPack;
  takeAll.onclick = () => send('takeAll',avatar.loot.id);
  find('.inv-close').onclick = close;
  dialog.oncancel = event => {event.preventDefault();close();};
  dialog.onclick = event => {event.stopPropagation();if(event.target===dialog)close();};
  refresh();
  document.body.append(dialog);
  dialog.showModal();
  (chosen.get(source)?.tile || find('.inv-close')).focus({preventScroll:true});
  hide();
  window.addEventListener('keydown',keydown,true);
  return {
    refresh,
    dismiss() {
      window.removeEventListener('keydown',keydown,true);
      tiles.dismiss();
      dialog.close();
      dialog.remove();
    }
  };
}
