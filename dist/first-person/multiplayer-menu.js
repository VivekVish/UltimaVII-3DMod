// The launcher owns the connections and microphone. Only explicit Host,
// Join and voice actions can start them. Keep invitations out of preferences.
function invitation(){
  const alphabet='abcdefghijkmnpqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>alphabet[n&31]).join('');
}

export function multiplayerMenu({send,playing,available,onOpen,onClose}){
  const $=id=>document.getElementById(id);
  const dialog=$('multiplayer'),form=dialog.querySelector('form');
  const field=suffix=>$('multiplayer'+suffix);
  const setup=field('Setup'),host=field('Host'),join=field('Join'),voice=field('Voice');
  const name=field('Name'),address=field('Address'),protect=field('Protected');
  const password=field('Password'),key=field('Key'),hint=field('Hint'),feedback=field('Feedback');
  const connect=field('Connect'),leave=field('Leave'),back=field('Back'),status=field('Status');
  const guestControls='Stay near the host. WASD to move, Shift to run, mouse to look, E for doors, click to attack, Esc for multiplayer.';
  const tags=Array.from({length:4},()=>{
    const tag=document.createElement('span');
    tag.hidden=true;
    field('Names').append(tag);
    return tag;
  });
  function labels(view,state){
    if(!room)return;
    for(let slot=0;slot<tags.length;slot++){
      const tag=tags[slot];
      const actor=slot!==room.slot&&state.objects.find(o=>slot?o.guest===slot:o.host);
      const point=actor&&view.actorPosition(actor,state);
      if(!point){
        if(!tag.hidden){tag.hidden=true;window.invalidateOverlay?.();}
        continue;
      }
      const x=point.x.toFixed(1)+'%',y=point.y.toFixed(1)+'%';
      if(tag.hidden||tag.style.left!==x||tag.style.top!==y){
        tag.hidden=false;
        tag.style.left=x;
        tag.style.top=y;
        window.invalidateOverlay?.();
      }
    }
  }
  let guest=false,connecting=false,leaving=false,room;
  function message(text=''){
    feedback.textContent=text;
    feedback.hidden=!text;
  }
  function update(){
    const busy=connecting||leaving;
    for(const control of setup.querySelectorAll('input,button'))control.disabled=busy;
    voice.disabled=connect.disabled=busy;
    back.disabled=leave.disabled=leaving;
    setup.hidden=connect.hidden=!!room;
    field('Room').hidden=leave.hidden=status.hidden=!room;
    field('Count').textContent=room?room.players.length+' / 4 players':'Up to 4 players';
    back.textContent=room?'Return':'Cancel';
    back.classList.toggle('gold',!!room);
    if(room){
      const mine=room.players.find(p=>p.slot===room.slot);
      guest=room.slot!==0;
      voice.checked=!!mine?.voice;
      const label=guest?'Guest':'Host';
      status.textContent=label+' · '+room.players.length+'/4 · F7 '+(voice.checked?'Voice on':'Voice off');
      leave.textContent=guest?'Leave game':'Stop hosting';
      field('Roster').replaceChildren(...room.players.map(player=>{
        tags[player.slot].textContent=(player.slot?'P'+(player.slot+1):'Host')+' · '+player.name;
        const row=document.createElement('li'),state=document.createElement('span');
        const who=document.createElement('strong');
        who.textContent=player.name+(player.slot===room.slot?' (you)':'');
        state.textContent=(player.slot?'':'Host · ')+(player.voice?'Voice on':'Voice off');
        row.append(who,state);
        return row;
      }));
      field('Network').textContent=(guest?'Host IP':'LAN IP')+'  '+(room.address||'Unavailable');
      field('Invite').hidden=guest;
      field('Invite').textContent=guest?'':protect.checked?'Password  '+password.value:'Open game · No password';
      hint.textContent=guest?guestControls:
        'Share your LAN IP with local players. For internet play, share your public IPv4 address and forward TCP port 25937 if needed.';
    }else{
      if(playing())guest=false;
      host.parentElement.hidden=playing();
      host.setAttribute('aria-pressed',String(!guest));
      join.setAttribute('aria-pressed',String(guest));
      address.parentElement.hidden=key.parentElement.hidden=!guest;
      protect.parentElement.hidden=guest;
      password.parentElement.hidden=guest||!protect.checked;
      connect.textContent=guest?'Join game':'Start hosting';
      hint.textContent=guest?'Only the host saves progress. '+guestControls:
        (protect.checked?'Share the password privately. ':'Anyone with your IP can join. ')+
        'Host your current adventure for up to three guests. Find your LAN IP under Esc → Multiplayer. Internet games use TCP port 25937.';
    }
    window.invalidateOverlay?.();
  }
  function choose(joining){
    if(name.value===(guest?'Guest':'Avatar'))name.value=joining?'Guest':'Avatar';
    guest=joining;
    message();
    update();
  }
  function open(){
    if(!available||dialog.open)return;
    if(!room&&!connecting){
      protect.checked=true;
      password.value=invitation();
      choose(false);
    }else update();
    dialog.showModal();
    // The controls menu already paused the game. Keep a dialog open
    // throughout the handover so its close listener won't resume early.
    if($('help').open)$('help').close();
    onOpen?.();
    if(room)back.focus();
    else name.select();
  }
  function stop(){
    if(leaving)return;
    leaving=true;
    message(room?'Disconnecting…':'Cancelling…');
    update();
    send({type:'leave'});
  }
  function dismiss(){
    if(connecting)stop();
    else if(!leaving)dialog.close();
  }
  host.onclick=()=>choose(false);
  join.onclick=()=>choose(true);
  protect.onchange=update;
  voice.onchange=()=>{
    if(room){
      message();
      send({type:'voice',enabled:voice.checked});
    }
  };
  leave.onclick=stop;
  back.onclick=dismiss;
  dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
  dialog.addEventListener('close',()=>{
    key.value='';
    if(!room)password.value='';
    onClose?.();
  });
  form.onsubmit=event=>{
    event.preventDefault();
    if(room||connecting||leaving||!available)return;
    const invalid=(input,reason)=>{message(reason);input.select();};
    if(!/^[\x20-\x7e]{1,24}$/.test(name.value.trim()))
      return invalid(name,'Enter a name with up to 24 English letters, numbers, spaces or punctuation marks.');
    const ip=address.value.trim(),parts=ip.split('.');
    if(guest&&(parts.length!==4||parts.some(p=>!/^(0|[1-9]\d{0,2})$/.test(p)||Number(p)>255)))
      return invalid(address,'Enter the host’s IPv4 address, such as 192.168.1.25.');
    if(!guest&&protect.checked&&!password.value.trim())
      return invalid(password,'Enter a password or clear Require a password to host an open game.');
    connecting=true;
    message(guest?'Connecting to the host…':'Starting your game…');
    update();
    back.focus();
    const command={name:name.value.trim(),voice:voice.checked};
    send(guest?{...command,type:'join',address:ip,password:key.value}:
      {...command,type:'host',password:protect.checked?password.value:''});
  };
  function receive(event){
    if(event.type==='room'){
      if(leaving)return false;
      const first=!room;
      room=event;
      if(connecting)message();
      connecting=false;
      update();
      if(first&&dialog.open)dialog.close();
    }else if(event.type==='warning'){
      message(event.message);
      if(room)status.textContent=(guest?'Guest':'Host')+' · '+room.players.length+'/4 · Check voice';
    }else if(event.type==='closed'){
      const ended=!!room;
      room=null;
      connecting=leaving=false;
      if(ended){
        for(const tag of tags)tag.hidden=true;
        password.value=key.value=field('Invite').textContent=field('Network').textContent='';
        field('Roster').replaceChildren();
      }
      update();
      if(event.message){
        open();
        message(event.message);
      }else if(dialog.open)dialog.close();
    }
    return true;
  }
  if(available){
    const ready=()=>{
      $('titleMultiplayer').hidden=$('start').disabled;
      $('openMultiplayer').hidden=!playing()&&$('start').disabled;
    };
    new MutationObserver(ready).observe($('start'),{attributes:true,attributeFilter:['disabled']});
    ready();
    $('titleMultiplayer').onclick=$('openMultiplayer').onclick=open;
  }
  return {open,receive,labels,toggleVoice(){if(room&&!leaving)voice.click();},get active(){return dialog.open;}};
}
