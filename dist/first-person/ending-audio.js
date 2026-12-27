import {endingEntry} from './ending-data.js'
import {decodeIntroSpeech} from './intro-speech.js'
import {mixMovieAudio} from './intro-mix.js'
import {addEndingEffects} from './ending-sfx.js'

// The three VOCF chunks carry the same unsigned PCM format as the opening
// speech. Exult skips an eight-byte name before each Creative Voice header.
export function readEndingVoices(bytes){
  return [7,8,9].map(index=>{
    const entry=endingEntry(bytes,index)
    if(new TextDecoder().decode(entry.subarray(0,4))!=='voc'+(index-6)){
      throw new Error('Missing ENDGAME.DAT voice at entry '+index)
    }
    try{
      return decodeIntroSpeech(entry.subarray(8))
    }catch(cause){
      throw new Error('Invalid ENDGAME.DAT voice at entry '+index,{cause})
    }
  })
}

export function mixEndingVoices(voices,starts,duration){
  return mixMovieAudio(voices.map((clip,i)=>({clip,time:starts[i]})),duration)
}

// The standalone movie and replay use one seekable, deterministic mix.
// During the campaign the engine continues to own its audio device.
export function mixEndingAudio(voices,timeline,victory){
  const audio=mixEndingVoices(victory?voices:[],timeline.speech,timeline.duration)
  addEndingEffects(audio,timeline,victory)
  return audio
}
