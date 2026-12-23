// The engine supplies its own equipment sounds. These short, quiet layers
// only play for the confirmed events supplied by the combat HUD.
const rate=24000, tau=2*Math.PI;

function renderContact(ctx,kind,room,alternate,random) {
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
