// Windows supplies client coordinates and physical key codes. Send events
// through the original handlers so that game, inventory and conversation
// controls continue to use the same bindings and input ownership rules.
export const modal = () => [...document.querySelectorAll('dialog[open]')].at(-1);
const editable=el=>el?.matches('input[type=search],input:not([type]),input[type=text],input[type=number],textarea');

function typeInto(field,event) {
  const {key,ctrlKey,altKey}=event;
  if(field.type==='number'){
    if(key==='Enter')return field.form?.requestSubmit();
    if(key==='Backspace')field.value=field.value.slice(0,-1);
    else if(/^\d$/.test(key))field.value=field.value+key;
    else return;
    field.dispatchEvent(new Event('input',{bubbles:true}));
    return;
  }
  if(ctrlKey&&key.toLowerCase()==='a')return field.select();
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

export function inputBridge(hitTest,scroll,redraw){
  const $=id=>document.getElementById(id);
  let hover,pressed,focused=true,double;
  const capture=()=>!!(focused&&window.lookSession&&!modal()&&$('failure').hidden);
  function keyboard(data){
    const dialog=modal();
    const target=dialog&&!dialog.contains(document.activeElement)?dialog:document.activeElement||document.body;
    const event=new KeyboardEvent(data.type,{...data,cancelable:true,bubbles:true});
    if(!target.dispatchEvent(event)||data.type==='keyup')return;
    if(dialog){
      if(!dialog.open)return;
      if(data.code==='Escape'){
        if(!data.repeat&&dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close();
      }else if(editable(target))typeInto(target,event);
      else if(data.code==='Enter'&&target.tagName==='BUTTON'&&!data.repeat)target.click();
      else if(data.code==='PageDown'||data.code==='PageUp')scroll(data.code==='PageDown'?400:-400);
    }else if(!$('title').hidden&&!data.repeat){
      if(data.code==='Enter'||data.code==='Space')$('start').click();
      if(data.code==='KeyH')document.querySelector('#title [data-help]').click();
    }
  }
  function activate(target,options){
    if(target.disabled)return;
    if(target.tagName==='SELECT'){
      const choices=[...target.options].filter(o=>!o.disabled);
      const next=choices[(choices.indexOf(target.selectedOptions[0])+1)%choices.length];
      if(next)target.value=next.value;
      for(const event of ['input','change'])target.dispatchEvent(new Event(event,{bubbles:true}));
      return;
    }
    if(editable(target)){target.focus();target.select();return;}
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
    el.value=Math.round(min+(max-min)*Math.max(0,Math.min(1,(x-r.left)/r.width)));
    el.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function mouse(data){
    const {type,x,y,button=0,movementX=0,movementY=0}=data;
    const target=capture()?$('world'):hitTest(x,y)||modal()||$('world');
    const options={...data,clientX:x,clientY:y,button,bubbles:true,cancelable:true,isPrimary:true,pointerId:1,pointerType:'mouse'};
    if(type==='wheel'){
      if(target.dispatchEvent(new WheelEvent('wheel',options))&&modal())scroll(data.deltaY);
      return;
    }
    if(type==='mousemove'){
      if(capture())window.moveRelative(movementX,movementY);
      if(pressed?.type==='range')slider(pressed,x);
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
      pressed=target;
      if(target.tagName==='BUTTON'&&!target.disabled)target.focus();
      if(pressed.type==='range')slider(pressed,x);
    }
    const receiver=pressed??target;
    receiver.dispatchEvent(new PointerEvent(type.replace('mouse','pointer'),options));
    receiver.dispatchEvent(new MouseEvent(type,options));
    if(type==='mouseup'){
      pressed?.dispatchEvent(new PointerEvent('lostpointercapture',options));
      if(target===pressed){
        if(button===0)activate(target,options);
        if(button===2)target.dispatchEvent(new MouseEvent('contextmenu',options));
      }
      pressed=null;
    }
  }
  function event(data){
    if(data.type!=='mousemove')redraw();
    switch(data.type){
      case 'resize':
        window.happyDOM.setViewport({width:data.width,height:data.height});
        break;
      case 'blur':
      case 'focus':
        focused=data.type==='focus';
        if(!focused)pressed=hover=null;
        window.dispatchEvent(new Event(data.type));
        break;
      case 'keydown':
      case 'keyup':keyboard(data);break;
      default: mouse(data);
    }
  }
  return {capture,event,isOver:el=>el===hover};
}
