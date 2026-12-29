// Poses in scripts/prepare-lip-sync.py order. Each row is jaw opening
// and lip width. Diphthongs glide towards the second pair in the row.
const poses=[
  [0,0],         // silence
  [0,-.06],      // M B P
  [.12,.12],     // F V
  [.24,.19],     // TH DH
  [.19,.12],     // T D N
  [.34,.14],     // L
  [.31,.02],     // K G NG
  [.13,.42],     // S Z
  [.24,-.34],    // CH SH JH ZH
  [.33,-.33],    // R
  [.19,-.86],    // W
  [.32,-.82],    // UW
  [.43,-.46],    // UH
  [.62,-.39,.32,-.81], // OW
  [.73,-.37],    // AO
  [.92,-.04],    // AA
  [.55,.02],     // AH
  [.8,.36],      // AE
  [.64,.35],     // EH
  [.29,.67],     // IY Y
  [.39,.38],     // IH
  [.6,.31,.3,.61],     // EY
  [.89,.04,.36,-.72],  // AW
  [.88,.05,.32,.53],   // AY
  [.71,-.44,.35,.52],  // OY
  [.42,-.22],    // ER
  [.33,0]        // HH
];

// One local index for all voices. Match the recording itself, including
// repeated number clips. A replacement take must never use stale timings.
async function readIndex(){
  const response=await fetch(new URL('./sounds/lip-sync.bin',import.meta.url));
  if(!response.ok)return;
  const bytes=new Uint8Array(await response.arrayBuffer()),data=new DataView(bytes.buffer);
  if(data.getUint32(0)!==0x4c495031)return; // LIP1
  const index=new Map();
  for(let i=4;i<bytes.length;){
    const key=data.getBigUint64(i),size=data.getUint16(i+8,true);
    i+=10;
    if(!size||size%2||i+size>bytes.length)return;
    index.set(key,bytes.subarray(i,i+size));
    i+=size;
  }
  return index;
}

let loading;
export async function lipCues(bytes){
  try{
    // Digest before decodeAudioData transfers the ArrayBuffer.
    const hash=crypto.subtle.digest('SHA-256',bytes);
    loading??=readIndex().catch(()=>null);
    const key=new DataView(await hash).getBigUint64(0);
    return (await loading)?.get(key);
  }catch{
    // An optional timing file must never interrupt speech playback.
  }
}

function ease(t){
  t=Math.max(0,Math.min(1,t));
  return t*t*(3-2*t);
}

// Expand only the current clip. Blend neighbouring sounds over 120 ms
// for the jaw and 160 ms for the corners, which start rounding early.
export function lipTrack(cues,levels,effort){
  if(!cues)return;
  let count=0,voiced=false;
  for(let i=0;i<cues.length;i+=2){
    if(!poses[cues[i]]||!cues[i+1])return;
    if(cues[i])voiced=true;
    count+=cues[i+1];
  }
  // Cries and grunts with no recognized phones use the audio envelope.
  if(!voiced||Math.abs(count-levels.length*2.5)>6)return;
  const open=new Float32Array(count),width=new Float32Array(count),shape=new Uint8Array(count);
  let k=0;
  for(let i=0;i<cues.length;i+=2){
    const pose=cues[i],duration=cues[i+1];
    const [a,b,c=a,d=b]=poses[pose];
    const vowel=pose>=11&&pose<=25;
    for(let j=0;j<duration;j++,k++){
      const glide=ease(((j+.5)/duration-.2)/.67);
      const frame=Math.floor(k*.4),strength=levels[frame]||0;
      const aperture=a+(c-a)*glide;
      let jaw=aperture*(.61+.39*strength);
      // Recover up to 40% of the gap on stressed vowels before blending
      // with adjacent sounds. Close vowels like EE and OO get less lift.
      if(vowel){
        const extra=Math.max(0,(effort?.[frame]??0)-jaw);
        jaw+=.4*ease((aperture-.15)/.3)*extra;
      }
      open[k]=jaw;
      width[k]=(b+(d-b)*glide)*(.81+.19*strength);
      shape[k]=pose;
    }
  }
  const track=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    let jaw=0,spread=0,press=0,tuck=0;
    for(let j=Math.max(0,i-7);j<=Math.min(count-1,i+7);j++){
      const distance=Math.abs(j-i);
      const weight=Math.max(0,6-distance)/36;
      jaw+=open[j]*weight;
      spread+=width[j]*(8-distance)/64;
      if(shape[j]===1)press=Math.max(press,1-distance/7);
      if(shape[j]===2)tuck=Math.max(tuck,1-distance/6);
    }
    // The lips must still touch for a brief stop between two open vowels.
    // F/V instead bring the lower lip up against the fixed upper incisors.
    press=ease(press);
    tuck=ease(tuck)*(1-press);
    track[3*i]=(jaw*(1-tuck)+.12*tuck)*(1-press);
    track[3*i+1]=spread*(1-.75*press-.45*tuck)+.054*tuck;
    track[3*i+2]=tuck-.78*press;
  }
  return track;
}

export function sampleLips(track,seconds,delivery){
  // Mouth preparation slightly precedes the audible release. Sample on
  // the original clip clock even after an interleaved narration or a seek.
  const t=seconds*100+1.5,i=Math.floor(t),f=t-i,k=3*i;
  // Some calls start or end on a loud vowel. Give a full jaw opening
  // twice as long as lip contact at these edges.
  const edge=Math.min(seconds,track.length/300-seconds);
  const fade=ease(edge/.035);
  const value=j=>fade*((track[k+j]||0)*(1-f)+(track[k+j+3]||0)*f);
  delivery.jaw=Math.min(value(0),ease(edge/.07));
  delivery.spread=value(1);
  delivery.contact=value(2);
}
