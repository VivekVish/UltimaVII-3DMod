// Typing only checks the local catalog. A player must explicitly choose to
// download a recording, start local generation, or remove a voice.
export function spokenNameUI(dialog){
  const input=dialog.querySelector('#avatarName'),panel=dialog.querySelector('.spoken-name');
  const status=panel.querySelector('#voiceStatus'),action=panel.querySelector('#voiceAction');
  const back=panel.querySelector('#voiceBack');
  const name=()=>input.value.trim().replace(/\s+/g,' ');
  const fallback='Characters will say “Avatar”.';
  let revision=0,timer;

  function reset(){
    revision++;
    clearTimeout(timer);
    panel.hidden=true;
  }
  function refresh(){
    reset();
    const value=name(),version=revision;
    if(!dialog.open||!/[a-z0-9]/i.test(value)||!input.validity.valid||
       typeof window.ultimaSpokenName!=='function')return;
    const current=()=>dialog.open&&version===revision&&name()===value;

    function show(message,label,click,confirm=false){
      panel.hidden=false;
      status.textContent=message;
      action.textContent=label||'';
      action.hidden=!click;
      action.onclick=click?()=>{if(current())click();}:null;
      back.hidden=!confirm;
      back.onclick=confirm?refresh:null;
      if(confirm)back.focus();
    }
    if(value.toLowerCase()==='avatar'){
      show('Voice packs cover 750 names. Type yours to check.');
      return;
    }
    function confirmGenerate(){
      show('Your name stays on this PC. First setup downloads several GB and needs 20 GB free. NVIDIA GPUs speed this up. CPU generation can take hours. Keep the game open.',
        'Start generation',()=>request('generate'),true);
    }
    function confirmRemoval(){
      show('Remove the dialogue for “'+value+'” from this PC? Saves will keep your name.',
        'Remove files',()=>request('remove'),true);
    }
    let latest=0;
    async function request(command='status'){
      if(!current())return;
      const ticket=++latest;
      clearTimeout(timer);
      if(command!=='status')show(command==='download'?'Starting download…':
        command==='generate'?'Starting…':command==='cancel'?'Stopping…':'Removing…');
      try{
        const result=await window.ultimaSpokenName(command,value);
        if(!current()||ticket!==latest)return;
        const {state,message,done=0,total,size}=result;
        if(state==='busy'){
          show(message+' '+fallback);
          timer=setTimeout(()=>request(),2000);
        }else if(state==='running'){
          const downloading=size>0||result.operation==='download';
          const progress=!total?'':downloading?' · '+Math.floor(100*done/total)+'%':' · '+done+' of '+total;
          show((message||(downloading?'Downloading voice':'Generating dialogue'))+progress+'. You can begin now.',
            downloading?'Stop download':'Stop generation',()=>request('cancel'));
          timer=setTimeout(()=>request(),2000);
        }else if(state==='ready'){
          show('Characters will say “'+value+'”.','Remove voice',confirmRemoval);
        }else if(state==='download'){
          const label=message?'Retry download':'Download voice pack';
          show(message?message+' '+fallback:'Without the pack, characters will say “Avatar”.',
            label+' · '+(size/1e6).toFixed(1)+' MB',()=>request('download'));
        }else if(state==='missing'){
          show(fallback,'Generate voice',confirmGenerate);
        }else if(state==='error'&&command!=='remove'&&command!=='cancel'){
          show((message||'Generation failed.')+' '+fallback,'Try again',confirmGenerate);
        }else{
          show((message||'Voice unavailable.')+' '+fallback,'Check again',refresh);
        }
      }catch{
        if(current()&&ticket===latest)show('Could not check local dialogue.','Check again',refresh);
      }
    }
    return request();
  }
  input.addEventListener('input',refresh);
  dialog.addEventListener('close',()=>{if(!dialog.open)reset();});
  return refresh;
}
