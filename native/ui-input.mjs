// Windows supplies client coordinates and physical key codes. Send events
// through the original handlers so that game, inventory and conversation
// controls continue to use the same bindings and input ownership rules.
// Main panels are children of the body. Only an open panel can contain
// an active subdialog (e.g. an item preview inside the inventory). Avoid
// walking all the closed panels on each poll, mouse event and game frame.
export function modal(){
  const children=document.body.children;
  for(let i=children.length-1;i>=0;i--){
    const panel=children[i];
    if(panel.tagName==='DIALOG'&&panel.open)return [...panel.querySelectorAll('dialog[open]')].at(-1)??panel;
  }
}
const editable=el=>el?.matches('input[type=search],input:not([type]),input[type=text],input[type=password],input[type=number],textarea');

function typeInto(field,event) {
  const {key,ctrlKey,altKey}=event;
  if(field.type==='number'){
    if(ctrlKey&&key.toLowerCase()==='a')return field.select();
    if(ctrlKey||altKey)return;
    if(key==='Enter'){
      if(field.validity.valid)field.form?.requestSubmit();
      return;
    }
    const value=field.nativeSelected?'':field.value;
    if(key==='ArrowUp')field.stepUp();
    else if(key==='ArrowDown')field.stepDown();
    else if(key==='Backspace')field.value=value.slice(0,-1);
    else if(key==='Delete'&&field.nativeSelected)field.value='';
    else if(/^\d$/.test(key))field.value=value+key;
    else return;
    field.nativeSelected=false;
    field.dispatchEvent(new Event('input',{bubbles:true}));
    return;
  }
  if(ctrlKey&&key.toLowerCase()==='a')return field.select();
  if(!altKey&&field.nativeNote?.move(event))return;
  if(altKey||ctrlKey)return;
  let from=field.selectionStart??field.value.length, to=field.selectionEnd??from;
  if(key==='ArrowLeft'||key==='ArrowRight'||key==='Home'||key==='End'){
    const pos=key==='Home'?0:key==='End'?field.value.length:key==='ArrowLeft'?Math.max(0,from-1):Math.min(to+1,field.value.length);
    return field.setSelectionRange(pos,pos);
  }
  let text='';
  if(key==='Backspace'){if(from===to)from=Math.max(0,from-1);}
  else if(key==='Delete'){if(from===to)to++;}
  else if(key==='Enter'&&field.tagName==='TEXTAREA')text='\n';
  else if(key==='Enter')return field.form?.requestSubmit();
  else if(key.length===1)text=key;
  else return;
  const value=field.value.slice(0,from)+text+field.value.slice(to);
  if(field.maxLength>0&&value.length>field.maxLength)return;
  field.value=value;
  field.setSelectionRange(from+text.length,from+text.length);
  field.dispatchEvent(new Event('input',{bubbles:true}));
}

export function inputBridge(hitTest,scroll,redraw,isDrawn=()=>true){
  const $=id=>document.getElementById(id);
  let hover,pressed,focused=true,double,origin,drag,menu;
  const capture=()=>!!(focused&&window.lookSession&&!modal()&&$('failure').hidden);
  function choose(option){
    const select=option.parentElement;
    menu=null;
    select.value=option.value;
    for(const event of ['input','change'])select.dispatchEvent(new Event(event,{bubbles:true}));
    if(select.classList.contains('inv-give'))select.blur();
  }
  function showOptions(select){
    const options=[...select.options].filter(o=>!o.disabled);
    // Happy DOM can cache selectedOptions across keyboard changes.
    if(options.length)menu={select,options,index:Math.max(0,options.indexOf(select.options[select.selectedIndex]))};
  }
  function tab(root,direction){
    const controls=[...root.querySelectorAll('canvas[tabindex],#help dl[tabindex],input,button,select,textarea,a[href]')]
      .filter(el=>el.nativeRect?.width>0&&el.nativeRect.height>0&&isDrawn(el)&&
        !el.disabled&&!el.closest('[hidden],[inert]')&&
        el.closest('dialog')===root.closest('dialog')&&el.tabIndex>=0);
    const i=controls.indexOf(document.activeElement);
    controls[i<0?(direction>0?0:controls.length-1):(i+direction+controls.length)%controls.length]?.focus();
  }
  function keyboard(data){
    const dialog=modal();
    if(!dialog&&data.type==='keydown'&&!$('speech').hidden&&['PageUp','PageDown'].includes(data.code)){
      const area=$('line').nativeScrollMax?$('line'):$('answers');
      if(area.nativeScrollMax){
        scrollArea(area,area.nativeRect.height*.85*(data.code==='PageUp'?-1:1));
        return;
      }
    }
    if(menu){
      if(data.type==='keyup')return;
      if(data.code==='ArrowDown'||data.code==='ArrowUp'){
        const n=menu.options.length;
        menu.index=(menu.index+n+(data.code==='ArrowDown'?1:-1))%n;
      }else if(data.code==='Enter'||data.code==='Space')choose(menu.options[menu.index]);
      else if(data.code==='Escape'||data.code==='Tab')menu=null;
      return;
    }
    const target=dialog&&!dialog.contains(document.activeElement)?dialog:document.activeElement||document.body;
    const event=new KeyboardEvent(data.type,{...data,cancelable:true,bubbles:true});
    if(!target.dispatchEvent(event)||data.type==='keyup')return;
    if(dialog){
      if(!dialog.open)return;
      if(data.code==='Escape'){
        if(!data.repeat&&dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close();
      }else if(data.code==='Tab')tab(dialog,data.shiftKey?-1:1);
      else if(editable(target))typeInto(target,event);
      else if(['Enter','Space'].includes(data.code)&&target.matches('button,select,input,a[href]')&&!data.repeat)
        activate(target,{bubbles:true,cancelable:true,...data});
      else if(target.tagName==='SELECT'&&['ArrowDown','ArrowUp'].includes(data.code))showOptions(target);
      else if(data.code==='PageDown'||data.code==='PageUp')scroll(data.code==='PageDown'?400:-400);
    }else if(!$('title').hidden&&!data.repeat){
      if(data.code==='Tab')tab($('title'),data.shiftKey?-1:1);
      if(data.code==='Enter'||data.code==='Space'){
        const focused=target.matches('#title button')&&!target.closest('[hidden]')&&!target.disabled;
        (focused?target:$('start')).click();
      }
      if(data.code==='KeyH')document.querySelector('#title [data-help]').click();
    }
  }
  function activate(target,options){
    if(target.disabled)return;
    if(target.tagName==='SELECT')return showOptions(target);
    if(target.tagName==='OPTION')return choose(target);
    if(editable(target)){target.focus();if(!target.nativeNote)target.select();return;}
    if(target.type==='range')return;
    if(target.form?.method==='dialog')return target.closest('dialog').close();
    const now=performance.now();
    const twice=double?.target===target&&now-double.time<350;
    double={target,time:now};
    if(target.type==='checkbox'||target.type==='radio'||(target.type==='submit'&&target.form))target.click();
    else target.dispatchEvent(new MouseEvent('click',{...options,detail:twice?2:1}));
    if(twice)target.dispatchEvent(new MouseEvent('dblclick',{...options,detail:2}));
  }
  function slider(el,x){
    const r=el.nativeRect, min=Number(el.min), max=Number(el.max)||100;
    const step=Number(el.step)||1;
    el.value=min+Math.round((max-min)*Math.max(0,Math.min(1,(x-r.left)/r.width))/step)*step;
    el.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function dragEvent(type,target,options){
    const event=new MouseEvent(type,options);
    event.dataTransfer=drag;
    return !target.dispatchEvent(event);
  }
  function scrollArea(region,delta){
    region.scrollTop=Math.min(region.nativeScrollMax,Math.max(0,region.scrollTop+delta/region.nativeScale));
    region.dispatchEvent(new Event('scroll'));
    redraw();
  }
  function mouse(data){
    const {type,x,y,button=0,movementX=0,movementY=0}=data;
    const target=capture()?$('world'):hitTest(x,y)||modal()||$('world');
    const options={...data,clientX:x,clientY:y,button,bubbles:true,cancelable:true,isPrimary:true,pointerId:1,pointerType:'mouse'};
    if(type==='wheel'){
      if(menu)return;
      if(target.dispatchEvent(new WheelEvent('wheel',options))){
        if(modal())scroll(data.deltaY,target);
        else {
          const region=target.closest('[data-native-scroll]');
          if(region?.nativeScrollMax)scrollArea(region,data.deltaY);
        }
      }
      return;
    }
    if(type==='mousemove'){
      if(capture())window.moveRelative(movementX,movementY);
      if(pressed?.type==='range')slider(pressed,x);
      if(pressed?.nativeNote&&data.buttons&1){pressed.nativeNote.point(x,y,true);redraw();}
      if(origin&&!drag&&Math.hypot(x-origin.x,y-origin.y)>5){
        const contents=new Map();
        drag={setData:(k,v)=>contents.set(k,v),getData:k=>contents.get(k)};
        if(dragEvent('dragstart',pressed,options))drag=null;
        origin=null;
      }
      if(drag){
        drag.x=x;
        drag.y=y;
        drag.allowed=dragEvent('dragover',target,options);
        redraw();
        return;
      }
      if(hover!==target){
        hover?.dispatchEvent(new PointerEvent('pointerleave',{...options,bubbles:false}));
        hover?.dispatchEvent(new MouseEvent('mouseleave',{...options,bubbles:false}));
        hover=target;
        target.dispatchEvent(new PointerEvent('pointerenter',{...options,bubbles:false}));
        target.dispatchEvent(new MouseEvent('mouseenter',{...options,bubbles:false}));
        redraw();
      }
    }
    if(type==='mousedown'){
      if(menu&&target.tagName!=='OPTION'){menu=null;return;}
      pressed=target;
      origin=button===0&&target.draggable&&target.matches('.inv-slot')?{x,y}:null;
      if(target.matches('button,canvas[tabindex],input,select')&&!target.disabled)target.focus();
      if(button===0&&target.nativeNote){target.focus();target.nativeNote.point(x,y,data.shiftKey);}
      if(pressed.type==='range')slider(pressed,x);
    }
    const receiver=pressed??target;
    receiver.dispatchEvent(new PointerEvent(type.replace('mouse','pointer'),options));
    receiver.dispatchEvent(new MouseEvent(type,options));
    if(type==='mouseup'){
      pressed?.dispatchEvent(new PointerEvent('lostpointercapture',options));
      if(drag){
        if(dragEvent('dragover',target,options))dragEvent('drop',target,options);
        dragEvent('dragend',pressed,options);
      }else if(target===pressed){
        if(button===0)activate(target,options);
        if(button===2)target.dispatchEvent(new MouseEvent('contextmenu',options));
      }
      origin=pressed=drag=null;
    }
  }
  function event(data){
    // Walking changes the world, not the overlay. The normal HUD snapshot
    // picks up actual changes (including stamina) while the mouse is locked.
    const key=data.type==='keydown'||data.type==='keyup';
    const movement=key&&/^(Key[WASD]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/.test(data.code);
    if(data.type!=='mousemove'&&!((movement||key&&data.repeat)&&capture()))redraw();
    switch(data.type){
      case 'resize':
        window.resizeViewport(data.width,data.height);
        break;
      case 'blur':
      case 'focus':
        focused=data.type==='focus';
        if(!focused){
          if(drag)dragEvent('dragend',pressed,{bubbles:true});
          pressed?.dispatchEvent(new PointerEvent('lostpointercapture',{pointerId:1}));
          origin=pressed=hover=drag=menu=null;
        }
        window.dispatchEvent(new Event(data.type));
        break;
      case 'keydown':
      case 'keyup':keyboard(data);break;
      default: mouse(data);
    }
  }
  return {capture,event,isOver:el=>el===hover,
    get hover(){return hover;},get drag(){return drag;},
    get menu(){
      if(menu&&(!menu.select.isConnected||menu.select.closest('dialog')!==modal()))menu=null;
      return menu;
    }};
}
