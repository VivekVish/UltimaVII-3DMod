// Black Gate's positional effects 30 and 31 already provide a high
// scrape and the closing impact. Fill the quieter release and catch
// without another slam. All times here are relative to the moving leaf.
const rate=24000,swing=.48,tau=2*Math.PI
const {sin,exp,max,min,abs}=Math
const clamp=(n,lo,hi)=>max(lo,min(n,hi))

function render(ctx,iron,opening,random){
  const buffer=ctx.createBuffer(1,Math.round((swing+(opening?0:.14))*rate),rate)
  const data=buffer.getChannelData(0)
  const tuning=.96+.08*random()
  // A short pressure impulse excites the irregular modes of a board
  // or grille. The pawl has a lighter, shorter ring than the leaf.
  function tap(at,level,metal){
    const start=Math.round(at*rate)
    const modes=metal?[[621,.6,64],[921,.42,46],[1543,.36,77],[2380,.21,96]]:
      iron?[[167,.56,23],[337,.44,37],[551,.29,29],[868,.19,40]]:
        [[114,.81,33],[207,.53,49],[389,.32,59],[576,.19,73]]
    for(const [hz,strength,decay] of modes){
      const w=tau*hz*tuning/rate,d=exp(-decay/rate)
      let amplitude=level*strength
      for(let i=start;i<data.length&&amplitude>.00002;i++){
        data[i]+=amplitude*min(1,(i-start)/29)*sin((i-start)*w)
        amplitude*=d
      }
    }
    // A tiny burst of surface noise softens the pitched attack.
    let grit=0
    for(let i=0;i<480;i++){
      grit+=(metal?.55:.19)*(2*random()-1-grit)
      data[start+i]+=grit*level*min(1,i/12)*exp(-i/93)
    }
  }
  if(opening){
    tap(.005,.021,true)
    tap(.037,iron?.052:.041,false)
    tap(.047,.012,true)
  }else{
    tap(swing-.021,.015,true)
    tap(swing,.022,false)
    tap(swing+.008,.008,true)
  }

  // Friction rises with angular speed. Irregular short breaks in the
  // hinge carry more low-mid energy than the original bright sweep.
  let low=0,body=0,edge=0,grip=0,resonance=0,band=0
  const arc=opening?.45:.26
  for(let i=0;i<arc*rate;i++){
    const t=i/rate,velocity=sin(Math.PI*t/arc)
    const noise=2*random()-1
    low+=.026*(noise-low)
    body+=(iron?.142:.095)*(noise-body)
    edge+=.34*(noise-edge)
    grip*=.982
    if(random()*rate<32+velocity*44)grip=.25+.75*random()
    // Damped resonance of the hinge pin under changing load.
    const f=tau*tuning*((iron?273:142)+velocity*75+grip*17)/rate
    band+=f*(noise-resonance-.24*band)
    resonance+=f*band
    const grain=(body-low)+(edge-body)*(iron?.37:.09)
    data[i]+=velocity*(.024+.063*grip)*(grain+.32*resonance)
  }
  // Keep the supplement well below the native transient, with an
  // exact zero at both ends even if the metal tail is still ringing.
  let peak=.078
  for(const value of data)peak=max(peak,abs(value))
  for(let i=0;i<data.length;i++)
    data[i]*=.078/peak*min(1,(data.length-1-i)/480)
  return buffer
}

// Slow rollers have a rough continuous sound and a soft, low stop.
// Keep the moving wall distinct from the click of a normal door.
function rollers(ctx,random){
  const buffer=ctx.createBuffer(1,Math.round((swing+.16)*rate),rate)
  const data=buffer.getChannelData(0)
  let dust=0,body=0,rumble=0,peak=.08
  for(let i=0;i<data.length;i++){
    const t=i/rate,u=t-swing
    dust+=.22*(random()*2-1-dust)
    body+=.055*(dust-body)
    rumble+=.012*(body-rumble)
    const load=u<0?sin(Math.PI*t/swing)*(.7+.15*sin(t*84)+.15*sin(t*187)):0
    const stop=u>0?exp(-32*u)*(sin(502*u)+.48*sin(860*u)):0
    data[i]=load*(body-rumble+.075*dust)+.139*stop
    peak=max(peak,abs(data[i]))
  }
  for(let i=0;i<data.length;i++)data[i]*=.086/peak*min(1,(data.length-1-i)/480)
  return buffer
}

// Called by ambience.js for a confirmed motion, after its focus, audio
// context and volume checks. boot.js applies master volume at destination.
export function doorSound(ctx,random=Math.random){
  const cache=new Map(),alternates=new Set()
  let last=-Infinity,active
  return ({opening,material='wood',distance=1,pan=0,duration=swing,mechanism})=>{
    // The heavy shutter can be heard from its switch across the hall.
    if(mechanism==='shutter')distance*=.38
    if(!Number.isFinite(distance)||distance<0||distance>=10||!(duration>0))return
    const now=ctx.currentTime
    // The two leaves of an Abbey door turn on the same native tick.
    if(now-last<.085)return
    last=now
    const iron=material==='iron',key=mechanism==='pivot'?8:Number(iron)*2+Number(!!opening)
    const second=alternates.has(key)
    if(second)alternates.delete(key)
    else alternates.add(key)
    const index=second?key+4:key
    if(!cache.has(index))cache.set(index,mechanism==='pivot'?rollers(ctx,random):render(ctx,iron,opening,random))
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    source.buffer=cache.get(index)
    source.playbackRate.value=swing/clamp(duration,.32,.72)
    gain.gain.value=min(1,(10-distance)/3)/(1+.16*max(0,distance-1)**2)
    source.connect(gain)
    if(ctx.createStereoPanner){
      const stereo=ctx.createStereoPanner()
      stereo.pan.value=Number.isFinite(pan)?clamp(pan,-1,1)*.76:0
      gain.connect(stereo).connect(ctx.destination)
    }else gain.connect(ctx.destination)
    // Reversing a leaf before it lands cancels the pending latch. Only
    // this optional layer yields, never the original positional effect.
    if(active){
      active.gain.gain.setTargetAtTime(0,now,.004)
      active.source.stop(now+.022)
    }
    active={source,gain}
    source.onended=()=>{if(active?.source===source)active=null}
    source.start()
  }
}
