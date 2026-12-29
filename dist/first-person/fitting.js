import * as T from 'three';
import {createAvatarPreview} from './avatar.js';
import {loadPortrait} from './atelier.js';
import {setupPortraitPicker,setPortraitStatus} from './portrait-picker.js';
import {supportsWear} from './avatar-outfit.js';
import {companionHands} from './people-gear.js';
import {quiverAmmo} from './people-quiver.js';
import {makeHuman} from './people-humans.js';
import {outfitFor} from './people-wardrobe.js';
import {renderPortrait} from './inventory-art.js';

// Build a private view of the engine's real slots. Only top-level possessions
// can be worn. Trying something on never sends an inventory action or runs
// a readied script, including when moving an item out of the wearer's hand.
export function wearing(pack,trial){
  const slots=Array(18).fill(null);
  for(const item of pack.items){
    if(item.slot>=0&&item.slot<17&&(!trial||item.id!==trial.id))slots[item.slot]=item;
  }
  if(trial){
    for(const slot of trial.swapSlots)slots[slot]=null;
    slots[trial.swapSlots[0]]=trial;
  }
  const outfit=slots.map(i=>i?.shape??0);
  return {id:pack.id,npc:pack.npc,shape:pack.shape,female:pack.female,frame:0,party:true,hp:pack.health,
    portrait:pack.portrait,
    outfit,outfitFrames:slots.map(i=>i?.frame??0),headgear:outfit[0],...companionHands({outfit},true)};
}

export function canTry(pack,item){
  if(!item?.swapSlots?.length||!item.equippable||item.keyId||item.shape===641)return false;
  const spot=item.wearSlot??item.swapSlots[0];
  if(spot===11)return quiverAmmo(item.shape);
  if(spot===5&&pack.id&&['lady','woman'].includes(outfitFor(pack)))return false;
  if(spot===3||spot===8){
    const hands=companionHands({outfit:{[spot]:item.shape}},true);
    return !!(hands.weapon||hands.shield||hands.offhand);
  }
  return supportsWear(item.shape,spot,item.frame);
}

// Match Actor::get_armor_points. A spare in a hand already contributes
// to that total. Moving it to the head should never count it twice.
const armourSpots=new Set([0,2,3,4,5,6,7,8,9,10,14,15,16]);
export function previewArmour(pack,trial){
  if(!trial)return pack.armour;
  let value=pack.armour;
  for(const old of pack.items){
    if(armourSpots.has(old.slot)&&(old.id===trial.id||trial.swapSlots.includes(old.slot)))
      value-=old.armour||0;
  }
  return value+(armourSpots.has(trial.swapSlots[0])?trial.armour||0:0);
}

const initialAngle=-.28;

// Let the eyes settle between small shifts of attention. Only the brief
// shifts and blinks need fresh frames, even on a high refresh rate screen.
const beats=[[1.1,.17,false],[2.45,.24,true],[4.26,.18,false],[6.68,.23,true]];
export function portraitIdle(seconds){
  const period=7.72,cycle=Math.floor(seconds/period),phase=seconds-cycle*period;
  let time=cycle*beats.length;
  for(const [start,duration,blink] of beats){
    if(phase<start)return {time,blink:0,wait:start-phase};
    const u=(phase-start)/duration;
    if(u<1){
      const ease=T.MathUtils.smoothstep;
      // The upper lid drops quickly and reopens more slowly.
      return {time:time+ease(u,0,1),blink:blink?ease(u,0,.32)*(1-ease(u,.43,1)):0,wait:0};
    }
    time++;
  }
  return {time,blink:0,wait:period-phase+beats[0][0]};
}

// Only wake the relevant viewer during a blink or a change of gaze.
// Restart with open eyes when the portrait comes back into view.
function portraitClock(redraw){
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let wake,start;
  function stop(){
    clearTimeout(wake);
    reduced?.removeEventListener('change',redraw);
    start=undefined;
  }
  function sample(now,visible){
    clearTimeout(wake);
    if(!visible){
      stop();
      return portraitIdle(0);
    }
    reduced?.addEventListener('change',redraw);
    if(reduced?.matches){
      start=undefined;
      return portraitIdle(0);
    }
    start??=now;
    const idle=portraitIdle((now-start)/1000);
    if(idle.wait)wake=setTimeout(redraw,idle.wait*1000);
    else redraw();
    return idle;
  }
  return {sample,stop};
}

function studio(){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,15);
  scene.add(new T.HemisphereLight(0xe9f4ff,0xffd5b1,1.24));
  const key=new T.DirectionalLight(0xffead1,2.4);
  key.position.set(-3.8,6.2,4.7);
  key.target.position.y=1;
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-1.45,right:1.45,top:1.35,bottom:-1.35,near:4,far:12});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias=.002;
  key.shadow.bias=-.00022;
  scene.add(key,key.target);
  const edge=new T.DirectionalLight(0xafdcff,3.4),fill=new T.DirectionalLight(0xffdaab,.72);
  edge.position.set(2,3,-4);
  fill.position.set(3,1,4);
  const floor=new T.Mesh(new T.PlaneGeometry(6,6),new T.ShadowMaterial({opacity:.43}));
  // Feather the studio shadow at the edge of the pool of light.
  floor.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 footPlane;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n footPlane=position.xy;');
    shader.fragmentShader='varying vec2 footPlane;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',
      'gl_FragColor.a*=1.-smoothstep(.29,.7,length(footPlane));\n #include <tonemapping_fragment>');
  };
  floor.rotation.x=-Math.PI/2;
  floor.receiveShadow=true;
  scene.add(edge,fill,floor);
  let model,actor;
  function release(){
    if(!model)return;
    scene.remove(model);
    model.userData.dispose();
    model=actor=null;
  }
  function fit(o,refresh){
    const changed=!actor||actor.id!==o.id||actor.shape!==o.shape||actor.npc!==o.npc||
      actor.female!==o.female||actor.portrait!==o.portrait;
    if(changed){
      release();
      model=o.id?makeHuman(outfitFor(o),o.npc,0,o):createAvatarPreview(o);
      if(!model)return false;
      scene.add(model);
      const fitted=model;
      if(refresh)model.userData.castReady?.then(ok=>{if(ok&&model===fitted)refresh();});
    }
    if(o.id)model.userData.animate(1.3,false,0,0,false,{actor:o,preview:true});
    else if(!changed)model.userData.fitPreview(o);
    actor=o;
    return true;
  }
  function draw(canvas,angle,zoom,focus,portrait=false,idle){
    const face=model.userData.rig?.portrait?.userData;
    if(idle&&face?.hero){
      const {time,blink}=idle;
      face.pose(time,{blink,breath:Math.sin(time*1.71),pace:0,smile:0,gaze:0},false,{actor,preview:true});
    }
    // A slight downward view keeps the soles in contact with their shadows.
    const aspect=canvas.width/canvas.height;
    const eyes=model.userData.eyeHeight||1.82;
    const horned=actor.headgear===638;
    const height=eyes+(horned ? .39 : .224);
    const half=(portrait ? Math.max(horned ? .34 : .271,.174/aspect) : Math.max(height*.54,.655/aspect))/zoom;
    const y=portrait ? eyes+(horned ? .012 : -.061)/zoom : height*(.5+(focus-.5)*(1-1/zoom));
    model.rotation.y=angle;
    Object.assign(camera,{top:half,bottom:-half,right:half*aspect,left:-half*aspect});
    camera.position.set(0,y+(portrait ? .064 : .56),6);
    camera.lookAt(0,y,0);
    camera.updateProjectionMatrix();
    renderPortrait(scene,camera,canvas);
  }
  return {fit,draw,dispose(){
    release();
    floor.geometry.dispose();
    floor.material.dispose();
    key.shadow.dispose();
  }};
}

function sizePortrait(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return false;
  const ratio=Math.min(2,1080/h,1024/w);
  if(canvas.width!==Math.round(w*ratio))canvas.width=Math.round(w*ratio);
  if(canvas.height!==Math.round(h*ratio))canvas.height=Math.round(h*ratio);
  return true;
}

function rotatePortrait(canvas,turn){
  let pointer;
  canvas.onpointerdown=e=>{
    if(e.button||pointer)return;
    canvas.setPointerCapture(e.pointerId);
    pointer=e;
  };
  canvas.onpointermove=e=>{
    if(e.pointerId!==pointer?.pointerId||!canvas.clientWidth)return;
    turn((e.clientX-pointer.clientX)*5.5/canvas.clientWidth);
    pointer=e;
  };
  canvas.onlostpointercapture=()=>{pointer=null;};
}

// Before a new game starts there is no actor to query. The installed
// starting outfit is identical for the two appearances. Never read or
// change equipment belonging to the player's previous adventure here.
export function startingAvatar(female,portrait='classic'){
  const outfit=[0,801,0,594,0,574,587,0,0,569,0,0,0,0,0,0,0,0];
  return {id:0,npc:0,frame:0,female,portrait,party:true,outfit,outfitFrames:outfit.map(()=>0),
    ...companionHands({outfit},true)};
}

export function characterPreview(dialog){
  const canvas=dialog.querySelector('canvas'),form=dialog.querySelector('form');
  const picker=setupPortraitPicker(dialog);
  const portraitZoom=2.55;
  let render,appearance,frame=0,angle=initialAngle,zoom=portraitZoom,request=0,loading=false;
  const resize=new ResizeObserver(redraw);
  const clock=portraitClock(redraw);
  function redraw(){
    if(dialog.open&&!frame&&!loading&&!canvas.parentElement.hidden)frame=requestAnimationFrame(paint);
  }
  async function choose(){
    const ticket=++request,id=picker.value;
    loading=id!=='classic';
    setPortraitStatus(dialog,loading?'Loading portrait…':'');
    if(loading){
      const loaded=await loadPortrait(id,form.elements.appearance.value==='female');
      if(ticket!==request||!dialog.open)return;
      loading=false;
      if(!loaded)picker.value='classic';
      setPortraitStatus(dialog,loaded?'':'Portrait unavailable. Showing the default.',!loaded);
    }
    redraw();
  }
  function paint(now){
    frame=0;
    if(loading||!dialog.open||!sizePortrait(canvas))return clock.stop();
    try{
      render??=studio();
      const choice=form.elements.appearance.value;
      const key=choice+'/'+picker.value;
      if(key!==appearance){
        if(!render.fit(startingAvatar(choice==='female',picker.value)))throw Error('Character model unavailable');
        appearance=key;
      }
      const idle=clock.sample(now,zoom===portraitZoom&&choice!=='female'&&Math.cos(angle)>-.22);
      render.draw(canvas,angle,zoom,.975,false,idle);
    }catch(error){
      console.warn('Character preview unavailable',error);
      canvas.parentElement.hidden=true;
      dispose();
    }
  }
  function dispose(){
    request++;
    loading=false;
    setPortraitStatus(dialog);
    resize.disconnect();
    clock.stop();
    cancelAnimationFrame(frame);
    frame=0;
    render?.dispose();
    render=appearance=undefined;
  }
  function turn(radians){angle+=radians;redraw();}
  function setZoom(value){
    zoom=value;
    canvas.classList.toggle('full-figure',zoom===1);
    redraw();
  }
  function reset(){angle=initialAngle;setZoom(portraitZoom);}
  function toggle(){setZoom(zoom===1?portraitZoom:1);}
  rotatePortrait(canvas,turn);
  canvas.ondblclick=toggle;
  canvas.onkeydown=e=>{
    if(e.code==='ArrowLeft'||e.code==='ArrowRight')turn(e.code==='ArrowLeft'?-.18:.18);
    else if(e.code==='Home')reset();
    else if(e.code==='Space'||e.code==='Enter'){if(!e.repeat)toggle();}
    else return;
    e.preventDefault();
  };
  form.addEventListener('change',e=>{if(e.target.name==='appearance'||e.target===picker)choose();});
  dialog.addEventListener('close',()=>{if(!dialog.open)dispose();});
  return ()=>{
    picker.selectedIndex=0;
    resize.observe(canvas);
    choose();
    reset();
  };
}

// One fitted model is shared by the equipment panel and its expanded view.
// The gear view stays still while the game is paused. Only the expanded
// portrait animates, independently of the body and the game clock.
export function fitting(parent,gear,button,busy){
  const stage=document.createElement('div');
  stage.className='fit-stage';
  stage.innerHTML=`
    <canvas tabindex="0" aria-label="Rotate character" title="Drag or use arrow keys to rotate · Double-click to reset"></canvas>
    <div class="fit-tools">
      <button type="button" aria-label="Turn left">‹</button>
      <button type="button" class="fit-try" title="Preview without equipping · T" hidden>Try on</button>
      <span>Drag to rotate</span>
      <button type="button" aria-label="Turn right">›</button>
    </div>`;
  const canvas=stage.querySelector('canvas');
  const [left,tryOn,right]=stage.querySelectorAll('button');
  const modal=document.createElement('dialog');
  modal.className='fit-full';
  modal.setAttribute('aria-labelledby','fit-title');
  modal.innerHTML=`
    <div class="fit-heading"><h3 id="fit-title"></h3>
      <button type="button" class="fit-portrait" aria-pressed="false" title="Show head and shoulders">Portrait</button>
      <button type="button" class="inv-close"><kbd>Esc</kbd> Back</button>
    </div>
    <div class="fit-body"></div>
    <div class="fit-caption">
      <div aria-live="polite"></div>
      <div class="fit-zoom">
        <button type="button" aria-label="Zoom out">−</button>
        <button type="button" aria-label="Reset outfit view" title="Reset view (Home)">100%</button>
        <button type="button" aria-label="Zoom in">+</button>
      </div>
    </div>`;
  parent.append(modal);
  const [less,home,more]=modal.querySelectorAll('.fit-zoom button');
  const portrait=modal.querySelector('.fit-portrait');
  const caption=modal.querySelector('[aria-live]');
  const rating=parent.querySelector('.fit-rating');
  const status=parent.querySelector('.fit-message');
  let pack,row,trial,render,frame=0,signature='',lastView='',angle=initialAngle,zoom=1;
  let failed=false;
  const clock=portraitClock(redraw);
  const resize=new ResizeObserver(redraw);
  resize.observe(canvas);
  function redraw(){
    if(!frame)frame=requestAnimationFrame(paint);
  }
  function paint(now){
    frame=0;
    if(!pack||!sizePortrait(canvas))return clock.stop();
    try{
      render??=studio();
      const actor=wearing(pack,trial);
      const key=[actor.id,actor.npc,actor.shape,actor.female,actor.portrait,...actor.outfit,...actor.outfitFrames].join('/');
      if(signature!==key){
        if(!render.fit(actor,()=>{lastView=null;redraw();}))throw Error('Character model unavailable');
        signature=key;
      }
      const slot=row?.item.wearSlot??row?.item.swapSlots?.[0]??row?.item.slot;
      const focus=slot===0?1:slot===6?.07:slot===5?.29:slot===1||slot===9?.78:.6;
      const close=portrait.getAttribute('aria-pressed')==='true';
      const idle=clock.sample(now,close&&modal.open&&!actor.id&&!actor.female&&Math.cos(angle)>-.22);
      const view=[key,canvas.width,canvas.height,angle,zoom,zoom===1?0:focus,close,idle.time].join('/');
      if(lastView===view)return;
      render.draw(canvas,angle,zoom,focus,close,idle);
      lastView=view;
    }catch(error){
      // A missing GLB or unavailable WebGL context must leave the pack usable.
      console.warn('Outfit preview unavailable',error);
      collapse();
      failed=true;
      button.hidden=true;
      status.hidden=true;
      parent.classList.remove('with-fitting');
      stage.remove();
      dispose();
    }
  }
  function show(){
    const value=previewArmour(pack,trial);
    rating.textContent='Armour '+pack.armour+(value===pack.armour?'':' → '+value);
    rating.classList.toggle('trying',!!trial);
    tryOn.setAttribute('aria-pressed',!!trial);
    tryOn.textContent=trial?'Show equipped':'Try on';
    stage.classList.toggle('trying',!!trial);
    status.hidden=!trial;
    status.textContent=trial?'Previewing '+row.name+' · Your equipment is unchanged':'';
    caption.textContent=(trial?'Preview · '+row.name:'Equipped')+' · '+rating.textContent;
    redraw();
  }
  function select(owner,chosen){
    if(failed||!owner.shape||owner.id&&!outfitFor(owner)){
      button.hidden=true;
      status.hidden=true;
      parent.classList.remove('with-fitting');
      stage.remove();
      pack=null;
      return;
    }
    button.hidden=false;
    if(pack?.id!==owner.id)angle=initialAngle;
    pack=owner;
    row=chosen;
    trial=null;
    tryOn.hidden=!canTry(owner,row?.item);
    modal.querySelector('h3').textContent=pack.name;
    canvas.setAttribute('aria-label','Rotate '+pack.name);
    parent.classList.add('with-fitting');
    if(!stage.isConnected)gear.append(stage);
    show();
  }
  function expand(){
    if(!pack||modal.open||!parent.open||busy())return;
    modal.querySelector('.fit-body').append(stage);
    modal.showModal();
    canvas.focus({preventScroll:true});
    redraw();
  }
  function collapse(){
    if(!modal.open)return;
    modal.close();
    gear.append(stage);
    portrait.setAttribute('aria-pressed','false');
    zoom=1;
    home.textContent='100%';
    if(!canvas.clientWidth&&trial){trial=null;show();}
    redraw();
  }
  function turn(radians){angle+=radians;redraw();}
  function scale(factor){
    const close=portrait.getAttribute('aria-pressed')==='true';
    zoom=Math.min(close?1.8:2.7,Math.max(1,zoom*factor));
    home.textContent=Math.round(zoom*100)+'%';
    redraw();
  }
  left.onclick=()=>turn(-Math.PI/4);
  right.onclick=()=>turn(Math.PI/4);
  less.onclick=()=>scale(1/1.25);
  more.onclick=()=>scale(1.25);
  portrait.onclick=()=>{
    portrait.setAttribute('aria-pressed',String(portrait.getAttribute('aria-pressed')!=='true'));
    scale(0);
    canvas.focus({preventScroll:true});
  };
  home.onclick=canvas.ondblclick=()=>{
    portrait.setAttribute('aria-pressed','false');
    angle=initialAngle;
    scale(0);
  };
  tryOn.onclick=()=>{
    if(tryOn.hidden||busy())return;
    if(!modal.open&&!canvas.clientWidth)expand();
    trial=trial?null:row.item;
    show();
  };
  button.onclick=expand;
  modal.querySelector('.inv-close').onclick=collapse;
  modal.oncancel=e=>{e.preventDefault();collapse();};
  modal.onclick=e=>e.stopPropagation();
  rotatePortrait(canvas,turn);
  canvas.onwheel=e=>{
    if(!modal.open)return;
    e.preventDefault();
    scale(Math.exp(T.MathUtils.clamp(-e.deltaY*(e.deltaMode?.09:.0016),-.32,.32)));
  };
  function key(e){
    if(!pack||e.target.matches('input, select'))return false;
    const code=e.code,open=modal.open;
    const handle=code==='KeyV'||code==='KeyT'&&!tryOn.hidden||open||
      e.target===canvas&&['ArrowLeft','ArrowRight','Home','Enter','Space'].includes(code);
    if(!handle)return false;
    e.stopImmediatePropagation();
    if(code==='Tab'||e.target!==canvas&&['Enter','Space'].includes(code))return true;
    e.preventDefault();
    if(code==='ArrowLeft')turn(-.18);
    else if(code==='ArrowRight')turn(.18);
    else if(code==='Home')home.click();
    else if(code==='Minus'||code==='NumpadSubtract')less.click();
    else if(code==='Equal'||code==='NumpadAdd')more.click();
    else if(!e.repeat){
      if(code==='KeyV'||code==='Enter')open?collapse():expand();
      else if(code==='KeyT'||code==='Space')tryOn.click();
      else if(code==='Escape'||code==='KeyI')collapse();
    }
    return true;
  }
  function dispose(){
    resize.disconnect();
    clock.stop();
    cancelAnimationFrame(frame);
    if(modal.open)modal.close();
    render?.dispose();
    pack=render=null;
  }
  return {select,key,dispose};
}
