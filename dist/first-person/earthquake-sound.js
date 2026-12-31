const rate=16000,tau=2*Math.PI;
const {exp,min,max,tanh}=Math;

// A damped resonator excited by a continuous pressure wave or a short impact.
function mode(hz,damping){
  const f=tau*hz/rate;
  let low=0,band=0;
  return pressure=>{
    band+=f*(pressure-low-damping*band);
    low+=f*band;
    return low;
  };
}

function render(ctx,seconds,random){
  const n=max(2,Math.round(rate*seconds));
  const buffer=ctx.createBuffer(2,n,rate);
  const left=buffer.getChannelData(0),right=buffer.getChannelData(1);
  const earth=mode(51,.71),stone=mode(109,.86),wall=mode(188,.56);
  const white=()=>random()*2-1;
  // Ground motion stays centred. The higher band scatters off surrounding
  // surfaces, giving width without cancellation on a single speaker.
  const rumble=mode(269,.78),air=mode(620,.85);
  const scatter=mode(313,.9),sand=mode(795,.82);
  // Leave room for an aftershock in longer sequences. In Trinsic this
  // lands just as Iolo finishes approaching the Avatar.
  const after=seconds>=3?2.47:Infinity;
  const afterSample=Math.round(after*rate);
  let shock=0,swell=0;
  for(let i=0;i<n;i++){
    const pressure=white();
    if(!i||i===afterSample)shock=1.32;
    else if(random()*rate<2.8)shock=max(shock,.32+.26*random());
    shock*=.99974;
    swell+=.0012*(shock-swell);
    const body=earth(pressure)+.45*stone(pressure)+.21*wall(pressure);
    const force=.44+swell;
    left[i]=force*(body+.14*rumble(white())+.054*air(white()));
    right[i]=force*(body+.14*scatter(white())+.04*sand(white()));
  }
  // A few larger jolts dislodge clusters of grit. Smaller fragments ring
  // higher and settle faster. Vary the position and timing of each fall.
  function fall(t){
    const pan=white()*.62;
    const size=.53+random()*.47;
    let at=t;
    const fragments=3+Math.floor(random()*14);
    for(let j=0;j<fragments;j++){
      const rock=j===0;
      const hz=rock?106+76*random():366+random()*1530;
      const ring=mode(hz,rock?.22:.11),grit=mode(hz*1.61,.51);
      const decay=exp(-(rock?14:40+random()*90)/rate);
      const start=Math.round(at*rate);
      let level=size*(rock?.37:.005+.013*random());
      for(let i=start;i<n&&level>.0001;i++){
        const pressure=white();
        const sample=level*min(1,(i-start)/22)*(ring(pressure)+.44*grit(pressure));
        left[i]+=sample*(1-pan);
        right[i]+=sample*(1+pan);
        level*=decay;
      }
      at+=.005+random()**2*.12;
    }
  }
  fall(min(.085,.16*seconds));
  if(after<seconds)fall(after+.06);
  for(let t=.53+random()*.55;t<seconds*.83;t+=.62+random()*.7)
    if(Math.abs(t-after)>.4)fall(t);
  // Short events include heavy footsteps. Keep them quieter.
  const gain=.17+.46*min(1,seconds/1.25);
  // Read the dry samples backwards for diffuse returns from either
  // side without feedback. Let the tail recede before speech resumes.
  for(let i=n-1;i>=0;i--){
    const envelope=min(1,i/min(.11*rate,n*.16))*min(1,(n-1-i)/(n*.67));
    if(i>=438)left[i]+=.21*right[i-438];
    if(i>=511)right[i]+=.24*left[i-511];
    if(i>=1056)left[i]-=.13*left[i-1056];
    if(i>=954)right[i]-=.14*right[i-954];
    left[i]=gain*tanh(3*envelope*left[i]);
    right[i]=gain*tanh(3*envelope*right[i]);
  }
  return buffer;
}

// The page volume control is applied at the destination by boot.js.
export function earthquakeSound(ctx,random=Math.random){
  let active;
  return (seconds,clip)=>{
    if(active){
      active.gain.gain.setTargetAtTime(0,ctx.currentTime,.008);
      active.source.stop(ctx.currentTime+.045);
      active=null;
    }
    if(!(seconds>0)||!Number.isFinite(seconds))return;
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=clip??render(ctx,min(12,seconds),random);
    source.connect(gain).connect(ctx.destination);
    active={source,gain};
    source.onended=()=>{if(active?.source===source)active=null;};
    source.start();
    return source.buffer.duration;
  };
}
