import {conversationActor,gatePortrait} from './conversation-motion.js';
import {addressPage} from './dialogue-address.js';
import {correctSpelling} from './spelling.js';

export const hearingRange=8;

// The live object list is already wrapped to the listener's side of the
// map seam. Five lifts normally separate two storeys.
export function hearingDistance(listener,speaker){
  if(!listener||!speaker||speaker.map!=null&&listener.map!==speaker.map||
      !(Math.abs(listener.z-speaker.z)<5))return Infinity;
  const distance=Math.hypot(listener.x-speaker.x,listener.y-speaker.y);
  return distance<=hearingRange?distance:Infinity;
}

export function speechLifetime(record){
  return record.reply?1600:Math.min(18000,Math.max(4200,1800+(record.line?.length||record.text?.length||0)*80));
}

// A page can begin halfway through a quotation or contain only the
// narrator between two of them. Keep the original page and statement
// intact for the recorded voice, including the narrator's timing.
function spokenText(line,face,statement,talk){
  const text=correctSpelling(addressPage(line,face,statement));
  const start=statement.indexOf(line,talk.offset);
  if(start>=0)talk.offset=start+line.length;
  const source=start<0?line:statement;
  const first=source.search(/["“”]/);
  if(first<0)return text;
  // Occasionally a usecode message itself starts mid-quotation.
  const closing=source[first]==='”'||source[first]==='"'&&first>0&&
    !/\s/.test(source[first-1])&&(!source[first+1]||/\s/.test(source[first+1]));
  const prior=source.slice(0,Math.max(0,start)).match(/["“”]/g)?.length||0;
  const inside=(prior+Number(closing))%2;
  return text.split(/["“”]/).filter((_,i)=>(inside+i)%2).map(part=>part.trim()).filter(Boolean).join(' ');
}

function speakerActor(page,owner,live){
  if(page.data.reply)return owner;
  if(page.id)return live.objects.find(o=>o.actor&&o.id===page.id);
  const {face}=page.data;
  const state={x:owner.x,y:owner.y,z:owner.z,map:live.map,objects:live.objects};
  const chamber=gatePortrait(face,state);
  const actor=face===288||face===289?live.objects.find(o=>o.actor&&o.golemFace===face):
    conversationActor(chamber?.npc??face,state,{chamber});
  // A second passing guard with the same portrait cannot take over a line.
  if(actor)page.id=actor.id;
  return actor;
}

// Only called from the host's running conversation VM. Never turn a
// client's message or a pending prompt into speech. Keep at most the
// current page and one brief player response per talk, with no backlog.
export function nearbySpeech(){
  const active=new Map();
  let players=[],serial=0;
  function roster(next){
    players=next;
    for(const slot of active.keys()){
      if(next.length<2||!next.some(p=>p.slot===slot))active.delete(slot);
    }
  }
  function begin(slot){
    if(players.length<2||!players.some(p=>p.slot===slot))return;
    active.set(slot,{reply:active.get(slot)?.reply});
  }
  function spoken(slot,speaker,statement,now=performance.now()){
    if(!active.has(slot))begin(slot);
    const talk=active.get(slot);
    if(!talk)return;
    const {face,portraitFrame,freed,concession,captionOnly}=speaker;
    const line=speaker.line?.slice(0,4096);
    if(!line||!(face>0)||face===5000){
      talk.page=null;
      return;
    }
    statement=statement?.slice(0,8192)||line;
    const id=++serial;
    if(!talk.page||talk.page.data.statement!==statement||talk.page.data.face!==face){
      talk.statementId=id;
      talk.started=now;
      talk.offset=0;
    }
    const text=spokenText(line,face,statement,talk);
    talk.page={now,started:talk.started,data:{slot,serial:id,statementId:talk.statementId,
      speaker:speaker.speaker?.slice(0,100)||'Stranger',face,portraitFrame,freed,concession,
      captionOnly,line,statement,text,reply:false}};
  }
  function accepted(slot,words,now=performance.now()){
    const player=players.find(p=>p.slot===slot);
    if(!player||players.length<2)return;
    const line=words.replace(/@/g,'').replace(/\^(.)/g,(_,c)=>c.toUpperCase())
      .replace(/\s+/g,' ').trim().replace(/\*$/,'').slice(0,512);
    if(!line)return;
    const id=++serial;
    const data={slot,serial:id,statementId:id,speaker:player.name,face:0,line,
      text:correctSpelling(line),statement:line,reply:true};
    active.set(slot,{reply:{now,started:now,data}});
  }
  function done(slot){
    // A "bye" can be accepted and end the talk in the very same frame.
    const reply=active.get(slot)?.reply;
    if(reply)active.set(slot,{reply});
    else active.delete(slot);
  }
  function listen(listener,live,locations,now=performance.now()){
    const rows=[];
    if(!locations||live.follow||live.vision||live.wizardEye||live.waitHours||live.asleep||live.hp<=0)return rows;
    for(const [slot,talk] of active){
      if(slot===listener)continue;
      const player=locations.find(p=>p.slot===slot);
      if(!player||player.map!==live.map||!!player.dungeon!==!!live.dungeon)continue;
      const owner=live.objects.find(o=>o.actor&&o.id===player.id);
      if(!owner)continue;
      for(const page of [talk.reply,talk.page]){
        if(!page)continue;
        const age=Math.max(0,Math.floor(now-page.now));
        if(age>=speechLifetime(page.data))continue;
        const actor=speakerActor(page,owner,live);
        if(!actor||actor.hp<=0||!Number.isFinite(hearingDistance(live,actor)))continue;
        const {id,x,y,z}=actor;
        rows.push({...page.data,id,x,y,z,map:live.map,age,statementAge:Math.max(age,Math.floor(now-page.started))});
      }
    }
    return rows;
  }
  return {begin,spoken,accepted,done,roster,listen,clear:()=>active.clear()};
}
