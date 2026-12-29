import {portraits} from './avatar-portraits.js';

// Keep the save reminder intact while a portrait loads.
export function setPortraitStatus(dialog,message='',failed=false){
  const line=dialog.querySelector('.portrait-status');
  line.textContent=message;
  line.classList.toggle('failed',failed);
  line.hidden=!message;
}

// The two body types share the same list, so changing one keeps the other.
export function setupPortraitPicker(dialog){
  const select=dialog.querySelector('select[name=portrait]');
  select.replaceChildren(...portraits.map(({label,id})=>new Option(label,id)));
  select.value=portraits[0].id;
  select.parentElement.hidden=portraits.length<2;
  // The native player opens its menu on up/down. Left/right previews the
  // adjacent portrait directly, as it does in the browser.
  select.onkeydown=event=>{
    if(event.altKey||event.ctrlKey||event.metaKey)return;
    const step=event.code==='ArrowRight'?1:event.code==='ArrowLeft'?-1:0;
    if(!step)return;
    event.preventDefault();
    select.selectedIndex=(select.selectedIndex+step+portraits.length)%portraits.length;
    for(const type of ['input','change'])select.dispatchEvent(new Event(type,{bubbles:true}));
  };
  return select;
}
