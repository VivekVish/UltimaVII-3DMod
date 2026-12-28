// Exult and the existing effects use the Web Audio programming interface.
// node-web-audio-api implements it on the local audio device in this process.
import {AudioContext as Device} from 'node-web-audio-api';

export function startAudio(mode) {
  const slider=document.getElementById('volume');
  const outputs=new Map();
  function volume(){
    for(const gain of outputs.values())gain.gain.value=Number(slider?.value??70)/100;
  }
  class AudioContext extends Device {
    constructor() {
      try {
        super(mode==='silent'?{sinkId:{type:'none'}}:{});
      } catch(error) {
        console.warn('Audio device unavailable. Using silent output.',error.message);
        super({sinkId:{type:'none'}});
      }
      const master=this.createGain();
      master.connect(super.destination);
      outputs.set(this,master);
      volume();
    }
    // The game routes every effect and voice into the master gain.
    get destination(){return outputs.get(this)??super.destination;}
    createScriptProcessor(frames,inputs,channels){
      // SDL asks for zero input channels. This backend requires a nonempty
      // input buffer. One unconnected channel supplies silence.
      return super.createScriptProcessor(frames,inputs||1,channels);
    }
    async close(){
      outputs.delete(this);
      if(this.state!=='closed')await super.close();
    }
  }
  if(!mode)return async()=>{};
  window.AudioContext=globalThis.AudioContext=AudioContext;
  slider?.addEventListener('input',volume);
  return async()=>{
    slider?.removeEventListener('input',volume);
    delete globalThis.AudioContext;
    delete window.AudioContext;
    await Promise.all([...outputs.keys()].map(ctx=>ctx.close()));
  };
}
