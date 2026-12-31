import {idle,stand,walk,run,march,old} from './people-mocap-data.js';

// The idle clips stop after the elbows. Moving clips add both ankles
// and hip height. Interpolate across the loop seam without allocating.
const standing=12,moving=19;
function add(out,clip,phase,weight,channels=moving){
  if(!weight)return;
  const n=clip.length/channels;
  const f=(phase-Math.floor(phase))*n,i=Math.floor(f);
  const a=i*channels,b=(i+1)%n*channels;
  const next=(f-i)*weight*.001,prev=weight*.001-next;
  for(let j=0;j<channels;j++)out[j]+=clip[a+j]*prev+clip[b+j]*next;
}

export function humanCapture(seed,style){
  const out=new Float32Array(moving);
  const pose={arms:[{},{}],legs:[{},{}]};
  const older=style.age>=.9||style.face==='elder';
  const character=style.watch?march:older?old:null;
  // Temper the high marching elbows and deep stoop for everyday travel.
  const accent=style.watch?.32:older?.37:0;
  const rest=style.watch||seed%2===0?stand:idle;
  let previous,weight=0;
  function sample(g){
    out.fill(0);
    const w=g.weight;
    if(w<1){
      const tick=previous*10+seed*47;
      add(out,rest,tick/(rest.length/standing),1-w,standing);
    }
    if(w>0){
      // The game can cover a tile diagonally or speed up during travel.
      // Blend by speed, but always play to the feet instead of a clock.
      const sprint=g.run/w;
      const walking=w*(1-sprint*sprint);
      add(out,walk,g.phase,walking*(1-accent));
      if(character)add(out,character,g.phase,walking*accent);
      add(out,run,g.phase,w-walking);
    }
    pose.pitch=out[0];
    pose.turn=out[1];
    pose.roll=out[2];
    pose.shift=out[3];
    pose.dip=out[18];
    for(let i=0;i<2;i++){
      const arm=pose.arms[i],a=4+i*4,leg=pose.legs[i],b=standing+i*3;
      arm.swing=out[a];
      arm.spread=out[a+1];
      arm.bend=out[a+2];
      arm.cross=out[a+3];
      leg.z=out[b];
      leg.lift=out[b+1];
      leg.roll=out[b+2];
    }
    return pose;
  }
  // Fade the corrections in and out over 1/8 s. Drawing a weapon while
  // sprinting must not straighten both elbows on the first combat frame.
  return (time,enabled,cut=false)=>{
    const dt=time-previous;
    previous=time;
    const goal=enabled?1:0;
    if(cut||!(dt>=0))weight=goal;
    else weight+=Math.max(-8*dt,Math.min(8*dt,goal-weight));
    pose.mix=weight*weight*(3-2*weight);
    return weight?sample:null;
  };
}
