import {layersFor,levelFor} from './orchestra-voices.js'

export const sampleRate=48000
export const releaseFrames=sampleRate*2
const tau=2*Math.PI
const sustained=new Set(['cello','strings','arco','air','Sustain','sus','susNV','susvib','susVib',
  'recorder','clarinet','organ','horn-sus','tbn-sus','tpt-sus','tuba-sus'])

// One shared PCM pool. Each region starts with the real attack and contains
// a single isolated pitch or percussion hit, never an excerpt of a cue.
export function instrumentBank(bytes) {
  const length=new DataView(bytes).getUint32(0,true)
  const index=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,length)))
  const pcm=new Int16Array(bytes,4+length)
  const regions=new Map()
  for(const [name,root,layer,offset,frames,gain] of index){
    if(!name||!Number.isFinite(root)||!Number.isInteger(offset)||offset<0||
       !Number.isInteger(frames)||frames<2||2*(offset+frames)>pcm.length||
       !(gain>0)||!Number.isFinite(gain))throw Error('Invalid instrument region')
    if(!regions.has(name))regions.set(name,[])
    regions.get(name).push({root,layer,pcm:pcm.subarray(2*offset,2*(offset+frames)),frames,gain})
  }
  return regions
}

function regionFor(bank,type,key,velocity,cycle) {
  const candidates=bank.get(type)
  if(!candidates)throw Error('Missing sample set '+type)
  let layer=velocity>=90?3:2
  if(type==='timp')layer=velocity>=121?4:3
  if(type==='cb')layer=velocity>=86?3:1
  if(type.startsWith('tbn'))layer++
  let best=Infinity,choices=[]
  for(const region of candidates){
    const cost=Math.abs(key-region.root)+.43*Math.abs(layer-region.layer)
    if(cost<best-.001){best=cost;choices=[]}
    if(cost<=best+.001)choices.push(region)
  }
  return choices[cycle%choices.length]
}

// Controller automation at one millisecond resolution. Note on/off edges
// stay at the precise frame supplied by the MIDI tempo map.
const step=48
function automation(points,fallback,size) {
  const data=new Float32Array(size)
  let value=fallback,p=0
  for(let i=0;i<size;i++){
    while(p<points.length&&points[p][0]<=i*step)value=points[p++][1]
    data[i]=value
  }
  return data
}
function controller(cc,frames) {
  const count=Math.ceil(frames/step)+2
  const level=automation(cc[7],80,count),expression=automation(cc[11],127,count)
  const pan=automation(cc[10],64,count),mod=automation(cc[1],0,count)
  const rate=automation(cc.bend,0,count)
  const left=new Float32Array(count),right=new Float32Array(count)
  for(let i=0;i<count;i++){
    const angle=(1+(pan[i]-64)*.64/64)*Math.PI/4
    const amp=level[i]/90*expression[i]/127
    left[i]=amp*Math.cos(angle)
    right[i]=amp*Math.sin(angle)
    rate[i]=2**((rate[i]/4096+.08*mod[i]/127*Math.sin(i*tau*.00494))/12)
  }
  return {left,right,rate}
}

function mixLayer(bank,out,control,q,layer,cycle,volume) {
  const [type,level,seat,release,key=q.n]=layer
  const region=regionFor(bank,type,key,q.v,cycle)
  const {pcm,frames,gain,root}=region
  const speed=2**((key-root)/12)
  const scale=level*gain*volume
  const left=scale*Math.sqrt(1-seat),right=scale*Math.sqrt(1+seat)
  const tail=Math.round(release*sampleRate),end=q.end+tail
  const sustain=sustained.has(type)
  // Blend two steady parts of a held sample before reaching the recorded
  // release. Plucked and struck notes decay once, even under a held pedal.
  const loop=sustain&&(end-q.t)*speed>frames*.83
  const turn=frames*.78,fade=frames*.22,span=frames*.4
  let pos=0,l=0,r=0
  for(let i=q.t;i<end;){
    const a=Math.floor(i/step)
    const stop=Math.min(end,(a+1)*step)
    const dl=(control.left[a]*left-l)/(stop-i),dr=(control.right[a]*right-r)/(stop-i)
    const inc=speed*control.rate[a]
    for(;i<stop;i++,pos+=inc){
      if(loop&&pos>=turn)pos-=span
      if(pos>=frames-1)return
      const k=Math.floor(pos),j=2*k,f=pos-k
      let x=pcm[j]+(pcm[j+2]-pcm[j])*f
      let y=pcm[j+1]+(pcm[j+3]-pcm[j+1])*f
      if(loop&&pos>turn-fade){
        const s=pos-span,m=Math.floor(s),frac=s-m,h=2*m
        const u=(pos-turn+fade)/fade
        x=x*(1-u)+(pcm[h]+(pcm[h+2]-pcm[h])*frac)*u
        y=y*(1-u)+(pcm[h+1]+(pcm[h+3]-pcm[h+1])*frac)*u
      }
      const amp=i<q.end?1:((end-i)/tail)**2
      l+=dl;r+=dr
      out[0][i]+=x*l*amp
      out[1][i]+=y*r*amp
    }
  }
}

// A small stereo hall. Different reflection times on each side leave
// room for the original panning. Feedback decays faster at high frequencies.
function room([left,right]) {
  const a=new Float32Array(1597),b=new Float32Array(1777)
  const c=new Float32Array(2063),d=new Float32Array(2309)
  let i=0,j=0,k=0,m=0,la=0,lb=0,lc=0,ld=0
  for(let t=0;t<left.length;t++){
    const l=left[t],r=right[t]
    la+=.63*(a[i]-la);lb+=.63*(b[j]-lb)
    lc+=.63*(c[k]-lc);ld+=.63*(d[m]-ld)
    a[i]=l+.425*(la+lb+lc+ld)
    b[j]=r+.42*(la-lb+lc-ld)
    c[k]=r+.41*(la+lb-lc-ld)
    d[m]=-l+.40*(la-lb-lc+ld)
    left[t]+=.16*(la-lc)
    right[t]+=.16*(lb+ld)
    if(++i===a.length)i=0
    if(++j===b.length)j=0
    if(++k===c.length)k=0
    if(++m===d.length)m=0
  }
}

function finish(audio,frames,loop) {
  room(audio)
  let peak=0
  const power=[]
  for(const channel of audio){
    // When a cue repeats, fold the release into the next pass instead of
    // adding silence to the beat. One-shot cues can ring out naturally.
    if(loop)for(let i=frames;i<channel.length;i++)channel[i%frames]+=channel[i]
    const size=channel.length
    for(let i=0;i<size;i+=4800){
      let energy=0
      for(let j=i;j<Math.min(size,i+4800);j++){
        const x=channel[j]
        energy+=x*x
        peak=Math.max(peak,Math.abs(x))
      }
      power.push(energy/4800)
    }
  }
  if(!Number.isFinite(peak)||!peak)throw Error('Silent or invalid score')
  // Match active passages, excluding long rests. Protect loud peaks
  // without flattening the dynamics within a cue.
  const mean=power.reduce((sum,x)=>sum+x,0)/power.length
  const active=power.filter(x=>x>mean*.1)
  const rms=Math.sqrt(active.reduce((sum,x)=>sum+x,0)/active.length)
  const level=Math.min(.86/peak,.091/rms)
  // Keep a natural release even for loops. Exult can disable repeat while
  // a cue is playing. The player puts the loop boundary before this tail.
  for(const channel of audio){
    const size=channel.length
    for(let i=0;i<size;i++)channel[i]*=level
    for(let i=0;i<sampleRate;i++)channel[size-1-i]*=i/sampleRate
  }
  return audio
}

export function renderScore(bank,score,name,loop=false) {
  const {frames,notes,controls}=score
  if(!(frames>0&&frames<=sampleRate*360))throw Error('Invalid cue length')
  const size=frames+releaseFrames
  const audio=[new Float32Array(size),new Float32Array(size)]
  const counts=new Uint32Array(16*128)
  for(const [c,cc] of controls.entries()){
    if(!notes.some(q=>q.c===c))continue
    const curve=controller(cc,size)
    for(const q of notes){
      if(q.c!==c)continue
      // On the echoed guitar parts use a different string for the same
      // pitch if one is available, just as in the listening comparison.
      const cycle=q.prog===59?Number(c===3||c===4):counts[c*128+q.n]++
      const velocity=(q.v/90)**(q.prog===59?1.18:1)
      const volume=velocity*levelFor(name,q)
      for(const layer of layersFor(q,name,cycle%2===1)){
        mixLayer(bank,audio,curve,q,layer,cycle,volume)
      }
    }
  }
  return finish(audio,frames,loop)
}
