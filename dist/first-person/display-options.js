import {displayViewport,renderSize} from './display-resolution.js';

// The desktop players own the window. The 3D buffer and the interface can
// both change size without switching the monitor's display mode.
export function installDisplayOptions({player,view,save}){
  const $=id=>document.getElementById(id);
  const panel=$('displayOptions'),mode=$('displayMode'),resolution=$('resolution'),scale=$('uiScale');
  const actualMode=()=> (player?window.ultimaFullscreen!==false:document.fullscreenElement)?'fullscreen':'windowed';
  const directX=!!window.nativeFrame;
  const dimensions=({width,height})=>width+' × '+height;
  function refresh(){
    if(!panel.open)return;
    const viewport={...displayViewport(),directX};
    $('displayOutput').textContent=(directX?'DirectX 12':'WebGL')+' · '+dimensions(viewport.output);
    for(const option of resolution.options){
      if(!option.value.endsWith('p'))continue;
      const size=renderSize(option.value,viewport);
      const text=size.height===parseInt(option.value,10)?dimensions(size):option.value+' (limited)';
      if(option.textContent!==text)option.textContent=text;
    }
    const value=resolution.value,live=view()?.renderSize;
    const size=live??renderSize(value,viewport);
    $('displayReadout').textContent=(live?'3D view':'Starting resolution')+' · '+dimensions(size);
    $('displayHint').textContent=value==='auto'?
      'Automatic lowers 3D resolution when the game slows down. Menus stay the same size.':
      value.endsWith('p')&&size.height!==parseInt(value,10)?
        'The renderer limits this size to keep the picture in proportion.':
        'Lower resolutions can improve performance. Your desktop settings stay the same.';
    window.invalidateOverlay?.();
  }
  function applyMode(){
    if(mode.value===actualMode())return;
    if(player){
      player.postMessage('fullscreen');
      window.ultimaFullscreen=mode.value==='fullscreen';
    }else{
      const change=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
      change.catch(()=>{mode.value=actualMode();refresh();});
    }
  }
  function toggle(){
    if(mode.disabled)return;
    mode.value=actualMode()==='fullscreen'?'windowed':'fullscreen';
    applyMode();
    save();
  }
  if(player)applyMode();
  else{
    mode.value=actualMode();
    mode.disabled=!document.fullscreenEnabled;
    document.addEventListener('fullscreenchange',()=>{mode.value=actualMode();refresh();});
  }
  scale.closest('label').hidden=!window.ultimaSetUIScale;
  window.ultimaSetUIScale?.(Number(scale.value));
  mode.onchange=applyMode;
  resolution.onchange=()=>{view()?.resolution(resolution.value);refresh();};
  scale.onchange=()=>window.ultimaSetUIScale?.(Number(scale.value));
  // Let the scene's resize handler finish before reading the new buffer.
  window.addEventListener('resize',()=>{if(panel.open)queueMicrotask(refresh);});
  for(const button of [$('titleDisplay'),$('openDisplay')])button.onclick=()=>{
    mode.value=actualMode();
    panel.showModal();
    refresh();
    mode.focus();
    panel.addEventListener('close',()=>button.focus(),{once:true});
  };
  $('displayBack').onclick=()=>panel.close();
  $('displayDefaults').onclick=()=>{
    mode.value=player?'fullscreen':actualMode();
    resolution.value='auto';
    scale.value='1';
    applyMode();
    window.ultimaSetUIScale?.(1);
    view()?.resolution('auto');
    save();
    refresh();
  };
  return {toggle};
}
