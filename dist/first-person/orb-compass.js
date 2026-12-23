import {orbStops} from './orb.js';

// North stays at the top. The needle points at the actual tile selected by
// the ground ray, including when the player aims with the mouse.
function rose(){
  const ring=Array.from({length:8},(_,i)=>
    '<g transform="rotate('+i*45+')">'+
      '<path d="M0 -30L-9 -39 0 -89 9 -39Z" fill="#493221" stroke="#d6ad66"/>'+
      '<path d="M0 -32L-8 -39 0 -87Z" fill="url(#moonGold)"/>'+
      '<path d="M0 -109V-94 M-10 -106L-9 -100 M10 -106L9 -100 M-20 -105L-19 -101 M20 -105L19 -101" stroke="#e8b878"/>'+
      '<path d="M0 -126L5 -119 0 -113 -5 -119Z" fill="#efcb84"/>'+
      '<path d="M-8 -61Q-16 -64 -25 -57Q-16 -57 -8 -61" fill="#d8a250"/>'+
      '<path d="M0 -45Q-18 -65 0 -93Q18 -65 0 -45" transform="rotate(22.5)" stroke="#b68b4f" fill="none" stroke-width=".8"/>'+
    '</g>').join('');
  return '<svg aria-hidden="true" viewBox="-132 -132 264 264">'+
    '<defs><linearGradient id="moonGold" x2=".8" y2="1"><stop stop-color="#a26828"/><stop offset=".42" stop-color="#fff0b7"/><stop offset=".68" stop-color="#dba766"/><stop offset="1" stop-color="#915225"/></linearGradient>'+
    '<radialGradient id="moonJewel" cx=".34" cy=".27" r=".72"><stop stop-color="#ffcdae"/><stop offset=".13" stop-color="#f67449"/><stop offset=".42" stop-color="#aa2233"/><stop offset=".8" stop-color="#400919"/><stop offset="1" stop-color="#8b3232"/></radialGradient></defs>'+
    '<circle r="112" fill="#09161bee" stroke="#a5753c" stroke-width="2"/>'+
    '<g stroke="url(#moonGold)" fill="none"><circle r="115"/><circle r="99"/><circle r="94"/><circle r="73"/><circle r="69"/><circle r="52" stroke-dasharray="1 3"/></g>'+
    ring+'<g class="orb-needle"><path d="M-9 -40L0 -116 9 -40 0 -30Z" fill="#f87542" stroke="#fff4be" stroke-width="2"/><path d="M-7 -41L0 -103V-32Z" fill="#ffdf7e"/><path d="M0 -130L8 -119 0 -108 -8 -119Z" fill="#fff3be"/></g>'+
    '<circle r="31" fill="#190811" stroke="url(#moonGold)" stroke-width="4"/>'+
    '<circle r="26" fill="url(#moonJewel)" stroke="#f2c785"/>'+
    '<g fill="none" stroke="url(#moonGold)" stroke-width="2"><ellipse rx="27" ry="10" transform="rotate(30)"/><ellipse rx="27" ry="10" transform="rotate(-30)"/></g>'+
    '<circle cy="-2" r="4" fill="#ffeaa1"/></svg>';
}

export function createOrbCompass(panel,pick,cycle){
  panel.innerHTML='<div class="orb-rose">'+rose()+'</div><small>Wheel or 1–8 to aim</small>';
  const needle=panel.querySelector('.orb-needle');
  const options=orbStops(false).map(({bearing,angle},i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.style.setProperty('--dx',Math.sin(angle)*36+'%');
    button.style.setProperty('--dy',-Math.cos(angle)*40+'%');
    button.innerHTML='<span><b>'+(i+1)+'</b> '+bearing+'</span><strong></strong>';
    button.onclick=()=>pick(i);
    panel.append(button);
    return button;
  });
  panel.addEventListener('wheel',cycle,{passive:false});
  let previous;
  return (active,heard,aim,route)=>{
    if(!active){
      if(!panel.hidden)panel.hidden=true;
      return;
    }
    panel.hidden=false;
    const signature=[heard,aim?.bearing,route?.bearing].join('/');
    if(previous===signature)return;
    previous=signature;
    needle.style.display=aim?'':'none';
    orbStops(heard).forEach(({name,bearing},i)=>{
      const button=options[i],selected=aim?.bearing===bearing;
      button.querySelector('strong').textContent=name;
      button.setAttribute('aria-pressed',String(selected));
      button.classList.toggle('suggested',route?.bearing===bearing);
      if(selected)needle.setAttribute('transform','rotate('+i*45+')');
    });
  };
}
