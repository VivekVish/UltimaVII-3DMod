import {adventureProgress} from './save-store.js';

// The launcher owns the connections and microphone. Only explicit Host,
// Join and voice actions can start them. Keep invitations out of preferences.
function invitation(){
  const alphabet='abcdefghijkmnpqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>alphabet[n&31]).join('');
}

// Keep the chosen character or save on the host. Stage the world before
// Exult's first read, exactly as the solo title buttons do. Validation can
// reject a request without queuing it, in which case we must not start.
export async function startHostedAdventure(choice,engine,saves,start){
  if(choice.kind==='continue'||(choice.kind==='new'&&!choice.character&&!engine.resume)){
    start();
    return;
  }
  const {save,character}=choice;
  const result=choice.kind==='load'?saves.request(save.slot,true,'',save):saves.restart(character.portrait);
  if(saves.busy){
    if(character){
      engine.fpName=character.name;
      engine.fpFemale=character.female;
    }
    start();
  }
  await result;
}

export function multiplayerMenu({send,playing,available,adventures,onOpen,onClose,onRegroup,onTravel,hasVehicles}){
  const $=id=>document.getElementById(id);
  const dialog=$('multiplayer'),form=dialog.querySelector('form');
  const field=suffix=>$('multiplayer'+suffix);
  const setup=field('Setup'),host=field('Host'),join=field('Join'),voice=field('Voice');
  const options=field('Adventure'),fresh=field('New'),resume=field('Continue'),load=field('Load');
  const name=field('Name'),address=field('Address'),protect=field('Protected');
  const relay=field('Relay'),regroup=field('Regroup'),travel=field('Travel');
  const password=field('Password'),key=field('Key'),hint=field('Hint'),feedback=field('Feedback');
  const connect=field('Connect'),leave=field('Leave'),back=field('Back'),status=field('Status');
  const guestControls='WASD to move, E to talk or use, R to take, I for inventory. Click an enemy to attack. B for spells, M or J for maps, N for journal, K to share companions or sleep together. F6 for crew, O for moongates. Only the host can save.'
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
  let guest=false,connecting=false,leaving=false,room,choice,startError,progress;
  function select(next){
    choice=next;
    message();
    update();
  }
  fresh.onclick=()=>adventures.newCharacter(character=>select({kind:'new',character}));
  resume.onclick=()=>select({kind:'continue'});
  load.onclick=()=>adventures.pickSave(save=>select({kind:'load',save}));
  function showChoice(button,kind,detail){
    const selected=choice.kind===kind;
    button.setAttribute('aria-pressed',String(selected));
    const note=button.querySelector('small');
    note.textContent=detail||'';
    note.hidden=!note.textContent;
  }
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
    options.hidden=!!room||guest||playing()||!adventures||!choice;
    if(!options.hidden){
      resume.disabled=busy||!adventures.canContinue();
      load.disabled=busy||!adventures.canLoad();
      showChoice(fresh,'new',choice.kind==='new'?(choice.character?.name??'Avatar'):'');
      showChoice(resume,'continue',progress);
      const save=choice.save,where=adventureProgress(save);
      const automaticName=where&&save.name===save.location+' · Day '+(save.day+1);
      showChoice(load,'load',automaticName?where:[where,save?.name].filter(Boolean).join(' · '));
    }
    field('Room').hidden=leave.hidden=status.hidden=!room;
    field('Count').textContent=room?room.players.length+' / 4 players':'Up to 4 players';
    back.textContent=room?(playing()?'Return':'Enter game'):'Cancel';
    back.classList.toggle('gold',!!room);
    regroup.hidden=!room?.slot;
    travel.hidden=!room||!playing()||!onTravel||room.players.length<2&&!hasVehicles?.();
    travel.disabled=leaving;
    regroup.disabled=leaving;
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
      field('Network').textContent=(room.relay?'Game code':guest?'Host IP':'LAN IP')+'  '+(room.address||'Unavailable');
      field('Invite').hidden=guest;
      field('Invite').textContent=guest?'':protect.checked?'Password  '+password.value:'Open game · No password';
      hint.textContent=guest?guestControls:room.relay?
        'Share the code'+(protect.checked?' and password':'')+' privately. Guests can join while you play. Find this invitation again under Esc → Multiplayer.':
        'Share your LAN IP with players on your network. For internet play without port forwarding, host with a game code.';
    }else{
      if(playing())guest=false;
      host.parentElement.hidden=playing();
      host.setAttribute('aria-pressed',String(!guest));
      join.setAttribute('aria-pressed',String(guest));
      address.parentElement.hidden=key.parentElement.hidden=!guest;
      relay.parentElement.hidden=protect.parentElement.hidden=guest;
      password.parentElement.hidden=guest||!protect.checked;
      connect.textContent=guest?'Join game':'Start hosting';
      hint.textContent=guest?'Enter the host’s game code or a direct IPv4 address. Only the host saves progress.':
        (relay.checked?'Get a code through the Magic Wormhole relay. No port forwarding needed.':
          'Direct IP mode uses TCP port 25937. Players on your network can use your LAN address.')+
        (protect.checked?' Share your password privately.':' Anyone with the '+(relay.checked?'code':'address')+' can join.');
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
      relay.checked=true;
      password.value=invitation();
      choice=playing()?null:{kind:adventures?.canContinue()?'continue':'new'};
      progress=choice?.kind==='continue'?adventures.continueProgress():'';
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
  relay.onchange=protect.onchange=update;
  travel.onclick=()=>{
    if(travel.hidden||leaving)return;
    dialog.addEventListener('close',()=>onTravel(),{once:true});
    dialog.close();
  };
  regroup.onclick=()=>{
    if(!room?.slot||leaving)return;
    dialog.close();
    onRegroup?.();
  };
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
    onClose?.(room?.slot===0&&!playing()?choice:null);
  });
  form.onsubmit=event=>{
    event.preventDefault();
    if(room||connecting||leaving||!available)return;
    const invalid=(input,reason)=>{message(reason);input.select();};
    if(!/^[\x20-\x7e]{1,24}$/.test(name.value.trim()))
      return invalid(name,'Enter a name with up to 24 English letters, numbers, spaces or punctuation marks.');
    const input=address.value.trim(),parts=input.split('.');
    const code=input.replace(/[- ]/g,'').toUpperCase();
    const online=guest?parts.length===1:relay.checked;
    if(guest&&online&&!/^[A-HJKMNP-Z2-9]{8}$/.test(code))
      return invalid(address,'Enter an eight-character game code or a direct IPv4 address.');
    if(guest&&!online&&(parts.length!==4||parts.some(p=>!/^(0|[1-9]\d{0,2})$/.test(p)||Number(p)>255)))
      return invalid(address,'Enter the host’s IPv4 address, such as 192.168.1.25.');
    if(!guest&&protect.checked&&!password.value.trim())
      return invalid(password,'Enter a password or clear Require a password to host an open game.');
    connecting=true;
    message(guest?'Connecting to the host…':online?'Getting your game code…':'Starting your game…');
    update();
    back.focus();
    const command={name:name.value.trim(),voice:voice.checked,relay:online};
    send(guest?{...command,type:'join',address:online?code.slice(0,4)+'-'+code.slice(4):input,password:key.value}:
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
      if(first&&dialog.open){
        if(room.relay&&!guest)back.focus();
        else dialog.close();
      }
    }else if(event.type==='relayStatus'){
      message(event.message);
      window.invalidateOverlay?.();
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
      const reason=startError||event.message;
      startError=null;
      if(reason){
        open();
        message(reason);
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
  return {open,receive,labels,
    failStart(reason){startError=reason;stop();},
    toggleVoice(){if(room&&!leaving)voice.click();},get active(){return dialog.open;}};
}
