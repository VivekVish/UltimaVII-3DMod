import {trentDirections,trentCue} from './trent-dialogue.js';

// A passage is the narrator's part of a statement, between two turns
// of the actor's voice. Match actions only inside those passages. Include
// descriptions ("with a smile") as well as verbs ("she smiles").
const actions=[
  ['smile',/\b(?:smiles?(?! (?:fades|disappears))|smiling|grins?|grinning|beams|beaming|smirks?|smirking|leering)\b/gi],
  ['frown',/\b(?:frowns?|frowning|scowls?|scowling|pouts?|pouting|sneers?|sneering|snarls|glares?|glaring|glowering|scoffs|sour face)\b/gi],
  ['wince',/\b(?:winces|grimaces?|wrinkles? (?:his|her) face|(?:jaw|face) tightens|expression of pain|face filled with pain|clenched teeth|shudders)\b/gi],
  ['wink',/\bwink(?:s|ing)?\b/gi],
  ['nod',/\b(?:nods|nodding|(?:a|big|slight|curt) nod|nod (?:his|her) head)\b/gi],
  ['shake',/\bshak(?:es|ing) (?:his|her|its|their) heads?\b/gi],
  ['tilt',/\b(?:tilts|cocks) (?:his|her|its) head\b/gi],
  ['shrug',/\b(?:shrug(?:s|ging)|raises (?:his|her) shoulders)\b/gi],
  ['sweep',/\bmoves his hands in a sweeping gesture\b/gi],
  ['bow',/\b(?:bows(?! (?:his|her) head)|bowing|(?:small|slight|short|deep|actors) bow|curts(?:ies|eys?))\b/gi],
  ['laugh',/\b(?:laughs|laughing|(?:a|little|friendly|throaty|evil|short|surprised|sneaky|small) laugh|his laughter|giggles?|giggling|chortles|guffaws|chuckles?|chuckling|snickers|cackle)\b/gi],
  ['sob',/\b(?:sobs?|sobbing|weeps|weeping|crying(?! out)|cry (?:very|for a while)|bawling|lip starts to tremble|Spark cries)\b/gi],
  ['sigh',/\b(?:sighs?|sighing|takes a deep breath|shoulders slump)\b/gi],
  ['gasp',/\b(?:gasps?|jaw drops|mouth hangs open|yawns?|yawning)\b/gi],
  ['blush',/\b(?:blush(?:es|ing)?|turns (?:beet |as )?red|embarrassed|embarrassment)\b/gi],
  ['pale',/\b(?:face has lost all colou?r|ashen pal+or)\b/gi],
  ['blink',/\b(?:blinks|blinking|eyes blink|bats (?:his|her) eyelashes)\b/gi],
  ['close',/\b(?:(?:closes|shuts) (?:his|her|its) eyes|eyes close)\b/gi],
  ['squint',/\b(?:squints?|squinting|eyes narrow(?:ed)?|narrows (?:his|her) eyes|brow (?:narrows|narrowing))\b/gi],
  ['wide',/\b(?:eyes (?:open wide|pop open|wide(?:n|ned|ning)?|grow wide|are big|are wild with fright)|opens wide|go wide|wide[- ]eye[ds]|surprised expression|in (?:mock )?surprise|taken aback|dumbfounded|look of horror)\b/gi],
  ['wide',/\b(?:(?:seems|looks|appears) (?:genuinely |truly )?(?:surprised|astonished)|(?:registers|with|by|conceal his|mixture of) (?:joyous )?surprise|shocked (?:look|expression)|shock covers)\b/gi],
  ['brow',/\brais(?:es|ing) (?:his|her) eyebrows\b/gi],
  ['eyebrow',/\brais(?:es|ing) (?:one|an) eyebrow\b/gi],
  ['wiggle',/\bwiggles his eyebrows\b/gi],
  ['furrow',/\b(?:brow creases|furrowed brow|creases [^.]{0,24}brow|face wrinkles in displeasure|expression darkens)\b/gi],
  ['roll',/\b(?:rolls (?:his|her) eyes(?! to the floor)|eyes roll up)\b/gi],
  ['down',/\b(?:(?:looks?|looking|glances|glancing|stares) (?:back )?down(?! (?:his|her) nose)|(?:lowers|bows|hangs) (?:his|her|its) (?:head|eyes|gaze)|rolls his eyes to the floor|eyes (?:downcast|fix upon the floor)|lowered head)\b/gi],
  ['up',/\b(?:(?:looks?|looking|glances|glancing) (?:back )?up(?! and down)|(?:raises|lifts) (?:his|her|its?) (?:head|eyes))\b/gi],
  ['aside',/\b(?:(?:looks|turns|turning|turns (?:his|her) (?:eyes|face)) away|glanc(?:es|ing) around|another glance|turns to (?:his|her) (?:left|right))\b/gi],
  ['dart',/\beyes (?:slowly )?(?:dart|shift) (?:back and forth|quickly from left to right|from you to the package)\b/gi],
  ['cough',/\b(?:coughs?|coughing|sneezes|clears (?:his|her) throat)\b/gi],
  ['sniff',/\b(?:snorts|sniffs(?! for a moment))\b/gi],
  ['puzzled',/\b(?:puzzled|confused|in puzzlement|quizzical(?:l)?y|incredulous)\b/gi],
  ['sad',/\b(?:face (?:falls|turns sad|is etched with sorrow)|(?:looks?|appears?) (?:deeply |very |a (?:bit|little) |profoundly )?(?:sad|saddened|downcast|disappointed|upset|distressed|worried|troubled|weary)|(?:concerned|remorseful) expression|downcast look|look of concern|extreme sorrow)\b/gi],
  ['sad',/\b(?:(?:might|may|about to|urge to) cry(?! out)|tears (?:are visible )?in (?:his|her) eyes|tears filling|eyes begin to mist|chokes? back her tears|wipes (?:away a tear|the tears)|tear (?:glistens|slips))\b/gi],
  ['stern',/\b(?:(?:sour|stern|bitter|very serious|unhappy) (?:look|expression)|look of (?:disgust|indignation)|(?:looks|quite) angry|anger (?:crosses|flashes)|face becomes stern|sulking|eyes you coldly)\b/gi],
  ['bright',/\b(?:(?:eyes|face) lights? up|(?:face|eyes) brightens?|face fills with pride|eyes (?:twinkl(?:e|ing)|sparkle|gleam)|(?:looks|appears) relieved|(?:friendly|gleeful|pleasant|mirthful) expression|cannot keep a straight face)\b/gi]
];

// In a few exchanges the script keeps one portrait up while a companion
// reacts. A bystander gets only the movement, never the speaker's audio.
function performers(face,stage,kind){
  if(face===4&&kind==='wink'&&/Jaana winks/i.test(stage))return [5];
  if(face===116&&/Trellek smiles/i.test(stage))return [6];
  if(face===1&&kind==='nod'&&/Constance nods/i.test(stage))return [133];
  if(face===1&&kind==='aside'&&/Shamino grunts/i.test(stage))return [3];
  if(face===1&&kind==='bow'&&/returns the gesture/i.test(stage))return [1,104];
  if(face===30&&kind==='blush'&&/Shamino turns red/i.test(stage))return [3];
  if(face===140&&/she turns away, giggling/i.test(stage)&&kind!=='bright')return [145];
  if(face===239&&kind==='wince'&&/Malloy to wrinkle/i.test(stage))return [243];
  if(face===243&&kind==='laugh'&&/Owings breaks into/i.test(stage))return [239];
  if((face===239||face===243)&&kind==='sob'&&/both (?:unable|of them)/i.test(stage))return [239,243];
  if(face===233&&kind==='bow'&&/actors bow/i.test(stage))return [233,234,235];
  return [face];
}

// Don't make the subject of a conversation impersonate someone else,
// take a command, or laugh because the player did.
function describesActor(stage,kind,index,name,face){
  const before=stage.slice(0,index);
  if(/\b(?:you|thou|I|we|they)\s+$/i.test(before)&&!/\b(?:before you|eyes until they)\s+$/i.test(before))return false;
  if(/\b(?:do(?:es)? not|doesn't|never|without|refuses to|cannot|can't)\s+$/i.test(before))return false;
  if(!before&&/^(?:smile|grin|frown|wink|sigh|blink|gasp|shrug)\b/i.test(stage))return false;
  if(kind==='laugh'&&face===25&&/^chuckles\b/i.test(stage.slice(index)))return false;
  if(kind==='laugh'&&/\b(?:about to|suppressing|hearing that|they were all) $/i.test(before))return false;
  if(kind==='sob'&&/(?:has been |urge to )$/i.test(before))return false;
  const who=before.match(/^([A-Z][\w'-]*?)('s)? $/)?.[1];
  if(who&&name&&/^[A-Z]/.test(name)&&!/^(?:She|He|His|Her|The|A|An|It|Then|Just|Finally|Suddenly|With|Now|As|After|Before|Through|Again)$/i.test(who)
    &&!/^(?:Stranger|Unknown)$/i.test(name)){
    const clean=s=>s.toLowerCase().replace(/[^a-z]/g,'');
    if(clean(who)!==clean(name))return false;
  }
  return true;
}

function gestures(stage,face,name){
  const events=[];
  if(face===142)trentDirections(stage,events);
  for(const [kind,pattern] of actions){
    if(kind==='sweep'&&face!==247)continue;
    for(const {index,0:word} of stage.matchAll(pattern)){
      const actors=performers(face,stage,kind);
      if(actors[0]===face&&!describesActor(stage,kind,index,name,face))continue;
      const nearby=stage.slice(Math.max(0,index-22),index+word.length+20);
      const soft=/\b(?:half|partial|wan|faint|slight|slightly|hint|briefly|little|delicate|sadly|shyly|gently|suppress\w*)\b/i.test(nearby);
      // Treat a short "smiles and nods" as one beat. A following
      // "then" or a new sentence gives the next gesture its own time.
      const opening=index<=22&&!/(?:[.!?]|\s+then\b)/i.test(stage.slice(0,index));
      const time=opening?0:(index-5)/(stage.length+3);
      const subtle=soft||/^embarrass/i.test(word);
      for(const actor of actors)events.push({actor,kind,index,time,amount:subtle?.58:1,
        brief:/\b(?:briefly|for a moment|for an instant|fades|melts away|turns serious|quickly recovers)\b/i.test(stage),
        slow:/\bslowly\b/i.test(nearby),repeat:/\b(?:several times|furiously|couple of times|eyelashes)\b/i.test(nearby)});
    }
  }
  return events.sort((a,b)=>a.index-b.index);
}

// Some statements begin mid-quotation. In particular the last quote
// can be the only one on a page. Two of Rankin's lines have an extra quote.
function passages(text,face){
  let line=text.replace(/[“”]/g,'"').replace(/^\[(?=")/,'');
  if(face===250&&/^"he grins,[^"]+\s"i am/i.test(line))line=line.slice(1);
  if(face===250&&/he seems genuinely surprised/i.test(line))line=line.replace(/\."(?= Then I guess)/i,'.');
  if(face===235&&/^Dustin puts/i.test(line))line=line.replace(/"death"/i,'death');
  if(face===54&&/damsel's sigh\."$/i.test(line))line='"'+line;
  if(/^[^"]+[,.?!]"\s+[a-z]/i.test(line))line='"'+line;
  return line.split('"');
}

// Resolve once per page. Preserve the full reading's narrator indices
// when the original text box wraps a long statement across several pages.
export function expressionPlan(text,face,name){
  const parts=passages(text,face),events=[],words=[],intervals=[];
  let run=0,delay=0;
  for(const [i,part] of parts.entries()){
    const phrase=part.trim();
    if(!/[a-z0-9]/i.test(phrase))continue;
    const seconds=Math.min(6,phrase.split(/\s+/).length*.28);
    if(i%2){
      words.push(phrase);
      intervals.push({from:delay,to:delay+seconds});
      delay+=seconds;
      continue;
    }
    for(const event of gestures(phrase,face,name)){
      event.run=run;
      event.delay=delay+event.time*seconds;
      events.push(event);
    }
    run++;
    delay+=seconds;
  }
  return {events,spoken:words.join(' '),intervals};
}

const {sin,PI,min}=Math;
function lift(t,length){
  return Math.max(0,Math.min(1,t/.36,(length-t)/.86));
}
function pulse(t,duration){
  return t>=0&&t<duration?sin(PI*t/duration)**2:0;
}
function pose(out,{kind,amount,brief,slow,repeat},t){
  const hold=lift(t,brief?1.7:3.2)*amount;
  const beat=pulse(t,slow?1.48:.92)*amount;
  switch(kind){
    case 'smile': if(hold)out.smile=hold; break;
    case 'frown': if(hold)out.smile=-.86*hold; break;
    case 'wink':
      if(t>.23&&t<.63)out.wink=min(1,(t-.23)/.11,(.63-t)/.14);
      break;
    case 'nod':{
      const nod=repeat?pulse(t%.55,.55)*(t<1.1):beat;
      if(nod)out.nod=nod;
      break;
    }
    case 'shake':{
      const u=t/(slow?2:1.28);
      if(u<1)out.shake=amount*sin(PI*u)*sin(4*PI*u);
      break;
    }
    case 'tilt': if(hold)out.tilt=hold; break;
    case 'shrug': if(beat)out.shrug=beat; break;
    case 'sweep': out.sweepAge=t; break;
    case 'bow': if(t<1.68)out.bow=amount*pulse(t,1.68); break;
    case 'laugh': case 'sob':{
      const strength=lift(t,kind==='sob'?3.2:2.25)*amount;
      if(!strength)break;
      out[kind]=strength*(.22+.78*sin(t*(kind==='sob'?6.5:10))**2);
      out.smile=kind==='sob'?-.82*strength:strength;
      break;
    }
    case 'sigh': if(t<1.8)out.sigh=amount*pulse(t,1.8); break;
    case 'blush': if(hold)out.blush=hold; break;
    case 'pale': if(hold)out.blush=-.74*hold; break;
    case 'blink':{
      const close=pulse(t-.14,slow?.93:.31)+(repeat?pulse(t-.57,.31):0);
      if(close)out.blink=close;
      break;
    }
    case 'close': if(hold)out.blink=hold; break;
    case 'squint': if(hold){out.blink=.52*hold;out.brow=-.77*hold;} break;
    case 'gasp': if(beat){out.gasp=beat;out.brow=beat;} break;
    case 'wide': case 'brow': if(hold)out.brow=hold; break;
    case 'eyebrow': if(hold)out.eyebrow=hold; break;
    case 'wiggle': if(t<1.3)out.brow=sin(PI*t/1.3)*sin(t*15); break;
    case 'furrow': case 'stern': if(hold){out.brow=-hold;out.smile=-.56*hold;} break;
    case 'roll': if(beat){out.roll=beat;out.glance=.73*beat*sin(6*t);} break;
    case 'up': case 'down':
      if(hold){out.pitch=(kind==='down'?.78:-.59)*hold;out.roll=-out.pitch;}
      break;
    case 'aside': if(hold)out.glance=hold; break;
    case 'dart': if(hold)out.glance=hold*sin(8*t); break;
    case 'sniff': if(beat){out.pitch=-.42*beat;out.blink=.33*beat;} break;
    case 'cough':{
      const cough=pulse(t,.49)+(repeat?pulse(t-.51,.49):0);
      if(cough){out.pitch=.63*cough;out.blink=.88*cough;out.gasp=.48*cough;}
      break;
    }
    case 'puzzled': if(hold){out.tilt=.73*hold;out.brow=.72*hold;} break;
    case 'wince': if(beat){out.blink=.82*beat;out.smile=-beat;out.tilt=-.55*beat;} break;
    case 'sad': if(hold){out.smile=-.68*hold;out.pitch=.48*hold;} break;
    case 'bright': if(hold){out.smile=.71*hold;out.brow=.45*hold;} break;
  }
}

export function playExpressions(plan,face,voice,age,result){
  for(const event of plan.events){
    const t=voice?.directionAge?.(event.run,event.time)??age-event.delay;
    if(event.kind==='trent'){
      if(t>=0)trentCue(result,event,t,voice);
      continue;
    }
    if(t<=0||t>=3.2)continue;
    let out=result;
    if(event.actor!==face){
      result.reactions??={};
      out=result.reactions[event.actor]??={};
    }
    pose(out,event,t);
  }
}
