// First draw, transfers and teleports need complete geometry immediately.
export function complete(work) {
  let part;
  do part=work.next(); while(!part.done);
  return part.value;
}

// Share one small budget among all streaming layers. Keep the last complete
// mesh visible, and drop superseded work without uploading partial buffers.
export function sceneryQueue(schedule=requestAnimationFrame,now=()=>performance.now()) {
  const jobs=new Map();
  let pending=false;
  function scheduleFrame(){
    if(!pending&&jobs.size){pending=true;schedule(run);}
  }
  function run(){
    pending=false;
    const end=now()+2.5;
    while(jobs.size){
      const [install,work]=jobs.entries().next().value;
      const part=work.next();
      if(part.done){
        jobs.delete(install);
        install(part.value);
        break; // Keep distinct layers' GPU uploads on separate frames.
      }
      if(now()>=end)break;
    }
    scheduleFrame();
  }
  return {
    build(work,install,immediate){
      if(immediate){
        jobs.delete(install);
        install(complete(work));
      }else{
        jobs.set(install,work);
        scheduleFrame();
      }
    },
    clear(){jobs.clear();}
  };
}
