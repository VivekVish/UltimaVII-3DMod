import {lines} from './sounds/petre/lines.js';
import {shandaLines} from './sounds/shanda/lines.js';
import {createVoiceLookup,voiceId,voiceText} from './voice-lookup.js';

const growls=new Map(Object.entries(shandaLines).map(([key,id])=>[id,'shanda/'+key+'.mp3']));

// During cold shader compilation, Exult can deliver several timed lines
// from 0401 together, even before Iolo's first "There, there..." arrives.
// Only this scripted exchange queues. Normal barks and conversation pages
// still respond immediately, and fast-forward discards any backlog.
export function openingBarks(show){
  const pending=[];
  let active,timer,started=false;
  async function next(){
    clearTimeout(timer);
    started=true;
    const call=active=pending.shift();
    if(!call)return;
    const seconds=await show(call.text,call.npc);
    if(active===call)timer=setTimeout(next,(seconds||.3)*1000+65);
  }
  function push(text,npc){
    if(!started&&npc===1&&text==='There, there...'){
      pending.unshift({text,npc});
      next();
    }else{
      pending.push({text,npc});
      if(started&&!active)next();
      else if(!started&&pending.length===1)timer=setTimeout(next,1500);
    }
  }
  function clear(){
    pending.length=0;
    active=null;
    started=false;
    clearTimeout(timer);
  }
  function advance(){
    // Before the first subtitle, let the opening cue put the speakers
    // in order. The game can deliver this cue after later lines.
    if(!started)return false;
    clearTimeout(timer);
    active=null;
    if(!pending.length)return false;
    // Show one queued line now. A slow audio fetch for the previous
    // speaker cannot schedule another advance after a manual click.
    next();
    return true;
  }
  return {push,clear,advance};
}

// Usecode can put narration and a question in the same box. Only match
// an actor's exact words, never a keyword in a description or an answer.
const clips=new Map(Object.entries(lines).map(([key,id])=>[id,key]));
function clean(text){
  return text?.replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim()||'';
}
export function petreClip(face,page,statement){
  if(face!==11)return;
  const visible=clean(page),full=clean(statement);
  if(!visible)return;
  // The engine supplies the complete statement before laying out pages.
  // A continuation page must not restart the recording.
  const text=full.startsWith(visible)?full:visible;
  return clips.get(voiceId(text.match(/["“]([^"”]+)["”]/)?.[1]??text));
}

// Measure the vowel energy once at decode time. Use the audio clock for
// playback so the mouth can close during a breath or while awaiting input.
function envelope(buffer){
  const pcm=buffer.getChannelData(0),step=Math.round(buffer.sampleRate/40);
  const levels=new Float32Array(Math.ceil(pcm.length/step));
  for(let i=0;i<levels.length;i++){
    let sum=0;
    for(let j=i*step;j<Math.min((i+1)*step,pcm.length);j++)sum+=pcm[j]*pcm[j];
    levels[i]=Math.min(1,Math.max(0,(Math.sqrt(sum/step)-.009)*9));
  }
  return levels;
}

// Older engines supplied -1 for objects as well as temporary actors.
// Preserve their specific scripted calls without guessing a speaker for
// generic greetings, combat cries or item labels.
const oldGuard=new Set(['keep moving!','go about thy business!','stand aside!','move along!']);
const oldMage=new Set(["i'm famished!",'damn candles!','an ailem!','my door, at last.',
  'ah, a wall.',"i'll follow it.",'where am i?']);
function temporaryFace({shape,text},shapes){
  if(shape!=null){
    if(shape<0)return;
    return shapes?.[shape]??(shape===154?286:shape===394?258:undefined);
  }
  if(oldGuard.has(text))return 258;
  if(oldMage.has(text))return 286;
}

async function loadCast(folder){
  const response=await fetch(new URL('./sounds/'+folder+'/manifest.json',import.meta.url),{cache:'no-cache'});
  if(!response.ok)return;
  const data=await response.json();
  if(data.version!==2||!Array.isArray(data.lines))return;
  const lookup=createVoiceLookup(data.lines);
  function match(message){
    // Mixed statements belong to the displayed speaker. Pure narration
    // can accompany any portrait, including a temporary party member.
    if(folder==='narrator')return lookup(message)??lookup({...message,face:-2});
    if(message.kind!=='bark')return lookup(message);
    if(message.face<0&&message.shape===154){
      // Erethian is a summoned actor using the ordinary mage shape.
      const mage=lookup({...message,face:286});
      if(mage)return mage;
    }
    const face=message.face<0?temporaryFace(message,data.shapes):data.npcs?.[message.face]??message.face;
    if(face!=null)return lookup({...message,face});
  }
  return {match,pending:data.counts?.pending>0};
}

// Index updates are demand driven while recordings are being published.
// Already available lines never wait for a refresh. Unavailable ones share
// the pending request and may still be interrupted while it completes.
function castIndex(folder){
  let cast,loading,retryAt=0;
  return async message=>{
    const now=Date.now();
    if((!cast||cast.pending)&&!loading&&now>=retryAt){
      retryAt=now+120000;
      loading=loadCast(folder).then(update=>{if(update)cast=update;})
        .catch(()=>{}) // keep the last working index
        .finally(()=>{loading=null;});
    }
    const row=cast?.match(message);
    if(row||!loading)return row;
    await loading;
    return cast?.match(message);
  };
}

// Decoded mono speech is much larger than the MP3s. Keep only recently
// used buffers, with a byte limit as well as a limit for very short lines.
function recordings(ctx){
  const cache=new Map();
  let size=0;
  return async (file,signal)=>{
    const hit=cache.get(file);
    if(hit){
      cache.delete(file);
      cache.set(file,hit);
      return hit;
    }
    const url=new URL('./sounds/'+file,import.meta.url);
    const response=await fetch(url,{signal});
    if(!response.ok)throw Error('Unavailable dialogue');
    const buffer=await ctx.decodeAudioData(await response.arrayBuffer());
    const levels=file.startsWith('narrator/')?null:envelope(buffer);
    const pcm=buffer.getChannelData(0);
    const duration=pcm.length/buffer.sampleRate;
    const bytes=pcm.byteLength*(buffer.numberOfChannels||1)+(levels?.byteLength||0);
    const clip={buffer,duration,levels,bytes};
    if(!cache.has(file)){
      cache.set(file,clip);
      size+=bytes;
      while(cache.size>48||size>32*1024*1024){
        const oldest=cache.keys().next().value;
        size-=cache.get(oldest).bytes;
        cache.delete(oldest);
      }
    }
    return clip;
  };
}

function validFiles(files){
  return Array.isArray(files)&&files.length&&files.every(name=>typeof name==='string'&&/^[\w.-]+\.mp3$/i.test(name));
}

function narrationParts(row,get){
  if(!Array.isArray(row?.parts))return;
  const parts=[];
  for(const part of row.parts){
    if(part?.actor===true)parts.push(part);
    else{
      // The lookup has already expanded the single quantity on this line.
      const files=part?.number===true?row.files:[part?.file];
      if(!validFiles(files))return;
      parts.push(...files);
    }
  }
  return Promise.all(parts.map(part=>typeof part==='string'?get('narrator/'+part):part));
}

// A cast recording can span several quotes separated by a stage direction.
// Offsets count only actor audio, across all files in the original reading.
// Require uninterrupted coverage so a stale cue cannot drop or repeat words.
function interleave(actor,parts){
  if(!parts)return actor;
  const audio=[],joins=[];
  let cursor=0,duration=0;
  for(const clip of actor){
    if(duration)joins.push(duration);
    duration+=clip.duration;
  }
  // A cut measured in silence can land a few milliseconds either side
  // of a file boundary. Keep the whole breath on its original clip.
  const snap=t=>joins.find(join=>Math.abs(join-t)<.025)??t;
  for(const part of parts){
    if(!part.actor){audio.push(part);continue;}
    const {start=0,end=duration}=part;
    if(start!==cursor||!Number.isFinite(end)||end<=start||end>duration)return actor;
    const from=snap(start),to=snap(end);
    let at=0;
    for(const clip of actor){
      const next=at+clip.duration,left=Math.max(at,from),right=Math.min(next,to);
      if(right>left)audio.push({...clip,offset:left-at,duration:right-left,cutEnd:right<next});
      at=next;
    }
    cursor=end;
  }
  return cursor===duration?audio:actor;
}

export function dialogueVoice(ctx){
  const load=recordings(ctx),lookup=castIndex('cast'),narrate=castIndex('narrator');
  let current,lastId;
  function stop(){
    const take=current;
    current=null;
    take?.controller.abort();
    if(take?.sources?.size){
      const now=ctx.currentTime;
      take.gain.gain.setValueAtTime(1,now);
      take.gain.gain.linearRampToValueAtTime(0,now+.012);
      for(const source of take.sources)source.stop(now+.012);
    }
  }
  // The engine drops its wait between pages of the very same recording.
  // Keep playing only until the reader advances past its final page.
  function advance(){
    if(!current?.remaining)stop();
  }
  async function play({lineId,face,line,portraitFrame,kind='speech',shape},statement){
    if(lastId===lineId)return;
    lastId=lineId;
    const page=voiceText(line),full=voiceText(statement);
    if(kind==='speech'&&page&&current?.face===face&&current.frame===portraitFrame&&
       current.text===full&&current.remaining.startsWith(page)){
      current.remaining=current.remaining.slice(page.length).trimStart();
      return;
    }
    stop();
    if(!page||kind==='bark'&&face<0&&shape<0)return;
    // A first page can be just a stage direction. The complete statement
    // determines the reading. Never start midway after a skip or blur.
    if(full&&!full.startsWith(page)&&full.includes(page))return;
    const text=full.startsWith(page)?full:page;
    const take=current={face,frame:portraitFrame,text,kind,shape,remaining:text.slice(page.length).trimStart(),
      controller:new AbortController()};
    try{
      // Load both voices together. Repeated words and split actor takes
      // share one request. Losing the narrator must never silence the NPC.
      const clips=new Map();
      function get(file){
        if(!clips.has(file))clips.set(file,load(file,take.controller.signal));
        return clips.get(file);
      }
      const narration=kind==='speech'?narrate(take)
        .then(row=>current===take&&narrationParts(row,get)).catch(()=>{}):null;
      const pinned=kind==='speech'&&petreClip(face,line,statement);
      let files;
      if(pinned)files=['petre/'+pinned+'.mp3'];
      else if(face===281&&kind==='speech'&&growls.has(voiceId(text)))files=[growls.get(voiceId(text))];
      else{
        const row=await lookup(take);
        if(current!==take)return;
        files=validFiles(row?.files)?row.files.map(name=>'cast/'+name):[];
      }
      const [actor,parts]=await Promise.all([Promise.all(files.map(get)),narration]);
      if(current!==take)return;
      const audio=interleave(actor,parts);
      if(!audio.length){stop();return;}
      const gain=take.gain=ctx.createGain();
      gain.connect(ctx.destination);
      take.sources=new Set();
      take.parts=[];
      // Schedule against one audio clock, not successive onended events.
      // Leave a little lead time to submit the entire sequence together.
      const now=ctx.currentTime;
      let start=now+(audio.length>1 ? .015 : 0);
      for(const {buffer,duration,levels,offset=0,cutEnd} of audio){
        const source=ctx.createBufferSource();
        source.buffer=buffer;
        // A short pause inside one recording can still contain a breath.
        // Soften only the cut edges, independently of the skip fade.
        if(offset||cutEnd){
          const edge=ctx.createGain(),fade=Math.min(.005,duration/2);
          if(offset){
            edge.gain.setValueAtTime(0,start);
            edge.gain.linearRampToValueAtTime(1,start+fade);
          }
          if(cutEnd){
            edge.gain.setValueAtTime(1,start+duration-fade);
            edge.gain.linearRampToValueAtTime(0,start+duration);
          }
          source.connect(edge);
          edge.connect(gain);
        }else source.connect(gain);
        take.sources.add(source);
        take.parts.push({start,end:start+duration,levels,offset});
        source.onended=()=>{
          take.sources.delete(source);
          if(!take.sources.size)take.parts=[];
        };
        source.start(start,offset,duration);
        start+=duration;
      }
      return start-now;
    }catch{
      if(current===take)stop(); // keep normal text and animation
    }
  }
  function level(){
    if(!current)return;
    const now=ctx.currentTime;
    const part=current.parts?.find(p=>now>=p.start&&now<p.end);
    if(!part?.levels)return 0;
    const t=(now-part.start+part.offset)*40,i=Math.floor(t),a=part.levels;
    return (a[i]||0)*(1-t+i)+(a[i+1]||0)*(t-i);
  }
  return {play,advance,stop,level};
}
