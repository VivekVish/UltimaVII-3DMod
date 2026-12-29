import {flexEntry} from './intro-data.js'

const sampleRate=44100
const radius=12

// The Exult MT-32 effects pack uses mono PCM WAVs with a standard 44-byte header.
function effect(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const tag=i=>String.fromCharCode(...bytes.subarray(i,i+4))
  if(bytes.length<44 || tag(0)!=='RIFF' || tag(8)!=='WAVE' || tag(12)!=='fmt ' ||
    view.getUint32(16,true)!==16 || view.getUint16(20,true)!==1 || view.getUint16(22,true)!==1 ||
    view.getUint32(24,true)!==22050 || view.getUint16(34,true)!==16 || tag(36)!=='data' ||
    view.getUint32(40,true)!==bytes.length-44 || bytes.length%2){
    throw new Error('Invalid intro sound effect')
  }
  const samples=new Float32Array((bytes.length-44)/2)
  for(let i=0;i<samples.length;i++)samples[i]=view.getInt16(44+i*2,true)/32768
  return {samples,sampleRate:22050}
}

// Windowed sinc interpolation suppresses the high-frequency copies that
// repeating or linearly interpolating the low-rate speech would introduce.
function kernel(fraction){
  const weights=new Float32Array(2*radius)
  for(let i=0;i<weights.length;i++){
    const x=Math.PI*(i-radius+1-fraction)
    const window=.42+.5*Math.cos(x/radius)+.08*Math.cos(2*x/radius)
    weights[i]=x===0?1:window*Math.sin(x)/x
  }
  return weights
}

export function mixMovieAudio(cues,duration){
  const samples=new Float32Array(Math.ceil(duration*sampleRate))
  const phases=new Array(sampleRate)
  for(const {clip:{samples:input,sampleRate:rate},time,gain=1} of cues){
    if(!Number.isFinite(time)||time<0)throw new Error('Invalid movie sound cue')
    const start=Math.round(time*sampleRate)
    const length=Math.min(samples.length-start,Math.ceil(input.length*sampleRate/rate))
    const padded=new Float32Array(input.length+2*radius)
    padded.set(input,radius-1)
    for(let i=0;i<length;i++){
      const index=Math.floor(i*rate/sampleRate)
      // Cache each exact phase across clips, including those at different rates.
      const phase=i*rate%sampleRate
      const weights=phases[phase]??=kernel(phase/sampleRate)
      let value=0
      for(let j=0;j<weights.length;j++)value+=padded[index+j]*weights[j]
      samples[start+i]+=gain*value
    }
  }

  // Reconstructing the peaks between original samples can exceed full scale.
  // Attenuate the entire mix equally to preserve dynamics.
  let peak=0
  for(let i=0;i<samples.length;i++)peak=Math.max(peak,Math.abs(samples[i]))
  if(peak>.98)for(let i=0;i<samples.length;i++)samples[i]*=.98/peak
  return {samples,sampleRate,start:0}
}

export function mixIntroAudio(resources,voice,{guardian,portrait,slap,gateSound,run,duration}){
  // The first nine entries in bg/introsfx_mt.in accompany the Guardian.
  // Leave static low and bring the four quieter impacts closer to the voice.
  const effects=flexEntry(resources,14)
  const {first,second,rise,retreat,staticOut,cut,speech}=portrait
  const starts=[0,.4,.8,first,second,rise,retreat,staticOut,cut].map(t=>guardian+t)
  // The slap recording covers all three impacts. It starts when static
  // first returns, three 60 ms frames after the monitor pullback.
  starts.push(slap,gateSound,run)
  const cues=starts.map((time,i)=>({clip:effect(flexEntry(effects,i)),time,gain:i>=3&&i<=6?2.25:1}))
  cues.push({clip:voice,time:guardian+speech})
  return mixMovieAudio(cues,duration)
}
