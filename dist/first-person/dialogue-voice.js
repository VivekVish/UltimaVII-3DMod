import {lines} from './sounds/petre/lines.js';
import {shandaLines} from './sounds/shanda/lines.js';
import {createVoiceLookup,voiceId,voiceText} from './voice-lookup.js';
import {lipCues,lipTrack,sampleLips} from './lip-sync.js';
import {addressedPlayer,spokenBuffers} from './spoken-name.js';
import {nearbyVoices} from './nearby-voices.js';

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

// Keep loudness for page turns, emphasis and body gestures. Recordings
// without phoneme data can still animate from energy and brightness.
function envelope(buffer,narrator,cues){
  const pcm=buffer.getChannelData(0),step=buffer.sampleRate/40;
  const levels=new Float32Array(Math.ceil(pcm.length/step));
  const fallback=!narrator&&!cues;
  const jaw=narrator?null:new Float32Array(levels.length);
  const spread=fallback?new Float32Array(levels.length):null;
  const lag=Math.max(1,Math.round(buffer.sampleRate/4400));
  for(let i=0;i<levels.length;i++){
    let sum=0,slope=0,curve=0;
    const end=Math.min(Math.round((i+1)*step),pcm.length);
    for(let j=Math.round(i*step);j<end;j++){
      const x=pcm[j];
      sum+=x*x;
      if(!fallback||j<2*lag)continue;
      // Relative high-frequency energy from two successive differences.
      // Keep the time between samples comparable across audio devices.
      const d=x-pcm[j-lag],dd=d-(pcm[j-lag]-pcm[j-2*lag]);
      slope+=d*d;
      curve+=dd*dd;
    }
    const energy=Math.max(0,Math.sqrt(sum/step)-.009);
    levels[i]=Math.min(1,energy*9);
    // Keep the soft compression of the audio-driven jaw. The gesture
    // level above already saturates on many normally spoken vowels.
    if(narrator||!energy)continue;
    const opening=Math.tanh(6.5*energy);
    if(!fallback){jaw[i]=opening;continue;}
    const brightness=slope>1e-8?curve/slope:1.55;
    // Dark vowels draw the lips in, bright vowels spread them. Hisses
    // and low hums can be loud with the teeth still close together.
    const vowel=Math.min(1,brightness*2.5,Math.max(.3,3.65-brightness));
    jaw[i]=opening*vowel;
    spread[i]=.74*Math.tanh(10*energy)*Math.max(-1,Math.min(1,brightness-1.55));
  }
  const lips=lipTrack(cues,levels,jaw);
  if(cues&&!lips)return envelope(buffer,narrator);
  return {levels,jaw:lips?null:jaw,spread,lips};
}

// Smooth on the recording's timeline so the lips can anticipate a vowel
// and settle into pauses without lag or a dependence on render frame rate.
function shapeAt(track,i,f){
  let value=0;
  for(let k=-2;k<=2;k++){
    const a=track[i+k]||0,b=track[i+k+1]||0;
    value+=(a+(b-a)*f)*(3-Math.abs(k));
  }
  return value/9;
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
    if(loading){
      const row=cast?.match(message);
      if(row)return row;
      await loading;
    }
    // Distinguish an unavailable index from a known actor-only line.
    return cast?cast.match(message):null;
  };
}

function recording(buffer,narrator,cues){
  const {levels,jaw,spread,lips}=envelope(buffer,narrator,cues);
  const pcm=buffer.getChannelData(0);
  const duration=pcm.length/buffer.sampleRate;
  const bytes=pcm.byteLength*(buffer.numberOfChannels||1)+levels.byteLength+
    (lips?.byteLength??0)+(jaw?.byteLength??0)+(spread?.byteLength??0);
  return {buffer,duration,levels,jaw,spread,lips,bytes,narrator};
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
    const narrator=file.startsWith('narrator/');
    async function decode(cache){
      const response=await fetch(url,{signal,cache});
      if(!response.ok)throw Error('Unavailable dialogue');
      const bytes=await response.arrayBuffer();
      return Promise.all([narrator?null:lipCues(bytes),ctx.decodeAudioData(bytes)]);
    }
    // A transient read or decode error would otherwise silence every page
    // of this statement. Retry only the failed clip, before scheduling it.
    const [cues,buffer]=await decode('default').catch(error=>{
      if(signal.aborted)throw error;
      return decode('reload');
    });
    const clip=recording(buffer,narrator,cues);
    if(!cache.has(file)){
      cache.set(file,clip);
      size+=clip.bytes;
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

function narrationParts(row,get,captionOnly){
  if(!Array.isArray(row?.parts))return;
  const caption=captionOnly==='before'?row.parts[0]:captionOnly==='after'?row.parts.at(-1):null;
  const parts=[];
  for(const part of row.parts){
    if(part?.actor===true)parts.push(part);
    // Keep the text span for pageBoundary without playing the direction.
    else if(part?.file&&part===caption)parts.push({narrator:true,duration:0});
    else{
      // The lookup has already expanded the single quantity on this line.
      const files=part?.number===true?row.files:[part?.file];
      if(!validFiles(files))return;
      parts.push(...files);
    }
  }
  return Promise.all(parts.map(part=>typeof part==='string'?get('narrator/'+part):part));
}

// Local takes end at the narrator breaks. The original MP3 offsets and
// fitted mouth cues only apply to the original performance.
async function localReading(ctx,row,name,narration,signal){
  const buffers=await spokenBuffers(ctx,row,name,signal);
  if(!buffers)return;
  const parts=await narration;
  const count=parts===undefined?1:parts?.filter(p=>p.actor).length;
  if(signal.aborted||buffers.length!==count)return;
  const actors=buffers.map(buffer=>recording(buffer,false));
  if(actors.some(clip=>!clip.levels.some(Boolean)))return;
  let i=0;
  return parts?parts.map(part=>part.actor?actors[i++]:part):actors;
}

// A cast recording can span several quotes separated by a stage direction.
// Offsets count only actor audio, across all files in the original reading.
// Require uninterrupted coverage so a stale cue cannot drop or repeat words.
function interleave(actor,parts){
  if(!parts)return;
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
    if(start!==cursor||!Number.isFinite(end)||end<=start||end>duration)return;
    const from=snap(start),to=snap(end);
    let at=0;
    for(const clip of actor){
      const next=at+clip.duration,left=Math.max(at,from),right=Math.min(next,to);
      if(right>left)audio.push({...clip,offset:left-at,duration:right-left,cutEnd:right<next});
      at=next;
    }
    cursor=end;
  }
  if(cursor===duration)return audio;
}

// One passage may span several clips. Keep just the clock boundaries
// for gestures and page turns, independent of the decoded audio.
function voiceRuns(parts){
  const runs=[];
  for(const part of parts){
    const actor=!part.narrator;
    if(runs.at(-1)?.actor===actor)runs.at(-1).end=part.end;
    else runs.push({actor,start:part.start,end:part.end});
  }
  return runs;
}

// Exult can split one continuous reading over multiple pages. Use the
// actual changes of speaker as anchors, then estimate position within
// each voice by the amount of text displayed. Some scripts omit quotes.
function pageBoundary({text,remaining,runs}){
  const position=text.length-remaining.length;
  const spans=[...text.matchAll(/"[^"]*(?:"|$)|[^"]+/g)].filter(m=>m[0].trim());
  if(runs.length===spans.length&&runs.every((r,i)=>r.actor===spans[i][0].startsWith('"'))){
    for(const [i,{start,end}] of runs.entries()){
      const from=spans[i].index,to=spans[i+1]?.index??text.length;
      if(position<=to)return start+(end-start)*(position-from)/(to-from);
    }
  }
  const start=runs[0].start;
  return start+(runs.at(-1).end-start)*position/text.length;
}

// Prefer a nearby breath to changing pages in the middle of a word.
// At 40 samples per second, six quiet frames give a 150 ms pause.
function pageTurn(take){
  const estimate=pageBoundary(take);
  const part=take.parts.find(p=>p.start<estimate&&estimate<p.end);
  if(!part)return estimate; // Already at a clip boundary.
  const {start,end,levels,offset}=part;
  let quiet=0,turn=estimate,distance=.65;
  for(let i=0;i<levels.length;i++){
    if(!levels[i]){quiet++;continue;}
    if(quiet>=6&&quiet<i){
      const time=start+i/40-offset-.1;
      const delta=Math.abs(time-estimate);
      if(time>start&&time<end&&delta<distance){turn=time;distance=delta;}
    }
    quiet=0;
  }
  return turn;
}

// The theft script speaks before removing the companion. A scheduled
// objection can arrive a few milliseconds later, even from the same NPC.
// Match the shared remark, independent of who's still on the party list.
export function departureBark(text,npc){
  return npc>0&&voiceText(text)==='i am leaving!';
}

export function dialogueVoice(ctx){
  const load=recordings(ctx),lookup=castIndex('cast'),narrate=castIndex('narrator');
  // Keep one set of indexes and one bounded clip cache. Each conversation
  // owns its page cursor, sources and cancellation independently.
  const channel=listener=>voiceChannel(ctx,load,lookup,narrate,listener);
  const foreground=channel();
  return Object.assign(foreground,nearbyVoices(ctx,channel,foreground));
}

function voiceChannel(ctx,load,lookup,narrate,listener){
  let current,lastId;
  function finish(resume){
    const take=current;
    current=null;
    clearTimeout(take?.captionTimer);
    take?.release?.(resume);
    take?.controller.abort();
    if(take?.sources?.size){
      const now=ctx.currentTime;
      take.gain.gain.setValueAtTime(1,now);
      take.gain.gain.linearRampToValueAtTime(0,now+.012);
      for(const source of take.sources)source.stop(now+.012);
    }
  }
  function stop(){finish(false);}
  // The engine drops its wait between pages of the very same recording.
  // Keep playing only until the reader advances past its final page.
  function advance(){
    // Item targeting also releases a wait. Discard any page skipped
    // during the farewell, but let the companion finish speaking.
    if(current?.departure){lastId=current.lineId;return;}
    if(!current?.remaining)stop();
    else current.lineId=null;
  }
  function pageRead(lineId){
    const take=current;
    if(!take?.canAdvance||take.lineId!==lineId)return false;
    // A late frame must not flash the last few words past the reader.
    if(ctx.currentTime<take.holdUntil)return false;
    if(!take.sources.size)return true;
    // The final page always waits for every source to end naturally.
    if(!take.remaining)return false;
    take.boundary??=pageTurn(take);
    return ctx.currentTime>=take.boundary;
  }
  async function play({lineId,face,line,portraitFrame,kind='speech',shape,captionOnly,companion},statement){
    if(lastId===lineId)return;
    if(current?.departure&&kind==='bark')return;
    lastId=lineId;
    // A conversation may open immediately. Only play the page that is
    // still on screen when the departure ends. A forced stop cancels it.
    if(current?.departure){
      const resume=await current.departure;
      if(!resume||lastId!==lineId)return;
    }
    const page=voiceText(line),full=voiceText(statement);
    if(kind==='speech'&&page&&current?.face===face&&current.frame===portraitFrame&&
       current.text===full&&current.remaining.startsWith(page)){
      current.remaining=current.remaining.slice(page.length).trimStart();
      current.lineId=lineId;
      current.boundary=null;
      current.holdUntil=ctx.currentTime+.75;
      return;
    }
    stop();
    if(!page||kind==='bark'&&face<0&&shape<0)return;
    // A first page can be just a stage direction. The complete statement
    // determines the reading. Never start midway after a skip.
    if(full&&!full.startsWith(page)&&full.includes(page))return;
    const text=full.startsWith(page)?full:page;
    const take=current={lineId,face,frame:portraitFrame,text,kind,shape,remaining:text.slice(page.length).trimStart(),
      controller:new AbortController(),holdUntil:0};
    if(kind==='bark'&&(companion||departureBark(line,face)))
      take.departure=new Promise(resolve=>{take.release=resolve;});
    try{
      // Load both voices together. Repeated words and split actor takes
      // share one request. Losing the narrator must never silence the NPC.
      const clips=new Map();
      function get(file){
        if(!clips.has(file))clips.set(file,load(file,take.controller.signal));
        return clips.get(file);
      }
      const narration=kind==='speech'?narrate(take).then(row=>{
        if(!row||current!==take)return row;
        if(listener&&!row.parts?.some(part=>part.actor))return null;
        return narrationParts(row,get,captionOnly)??null;
      }).catch(()=>null):null;
      const pinned=kind==='speech'&&petreClip(face,line,statement);
      let files,reading;
      if(companion)files=[companion.file];
      else if(pinned)files=['petre/'+pinned+'.mp3'];
      else if(face===281&&kind==='speech'&&growls.has(voiceId(text)))files=[growls.get(voiceId(text))];
      else{
        const row=await lookup(take);
        if(current!==take)return;
        files=validFiles(row?.files)?row.files.map(name=>'cast/'+name):[];
        const name=kind==='speech'&&globalThis.window?.ultimaSpokenName&&addressedPlayer(row,text);
        if(name){
          reading=await localReading(ctx,row,name,narration,take.controller.signal);
          if(current!==take)return;
        }
      }
      let audio=reading;
      if(!reading){
        const [actor,parts]=await Promise.all([Promise.all(files.map(get)),narration]);
        if(current!==take)return;
        // An actor-only fallback for failed narration leaves unread text.
        reading=parts===undefined?actor:interleave(actor,parts);
        audio=reading??actor;
      }
      if(!audio.length){finish(true);return;}
      take.canAdvance=kind==='speech'&&!!reading;
      const gain=take.gain=ctx.createGain();
      gain.connect(listener?.input??ctx.destination);
      take.sources=new Set();
      take.parts=[];
      // Schedule against one audio clock, not successive onended events.
      // Leave a little lead time to submit the entire sequence together.
      const now=ctx.currentTime;
      let start=listener?listener.start:now+(audio.length>1 ? .015 : 0);
      take.speechEnd=start;
      for(const part of audio){
        const {buffer,levels,jaw,spread,lips,narrator,cutEnd}=part;
        let {duration,offset=0}=part;
        if(listener){
          // Enter at the word now being spoken, including time spent loading.
          // The reader hears stage directions. Bystanders hear that pause.
          const elapsed=Math.max(0,now-start);
          if(narrator||elapsed>=duration){start+=duration;continue;}
          offset+=elapsed;
          duration-=elapsed;
          start+=elapsed;
        }
        if(!narrator)take.speechEnd=start+duration;
        take.parts.push({start,end:start+duration,levels,jaw,spread,lips,narrator,offset});
        if(!duration)continue;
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
        source.onended=()=>{
          take.sources.delete(source);
          if(!take.sources.size){
            take.parts=[];
            if(current===take&&take.departure)finish(true);
          }
        };
        source.start(start,offset,duration);
        start+=duration;
      }
      if(kind==='speech'&&!listener){
        take.runs=voiceRuns(take.parts);
        take.directions=take.runs.filter(run=>!run.actor);
      }
      return start-now;
    }catch{
      // Even if a clip is missing, give its subtitle a full turn before
      // releasing the other companions queued in this same engine tick.
      if(current===take&&companion)take.captionTimer=setTimeout(()=>finish(true),companion.captionMs??2900);
      else if(current===take)finish(true); // keep normal text and animation
    }
  }
  // Sample the fitted face and the original voice level at the same instant,
  // including the offset when a narrator interrupts the actor's recording.
  function level(delivery){
    if(!current)return;
    if(current.departure&&lastId!==current.lineId)return 0;
    const now=ctx.currentTime;
    const part=current.parts?.find(p=>now>=p.start&&now<p.end);
    if(!part||part.narrator)return 0;
    const seconds=now-part.start+part.offset,t=seconds*40,i=Math.floor(t),a=part.levels;
    if(delivery&&part.lips)sampleLips(part.lips,seconds,delivery);
    else if(delivery){
      delivery.jaw=shapeAt(part.jaw,i,t-i);
      delivery.spread=shapeAt(part.spread,i,t-i);
    }
    return (a[i]||0)*(1-t+i)+(a[i+1]||0)*(t-i);
  }
  // A pause between words is silent too. Wait for the last spoken word,
  // even when loading takes a while or only the actor recording is available.
  function sinceSpeech(){
    if(current)return ctx.currentTime-(current.speechEnd??Infinity);
  }
  // Each direction belongs to a narrator passage in the full statement.
  // Hold while loading, but allow text timing if narration was unavailable.
  function directionAge(index,fraction=0){
    if(current?.kind!=='speech')return;
    if(!current.directions)return -Infinity;
    const run=current.directions[index];
    if(run)return ctx.currentTime-(run.start+fraction*(run.end-run.start));
  }
  return {play,advance,stop,level,sinceSpeech,directionAge,pageRead,
    get playing(){return !!current?.sources?.size;},
    get departure(){return current?.departure;},
    get statement(){if(current?.kind==='speech')return current.text;},
    get reading(){return current?.kind==='speech'||!!current?.departure;}};
}
