import {insideCube} from './cube.js';

const rate=24000,tau=Math.PI*2;
const {abs,exp,max,min,sin}=Math;

// Each glass mode has its own attack and decay. The alternating order
// lets a player tell which way the span changed even with the camera
// facing away. The catches at the two ends of the movement sound lower.
function bridgeSample(ctx,opening,random){
  const sample=ctx.createBuffer(1,rate,rate),data=sample.getChannelData(0);
  function ring(at,hz,weight,attack,decay){
    // A two-pole resonator avoids a trigonometric call per partial
    // per sample when the first bridge moves during a render frame.
    const start=Math.round(at*rate),omega=tau*hz/rate,d=exp(-decay/rate);
    const a=2*d*Math.cos(omega),b=d*d,end=min(rate,start+Math.ceil(7*rate/decay));
    let prev=0,value=weight*sin(omega)*d;
    for(let i=start+1;i<end;i++){
      data[i]+=value*min(1,(i-start)/(attack*rate));
      const next=a*value-b*prev;
      prev=value;value=next;
    }
  }
  if(opening){
    ring(.012,294,.098,.062,7);
    ring(.044,441,.128,.044,6.5);
    ring(.092,588,.107,.053,6.1);
    ring(.102,592,.078,.052,7.5);
    ring(.132,881,.069,.044,6.9);
    ring(.159,1176,.061,.043,5.4);
    ring(.191,1767,.032,.036,7);
    ring(.205,1774,.018,.031,7.8);
    ring(.232,1182,.041,.039,5.8);
    ring(.254,882,.042,.044,5.2);
  }else{
    ring(.007,1158,.025,.024,10);
    ring(.016,771,.055,.031,10);
    ring(.028,574,.085,.042,9);
    ring(.033,582,.055,.038,11);
    ring(.084,382,.113,.048,8);
    ring(.116,288,.072,.046,8);
    ring(.151,191,.095,.068,8);
  }

  // A brief scrape of stone, a muted stop and a smaller metal latch.
  const seat=opening?.193:.009;
  ring(seat,103,.21,.009,28);
  ring(seat,187,.105,.007,38);
  ring(seat+.014,521,.051,.006,31);
  ring(seat+.014,1163,.034,.006,44);
  let body=0,edge=0;
  for(let i=0;i<rate*.42;i++){
    const t=i/rate,n=2*random()-1;
    body+=.059*(n-body);
    edge+=.26*(n-edge);
    const rush=sin(Math.PI*t/.42)**2*(opening?1-t/.42:.55);
    const contact=max(0,t-seat);
    data[i]+=rush*(.32*body+.04*edge)
      +min(1,contact*155)*exp(-39*contact)*(.29*body+.081*(edge-body));
  }
  // Three increasingly dark wall returns baked into one positional
  // buffer. No permanent delay nodes or background oscillators.
  let wall=0,dc=0,peak=0;
  for(let i=0;i<rate;i++){
    wall+=.32*(data[i]-wall);
    if(i+887<rate)data[i+887]+=.21*wall;
    if(i+1493<rate)data[i+1493]+=.14*wall;
    if(i+2503<rate)data[i+2503]+=.08*wall;
    dc+=.014*(data[i]-dc);
    data[i]=(data[i]-dc)*min(1,i/120,(rate-1-i)/1440);
    peak=max(peak,abs(data[i]));
  }
  for(let i=0;i<rate;i++)data[i]*=(opening?.74:.62)/peak;
  return sample;
}

export function cubeSound(ctx,once,random=Math.random){
  const cache={},heard=new WeakSet();
  const sample=kind=>cache[kind]??=bridgeSample(ctx,kind==='open',random);
  let next=0,queued=false;
  return (event,state,yaw=0)=>{
    if(!event){
      // Spare the first crossing a cold audio render. The event path
      // still works when there is no idle time before a span changes.
      if(!queued&&state&&insideCube(state)){
        queued=true;
        for(const kind of ['open','close'])globalThis.requestIdleCallback?.(()=>sample(kind));
      }
      return;
    }
    if(typeof event!=='object'||heard.has(event))return;
    heard.add(event);
    if(!state||!insideCube(state)||!state.dungeon||state.locked||state.wizardEye||state.vision||state.ship)return;
    const {kind,x,y}=event;
    if(kind!=='open'&&kind!=='close'||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(yaw))return;
    const dx=x-state.x,dy=y-state.y,d=Math.hypot(dx,dy);
    if(d>=42||ctx.currentTime<next)return;
    next=ctx.currentTime+.18;
    const pan=.79*(dx*Math.cos(yaw)+dy*sin(yaw))/max(1,d);
    const amount=(1-d/42)**.8;
    once(sample(kind),.07*amount,.987+.026*random(),pan);
  };
}
