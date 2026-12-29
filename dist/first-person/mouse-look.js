// A desktop browser can lock the pointer for unlimited turns. Embedded
// browsers may refuse the request, or never report a result. Keep ordinary
// pointer movement working until an actual lock takes over.
export function mouseLook(canvas,{enabled,turn,click,release,escape,dragStart,desktop}) {
  const doc=canvas.ownerDocument;
  // Browser players can keep drag-only controls by never enabling mouse look.
  let armed=false,aiming=false,locked=false,drag=null,last=null,moved=false;
  // Windows checks the foreground window itself. WebView2 can still report
  // a blurred document after a modal closes inside the focused player.
  const focused=()=>!doc.hidden&&(desktop||doc.hasFocus());
  let serial=0,session=0;
  function capture(on){
    if(!desktop||on===!!session)return;
    session=on?++serial:0;
    canvas.classList.toggle('relative-look',on);
    desktop.postMessage('look:'+session);
  }
  desktop?.addEventListener('message',({data})=>{
    if(!session||data?.look!==session||!aiming||!enabled()||doc.hidden)return;
    // Screen DPI affects desktop deltas. Menu magnification must not change look speed.
    const scale=doc.defaultView.ultimaDisplayRatio||doc.defaultView.devicePixelRatio||1;
    turn(data.dx/scale,data.dy/scale);
  });
  function suspend() {
    aiming=locked=false;
    last=drag=null;
    capture(false);
    if(doc.pointerLockElement===canvas)doc.exitPointerLock();
  }
  function stop() {
    armed=false;
    suspend();
  }
  function request() {
    if(desktop||!aiming||doc.pointerLockElement===canvas)return;
    try {
      // Some implementations return void and signal errors via the document.
      canvas.requestPointerLock?.()?.catch(()=>{});
    } catch { /* Continue with viewport coordinates. */ }
  }
  function start(event) {
    armed=true;
    if(desktop&&(!enabled()||!focused()))return;
    aiming=true;
    last=event?{x:event.clientX,y:event.clientY}:null;
    if(desktop)capture(true);
    else request();
  }
  function update(inWorld) {
    if(!inWorld||!enabled()||!focused()){
      if(aiming)suspend();
    }else if(armed&&!aiming&&!locked&&!doc.pointerLockElement&&!drag)start();
  }
  doc.addEventListener('pointerlockchange',()=>{
    if(desktop)return;
    const wasLocked=locked;
    locked=doc.pointerLockElement===canvas;
    if(locked){
      last=drag=null;
      if(!aiming)suspend(); // Permission arrived while a panel was open.
    }else if(wasLocked&&aiming){
      // Our own unlocks clear locked before exitPointerLock. Only a
      // focused, external unlock should act like an Escape keypress.
      suspend();
      if(focused()&&enabled())escape();
      else release();
    }
  });
  doc.addEventListener('mousemove',event=>{
    if(!desktop&&aiming&&doc.pointerLockElement===canvas&&enabled())
      turn(event.movementX,event.movementY);
  },true);
  // A locked mouse can send mousedown without pointerdown. A drag from
  // the preceding conversation must not swallow the next world click.
  canvas.addEventListener('mousedown',()=>{moved=false;});
  canvas.addEventListener('pointerdown',event=>{
    moved=false;
    if(session||!enabled()||!event.isPrimary||doc.pointerLockElement===canvas||
       (event.button!==0&&event.button!==2))return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,button:event.button};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    // Recentering the desktop cursor also generates ordinary pointer events.
    if(session||!enabled()||!event.isPrimary||doc.pointerLockElement===canvas)return;
    const x=event.clientX,y=event.clientY;
    if(drag&&event.pointerId===drag.id) {
      const dx=x-drag.x,dy=y-drag.y;
      if(!moved&&Math.hypot(dx,dy)<3)return;
      // A deliberate look drag can start like an attack. With mouse
      // look already on, keep aiming during a held attack instead.
      if(!moved&&!aiming)dragStart?.(drag.button);
      moved=true;
      drag.x=x;drag.y=y;
      turn(dx,dy);
    } else if(aiming&&last)turn(x-last.x,y-last.y);
    last={x,y};
  });
  canvas.addEventListener('pointerleave',()=>{last=null;});
  function endDrag(event) {
    if(event.pointerId!==drag?.id)return;
    drag=null;
  }
  canvas.addEventListener('pointerup',endDrag);
  canvas.addEventListener('lostpointercapture',endDrag);
  canvas.addEventListener('pointercancel',endDrag);
  canvas.addEventListener('click',event=>{
    if(!enabled()||moved)return;
    request(); // Retry on a user gesture if automatic capture was denied.
    click(event);
  });
  return {start,stop,suspend,update,request,get active(){return aiming;}};
}
