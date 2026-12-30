import {setImmediate as yieldFrame,setTimeout as sleep} from 'node:timers/promises';

const frameMs=1000/60;

// Start the first frame immediately. Keep fractional deadlines across timer
// jitter and include rendering and VSync in the time spent on each frame.
export function createFramePacer(player,now=()=>performance.now()){
  let deadline=now();
  return async function nextFrame(){
    deadline+=frameMs;
    const remaining=deadline-now();
    if(remaining<=0){
      // Still give engine timers and worker messages a turn on slow frames.
      await yieldFrame();
      deadline=now();
      return;
    }
    await (player.waitFrame(Math.ceil(remaining*1000))??sleep(Math.ceil(remaining)));
    // A delayed wake after a pause shouldn't cause a burst of catch-up frames.
    const wake=now();
    if(wake-deadline>=frameMs)deadline=wake;
  };
}
