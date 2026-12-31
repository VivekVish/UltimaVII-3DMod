import {el,itemTiles,possessions} from './inventory.js';
import {penumbraPlaque} from './signs.js';

// The original trigger occupies the apron south of the plaque. Only
// choose a free tile. Usecode alone decides whether the item fits the clue.
const apron=[[-1,2],[1,1],[2,1],[0,1],[0,2],[-1,1],[-2,1],[1,2],[-2,2],[2,2]];
export function placeBeside(plaque,item,objects,place,commit=false){
  if(!penumbraPlaque(plaque)||!item?.movable)return false;
  for(let i=0;i<apron.length;i++){
    const [dx,dy]=apron[(i+plaque.quality-7)%apron.length];
    const x=plaque.x+dx,y=plaque.y+dy;
    if(objects.some(o=>o.x===x&&o.y===y&&o.z===0&&(o.movable||o.actor)))continue;
    if(place(item.id,x,y,0,0,Number(commit),Number(item.quantity>1))===1)return true;
  }
  return false;
}

export function packChoices(avatar,snapshot){
  return avatar.party.flatMap(({id,name})=>{
    const pack=id?snapshot(id):avatar;
    return possessions(pack?.items??[])
      .filter(({item,equipped})=>!equipped&&item.movable&&!item.contents?.length)
      .map(row=>({...row,owner:name,location:name+' · '+row.location}));
  }).sort((a,b)=>a.name.localeCompare(b.name));
}

export function openPlaque({plaque,atlas,snapshot,close,place}){
  const avatar=snapshot(),rows=packChoices(avatar,snapshot);
  const dialog=el('dialog','inventory plaque-pack');
  dialog.setAttribute('aria-labelledby','plaque-heading');
  dialog.innerHTML=`
    <div class="inv-heading">
      <h2 id="plaque-heading">The inscription</h2>
      <button class="inv-close" aria-label="Close"><kbd>Esc</kbd> Close</button>
    </div>
    <p class="plaque-verse"></p>
    <div class="inv-row">
      <h3>Party inventory</h3>
      <label class="inv-search"><input type="search" placeholder="Item or owner" aria-label="Search party inventory" autocomplete="off" spellcheck="false"></label>
    </div>
    <div class="inv-grid" role="group" aria-label="Carried items"></div>
    <div class="plaque-choice">
      <div role="status"></div>
      <button class="plaque-place" disabled>Place one</button>
    </div>`;
  const find=selector=>dialog.querySelector(selector);
  find('.plaque-verse').textContent=plaque.sign.text;
  const search=find('input'),grid=find('.inv-grid'),status=find('[role="status"]'),confirm=find('.plaque-place');
  const tiles=itemTiles(dialog,()=>false,atlas);
  let selected,shown;
  function select(row){
    selected?.tile.setAttribute('aria-pressed','false');
    selected=row;
    confirm.disabled=!row||!place(row.item,false);
    if(!row){
      status.textContent=shown.length?'Choose an item to place beside the plaque.':'No matching items in nearby packs.';
      return;
    }
    row.tile.setAttribute('aria-pressed','true');
    const count=row.item.quantity>1?' · 1 of '+row.item.quantity:'';
    status.replaceChildren(el('strong','',row.name),el('span','',row.owner+count));
    if(confirm.disabled)status.append(el('span','inv-warning','Move closer or clear space beside the plaque.'));
  }
  for(const row of rows){
    const tile=tiles.makeTile(row,avatar.palette);
    tile.onclick=()=>select(row);
  }
  function filter(){
    const query=search.value.trim().toLowerCase();
    shown=rows.filter(row=>(row.name+' '+row.owner).toLowerCase().includes(query));
    grid.replaceChildren(...shown.map(row=>row.tile));
    grid.scrollTop=0;
    select(null);
  }
  function keydown(event){
    if(tiles.key(event)||event.ctrlKey||event.altKey||event.metaKey)return;
    const code=event.code;
    if(code==='F5'||code==='Tab')return;
    event.stopImmediatePropagation();
    if(code==='Escape'){
      event.preventDefault();
      if(!event.repeat)close();
    }else if(code==='Enter'&&event.target!==find('.inv-close')){
      event.preventDefault();
      if(event.repeat)return;
      if(selected)confirm.click();
      else if(shown.length){select(shown[0]);selected.tile.focus();}
    }else if(shown.length&&code.startsWith('Arrow')){
      if(event.target===search&&['ArrowLeft','ArrowRight'].includes(code))return;
      event.preventDefault();
      const columns=shown.findIndex(r=>r.tile.offsetTop!==shown[0].tile.offsetTop);
      const stride=columns<0?shown.length:columns;
      const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-stride,ArrowDown:stride}[code];
      const index=selected?shown.indexOf(selected)+delta:0;
      select(shown[Math.max(0,Math.min(index,shown.length-1))]);
      selected.tile.focus();
    }
  }
  confirm.onclick=()=>{
    if(selected&&!confirm.disabled&&!place(selected.item,true))select(selected);
  };
  find('.inv-close').onclick=close;
  search.oninput=filter;
  dialog.oncancel=e=>{e.preventDefault();close();};
  filter();
  document.body.append(dialog);
  dialog.showModal();
  search.focus();
  window.addEventListener('keydown',keydown,true);
  return {dismiss(){
    window.removeEventListener('keydown',keydown,true);
    tiles.dismiss();
    dialog.close();
    dialog.remove();
  }};
}
