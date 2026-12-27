import {rise} from './ending-timeline.js'

// Render the soundscape once on the same sample clock as the recordings.
// All the transients, even the falling slivers, recur at the same time on seek.
export function addEndingEffects({samples,sampleRate:rate},timeline,victory){
  const {duration}=timeline
  const {first,hit,hall,story}=timeline.at(0)
  const fx=new Float32Array(samples.length)
  let seed=0x764d92
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
  const index=t=>Math.round(t*rate)

  // A short band of turbulence whose upper edge sweeps past the listener.
  // Normalize the energy so a narrower band still carries a solid low end.
  function gust(start,attack,release,gain,low,high,sweep=0){
    const at=index(start),length=index(attack+release),crest=index(attack)
    const end=Math.min(length,fx.length-at)
    let a=0,b=0
    for(let j=0;j<end;j+=64){
      const phase=j/length
      const upper=Math.min(.92,(high+sweep*phase)*6.28/rate)
      const lower=low*6.28/rate
      const scale=gain*Math.sqrt(6/upper)
      for(let i=j;i<Math.min(end,j+64);i++){
        a+=upper*(random()-.5-a)
        b+=lower*(a-b)
        const env=i<crest?i/crest:1-(i-crest)/(length-crest)
        fx[at+i]+=(a-b)*scale*env*env
      }
    }
  }

  // A tap excites two irregularly spaced modes. Their independent, short
  // decay times distinguish brittle edges from the heavier stone pieces.
  function tap(time,gain,freq,decay){
    const at=index(time)
    for(let k=0;k<2;k++){
      const omega=2*Math.PI*freq*(k?1.34+.69*random():1)/rate
      const r=Math.exp(-1/(rate*decay)),a=2*r*Math.cos(omega)
      let y=0,previous=-gain*Math.sin(omega)
      const end=Math.min(fx.length,at+index(decay*5))
      for(let i=at;i<end;++i){
        const next=a*y-r*r*previous
        previous=y
        y=next
        fx[i]+=y
      }
      gain*=.46
      decay*=.6
    }
  }

  if(victory){
    // Time the three intrusions to the approaching palms in the first reel.
    const frame=f=>6+(first-6)*f/150
    for(const [f,power] of [[30,.056],[87,.073],[107,.094],[151,.045]]){
      const at=frame(f)
      gust(at-.79,.79,1.18,power,35,120,320)
      gust(at-.33,.35,.56,power*.32,210,1320,-910)
      tap(at,power,68+random()*21,.16)
    }
    gust(frame(53),.39,.86,.043,48,460,-335)
    gust(frame(120),.38,.96,.058,40,525,-394)

    // The wand discharges just before the slab gives way.
    gust(hit-1.6,.12,.51,.055,700,5200,-4100)
    gust(hit-1.53,1.53,.16,.058,32,67,620)
    for(let j=0;j<59;j++)gust(hit-1.53+random()*1.5,.001,.024,.041,800,5400)
    gust(hit,.003,.22,.22,250,5350,-4900)
    gust(hit,.03,2.46,.18,26,158,-94)
    tap(hit,.34,53,.31)
    tap(hit+.015,.21,102,.14)

    // Immediate fractures followed by ballistic falls and shortening bounces.
    for(let j=0;j<140;j++){
      const at=hit+.006+random()**3*.31
      tap(at,.017+.045*random(),1350+random()*4800,.012+.065*random())
    }
    for(let j=0;j<110;j++){
      const height=random()*8.36,up=1.1+random()*4+(height-3.85)*.84
      let gap=Math.sqrt(up*up+24*height)/12
      let at=hit+.056+up/12+gap
      const heavy=random()<.32
      const freq=heavy?130+random()*390:1540+random()*3860
      let gain=(heavy ? .112 : .064)*(.42+random()*.58)
      const decay=heavy ? .026 : .018+.045*random()
      for(let bounce=0;bounce<4;++bounce){
        tap(at,gain,freq,decay)
        gust(at,.0006,.029,gain*.51,125,heavy?1060:5700)
        gap*=.39+random()*.14
        at+=gap
        gain*=.51
      }
    }
  }else{
    // Receding steps on stone, then the air folds inward at the crossing.
    for(let i=0;i<18;i++){
      const at=.42+i*.69+.045*random()
      const weight=.74+.28*random()
      gust(at,.012,.19,.047*weight,55,265,-150)
      gust(at+.046,.016,.112,.018*weight,375,2030,-1190)
      tap(at,.032*weight,106+random()*38,.048)
    }
    gust(8,5.6,2.8,.089,27,79,340)
    gust(12.32,1.25,1.53,.033,290,1570,-1150)
    tap(13.62,.14,54,.47)
  }

  // Four faint, differently damped reflections from the distant walls.
  for(const delay of [.058,.107,.179,.263]){
    const step=index(delay),end=Math.min(fx.length,index(victory?hit+7:19))
    let reflection=0
    for(let i=step;i<end;i++){
      reflection+=.34*(fx[i-step]-reflection)
      fx[i]+=.18*reflection
    }
  }

  // Tiny bursts of burning pitch. Leave the epilogue quiet enough to read.
  const quiet=victory?story:14
  for(let t=0;t<duration;t+=.025+random()*.17){
    const level=(.013+.057*random()**4)*(t<quiet?1:.38)
    gust(t,.0004,.003+random()*.017,level,640,4300)
  }

  // Correlated low-pass bands form the wind, the deeper sound of the Gate,
  // and the softer hiss of the torches. Vary their levels at control rate.
  let air=0,low=0,bass=0,dc=0,peak=0
  for(let j=0;j<samples.length;j+=256){
    const t=j/rate
    const fade=rise(0,1.2,t)*(1-rise(duration-3.7,duration,t))
    const hush=1-.58*rise(quiet-1,quiet+3,t)
    const gate= victory ? rise(1,first,t)*(1-rise(hit-.4,hit+2,t)) : rise(1,13,t)*(1-rise(13,16,t))
    const wind=hush*(.87+.23*Math.sin(t*1.61)+.14*Math.sin(t*.54))
    const room=gate*(.84+.17*Math.sin(3.14*t))+.39*wind
    const duck=victory ? 1-.28*rise(hall-.4,hall,t)*(1-rise(story-1,story,t)) : 1
    for(let i=j;i<Math.min(j+256,samples.length);i++){
      const noise=random()-.5
      air+=.32*(noise-air)
      low+=.027*(air-low)
      bass+=.012*(low-bass)
      dc+=.004*(bass-dc)
      const body=(bass-dc)*1.48*room+(low-bass)*.30*wind+(air-low)*.017*hush
      const sound=(fx[i]+body)*duck
      samples[i]+=fade*sound/(1+Math.abs(sound))
      peak=Math.max(peak,Math.abs(samples[i]))
    }
  }
  if(peak>.98)for(let i=0;i<samples.length;i++)samples[i]*=.98/peak
}
