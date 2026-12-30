import {inspectModel} from './inventory-art.js';
import {renderFrames} from './render-frames.js';

// Leave the original selection, search filter, scroll offsets and game
// pause intact. The same viewer can sit above the pack or the loot grids.
export function inspect(parent,row,stats,onClose) {
  const dialog=document.createElement('dialog');
  dialog.className='inspect-item';
  dialog.setAttribute('aria-labelledby','inspect-title');
  dialog.innerHTML=`
    <div class="inspect-stage">
      <canvas tabindex="0" autofocus aria-label="Rotate item with the arrow keys" aria-describedby="inspect-guide"></canvas>
      <div class="inspect-zoom">
        <button aria-label="Zoom out">−</button>
        <button aria-label="Reset view" title="Reset view (Home)">100%</button>
        <button aria-label="Zoom in">+</button>
      </div>
    </div>
    <section>
      <button class="inv-close"><kbd>Esc</kbd> Back</button>
      <span class="inv-location"></span>
      <h2 id="inspect-title"></h2>
      <div class="inspect-info"></div>
      <p id="inspect-guide">Drag or use arrow keys to rotate<br>Scroll or press + / − to zoom</p>
    </section>`;
  const find=selector=>dialog.querySelector(selector);
  const canvas=find('canvas');
  const view=inspectModel(row.item,canvas);
  if(!view)return;
  find('h2').textContent=row.name;
  find('.inv-location').textContent=row.location;
  find('.inspect-info').append(...stats);
  if(row.item.theft){
    const warning=document.createElement('p');
    warning.className='inv-warning';
    warning.textContent='Taking this counts as theft.';
    find('.inspect-info').append(warning);
  }
  const [less,home,more]=dialog.querySelectorAll('.inspect-zoom button');
  const frames=renderFrames();
  let zoom=1,dx=0,dy=0,reset=false,pointer;
  function redraw() {
    frames.request(()=>{
      view.draw(dx,dy,zoom,reset);
      dx=dy=0;
      reset=false;
      home.textContent=Math.round(zoom*100)+'%';
    });
  }
  function scale(factor){
    zoom=Math.min(3,Math.max(.65,zoom*factor));
    redraw();
  }
  less.onclick=()=>scale(1/1.2);
  more.onclick=()=>scale(1.2);
  home.onclick=canvas.ondblclick=()=>{
    dx=dy=0;
    zoom=1;
    reset=true;
    redraw();
  };
  canvas.onpointerdown=e=>{
    if(e.button||pointer)return;
    canvas.setPointerCapture(e.pointerId);
    pointer=e;
  };
  canvas.onlostpointercapture=()=>{pointer=null;};
  canvas.onpointermove=e=>{
    if(pointer?.pointerId!==e.pointerId)return;
    const radians=5/canvas.clientWidth;
    dx+=(e.clientX-pointer.clientX)*radians;
    dy+=(e.clientY-pointer.clientY)*radians;
    pointer=e;
    redraw();
  };
  canvas.onwheel=e=>{
    e.preventDefault();
    scale(Math.exp(Math.max(-.32,Math.min(.32,-e.deltaY*(e.deltaMode?.05:.0015)))));
  };
  function close(){
    if(!dialog.open)return;
    frames.cancel();
    view.dispose();
    dialog.close();
    dialog.remove();
    onClose?.();
  }
  function keydown(e){
    e.stopImmediatePropagation();
    if(['Tab','Enter','Space'].includes(e.code))return;
    e.preventDefault();
    switch(e.code){
      case 'KeyF': case 'Escape': if(!e.repeat)close(); return;
      case 'Equal': case 'NumpadAdd': return more.click();
      case 'Minus': case 'NumpadSubtract': return less.click();
      case 'Home': case 'Digit0': return home.click();
      case 'ArrowLeft': dx-=.17;break;
      case 'ArrowRight': dx+=.17;break;
      case 'ArrowUp': dy-=.17;break;
      case 'ArrowDown': dy+=.17;break;
      default:return;
    }
    redraw();
  }
  find('.inv-close').onclick=close;
  dialog.oncancel=e=>{e.preventDefault();close();};
  dialog.onclick=e=>{e.stopPropagation();if(e.target===dialog)close();};
  dialog.oncontextmenu=e=>e.preventDefault();
  parent.append(dialog);
  dialog.showModal();
  redraw();
  return {close,keydown,get open(){return dialog.open;}};
}
