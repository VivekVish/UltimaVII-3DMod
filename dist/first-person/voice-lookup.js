// Usecode control characters, smart punctuation and line wrapping do not
// distinguish readings. Keep the words (including stage directions) for
// identification. Only the recorded parts of a statement will be heard.
export function voiceText(text){
  return (text||'').replace(/@|\^(?=.)/g,'').replace(/[“”]/g,'"').replace(/[‘’\x60]/g,"'")
    .replace(/\s+/g,' ').trim().replace(/^\*+|\*+$/g,'').trim().toLowerCase();
}

// Non-cryptographic lookup key. Use two accumulators over UTF-16 units
// and stay within JS safe integers. The exporter checks for collisions.
export function voiceId(text){
  let a=2166136261,b=5381;
  for(let i=0;i<text.length;i++){
    const unit=text.charCodeAt(i);
    a=Math.imul(a^unit,16777619);
    b=Math.imul(b,33)^unit;
  }
  return (b&0x1fffff)*0x100000000+(a>>>0);
}

// The number dictionary contains individual words. In particular 100
// means "hundred", so exactly 100 still needs a leading "one".
function numberWords(n){
  if(n<20)return [n];
  const unit=n>=1000?1000:n>=100?100:10;
  const prefix=unit===10?[n-n%10]:[...numberWords(Math.floor(n/unit)),unit];
  return n%unit?[...prefix,...numberWords(n%unit)]:prefix;
}
function substitute(row,match){
  if(!row.files?.includes('{number}'))return row;
  const files=[];
  let i=0;
  for(const file of row.files){
    if(file!=='{number}'){files.push(file);continue;}
    const amount=match[i++];
    if(!amount)return;
    for(const word of numberWords(Number(amount))){
      const clip=row.numbers?.[word];
      if(!clip)return; // never announce an incorrect price or count
      files.push(clip);
    }
  }
  return {...row,files};
}

// Templates alternate [length, id] literal runs and variable slots.
// Match the complete line with the same greedy bounds as the speech
// exporter. Only numeric slots contribute spoken number clips.
const slotPattern={number:/^\d{1,6}/,value:/^[^"{}]{0,160}/,name:/^[^"!?{}]{1,64}/};
function matchTemplate(parts,text){
  const failed=new Set();
  function visit(i,start){
    const [size,id]=parts[i],end=start+size,slot=parts[i+1];
    if(end>text.length||!slot&&end!==text.length)return;
    const key=i*(text.length+1)+start;
    if(failed.has(key))return;
    failed.add(key);
    if(voiceId(text.slice(start,end))!==id)return;
    if(!slot)return [];
    const token=slotPattern[slot].exec(text.slice(end))?.[0];
    if(token==null)return;
    const min=slot==='value'?0:1;
    for(let n=token.length;n>=min;n--){
      const rest=visit(i+2,end+n);
      if(rest)return slot==='number'?[token.slice(0,n),...rest]:rest;
    }
  }
  return visit(0,0);
}

// Pure lookup, shared by the player and coverage audits. Portrait frames
// distinguish the three keepers of the shrines. Ambient calls use NPC
// numbers, which may be unrelated to the same number on a portrait.
export function createVoiceLookup(lines){
  const groups=new Map();
  const key=(kind,face,frame)=>[kind,face,frame].join('/');
  for(const row of lines){
    const id=key(row.kind??'speech',row.face,row.frame);
    if(!groups.has(id))groups.set(id,{exact:new Map(),templates:[]});
    const group=groups.get(id);
    group.exact.set(row.id,row);
    if(row.pattern)group.templates.push(row);
  }
  function find(group,text){
    if(!group)return;
    const exact=group.exact.get(voiceId(text));
    if(exact)return exact;
    for(const row of group.templates){
      const match=matchTemplate(row.pattern,text);
      if(match)return substitute(row,match);
    }
  }
  return ({face,frame,text,kind='speech'})=>{
    // Imported player appearances use portrait 5000 for the same role.
    if(kind==='speech'&&face===5000)face=0;
    const words=voiceText(text);
    if(!words)return;
    if(frame!=null){
      const row=find(groups.get(key(kind,face,frame)),words);
      if(row)return row;
    }
    return find(groups.get(key(kind,face)),words);
  };
}
