import {thumbnail,modeled} from './inventory-art.js';
import {inspect} from './inspection.js';
import {markedStone,openStoneDialog} from './virtue-stones.js';
import {fitting} from './fitting.js';
import {relicName,wispWhistle,honorFlag,bettingMarker,goldLocket} from './relics.js';
import {silverleafContract} from './forest-items.js';
import {bondAction} from './forge-trial.js';
import {conditions, foodValue} from './party-state.js';
import {damageTypeName} from './combat.js';

// Ready positions are Exult's Ready_type_Exult indices. Empty positions are
// drop targets, never a limit on the number of items the Avatar can carry.
const slots = [
  ['Head', 'M5 18V10a7 7 0 0 1 14 0v8l-4 2v-7l3-2H6l3 2v7z M12 11v5'],
  ['Backpack', 'M9 6V4q3-3 6 0v2 M5 10q0-5 7-5t7 5v9q0 2-2 2H7q-2 0-2-2z M5 10q7 4 14 0 M12 11v3 M8 18h8'],
  ['Belt', 'M3 8q9-4 18 0v8q-9 4-18 0z M3 11l6 1v4l-6-1m18-4-6 1v4l6-1 M9 11h6v6H9z M12 14h3'],
  ['Left hand', 'M5 21l5-5m-6-3 7 7m-5-5L16 5l5-2-2 5L9 18'],
  ['Left ring', 'M6 9a8 8 0 1 0 12 0 M12 11 7 6l2-3h6l2 3z M7 6h10'],
  ['Legs', 'M6 3h12l2 17h-5l-3-10-3 10H4z M6 6h12'],
  ['Feet', 'M6 4h10l-2 9 6 3v4H5v-5l2-2z M6 7h9 M5 17h14'],
  ['Right ring', 'M6 9a8 8 0 1 0 12 0 M12 11 7 6l2-3h6l2 3z M7 6h10'],
  ['Right hand', 'M4 6l8-3 8 3v5q0 6-8 10-8-4-8-10z M12 3v18 M4 10h16'],
  ['Torso', 'M4 6l5-3q3 6 6 0l5 3-3 5v9l-5 1-5-1v-9z M7 16h10 M4 6v5h3m13-5v5h-3'],
  ['Neck', 'M4 4q1 7 8 9 7-2 8-9 M12 13l-3 4 3 4 3-4z'],
  ['Quiver', 'M8 9l7 3-4 9-6-2z M10 9l2-5 3-1-1 3-2 1 M13 11l3-5 3-1-1 3-2 1 M7 12l6 3'],
  ['Back gear', 'M5 2l14 19 M3 9l6-5 2 3-6 5z M12 2q6-1 8 3l-6 5-3-3z'],
  ['Back shield', 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0 M3 12h6m6 0h6 M12 3v6m0 6v6'],
  ['Ears', 'M7 4a2 2 0 1 0 .01 0 M7 8l-3 8 3 4 3-4z M17 4a2 2 0 1 0 .01 0 M17 8l-3 8 3 4 3-4z'],
  ['Cloak', 'M8 7q1-5 4-5t4 5l5 13-6-1-3 2-3-2-6 1z M8 7l4 3 4-3 M12 10l-3 9m3-9 3 9'],
  ['Gloves', 'M8 21v-4l-5-6 2-2 3 3V5q1-2 3 0v5-7q1-2 3 0v7-5q2-2 3 0v6-4q2-2 3 0v5l-3 5v4z M8 17h9']
];
const layout = [14,0,10,15, 3,9,16,8, 4,5,6,7, 1,12,2,13,11];
// Keep the compact grid's reading order on small screens. On desktop,
// place the worn items either side of the wearer and packs underneath.
const around = [[0,9,16,3,4,5],[14,10,15,8,7,6],[1,12,2,13,11]];
const weight = tenths => (tenths / 10).toFixed(1);
const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);
const label = item => {
  // Localized names can already include a stack count.
  const n = item.quantity + ' ', name = relicName(item);
  return capitalize((item.quantity > 1 && name.startsWith(n)
    ? name.slice(n.length) : name) || 'Unknown item');
};
const icon = path => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" stroke-linecap="round"><path d="' + path + '"/></svg>';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function sprite(item, palette) {
  const model = thumbnail(item);
  if (model) return model;
  if (!item.pixels) return el('span', 'inv-missing', label(item)[0]);
  const canvas = el('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = item.width;
  canvas.height = item.height;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(item.width, item.height);
  for (let i = 0; i < item.pixels.length; i += 2) {
    const index = parseInt(item.pixels.slice(i, i + 2), 16);
    if (index === 255) continue;
    const p = index * 3, offset = i * 2;
    image.data[offset] = palette[p];
    image.data[offset + 1] = palette[p + 1];
    image.data[offset + 2] = palette[p + 2];
    image.data[offset + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

// Surface every possession, including loose items carried without a backpack.
// Bags are real objects. Keep the full path and don't add their weight twice.
function possessions(items, path = '', parent) {
  const rows = [];
  for (const item of items) {
    const name = label(item);
    const equipped = !path && !!slots[item.slot];
    const displaySlot = item.occupiedSlots ? (item.wearSlot ?? item.slot) : item.slot;
    const row = {item, name, equipped, displaySlot, parent, location: path || (equipped ? 'Equipped · ' + slots[displaySlot][0] : 'Carried')};
    rows.push(row);
    if (item.contents) {
      rows.push(...possessions(item.contents, path ? path + ' › ' + name : name, row));
    }
  }
  return rows;
}

export {el, icon, label, possessions, weight, sprite};

// The first item is previewed automatically. Ctrl-click starts a deliberate
// selection without including that preview. Shift extends from the last click.
export function pickItems(current, anchor, row, order, {ctrlKey, metaKey, shiftKey}) {
  const toggle = ctrlKey || metaKey;
  if (shiftKey) {
    const start = anchor ?? current.at(-1);
    const a = order.indexOf(start), b = order.indexOf(row);
    if (a >= 0 && b >= 0) {
      const range = a <= b ? order.slice(a, b + 1) : order.slice(b, a + 1).reverse();
      const items = toggle ? [...current.filter(r => !range.includes(r)), ...range] : range;
      return {items, anchor: start};
    }
  }
  if (toggle && anchor) {
    const items = current.includes(row) ? current.filter(r => r !== row) : [...current, row];
    return {items, anchor: items.at(-1)};
  }
  return {items: [row], anchor: row};
}

// A bag already moves all its contents, including nested bags. Never count
// their weight twice or send a second command for an item that changed hands.
export function transferRows(selection) {
  const picked = new Set(selection);
  return selection.filter(row => {
    for (let bag = row.parent; bag; bag = bag.parent) if (picked.has(bag)) return false;
    return true;
  });
}

// Connected players are transfer targets only. Never add them to the
// party tabs, which would also make their inventories selectable.
export function giveControl(party,member,name,give,steal=false,recipients=[]) {
  const others=party.filter(p=>p.id!==member).concat(recipients);
  if(!others.length)return null;
  const title=steal?'Steal for':'Give to';
  const details=p=>p.name+(recipients.includes(p)?' · Player':'')+
    (p.weight!=null&&p.capacity!=null?' · '+weight(p.weight)+' / '+p.capacity+' st':'');
  const choose=p=>give(p.id,recipients.includes(p)?'givePlayer':'give');
  const one=others.length===1;
  const control=one?el('button','',title+' '+others[0].name):el('select','inv-give');
  control.dataset.action='give';
  if(one){
    control.title=details(others[0]);
    control.onclick=()=>choose(others[0]);
  }else{
    control.setAttribute('aria-label',(steal?'Steal ':'Give ')+name+(steal?' for':' to')+
      (recipients.length?' a nearby recipient':' a party member'));
    control.append(new Option(title+'…',''));
    for(const p of others)control.append(new Option(details(p),p.id));
    control.onchange=()=>{if(control.selectedIndex>0)choose(others[control.selectedIndex-1]);};
  }
  return control;
}

// The engine reports the actual target plus any blocked slots. Only
// compare with equipped items of the current wearer, never bag contents
// or a corpse's equipment. These are base attributes, before combat rolls.
export function compareGear(item,worn) {
  if (!item.swapSlots?.length || item.keyId || item.shape===641) return;
  const replaced=worn.filter(i=>i.id!==item.id && item.swapSlots.includes(i.slot));
  if (!replaced.length) return;
  const armour=replaced.reduce((total,i)=>total+(i.armour||0),0);
  const primary=replaced.find(i=>i.slot===item.swapSlots[0]);
  return {replaced,armour,damage:primary?.damage||0};
}

function properties(item, comparison) {
  const stats = el('dl', 'inv-props');
  const add = (name, value, previous) => {
    const cell=el('dd','',value);
    if (previous != null && value !== previous) {
      const delta=value-previous;
      const change=el('span','inv-change '+(delta>0?'gain':'loss'),(delta>0?'+':'')+delta);
      change.title='Equipped · '+previous;
      cell.append(' ',change);
    }
    stats.append(el('dt','',name),cell);
  };
  if (item.damage || comparison?.damage) add('Base damage', item.damage||0, comparison?.damage);
  const type=damageTypeName(item.damageType);
  if (type) add('Damage type',type);
  if (item.reach) add('Melee reach',item.reach+(item.reach===1?' tile':' tiles'));
  if (item.armour || comparison?.armour) add('Armour', item.armour||0, comparison?.armour);
  if (foodValue(item)) add('Food', '+'+foodValue(item));
  if (item.contents) add('Inside', item.contents.length);
  add('Quantity', item.quantity);
  add(item.contents?.length || item.quantity > 1 ? 'Total weight' : 'Weight', weight(item.weight) + ' st');
  return stats;
}

function itemStats(row) {
  const info=[properties(row.item,row.comparison)];
  if(row.comparison)info.push(el('span','inv-compare','Replaces '+row.comparison.replaced.map(label).join(' + ')));
  return info;
}

// One preview per modal. Keep it outside both scrolling grids, and off the
// pointer so it can't intercept clicks, drag gestures, or a second hover.
export function itemTiles(dialog, busy, atlas) {
  const tip = el('div', 'inv-tip');
  tip.id = 'item-preview';
  tip.setAttribute('role', 'tooltip');
  let anchor, viewer;
  function examine(row,model=false) {
    if (!row || busy() || viewer?.open) return;
    hide();
    if(!model&&markedStone(row.item))viewer=openStoneDialog({stones:[row.item],atlas});
    else if(modeled(row.item))viewer=inspect(dialog,row,itemStats(row));
  }
  function art(row,palette,compact=false) {
    const image=sprite(row.item,palette);
    const active=image.classList.contains('inv-model');
    const node=el(active?'button':'div',compact?'inv-glance':'inv-art');
    node.append(image);
    if(active) {
      node.setAttribute('aria-label','Inspect in 3D');
      node.title='Inspect '+row.name+(markedStone(row.item)?' in 3D':' · F');
      node.insertAdjacentHTML('beforeend',icon('M10 3a7 7 0 1 0 0 14a7 7 0 1 0 0-14M15 15l6 6M7 10h6M10 7v6'));
      node.onclick=()=>examine(row,true);
    }
    return node;
  }
  function hide() {
    anchor?.removeAttribute('aria-describedby');
    anchor = null;
    tip.remove();
  }
  function preview(row) {
    hide();
    const {item, name, location, tile} = row;
    anchor = tile;
    tip.replaceChildren(el('strong', '', name), el('span', 'inv-location', location), ...itemStats(row));
    if (item.keyId || item.shape === 641) tip.append(el('span', 'inv-note', 'Opens matching locks automatically.'));
    if (item.theft) tip.append(el('span', 'inv-warning', 'Taking this counts as theft.'));
    if (markedStone(item))tip.append(el('span','inv-examine','Right-click to view the Recall map'));
    else if (modeled(item))tip.append(el('span','inv-examine','Right-click to inspect'));
    dialog.append(tip);
    tile.setAttribute('aria-describedby', tip.id);
    const box = tile.getBoundingClientRect();
    const {width, height} = tip.getBoundingClientRect();
    const x = Math.max(8, Math.min(box.left, innerWidth - width - 8));
    // Keep a clue above the grid readable while comparing possible items.
    const hint=dialog.querySelector('.plaque-verse');
    const above=hint?hint.getBoundingClientRect().bottom:0;
    const y = box.top >= above + height + 18 || box.bottom + height + 18 > innerHeight
      ? box.top - height - 10 : box.bottom + 10;
    tip.style.left = Math.round(x) + 'px';
    tip.style.top = Math.max(8, Math.min(Math.round(y), innerHeight - height - 8)) + 'px';
  }
  for (const event of ['scroll', 'pointerdown', 'dragstart', 'input', 'change']) dialog.addEventListener(event, hide, true);
  window.addEventListener('resize', hide);
  dialog.addEventListener('close', () => window.removeEventListener('resize', hide), {once:true});
  function makeTile(row, palette) {
    const {item, name, location} = row;
    const button = row.tile = el('button', 'inv-slot');
    button.dataset.id = item.id;
    button.tabIndex = -1;
    button.setAttribute('aria-label', (item.quantity > 1 ? item.quantity + ' ' : '') + name + ', ' + location);
    button.setAttribute('aria-pressed', 'false');
    button.append(sprite(item, palette));
    if (markedStone(item)||modeled(item)) button.oncontextmenu=e=>{
      e.preventDefault();
      examine(row);
    };
    if (item.quantity > 1) button.append(el('span', 'inv-qty', item.quantity));
    button.onpointerenter = e => { if (e.pointerType !== 'touch' && !e.buttons) preview(row); };
    button.onfocus = () => { if (button.matches(':focus-visible')) preview(row); };
    button.onblur = button.onpointerleave = () => { if (anchor === button) hide(); };
    return button;
  }
  return {makeTile,hide,art,examine,
    key(e) { if(!viewer?.open)return false;viewer.keydown(e);return true; },
    dismiss() { if(viewer?.open)viewer.close(); }};
}

const markup = `
  <div class="inv-heading">
    <h2 id="inventory-heading">${icon(slots[1][1])}Inventory</h2>
    <div class="inv-mass">
      <span>Carry weight</span><strong></strong><i></i>
    </div>
    <button class="inv-close" aria-label="Close inventory"><kbd>Esc</kbd> Close</button>
  </div>
  <div class="inv-body">
    <section class="inv-profile" aria-label="Avatar">
      <div class="inv-row"><h3></h3><span class="inv-level"></span>
        <span class="fit-rating" title="Total armour from equipment"></span>
        <button type="button" class="fit-open" aria-label="View outfit" title="View outfit (V)"><kbd>V</kbd> Outfit</button>
      </div>
      <div class="inv-vitals"></div>
      <h4>Equipment</h4>
      <div class="inv-equipment" role="group" aria-label="Equipment"></div>
      <dl class="inv-stats"></dl>
    </section>
    <div class="inv-bags">
      <div class="inv-party" role="group" aria-label="Nearby party members" hidden></div>
      <section class="inv-pack" aria-label="Carried items" data-area="carried">
        <div class="inv-row">
          <h3>Carried</h3>
          <label class="inv-search">${icon('M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0 M15 15l6 6')}
            <input type="search" aria-label="Search carried items" placeholder="Search" autocomplete="off" spellcheck="false">
          </label>
          <select aria-label="Sort carried items">
            <option value="default">Sort by</option>
            <option value="name">Name</option>
            <option value="weight">Weight</option>
            <option value="quantity">Quantity</option>
          </select>
        </div>
        <div class="inv-grid" role="group" aria-label="Carried items"></div>
      </section>
    </div>
    <section class="inv-details" aria-label="Item details" aria-live="polite"></section>
  </div>
  <div class="inv-footer">
    <span class="inv-hint">Ctrl-click to toggle items · Shift-click for a range · Drag to equip</span>
    <span class="inv-message" role="status"></span>
    <span class="fit-message" role="status" hidden></span>
  </div>`;

// Co-op gifts, script rewards and shared containers can change while
// browsing. Refresh only when needed to preserve the selection and focus.
export function watchPack(read,nearby){
  const recipients=nearby();
  let member=0,previous,checked=-Infinity;
  const signature=pack=>JSON.stringify(pack&&{...pack,palette:undefined});
  function snapshot(id=0){
    member=id;
    const pack=read(id);
    previous=signature(pack);
    return pack;
  }
  function changed(now){
    if(now-checked<600)return false;
    checked=now;
    const players=nearby();
    if(JSON.stringify(players)!==JSON.stringify(recipients)){
      recipients.splice(0,recipients.length,...players);
      return true;
    }
    return previous!==signature(read(member));
  }
  return {snapshot,recipients,changed};
}

export function openInventory({snapshot, action, close, targeting = false, member = 0, initialItem, atlas, signedContract=false, companions = [], recipients = [], bearings, shortcuts, partyPanel, advised = false, canUse = item=>item.usable===true}) {
  const dialog = el('dialog', 'inventory');
  dialog.setAttribute('aria-labelledby', 'inventory-heading');
  dialog.innerHTML = markup;
  const find = selector => dialog.querySelector(selector);
  if (targeting) {
    find('.inv-hint').textContent = 'Choose an item as the target, or press Esc to aim in the world.';
  }
  const gear = find('.inv-equipment'), pack = find('.inv-pack .inv-grid');
  const details = find('.inv-details');
  const party = find('.inv-party');
  const tiles=itemTiles(dialog,()=>pending,atlas);
  const wearer=fitting(dialog,gear,find('.fit-open'),()=>pending);
  const {makeTile,hide}=tiles;
  const search = find('input'), sort = find('select');
  let avatar, rows, selected, dragging, hovered, pending = false, restoreFocus = false;
  let recipient, anchor, selection = [], batch, storage;
  const quick = !targeting && shortcuts?.editor(find('.inv-bags'), () => pending);

  function message(text = '') {
    find('.inv-message').textContent = text;
    find('.inv-hint').hidden = !!text;
  }

  function send(verb, id, slot = -1) {
    if (pending || !dialog.open) return;
    if (storage && verb !== (storage.shared ? 'useShared' : 'takeOffline')) return;
    if (!storage && (verb === 'useShared' || verb === 'takeOffline')) return;
    pending = true;
    recipient = verb === 'givePlayer' ? recipients.find(p => p.id === slot)?.name :
      verb === 'give' ? avatar.party.find(p => p.id === slot)?.name : '';
    restoreFocus = !!document.activeElement?.matches('.inventory [data-action]');
    dialog.setAttribute('aria-busy', 'true');
    for (const button of dialog.querySelectorAll('[data-action],.inv-give')) button.disabled = true;
    if (selection.length > 1 && ['give','givePlayer','drop','takeOffline'].includes(verb)) {
      const ids = transferRows(selection).map(row => row.item.id);
      batch = {ids, verb, slot, index: 0, moved: 0};
      search.disabled = sort.disabled = true;
      id = ids[0];
    }
    action(verb, id, slot, ['place','use','useShared'].includes(verb) ? rows.find(r=>r.item.id===id)?.item : undefined);
  }

  function meter(node, value, max) {
    node.style.setProperty('--value', Math.min(100, Math.max(0, value / (max || 1) * 100)) + '%');
  }

  // Stored items always go to the caller. Keep the caller's equipment,
  // weight and vitals visible alongside the pack being browsed.
  function switchPack(id, source, itemId) {
    if (pending || (id === member && source === storage)) return;
    member = id;
    storage = source;
    selected = dragging = null;
    highlight();
    search.value = '';
    pack.scrollTop = 0;
    initialItem = itemId;
    refresh();
    initialItem = undefined;
    if (itemId) selected?.tile.focus();
    else party.querySelector('[aria-pressed=true]')?.focus();
  }

  function profile(sources) {
    const members = avatar.party || [];
    party.hidden = targeting || (members.length < 2 && !sources.length);
    const title = storage?.shared ? 'Shared' : storage ? 'Stored' : 'Carried';
    find('.inv-pack h3').textContent = title;
    const area = storage ? storage.name + (storage.shared ? '' : ' · Offline') : 'Carried items';
    pack.setAttribute('aria-label', area);
    find('.inv-pack').setAttribute('aria-label', area);
    search.setAttribute('aria-label', 'Search ' + title.toLowerCase() + ' items');
    sort.setAttribute('aria-label', 'Sort ' + title.toLowerCase() + ' items');
    if (!targeting) find('.inv-hint').textContent = storage?.shared
      ? 'Everyone can use shared quest items.'
      : storage ? 'Take items into your own pack · Ctrl-click or Shift-click to select several'
      : 'Ctrl-click to toggle items · Shift-click for a range · ' + (members.length > 1 ? 'Drag onto a name to give' : 'Drag to equip');
    if (party.hidden) party.replaceChildren();
    else {
      party.setAttribute('aria-label', sources.length ? 'Party and storage' : 'Nearby party members');
      party.replaceChildren(...members.map(p => {
        const button = el('button', '', p.name);
        button.dataset.member = p.id;
        button.setAttribute('aria-pressed', !storage && p.id === member);
        button.title = p.name + ' · ' + weight(p.weight) + ' / ' + p.capacity + ' stones';
        const stats = companions.find(c=>c.id===p.id);
        if (stats) {
          const status = conditions(stats,false,bearings);
          button.title += ' · Health ' + stats.hp + '/' + stats.maxHp + (status.length ? ' · ' + status.join(' · ') : '');
          if (stats.hp <= stats.maxHp / 2 || status.length) {
            button.classList.add('inv-injured');
            button.style.setProperty('--life', Math.max(0, stats.hp / stats.maxHp * 100) + '%');
          }
        }
        button.onclick = () => switchPack(p.id);
        return button;
      }));
      for (const source of sources) {
        const button = el('button', 'inv-storage', source.name);
        if (source.shared) button.dataset.shared = '';
        else {
          button.dataset.offline = source.id;
          button.append(el('span', '', ' · Offline'));
        }
        button.setAttribute('aria-pressed', source === storage);
        button.onclick = () => switchPack(0, source);
        party.append(button);
      }
    }
    find('.inv-profile').setAttribute('aria-label', avatar.name || 'Avatar');
    find('.inv-profile h3').textContent = avatar.name || 'Avatar';
    find('.inv-level').textContent = 'Level ' + avatar.level;
    find('.inv-mass strong').textContent = weight(avatar.weight) + ' / ' + avatar.capacity + ' stones';
    find('.inv-mass').classList.toggle('inv-over', avatar.weight > avatar.capacity * 10);
    meter(find('.inv-mass'), avatar.weight, avatar.capacity * 10);
    const vitals = find('.inv-vitals');
    vitals.replaceChildren();
    for (const field of ['health', 'mana']) {
      const bar = el('div', 'inv-' + field);
      const value = avatar[field], max = avatar['max' + capitalize(field)];
      bar.append(el('span', '', capitalize(field)), el('span', '', value + ' / ' + max), el('i'));
      meter(bar, value, max);
      vitals.append(bar);
    }
    const stats = find('.inv-stats');
    stats.replaceChildren();
    for (const field of ['strength', 'combat', 'dexterity', 'experience', 'intelligence', 'training']) {
      stats.append(el('dt', '', capitalize(field)), el('dd', '', avatar[field]));
    }
  }

  function tile(row, slot, owned = rows) {
    if (!row) {
      const empty = el('div', 'inv-slot inv-vacant');
      empty.dataset.slot = slot;
      const reserved=owned.find(r=>r.equipped && r.item.occupiedSlots?.includes(slot));
      empty.title = slots[slot][0] + (reserved ? ' · Occupied by '+reserved.name : '');
      if (reserved) empty.classList.add('inv-reserved');
      empty.innerHTML = icon(slots[slot][1]);
      return empty;
    }
    const {name, equipped} = row;
    const button = makeTile(row, avatar.palette);
    button.draggable = !targeting && !storage;
    if (equipped) button.dataset.slot = slot;
    button.onclick = event => storage && equipped ? switchPack(0, undefined, row.item.id) : pick(row, event);
    button.ondragstart = event => {
      if (pending || storage || targeting) return event.preventDefault();
      dragging = row;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', name);
      if (!selection.includes(row)) pick(row);
    };
    return button;
  }

  // Tab traverses groups and actions even for huge inventories. Arrow keys
  // move within each group. Keep a return point in the last visited cell.
  function tabStop(group, cell = group.querySelector('button')) {
    const prev = group.querySelector('button[tabindex="0"]');
    if (prev) prev.tabIndex = -1;
    if (cell) cell.tabIndex = 0;
  }

  function grid(target, items, empty) {
    if (!items.length) {
      target.replaceChildren(el('p', 'inv-empty', empty));
      return;
    }
    const cells = items.map(row => tile(row));
    target.replaceChildren(...cells);
    tabStop(target, items.includes(selected) ? selected.tile : cells[0]);
  }

  function carried() {
    const q = search.value.trim().toLocaleLowerCase();
    const items = rows.filter(r => !r.equipped && r.name.toLocaleLowerCase().includes(q));
    if (sort.value === 'name') items.sort((a, b) => a.name.localeCompare(b.name));
    else if (sort.value !== 'default') items.sort((a, b) => b.item[sort.value] - a.item[sort.value]);
    grid(pack, items, q ? 'No matching items' : storage ? 'This pack is empty' : 'No items carried');
    return items;
  }

  function pick(row, event = {}) {
    if (pending) return;
    // Equipment wraps around the wearer on wide screens. Read the actual
    // grid order so ranges also follow sorting, filtering and narrow layouts.
    const order = event.shiftKey && !targeting ? rows
      .filter(r => r.tile?.parentElement === row.tile.parentElement)
      .sort((a,b) => a.tile.offsetTop - b.tile.offsetTop || a.tile.offsetLeft - b.tile.offsetLeft) : [];
    const next = pickItems(selection, anchor, row, order, targeting || storage?.shared ? {} : event);
    select(next.items, next.anchor);
  }

  function select(items, start) {
    for (const r of selection) r.tile.setAttribute('aria-pressed', 'false');
    selection = items;
    anchor = start;
    selected = items.at(-1);
    for (const r of items) r.tile.setAttribute('aria-pressed', 'true');
    const multiple = items.length > 1;
    const row = multiple ? undefined : selected;
    dialog.classList.toggle('inv-multiple', multiple);
    wearer.select(avatar, storage ? undefined : row);
    details.replaceChildren();
    for (const cell of gear.querySelectorAll('.inv-replaced')) cell.classList.remove('inv-replaced');
    details.scrollTop = 0;
    message();
    const usable = row && !storage && canUse(row.item, row.parent);
    if (quick) quick.select(storage ? null : shortcuts.itemShortcut(row?.item, usable), avatar, !!member || !!storage);
    if (selected) tabStop(selected.tile.parentElement, selected.tile);
    if (multiple) {
      const moving = transferRows(items);
      const total = moving.reduce((sum, r) => sum + r.item.weight, 0);
      const list = el('ul', 'inv-selection');
      for (const {item, name} of moving) {
        const line = el('li', '', (item.quantity > 1 ? item.quantity + ' × ' : '') + name);
        line.append(el('span', '', weight(item.weight) + ' st'));
        list.append(line);
      }
      details.append(el('h3', '', items.length + ' selected'), el('span', 'inv-location', weight(total) + ' st total'));
      if (moving.some(r => r.item.contents?.length)) details.append(el('p', 'inv-note', 'Bags include all their contents.'));
      const actions = el('div', 'inv-actions');
      if (storage) {
        const take = el('button', '', 'Take selected');
        take.dataset.action = 'takeOffline';
        take.onclick = () => send('takeOffline', selected.item.id, storage.id);
        actions.append(take);
        details.append(list, actions);
        return;
      }
      const give = giveControl(avatar.party || [], member, items.length + ' items',
        (id,verb) => send(verb,selected.item.id,id), false, recipients);
      if (give) actions.append(give);
      const drop = el('button', '', 'Drop');
      drop.dataset.action = 'drop';
      drop.onclick = () => send('drop', selected.item.id);
      actions.append(drop);
      details.append(list, actions);
      return;
    }
    if (!row) {
      details.append(el('p', 'inv-empty', 'Select an item to inspect it.'));
      return;
    }
    const {item, name, location, equipped} = row;
    details.append(tiles.art(row,avatar.palette), el('h3', '', name), el('span', 'inv-location', location), ...itemStats(row));
    for (const old of row.comparison?.replaced||[])
      gear.querySelector('[data-id="'+old.id+'"]')?.classList.add('inv-replaced');

    const actions = el('div', 'inv-actions');
    function option(verb, title, destination = -1, subject = item) {
      const button = el('button', '', title);
      button.dataset.action = verb === 'place' && destination === 1 ? 'placeOne' : verb;
      button.disabled = pending;
      button.onclick = () => send(verb, subject.id, destination);
      actions.append(button);
    }
    function showContents() {
      const contents = el('div', 'inv-contents');
      contents.append(el('h4', '', item.contents.length ? 'Contents · ' + item.contents.length : 'Empty'));
      for (const child of item.contents) {
        const button = el('button', '', (child.quantity > 1 ? child.quantity + ' × ' : '') + label(child));
        button.onclick = () => {
          const match = rows.find(r => r.item.id === child.id);
          if (!match) return;
          if (!match.tile?.isConnected) { search.value = ''; carried(); }
          pick(match);
          match.tile.focus();
          match.tile.scrollIntoView({block:'nearest'});
        };
        contents.append(button);
      }
      details.append(contents);
    }
    if (storage) {
      if (!storage.shared) {
        if (item.contents) showContents();
        option('takeOffline', 'Take', storage.id);
      } else if (item.keyId || item.shape === 641) {
        details.append(el('p', 'inv-note', 'Everyone can open matching locks automatically.'));
      } else option('useShared', 'Use');
      details.append(actions);
      return;
    }
    const bond=advised&&!member&&!targeting&&bondAction(item,rows);
    const dispatch=(item.shape===798||item.shape===799)&&(item.quality??item.variant)===1;
    const sealed=dispatch&&item.shape===798;
    if(silverleafContract(item))details.append(el('p','inv-note',signedContract?
      'Signed by Ben. Return it to Salamon.':'Unsigned. The woodcutter must sign this agreement.'));
    if(wispWhistle(item))details.append(el('p','inv-note','Press E near a quiet Wisp to call it.'));
    if(sealed)details.append(el('p','inv-note','Opening the box breaks Batlin’s seal. Elynor will know.'));
    if(bond){
      details.append(el('p','inv-note',bond.hint));
      option(bond.verb,bond.label,bond.verb==='equip'?-2:-1,bond.item);
    } else if (item.contents) {
      showContents();
    } else if (markedStone(item)&&!targeting) {
      const map=el('button','','View map');
      map.dataset.action='map';
      map.onclick=()=>tiles.examine(row);
      actions.append(map);
    } else if (item.shape === 638 && !targeting && avatar.party?.length > 1) {
      details.append(el('p', 'inv-note', 'Equip party shares spare helmets nearby.'));
    } else if (item.shape===760&&item.frame===14&&!targeting) {
      details.append(el('p','inv-note','Shows the castle entrance. The crystal may shatter near the island.'));
    } else if (item.shape===797&&item.frame===1&&item.quality===44&&!targeting) {
      details.append(el('p','inv-note','Keep this deed with the party to sail the Golden Ankh south of Vesper.'));
    } else if (item.shape === 785 && !targeting) {
      details.append(el('p', 'inv-note', 'Aim at open ground. The direction you choose determines where the gate leads.'));
    } else if (!targeting && (item.shape === 653 || item.shape === 654)) {
      details.append(el('p', 'inv-note', item.shape === 653
        ? 'Choose Use, then aim at a spinning wheel to spin thread.'
        : 'Choose Use, then aim at a loom to weave cloth.'));
    } else if (foodValue(item) && !targeting) {
      details.append(el('p', 'inv-note', 'K · Share food with the party'));
    } else if (honorFlag(item)) {
      details.append(el('p','inv-note','Keep it with the party. Speak to Syria to return the flag.'));
    } else if (goldLocket(item.shape,item.frame)) {
      details.append(el('p','inv-note','Keep it with the party. Speak to Henry to return the locket.'));
    } else if (bettingMarker(item)) {
      details.append(el('p','inv-note','Keep your markers together. '+(item.frame?'Daphne':'Ophelia')+' pays winning wagers in one visit.'));
    } else if (item.shape === 641 || item.keyId) {
      details.append(el('p', 'inv-note', 'Used automatically when you open a matching lock.'));
    } else if (member && (item.shape === 642 || item.shape === 797)) {
      details.append(el('p', 'inv-note', 'Give this to ' + avatar.party[0].name + ' to read it.'));
    }
    if (targeting) {
      option('target', 'Select target');
    } else {
      const readable = !member && (item.shape === 642 || item.shape === 797) && item.usable !== false;
      const consumable = !!foodValue(item) || item.shape === 340;
      if (readable) option('use', 'Read');
      // A belt, hand or back slot may be storing wearable gear. Use
      // the same single operation as drawing it from a quick slot.
      const preparing=bond?.verb==='equip'&&bond.item===item;
      if (!preparing && equipped && item.swapSlots) option('equip','Equip · '+slots[item.wearSlot??item.swapSlots[0]][0],-2);
      if (equipped) option('unequip', 'Unequip');
      else if (!preparing && !dispatch && item.equippable && !consumable && !readable && item.shape !== 644) option('equip', 'Equip');
      if (avatar.party?.length > 1 && item.shape === 638) option('fitParty', 'Equip party');
      if ((!member || wispWhistle(item)) && !readable && !markedStone(item) && item.shape !== 641 && item.shape !== 638 && !item.keyId && !item.contents && usable
        && !honorFlag(item) && !bettingMarker(item) && !goldLocket(item.shape,item.frame)
        && !(bond?.verb==='use'&&bond.item===item)) option('use', item.shape===707?'Speak to Arcadion':
          item.shape===730?'Check on':item.shape===761?'Open spellbook':sealed?'Break seal':item.locked ? 'Open' : 'Use');
      const give=giveControl(avatar.party||[],member,name,(id,verb)=>send(verb,item.id,id),false,recipients);
      if(give){give.disabled=pending;actions.append(give);}
      if (item.movable !== false) {
        if (item.quantity > 1) {
          option('place', 'Place one', 1);
          option('place', 'Place all ' + item.quantity);
        } else option('place', 'Place');
        option('drop', item.shape===730?'Set down':'Drop');
      }
    }
    details.append(actions);
  }

  function refresh(text = '', result) {
    hide();
    avatar = snapshot(member);
    if (!avatar && member) {
      member = 0;
      avatar = snapshot(0);
      text = 'That companion is out of reach.';
    }
    // The host supplies only disconnected players' inventories. Refresh
    // the source by handle, even if a different player uses the same name.
    const sources = [...(avatar?.offline || [])];
    if (avatar?.shared?.length) sources.unshift({id:'shared', name:'Quest items', shared:true, items:avatar.shared});
    if (initialItem != null && !targeting && avatar?.shared?.some(item => item.id === initialItem))
      storage = sources[0];
    if (storage) {
      const source = sources.find(p => p.id === storage.id);
      if (!source) {
        if (!text) text = storage.shared ? 'No shared quest items.' : 'That pack is no longer available.';
        selected = null;
        search.value = '';
        pack.scrollTop = 0;
      }
      storage = source;
    }
    let retry;
    if (batch) {
      // The engine accepts one action at a time. Recheck ownership after
      // each result since removing equipment can also run a game script.
      const {ids, verb, slot} = batch;
      if (result === 1) batch.moved++;
      else batch.error ||= text;
      const next = ids[++batch.index];
      if (next && result != null && avatar) {
        if (verb === 'give' && !avatar.party.some(p => p.id === slot)) batch.error = 'That companion is out of reach.';
        else if (verb === 'takeOffline' && storage?.id !== slot) batch.error = 'That pack is no longer available.';
        else if (possessions(storage?.items ?? avatar.items).some(r => r.item.id === next)) {
          message('Moving ' + (batch.index + 1) + ' of ' + ids.length);
          return action(verb, next, slot);
        } else batch.error = 'An item is no longer available.';
      }
      const count = batch.moved + ' of ' + ids.length;
      text = (verb === 'takeOffline' ? 'Taken' : recipient ? 'Given to ' + recipient : 'Dropped') + ' · ' + count;
      if (batch.error) text += ' · ' + batch.error;
      retry = new Set(ids);
      batch = null;
      search.disabled = sort.disabled = false;
    }
    pending = false;
    dialog.removeAttribute('aria-busy');
    if (!avatar) {
      if (!dialog.open) throw new Error('No inventory available');
      return close();
    }
    const old = selected;
    // Capture the visible neighbor before rebuilding the sorted, filtered pack.
    // A gear swap can insert the displaced item anywhere in that list.
    const previousId = old?.tile.previousElementSibling?.dataset.id;
    const focus = restoreFocus || !!document.activeElement?.matches('.inventory .inv-slot');
    restoreFocus = false;
    profile(sources);
    const owned = possessions(avatar.items);
    rows = storage ? possessions(storage.items, storage.shared ? 'Shared quest item' : storage.name + ' · Offline') : owned;
    for (const row of rows) row.comparison=compareGear(row.item,avatar.items);
    gear.replaceChildren(...layout.map(slot => {
      const cell=tile(owned.find(r => r.equipped && r.displaySlot === slot), slot, owned);
      const side=around.findIndex(column=>column.includes(slot));
      const index=around[side].indexOf(slot);
      cell.style.setProperty('--fit-column',side===2?index+2:side?7:1);
      cell.style.setProperty('--fit-row',side===2?7:index+1);
      return cell;
    }));
    tabStop(gear);
    const items = carried();
    const same = rows.find(r => r.item.id === (initialItem??old?.item.id) && r.tile);
    const remaining = retry ? rows.filter(r => r.tile && retry.has(r.item.id)) : [];
    let preview = same || items[0] || rows.find(r => r.tile);
    if (old && !old.equipped && same?.equipped && items.length)
      preview = items.find(r => r.tile.dataset.id === previousId) || items[0];
    if (remaining.length) select(remaining, remaining.at(-1));
    else select(preview ? [preview] : []);
    if (focus) selected?.tile.focus({preventScroll: true});
    selected?.tile.scrollIntoView({block: 'nearest'});
    message(text === 'Transferred' && recipient ? 'Given to ' + recipient : text);
  }

  search.oninput = sort.onchange = () => {
    const visible = carried();
    pack.scrollTop = 0;
    const kept = selection.filter(r => r.equipped || visible.includes(r));
    if (kept.length) select(kept, kept.includes(anchor) ? anchor : anchor && kept.at(-1));
    else select(visible.slice(0, 1));
  };

  // Groups can only be dragged to another party member.
  function destination(target) {
    if (storage) return;
    const number = target.closest('[data-quick]');
    if (number && quick?.active) return {node: number, verb: 'bind', index: Number(number.dataset.quick)-1};
    const person = target.closest('[data-member]');
    if (person && Number(person.dataset.member) !== member)
      return {node: person, verb: 'give', index: Number(person.dataset.member)};
    if (selection.length > 1) return;
    const slot = target.closest('[data-slot]');
    if (slot && dragging.item.equippable && slot !== dragging.tile) {
      const index=Number(slot.dataset.slot), item=dragging.item;
      const swap=item.swapSlots && index===(item.wearSlot??item.swapSlots[0]);
      return {node:slot,verb:'equip',index:swap?(dragging.equipped?-2:-1):index};
    }
    const area = target.closest('[data-area]');
    if (area?.dataset.area === 'carried' && dragging.equipped)
      return {node: area, verb: 'unequip'};
  }

  function highlight(node) {
    if (node === hovered) return;
    hovered?.classList.remove('inv-target');
    hovered = node;
    hovered?.classList.add('inv-target');
  }
  dialog.ondragover = event => {
    if (!dragging) return;
    const dest = destination(event.target);
    highlight(dest?.node);
    if (dest) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
    }
  };
  dialog.ondragend = () => { dragging = null; highlight(); };
  dialog.ondrop = event => {
    event.preventDefault();
    if (!dragging) return;
    const dest = destination(event.target);
    const {item} = dragging;
    dialog.ondragend();
    if (dest?.verb === 'bind') quick.set(dest.index);
    else if (dest) send(dest.verb, item.id, dest.index);
  };

  function keydown(event) {
    if (!dialog.open || event.ctrlKey || event.altKey || event.metaKey) return;
    if (tiles.key(event) || wearer.key(event)) return;
    event.stopImmediatePropagation();
    const code = event.code;
    if (code==='KeyF' && !event.target.matches('input,select')) {
      event.preventDefault();
      if (!event.repeat) tiles.examine(selected);
      return;
    }
    if (quick && quick.clearKey(event)) return;
    if (code === 'KeyK' && !targeting && partyPanel && !event.target.matches('input,select')) {
      event.preventDefault();
      if (!event.repeat && !pending) partyPanel();
      return;
    }
    if (quick?.active && !event.target.matches('input,select') && shortcuts.shortcutIndex(code) >= 0) {
      event.preventDefault();
      if (!event.repeat) quick.set(shortcuts.shortcutIndex(code));
      return;
    }
    if (code === 'Escape' || (code === 'KeyI' && event.target !== search)) {
      event.preventDefault();
      if (!event.repeat) close();
    } else if (code === 'Enter' && event.target.classList.contains('inv-slot')) {
      event.preventDefault();
      if (!event.repeat) {
        if (selection.length < 2 || event.target.getAttribute('aria-pressed') !== 'true') event.target.click();
        details.querySelector('[data-action]')?.focus();
      }
    } else if (code.startsWith('Arrow') && event.target.classList.contains('inv-slot')) {
      event.preventDefault();
      const parent = event.target.parentElement;
      const cells = [...parent.querySelectorAll('button.inv-slot')];
      const index = cells.indexOf(event.target);
      let next;
      if(parent===gear&&gear.querySelector('.fit-stage')?.clientWidth){
        // The desktop layout wraps around the model. Move between occupied
        // slots in the requested direction and skip the rotation controls.
        const vertical=code==='ArrowUp'||code==='ArrowDown';
        const direction=code==='ArrowUp'||code==='ArrowLeft'?-1:1;
        let best=Infinity;
        for(const cell of cells){
          const dx=cell.offsetLeft-event.target.offsetLeft,dy=cell.offsetTop-event.target.offsetTop;
          const distance=(vertical?dy:dx)*direction;
          const cost=distance+Math.abs(vertical?dx:dy)*2;
          if(distance>0&&cost<best){best=cost;next=cell;}
        }
      } else if (code === 'ArrowLeft' || code === 'ArrowRight') {
        next = cells[index + (code === 'ArrowLeft' ? -1 : 1)];
      } else {
        // The equipment grid may have unoccupied positions. Prefer the
        // nearest real object in the next non-empty row.
        const current = event.target;
        const direction = code === 'ArrowDown' ? 1 : -1;
        const cost = cell => Math.abs(cell.offsetTop - current.offsetTop) * 10 +
          Math.abs(cell.offsetLeft - current.offsetLeft);
        next = cells.filter(cell => (cell.offsetTop - current.offsetTop) * direction > 0)
          .sort((a, b) => cost(a) - cost(b))[0];
      }
      if (next) { next.focus(); next.click(); }
    }
  }

  let outside = false;
  function backdrop(event) {
    const box = dialog.getBoundingClientRect();
    return event.target === dialog && (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom);
  }
  dialog.onpointerdown = event => { outside = backdrop(event); };
  dialog.onclick = event => {
    event.stopPropagation();
    if (outside && backdrop(event)) close();
  };
  dialog.oncancel = event => { event.preventDefault(); close(); };
  find('.inv-close').onclick = () => close();
  refresh();
  document.body.append(dialog);
  dialog.showModal();
  if(initialItem!=null){
    initialItem=undefined;
    selected?.tile.focus({preventScroll:true});
    selected?.tile.scrollIntoView({block:'nearest'});
  }
  window.addEventListener('keydown', keydown, true);
  return {
    refresh,
    dismiss() {
      window.removeEventListener('keydown', keydown, true);
      tiles.dismiss();
      wearer.dispose();
      dialog.close();
      dialog.remove();
    }
  };
}
