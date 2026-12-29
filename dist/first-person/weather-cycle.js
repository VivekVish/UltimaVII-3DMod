// Interpolate only the presentation. Weather, weather spells, thunder
// and their schedules always belong to the original game.
function approach(value,target,delta){
  return value+Math.sign(target-value)*Math.min(Math.abs(target-value),delta);
}
// A still view (or the first frame after a load) starts at the weather
// in the snapshot without inventing a transition from a clear sky.
export function weatherSnapshot(state,frame={}){
  const rain=!state.dungeon&&state.weather===2?1:0;
  const overcast=state.weather===1||state.weather===5||state.overcast;
  frame.clouds=state.dungeon?0:rain ? .94 : overcast ? .75 : state.weather===6 ? .4 : 0;
  frame.rain=frame.wetness=rain;
  frame.fog=Number(!state.dungeon&&(!!state.fog||state.weather===4));
  frame.clear=Number(!state.weather&&!state.overcast&&!state.fog);
  frame.inside=Number(!!state.inside);
  frame.flash=frame.azimuth=0;
  return frame;
}
export function weatherCycle(){
  let last=-1,revision,map,dayMinute,below,serial,x,y,lastFlash=-Infinity;
  const frame={};
  const target={};
  return function sample(state,t,reducedMotion=false){
    const dungeon=!!state.dungeon;
    const {rain,clouds}=weatherSnapshot(state,target);
    const minute=(state.day||0)*1440+state.hour*60+state.minute;
    // Loading, leaving a dungeon or waiting for hours shouldn't bring a
    // previous storm with us. Crossing an ordinary threshold should.
    const reset=last<0||t<last||revision!==state.revision||below!==dungeon||
      state.map!==map||Math.abs(minute-dayMinute)>10;
    const dt=Math.max(0,t-last);
    if(reset){
      Object.assign(frame,target);
      lastFlash=-Infinity;
    }else{
      frame.rain=approach(frame.rain,rain,dt/(rain?2.4:1.6));
      frame.clouds=approach(frame.clouds,clouds,dt/(clouds>frame.clouds?2.1:6.2));
      frame.wetness=approach(frame.wetness,rain,dt/(rain?5.6:48));
      frame.fog=approach(frame.fog,target.fog,dt/1.8);
      frame.clear=approach(frame.clear,target.clear,dt/1.8);
      // The engine changes rooms on a tile boundary while the eye is
      // still walking across it. A teleport cuts straight to the new room.
      frame.inside=Math.max(Math.abs(x-state.x),Math.abs(y-state.y))>4
        ?target.inside:approach(frame.inside,target.inside,dt/.36);
      // Never carry ordinary rain particles into a different spell.
      if(state.weather===1||state.weather===3)frame.rain=0;
      if(state.lightning&&state.lightning!==serial&&t-lastFlash>1.6&&!reducedMotion&&!dungeon){
        lastFlash=t;
        frame.azimuth=state.lightning*2.399963+(state.day||0)*.38;
      }
    }
    if(reducedMotion)lastFlash=-Infinity;
    // A single soft pulse, with an afterglow in the cloud bank. Multiple
    // engine ticks in one frame must never stack or trigger a strobe.
    const age=t-lastFlash;
    frame.flash=age<.68?Math.exp(-age*7.7):0;
    dayMinute=minute;
    x=state.x;y=state.y;
    map=state.map;
    revision=state.revision;
    serial=state.lightning;
    below=dungeon;
    last=t;
    return frame;
  };
}
