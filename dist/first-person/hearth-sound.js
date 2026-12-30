// Short mono cues, sent through the existing positional ambience mixer.
// No permanent source is needed in rooms without an audible hearth.
const rate=24000,tau=2*Math.PI
const {sin,exp,min,max,abs}=Math
const level=x=>Number.isFinite(x)?max(0,min(1,x)):0
const pan=x=>Number.isFinite(x)?max(-1,min(1,x)):0

// Damped modes of the iron and of the timber carrying the load. The
// upper partials fade first so the tail stays soft on repeated strikes.
function tap(data,at,pitch,modes){
  const start=Math.round(at*rate)
  for(const [hz,weight,decay] of modes){
    const omega=tau*hz*pitch/rate,d=exp(-decay/rate)
    let a=weight
    for(let i=start;i<data.length&&a>.00003;i++){
      data[i]+=sin((i-start)*omega)*a*min(1,(i-start)/36)
      a*=d
    }
  }
}

function render(ctx,kind,random){
  const length=kind==='steam'?.95:kind==='pump'?.54:kind==='strike'?.69:.56
  const buffer=ctx.createBuffer(1,Math.round(length*rate),rate)
  const data=buffer.getChannelData(0)
  const pitch=.988+.024*random()
  if(kind==='strike'){
    tap(data,0,pitch,[[186,.45,38],[337,.24,29],[784,.18,9],
      [1277,.143,11],[1736,.073,18],[2493,.071,45],[3451,.049,70]])
  }else if(kind==='pump'){
    tap(data,.023,pitch,[[126,.14,41],[268,.05,58]])
    tap(data,.394,pitch,[[104,.18,31],[221,.084,38]])
  }else if(kind==='crackle'){
    // Irregular pairs of small pops punctuate the low breath of the fire.
    for(let i=0;i<5;i++){
      const at=.06+random()*.325,hz=631+990*random()
      tap(data,at,pitch,[[hz,.06+.15*random(),94],[hz*1.69,.052,189]])
    }
  }
  let body=0,mid=0,air=0,flutter=0,peak=.01
  for(let i=0;i<data.length;i++){
    const t=i/rate,n=2*random()-1
    body+=.044*(n-body)
    mid+=.225*(n-mid)
    air+=.63*(n-air)
    flutter+=.004*(n-flutter)
    if(kind==='strike'){
      data[i]+=(mid-body+.43*(air-mid))*.47*exp(-107*t)
    }else if(kind==='pump'){
      // Wide, low rush through the stroke, then a smaller intake.
      const breath=t<.356?sin(Math.PI*t/.356)**2:.29*sin(Math.PI*(t-.356)/.184)**2
      data[i]+=(body+.11*(mid-body))*breath*(1+.22*sin(25*t))
    }else if(kind==='steam'){
      const hiss=min(1,t*32)*exp(-3.9*t)*(1+2.3*flutter)
      data[i]+=hiss*(.52*(mid-body)+.46*(air-mid)+.076*(n-air))
    }else{
      data[i]+=(body+.082*(mid-body))*.4*sin(Math.PI*t/length)**2
    }
    data[i]*=min(1,i/32,(data.length-i-1)/720)
    peak=max(peak,abs(data[i]))
  }
  for(let i=0;i<data.length;i++)data[i]*=.74/peak
  return buffer
}

export function hearthSound(ctx,once,random=Math.random){
  const heard=new WeakSet(),cache=new Map()
  let next=Infinity
  function play(kind,volume,direction,variation,rate=1){
    const key=kind+Math.floor(random()*(kind==='crackle'?4:2))
    if(!cache.has(key))cache.set(key,render(ctx,kind,random))
    once(cache.get(key),volume,rate+(random()-.5)*variation,pan(direction))
  }
  return (sound,now,hammer)=>{
    const event=sound?.event
    // The renderer can keep the same event across many animation frames,
    // or briefly suppress it while the game redraws the room.
    if(event&&typeof event==='object'&&!heard.has(event)){
      heard.add(event)
      const amount=level(event.level),kind=event.type
      if(amount>0){
        if(kind==='strike')play(kind,.066*amount,event.pan,.032)
        if(kind==='hammer'){
          if(hammer)once(hammer,.53*amount,1,pan(event.pan))
          else play('strike',.066*amount,event.pan,.032)
        }
        if(kind==='pump')play(kind,.047*amount,event.pan,.16)
        if(kind==='steam')play(kind,.057*amount,event.pan,.12)
        if(kind==='sizzle')play('steam',.089*amount,event.pan,.08,1.48)
      }
    }
    const fire=level(sound?.fire)
    if(fire<.012){next=Infinity;return}
    if(next===Infinity)next=now+.17+.39*random()
    if(now<next)return
    play('crackle',fire*(.023+.018*random()),sound.pan,.3)
    next=now+(.53+.86*random())*(1.85-fire)
  }
}
