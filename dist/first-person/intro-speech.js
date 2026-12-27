// Black Gate's INTROSND.DAT is one Creative Voice File, with a single
// unsigned 8-bit mono sound block followed by the VOC terminator.
export function decodeIntroSpeech(bytes){
  const data=bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  if(data.length<26 || new TextDecoder().decode(data.subarray(0,20))!=='Creative Voice File\x1a'){
    throw new Error('Invalid INTROSND.DAT voice header')
  }
  const block=data[20] | data[21]<<8
  if(block<26 || block+6>=data.length || data[block]!==1 || data[block+5]!==0){
    throw new Error('Expected uncompressed VOC audio in INTROSND.DAT')
  }
  const size=data[block+1] | data[block+2]<<8 | data[block+3]<<16
  const end=block+4+size
  if(size<=2 || end>=data.length || data[end]!==0){
    throw new Error('Incomplete or unsupported INTROSND.DAT voice block')
  }

  // Match Exult's integer VOC rate so the animation can follow the audio clock.
  const sampleRate=Math.floor(1_000_000/(256-data[block+4]))
  const samples=new Float32Array(size-2)
  for(let i=0;i<samples.length;i++)samples[i]=(data[block+6+i]-128)/128
  return {samples,sampleRate,duration:samples.length/sampleRate}
}
