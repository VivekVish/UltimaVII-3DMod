import {hearingDistance,hearingRange,speechLifetime} from './nearby-speech.js';
import {voiceText} from './voice-lookup.js';

// Each player can have one current NPC reading. A page turn changes the
// displayed text but keeps the clock of the original spoken statement.
export function nearbyVoices(ctx,channel,foreground){
  const active=new Map(),received=new WeakMap();
  function move(take,state,row,distance,heading){
    const side=(row.x-state.x)*Math.cos(heading)+(row.y-state.y)*Math.sin(heading);
    const pan=.8*Math.max(-1,Math.min(1,side/Math.max(1,distance)));
    const gain=(foreground.playing?.22:.78)*(1-(distance/hearingRange)**2)**2;
    if(take.gain!==gain){
      take.input.gain.setTargetAtTime(gain,ctx.currentTime,.045);
      take.gain=gain;
    }
    if(take.stereo&&take.pan!==pan){
      take.stereo.pan.setTargetAtTime(pan,ctx.currentTime,.03);
      take.pan=pan;
    }
  }
  function hear(row,arrival){
    const input=ctx.createGain();
    input.gain.value=0;
    const stereo=ctx.createStereoPanner?.();
    input.connect(stereo??ctx.destination);
    stereo?.connect(ctx.destination);
    const take={input,stereo,id:row.id,statementId:row.statementId,
      start:arrival-row.statementAge/1000};
    take.voice=channel(take);
    // Resolve only the same local voice assets used by foreground speech.
    // A listener may enter on page two, long after page one's words.
    const line=voiceText(row.statement).includes(voiceText(row.line))?row.statement:row.line;
    take.voice.play({lineId:row.statementId,face:row.face,line,
      portraitFrame:row.portraitFrame,captionOnly:row.captionOnly},line);
    return take;
  }
  function overhear(state,rows,heading=0){
    if(!active.size&&!rows?.length)return;
    for(const take of active.values())take.present=false;
    if(state&&rows)for(const row of rows){
      if(row.reply||row.slot===(state.hero?.guest||0)||!(row.face>0)||row.face===5000||
          !Number.isFinite(row.statementAge)||row.statementAge<0)continue;
      // A guest can render the same packet several times. Its clock keeps
      // running even if a new snapshot is delayed or a menu interrupts us.
      if(!received.has(row))received.set(row,ctx.currentTime);
      const arrival=received.get(row);
      if(row.age+(ctx.currentTime-arrival)*1000>=speechLifetime(row))continue;
      const distance=hearingDistance(state,row);
      if(!(distance<hearingRange))continue;
      let take=active.get(row.slot);
      if(!take||take.statementId!==row.statementId||take.id!==row.id){
        take?.voice.stop();
        take=hear(row,arrival);
        active.set(row.slot,take);
      }
      take.present=true;
      move(take,state,row,distance,heading);
    }
    for(const [slot,take] of active)if(!take.present){
      take.voice.stop();
      active.delete(slot);
    }
  }
  function nearbyLevel(id){
    if(!active.size)return;
    for(const take of active.values())if(take.id===id&&take.voice.playing){
      const delivery={};
      delivery.speech=delivery.mouth=take.voice.level(delivery);
      return delivery;
    }
  }
  return {overhear,nearbyLevel};
}
