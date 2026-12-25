// Exult chooses the recording and loop points. Use the audio device clock
// for playback so compiling a scene cannot repeat an old block of music.
export function createMusic(device){
  let current=null,ready=false,failed=false;
  const dialogueLevel=.1;
  let output,ducked=false;
  const pauses=new Set();
  function offset(track){
    if(!track.source)return track.offset;
    const time=track.offset+track.ctx.currentTime-track.start;
    return track.loop?time%track.buffer.duration:Math.min(time,track.buffer.duration);
  }
  function silence(track){
    if(!track.source)return;
    track.source.onended=null;
    track.source.stop();
    track.source.disconnect();
    track.source=null;
  }
  function stop(){
    if(!current)return;
    silence(current);
    current.gain.disconnect();
    current=null;
  }
  function start(){
    const track=current;
    if(!ready||pauses.size||!track?.buffer||track.source)return;
    const source=track.source=track.ctx.createBufferSource();
    source.buffer=track.buffer;
    source.loop=track.loop;
    source.connect(track.gain);
    source.onended=()=>{if(track.source===source)stop();};
    track.start=track.ctx.currentTime;
    source.start(track.start,track.offset);
  }
  function volume(level){
    // Match the original mixer's 8-bit channel gain. The shared page
    // volume control is applied separately at the destination.
    if(current)current.gain.gain.value=Math.floor(level*255/100)/256;
  }
  function duck(talking){
    if(talking===ducked)return;
    ducked=talking;
    if(!output)return;
    // Allow a speaker handoff before easing the music back up. Another
    // line cancels the pending rise without interrupting the recording.
    const now=output.context.currentTime;
    output.gain.cancelScheduledValues(now);
    if(talking)output.gain.setTargetAtTime(dialogueLevel,now,.025);
    else output.gain.setTargetAtTime(1,now+.2,.16);
  }
  function play(bytes,loop,level){
    stop();
    const ctx=device();
    if(failed||!ctx?.decodeAudioData||ctx.state==='closed')return false;
    const track=current={ctx,loop,offset:0,gain:ctx.createGain()};
    volume(level);
    // Keep conversation volume independent of track changes, engine
    // fades and the master volume shared with voices and effects.
    if(output?.context!==ctx){
      output?.disconnect();
      output=ctx.createGain();
      output.gain.value=ducked?dialogueLevel:1;
      output.connect(ctx.destination);
    }
    track.gain.connect(output);
    // The engine releases the compressed bytes immediately after play().
    // Only retain the decoded recording for as long as it is current.
    ctx.decodeAudioData(bytes.slice().buffer).then(buffer=>{
      if(track!==current)return;
      track.buffer=buffer;
      start();
    }).catch(error=>{
      if(track!==current)return;
      stop();
      failed=true; // Return subsequent requests to the native decoder.
      console.warn('Music decoding failed. Using the game mixer.',error);
    });
    return true;
  }
  function pause(value,reason='engine'){
    if(value)pauses.add(reason);
    else pauses.delete(reason);
    if(!pauses.size)return start();
    if(!current?.source)return;
    current.offset=offset(current);
    silence(current);
  }
  function repeat(loop){
    if(!current)return;
    if(current.source){
      current.offset=offset(current);
      current.start=current.ctx.currentTime;
      current.source.loop=loop;
    }
    current.loop=loop;
  }
  return {
    play,stop,pause,repeat,volume,duck,
    // Preserve the first note even if decoding finishes during loading.
    ready(){ready=true;start();},
    playing:()=>!!current,
    position:()=>current?Math.floor(offset(current)*1000):-1,
    length:()=>current?.buffer?Math.floor(current.buffer.duration*1000):-1
  };
}
