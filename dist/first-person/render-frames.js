const interval=1000/60;

// Give each 3D view one pending draw. Leave the browser's animation clock
// available at full speed for other work, including streaming scenery.
export function renderFrames(host=globalThis){
  const native=!!host.window?.nativeFrame;
  let pending=null,due=-Infinity;
  function request(draw){
    if(pending!==null)return;
    function tick(now){
      // DirectX already paces its own animation clock.
      if(!native){
        // Allow for rounded browser timestamps near a 60 Hz refresh.
        if(now+.5<due){
          pending=host.requestAnimationFrame(tick);
          return;
        }
        // Retain the fractional deadline on e.g. 144 Hz displays. Drop
        // missed frames after a stall or a return from a hidden window.
        if(now-due>=interval)due=now;
        due+=interval;
      }
      pending=null;
      draw(now);
    }
    pending=host.requestAnimationFrame(tick);
  }
  function cancel(){
    if(pending!==null)host.cancelAnimationFrame(pending);
    pending=null;
  }
  return {request,cancel};
}
