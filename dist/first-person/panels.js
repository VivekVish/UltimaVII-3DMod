// Dialogue and table bets share the same keyboard and mouse controls.
// Only dialogue sends the resulting key back to the script interpreter.
export function numberPrompt(key,{id,unit='',confirm='Confirm'}={}) {
  const dialog=document.createElement('dialog');
  const fieldId=id?id+'Amount':'amount';
  if(id)dialog.id=id;
  dialog.className='number-prompt';
  dialog.setAttribute('aria-labelledby',fieldId+'-question');
  dialog.innerHTML=`
    <form>
      <label for="${fieldId}" id="${fieldId}-question"></label>
      <div>
        <button type="button" aria-label="Decrease">−</button>
        <input id="${fieldId}" type="number" required inputmode="numeric" autofocus aria-describedby="${fieldId}-range">
        <button type="button" aria-label="Increase">+</button>
      </div>
      <small id="${fieldId}-range"></small>
      <output class="trade-note" for="${fieldId}"></output>
      <div>
        <button type="button"><kbd>Esc</kbd> Cancel</button>
        <button type="submit"><kbd>Enter</kbd> ${confirm}</button>
      </div>
    </form>`;
  const field=dialog.querySelector('input');
  const [less,more,cancel,submit]=dialog.querySelectorAll('button');
  const total=dialog.querySelector('output');
  let sent=false,summary;
  const update=()=>{
    submit.disabled=!field.validity.valid;
    total.textContent=summary?.(field.validity.valid?field.valueAsNumber:null)||'';
  };
  field.oninput=update;
  const adjust=dir=>{
    if(dir>0)field.stepUp();else field.stepDown();
    update();
    field.focus();field.select();
  };
  const send=code=>{if(!sent){sent=true;key(code);}};
  less.onclick=()=>adjust(-1);
  more.onclick=()=>adjust(1);
  cancel.onclick=()=>send(27);
  dialog.oncancel=e=>{e.preventDefault();send(27);};
  dialog.querySelector('form').onsubmit=e=>{e.preventDefault();send(13);};
  document.body.append(dialog);
  window.addEventListener('keydown',e=>{
    if(!dialog.open)return;
    e.stopImmediatePropagation();
    if(e.code==='F5'||(e.code==='KeyE'&&e.repeat)){
      e.preventDefault();
    } else if(['ArrowLeft','ArrowRight'].includes(e.code)) {
      e.preventDefault();adjust(e.code==='ArrowRight'?1:-1);
    } else if(e.code==='Escape') {
      e.preventDefault();send(27);
    }
  },true);
  return {
    get open(){return dialog.open;},
    show(question,min,max,step,value,describe) {
      sent=false;
      dialog.querySelector('label').textContent=question||'Choose a number';
      dialog.querySelector('small').textContent=(min===max?min:min+' – '+max)
        +(unit?' '+unit:'')+(step>1?' · Steps of '+step:'');
      field.min=min;field.max=max;field.step=Math.max(1,step);
      field.value=Math.max(min,Math.min(max,value));
      summary=describe;
      update();
      dialog.showModal();
      field.select();
    },
    finish(){
      dialog.close();
      summary=null;
      return field.valueAsNumber;
    }
  };
}

// Keep the original SDL canvas and its hit testing. Only the open panel
// artwork is visible above the WebGL scene. Exult masks the map behind it.
export function createPanels(key) {
  const layer=document.getElementById('native'), canvas=document.getElementById('canvas');
  const frame=document.createElement('div'), actions=document.createElement('div');
  frame.className='panelFrame';
  actions.className='panelActions';
  actions.innerHTML='<button type="button"><kbd>Space</kbd> Continue</button>'
    +'<button type="button"><kbd>Esc</kbd> Close</button>';
  const [next,close]=actions.children;
  layer.append(frame,actions);
  let reading=null,visible=false,lastLayout='';

  function advance() {
    if(!reading||!visible)return;
    window.Module._u7_fp_continue();
    canvas.focus({preventScroll:true});
  }
  next.onclick=advance;
  close.onclick=()=>{
    if(!visible)return;
    key(27);
    canvas.focus({preventScroll:true});
  };
  window.addEventListener('keydown',event=>{
    if(!visible||!reading||event.altKey||event.ctrlKey||event.metaKey)return;
    if(!['Space','Enter','KeyE'].includes(event.code))return;
    event.stopImmediatePropagation();
    event.preventDefault();
    if(!event.repeat)event.target===close?close.click():advance();
  },true);

  // A book, sign or map is drawn outside the normal panel list while
  // usecode waits. A targeting cursor, by contrast, belongs in the 3D view.
  function wait(active,x,y,w,h,selecting) {
    reading=active&&!selecting?[x,y,w,h]:null;
    if(visible)layer.classList.remove('panelArt');
    lastLayout='';
  }
  function update(light,active,classic=false) {
    const show=!!active&&!classic;
    if(visible!==show) {
      visible=show;
      layer.classList.toggle('panelMode',show);
      layer.classList.remove('panelArt');
      lastLayout='';
    }
    if(!show)return;
    const width=light.panelWidth||320, height=light.panelHeight||200;
    const rects=reading?[reading]:light.panels||[];
    let left=width,top=height,right=0,bottom=0;
    for(const [x,y,w,h] of rects) {
      if(!(w>0&&h>0&&x<width&&y<height&&x+w>0&&y+h>0))continue;
      left=Math.max(0,Math.min(left,x));
      top=Math.max(0,Math.min(top,y));
      right=Math.min(width,Math.max(right,x+w));
      bottom=Math.min(height,Math.max(bottom,y+h));
    }
    const layout=[innerWidth,innerHeight,width,height,left,top,right,bottom].join(',');
    if(lastLayout===layout)return;
    lastLayout=layout;
    next.hidden=!reading;
    const w=right-left,h=bottom-top;
    // A text-only wait may have no artwork. Leave the action buttons
    // available without ever exposing the full canvas as a fallback.
    layer.classList.toggle('panelArt',w>0&&h>0);
    if(w<=0||h<=0)return;

    const scale=Math.max(.01,Math.min((innerWidth-52)/w,(innerHeight-116)/h,
      Math.max(3,Math.min(innerWidth/300,innerHeight/190))));
    const style=layer.style;
    style.setProperty('--crop-width',w*scale+'px');
    style.setProperty('--crop-height',h*scale+'px');
    style.setProperty('--canvas-width',width*scale+'px');
    style.setProperty('--canvas-height',height*scale+'px');
    style.setProperty('--canvas-left',-(left+w/2)*scale+'px');
    style.setProperty('--canvas-top',-(top+h/2)*scale+'px');
    const inset=[top,width-right,height-bottom,left].map(v=>v*scale+'px').join(' ');
    style.setProperty('--crop','inset('+inset+')');
  }
  return {wait,update};
}
