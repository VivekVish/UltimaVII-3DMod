import {voiceId} from './voice-lookup.js';

// The cast index labels player names, NPC names and insults alike. Confirm
// the exact template ID using only the normalized live dialogue. Two lines
// address the player twice, with the same name in both positions.
export function addressedPlayer(row,text){
  const p=row?.pattern;
  if(p?.[1]!=='name')return;
  if(p.length!==3&&(p.length!==5||p[3]!=='name'))return;
  const start=p[0][0],end=text.length-p.at(-1)[0];
  const size=p.length===3?end-start:(end-start-p[2][0])/2;
  if(!Number.isInteger(size)||size<1||size>16)return;
  const name=text.slice(start,start+size);
  if(name==='avatar'||!/^[a-z0-9 '.-]+$/.test(name)||!/[a-z0-9]/.test(name))return;
  let template=text.slice(0,start)+'{avatar}';
  if(p.length===5){
    if(name!==text.slice(end-size,end))return;
    template+=text.slice(start+size,end-size)+'{avatar}';
  }
  if(voiceId(template+text.slice(end))===row.id)return name;
}

// Read on each use so generating or removing a voice takes effect during
// play. A skipped page or unresponsive host must not hold up the next line.
export async function spokenBuffers(ctx,row,name,signal){
  let timer,cancel,expired=false;
  const limit=new Promise(resolve=>{
    cancel=()=>{expired=true;resolve(null);};
    timer=setTimeout(cancel,750);
    signal.addEventListener('abort',cancel,{once:true});
  });
  async function read(){
    const clips=await window.ultimaSpokenName('read',name,row.face+'-'+row.id);
    if(expired||!Array.isArray(clips)||!clips.length||clips.length>3)return;
    return Promise.all(clips.map(bytes=>ctx.decodeAudioData(bytes)));
  }
  try{
    return await Promise.race([read(),limit]);
  }catch{
    // A missing or damaged local take falls back to the entire stock line.
  }finally{
    clearTimeout(timer);
    signal.removeEventListener('abort',cancel);
  }
}
