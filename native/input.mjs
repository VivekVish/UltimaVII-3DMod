const names={
  8:'Backspace',9:'Tab',13:'Enter',16:'ShiftLeft',17:'ControlLeft',18:'AltLeft',19:'Pause',
  20:'CapsLock',27:'Escape',32:'Space',33:'PageUp',34:'PageDown',35:'End',36:'Home',
  37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',40:'ArrowDown',45:'Insert',46:'Delete',
  106:'NumpadMultiply',107:'NumpadAdd',109:'NumpadSubtract',110:'NumpadDecimal',111:'NumpadDivide',
  186:'Semicolon',187:'Equal',188:'Comma',189:'Minus',190:'Period',191:'Slash',192:'Backquote',
  219:'BracketLeft',220:'Backslash',221:'BracketRight',222:'Quote'
};
const printable={32:'  ',106:'**',107:'++',109:'--',110:'..',111:'//',186:';:',187:'=+',188:',<',
  189:'-_',190:'.>',191:'/?',192:'\x60~',219:'[{',220:'\\|',221:']}',222:'\'"'};

function keyboard(type,vk,mods,repeat,scan){
  const shiftKey=!!(mods&1),ctrlKey=!!(mods&2),altKey=!!(mods&4);
  const char=String.fromCharCode(vk);
  let code=names[vk],key=printable[vk]?.[+shiftKey];
  if(vk>=65&&vk<=90){code='Key'+char;key=shiftKey?char:char.toLowerCase();}
  if(vk>=48&&vk<=57){code='Digit'+char;key=shiftKey?')!@#$%^&*('[vk-48]:char;}
  if(vk>=96&&vk<=105){code='Numpad'+(vk-96);key=String(vk-96);}
  if(vk>=112&&vk<=135)code='F'+(vk-111);
  if(vk===16&&scan===54)code='ShiftRight';
  if([16,17,18].includes(vk))key=code.replace(/Left|Right/,'');
  return {type,code:code||'Unidentified',key:key||code||'Unidentified',keyCode:vk,shiftKey,ctrlKey,altKey,repeat:!!repeat};
}
const kind=['close','blur','focus','resize','keydown','keyup','mousemove','mousedown','mouseup','wheel','mousemove'];
let modifiers={};
export function pollInput(player,hud,quit) {
  const data=player.poll();
  let resize,dx=0,dy=0;
  for(let i=0;i<data.length;i+=6){
    const id=data[i],type=kind[id],a=data[i+1],b=data[i+2],c=data[i+3],d=data[i+4],e=data[i+5];
    if(id===0)return quit();
    if(id===3)resize={type,width:a,height:b};
    else if(id===4||id===5){
      const key=keyboard(type,a,b,c,d);
      modifiers={ctrlKey:key.ctrlKey,altKey:key.altKey,shiftKey:key.shiftKey};
      hud.event(key);
    }
    else if(id===10){dx+=a;dy+=b;}
    else if(id>=6){
      const ratio=globalThis.devicePixelRatio||1;
      hud.event({type,x:a/ratio,y:b/ratio,button:c,buttons:d,deltaY:e,...modifiers});
    }
    else {modifiers={};hud.event({type});}
  }
  if(resize){
    player.resize(resize.width,resize.height);
    hud.event(resize);
  }
  if((dx||dy)&&hud.capture())hud.event({type:'mousemove',x:innerWidth/2,y:innerHeight/2,movementX:dx,movementY:dy});
}
