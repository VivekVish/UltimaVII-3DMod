import {beeMouth,inBeeCave} from './bee-cave.js';

const rate=24000,tau=Math.PI*2;

// Short passing wingbeats. Slightly detune the two wings and let the
// pitch wander through the pass instead of looping a fixed oscillator.
function wings(ctx,random){
  const buffer=ctx.createBuffer(1,rate*.84,rate),samples=buffer.getChannelData(0);
  const base=106+random()*21;
  let phase=0,flutter=0,previous=0;
  for(let i=0;i<samples.length;i++){
    const t=i/rate,u=i/(samples.length-1);
    flutter+=.002*(random()-.5-flutter);
    phase+=tau/rate*(base+4*Math.sin(21*t)+7*Math.sin(4*t)+110*flutter);
    const other=phase+Math.sin(27*t)+12*t;
    const envelope=Math.sin(Math.PI*u)**2*(.74+.17*Math.sin(44*t)+.09*Math.sin(63*t));
    const air=random()-.5;
    const edge=.12*(air-previous)*(.55+.45*Math.sin(2*phase));
    previous=air;
    samples[i]=envelope*(.43*Math.sin(phase)+.19*Math.sin(other)+
      .15*Math.sin(phase*2)+.08*Math.sin(phase*3)+.045*Math.sin(other*4)+edge);
  }
  return buffer;
}

export function hiveSound(ctx,once,random=Math.random){
  const samples=[];
  let next=0;
  return (state,yaw=0)=>{
    const now=ctx.currentTime;
    if(now<next||state.wizardEye||state.vision||state.ship||state.map||state.locked)return;
    if(!inBeeCave(state)&&Math.hypot(state.x-beeMouth.x,state.y-beeMouth.y)>12)return;
    next=now+.18;
    let nearest,range=13;
    for(const o of state.objects||[]){
      if(!o.actor||o.shape!==494||o.hp<=0||o.hidden||o.invisible||o.asleep)continue;
      const d=Math.hypot(o.x-state.x,o.y-state.y,(o.z-state.z)*.5);
      if(d<range){nearest=o;range=d;}
    }
    if(!nearest)return;
    const side=(nearest.x-state.x)*Math.cos(yaw)+(nearest.y-state.y)*Math.sin(yaw);
    const near=1-range/13,index=Math.floor(random()*3);
    const pan=.73*side/Math.max(range,1);
    once(samples[index]??=wings(ctx,random),.075*near**1.25,.93+.12*random(),pan);
    next=now+.4+.76*(1-near)+random()*.21;
  };
}
