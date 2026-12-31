// The engine supplies its own equipment sounds. These short, quiet layers
// only play for the confirmed events supplied by the combat HUD.
const rate=24000, tau=2*Math.PI;

function weaponContact(kind,alternate,random) {
  const rush=kind==='rush', heavy=kind==='heavy', parry=kind==='parry';
  const shield=kind==='shield', guard=kind==='block'||shield;
  const duration=parry?.43:heavy?.34:.26;
  const dry=new Float32Array(Math.round(rate*duration));
  const pitch=(alternate?.96:1.03)*(heavy?78:guard?155:120);
  const settle=alternate?.032:.025;
  let low=0,mid=0,high=0;
  for(let i=0;i<dry.length;i++){
    const t=i/rate,n=2*random()-1;
    low+=.052*(n-low);
    mid+=.24*(n-mid);
    high+=.7*(n-high);
    const tail=Math.min(1,(dry.length-i-1)/(.024*rate));
    if(rush){
      // The band of air brightens and falls away as the fist passes.
      const x=(t-.095)/.048;
      dry[i]=tail*Math.min(1,50*t)*Math.exp(-x*x)*(.15*low+.085*(mid-low)+.018*(high-mid));
      continue;
    }
    const body=Math.sin(tau*(pitch*t+.61*(1-Math.exp(-99*t))));
    const knock=(heavy?.054:parry?.02:.041)*body*Math.exp(-(heavy?20:33)*t);
    const attack=Math.min(1,t*790)*Math.exp(-92*t);
    const snap=(mid-low)*.12+(high-mid)*(guard||parry?.104:.053);
    const pulse=Math.min(1,350*t)*Math.exp(-(heavy?17:29)*t);
    // A second, less distinct contact gives the heavier hit its weight.
    const dt=t-settle;
    const follow=heavy&&dt>0?Math.min(1,240*dt)*Math.exp(-29*dt)*(.17*low+.083*mid):0;
    // A scrape as the two surfaces separate, broken by brief contacts.
    const slide=guard||parry?Math.min(1,t*110)*Math.exp(-(parry?12:20)*t)*
      (.7+.3*Math.sin(tau*t*(67-100*t)))*((mid-low)*.074+(high-mid)*(parry?.042:.02)):0;
    let ring=0;
    if(shield){
      ring=(.029*Math.sin(tau*351*t)+.019*Math.sin(tau*586*t))*Math.exp(-23*t);
    }else if(parry){
      // Unevenly spaced partials leave a longer bright tail only when
      // the player has earned a counter. A held guard ends in a dull clap.
      ring=(.017*Math.sin(tau*831*t)+.009*Math.sin(tau*849*t))*Math.exp(-9*t)+
        (.016*Math.sin(tau*1308*t)+.011*Math.sin(tau*2130*t)+.008*Math.sin(tau*3663*t))*Math.exp(-14*t);
    }
    dry[i]=tail*(Math.min(1,590*t)*(knock+ring)+.22*low*pulse+snap*attack+follow+slide);
  }
  return dry;
}

// On the two-second replay clock, the discharge stops just before the
// body settles. The fire is still shedding sparks as it reaches the floor.
function elementalContact(electric,random) {
  const {min,exp,sin,tanh}=Math;
  const dry=new Float32Array(rate*(electric?.88:1.07));
  let bass=0,low=0,mid=0,hiss=0,air=0,crackle=0;
  // Match the three spasms in the victim rig (1.5 animation seconds per second).
  const pulses=[0,.09,.32,.56].map(t=>Math.round(rate*t/1.5));
  let pulse=0,burst=0,decay=0,charge=0;
  for(let i=0;i<dry.length;i++){
    const t=i/rate,n=2*random()-1;
    bass+=.019*(n-bass);
    low+=.071*(n-low);
    mid+=.32*(n-mid);
    hiss+=.78*(n-hiss);
    air+=.0009*(n-air);
    // Brief high-frequency pops over slowly changing air pressure.
    crackle*=electric?.979:.993;
    if(random()*rate<(electric?76:39))crackle=.015+.088*random()**2;
    const fizz=(hiss-mid)*crackle;
    const fade=min(1,(dry.length-i-1)/(.13*rate));
    let value;
    if(electric){
      // A hard initial snap with progressively shorter return strokes.
      if(i===pulses[pulse]){
        burst=1-.15*pulse++;
        decay=exp(-(41+random()*28)/rate);
      }
      // Irregular gaps between shorting arcs produce a raspy buzz.
      charge+=Math.max(60,264+random()*196+air*3200+burst*442)/rate;
      charge%=1;
      const arc=burst*(.20*(mid-low)+.14*(hiss-mid));
      const buzz=(1-charge)**5*(.087*(mid-low)+.045*(hiss-mid)+.026)-.026/6;
      burst*=decay;
      const thunder=.27*low*exp(-22*t)+.28*bass*exp(-8*t);
      value=thunder+(arc+fizz+buzz)*exp(-1.8*t);
    }else{
      const boom=(.088*sin(tau*(58*t+.83*(1-exp(-74*t))))+.66*bass+.12*mid)*exp(-17*t);
      const flame=(.31*bass+.035*low)*(.75+19*air);
      value=boom+(flame+fizz)*exp(-1.46*t);
    }
    dry[i]=fade*min(1,t*(electric?3300:620))*.225*tanh(4.5*value);
  }
  return dry;
}

function renderContact(ctx,kind,room,alternate,random) {
  const dry=kind==='ignite'||kind==='shock'?elementalContact(kind==='shock',random):
    weaponContact(kind,alternate,random);
  if(!room){
    const sample=ctx.createBuffer(1,dry.length,rate);
    sample.getChannelData(0).set(dry);
    return sample;
  }
  // Bake a pair of softened early reflections per ear. Keep the original
  // transient centered and place the closest return farther away in caves.
  const stereo=ctx.createBuffer(2,dry.length+rate*.08,rate);
  for(let c=0;c<2;c++){
    const out=stereo.getChannelData(c);
    out.set(dry);
    const a=Math.round(rate*(room===2?.031+.01*c:.013+.006*c));
    const b=Math.round(rate*(room===2?.074-.013*c:.038-.009*c));
    let wall=0;
    for(let i=0;i<dry.length;i++){
      wall+=.34*(dry[i]-wall);
      out[i+a]+=wall*(room===2?.21:.14);
      out[i+b]+=wall*(room===2?.12:.07);
    }
  }
  return stereo;
}

export function combatAudio(ctx,random=Math.random) {
  const samples=new Map(), alternates=new Set();
  return (key,heavy,shield,room)=>{
    const kind=key==='hit'&&heavy?'heavy':key==='block'&&shield?'shield':key;
    const alternate=alternates.has(kind);
    if(alternate)alternates.delete(kind);else alternates.add(kind);
    const sample=kind+room+Number(alternate);
    if(!samples.has(sample))samples.set(sample,renderContact(ctx,kind,room,alternate,random));
    const source=ctx.createBufferSource();
    source.buffer=samples.get(sample);
    source.playbackRate.value=(.967+random()*.066)*(key==='rush'&&heavy?.82:1);
    // boot.js applies the user's volume once on the destination bus.
    source.connect(ctx.destination);
    source.start();
  };
}
