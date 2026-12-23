// A desktop browser can lock the pointer for unlimited turns. Embedded
// browsers may refuse the request, or never report a result. Keep ordinary
// pointer movement working until an actual lock takes over.
export function mouseLook(canvas,{enabled,turn,click,release,dragStart}) {
  const doc=canvas.ownerDocument;
  let wanted=false,aiming=false,locked=false,drag=null,last=null,moved=false;
  const focused=()=>!doc.hidden&&doc.hasFocus();
  // A panel or focus change borrows the cursor. Only an explicit release
  // (including the host intercepting Esc) cancels the player's preference.
  function suspend() {
    aiming=false;
    last=drag=null;
    if(doc.pointerLockElement===canvas)doc.exitPointerLock();
  }
  function stop() {
    wanted=false;
    suspend();
  }
  function request() {
    if(!aiming||doc.pointerLockElement===canvas)return;
    try {
      // Some implementations return void and signal errors via the document.
      canvas.requestPointerLock?.()?.catch(()=>{});
    } catch { /* Continue with viewport coordinates. */ }
  }
  function start(event) {
    wanted=aiming=true;
    last=event?{x:event.clientX,y:event.clientY}:null;
    request();
  }
  function update(inWorld) {
    if(!inWorld||!enabled()||!focused()){
      if(aiming)suspend();
    }else if(wanted&&!aiming&&!locked&&!doc.pointerLockElement&&!drag)start();
  }
  doc.addEventListener('pointerlockchange',()=>{
    const wasLocked=locked;
    locked=doc.pointerLockElement===canvas;
    if(locked){
      last=drag=null;
      if(!aiming)suspend(); // Permission arrived while a panel was open.
    }else if(wasLocked&&aiming){
      if(focused()&&enabled())stop();
      else suspend();
      release();
    }
  });
  doc.addEventListener('mousemove',event=>{
    if(aiming&&doc.pointerLockElement===canvas&&enabled())
      turn(event.movementX,event.movementY);
  },true);
  // A locked mouse can send mousedown without pointerdown. A drag from
  // the preceding conversation must not swallow the next world click.
  canvas.addEventListener('mousedown',()=>{moved=false;});
  canvas.addEventListener('pointerdown',event=>{
    moved=false;
    if(!enabled()||!event.isPrimary||doc.pointerLockElement===canvas||
       (event.button!==0&&event.button!==2))return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,button:event.button};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    if(!enabled()||!event.isPrimary||doc.pointerLockElement===canvas)return;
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
