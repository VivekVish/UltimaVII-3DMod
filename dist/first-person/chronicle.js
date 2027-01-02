import {createCaveMap} from './atlas-caves.js';
import {fellowshipChest,inDestard} from './journal-destard.js';
import {beeMouth} from './bee-cave.js';
import {carpetMarker} from './carpet-marker.js';
import {vehicleMarkers} from './vehicle-markers.js';
import {boardingAnkh,sailedBefore} from './journal-ankh.js';
import {gatePortrait,portraitName} from './conversation-motion.js';
import {terfinStatement} from './journal-terfin.js';
import {shrineSpeaker,golemName,dragonName,arcadionName,mageName} from './fire-isle.js';

// A conversation is a usecode exchange, not a set of subtitles. Record
// whole statements and only the replies that the game actually accepted.
// This data travels inside the current save's notebook, never localStorage.
const validPlace=p=>!!p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&
  p.x>=0&&p.x<3072&&p.y>=0&&p.y<3072;
export const samePoint=(a,b)=>a?.x===b?.x&&a?.y===b?.y&&a?.name===b?.name&&a?.npc===b?.npc;
export const activeStep=quest=>quest?.steps.find(step=>!step.done);

// The script sometimes puts the reaction on a line of its own, and
// sometimes embeds it in the answer. Batlin recognizes the Cube and
// leaves instead. Do not infer honesty from a mere mention of the Cube.
export function cubeReaction(line){
  return !line.reply&&(/\b(?:the|your) cube vibrates?\b/i.test(line.text)||
    line.face===26&&line.text.includes('Thou hast the Cube!'));
}

// Use the identity learned in a two-way surface conversation. Portraits
// also stand for apparitions, scripted interjections and unnamed strangers.
export function knownSpeaker(talk,history){
  if(talk.map!==0||talk.dungeon)return;
  const npc=talk.lines[0]?.face;
  if(!Number.isInteger(npc)||npc<1||npc>255||gatePortrait(npc,talk))return;
  const name=talk.lines.findLast(l=>l.face===npc&&!l.reply&&l.speaker!=='Stranger')?.speaker.replaceAll('_',' ');
  if(!name||!/[A-Z]/.test(name[0])||name.length>32)return;
  // An unsolicited update (e.g. Camille's appeal) can end before the
  // player has a reply. Only reuse a contact established in this save.
  if(!talk.lines.some(l=>l.reply)){
    for(const prior of history??[]){
      if(prior===talk||prior.lines[0]?.face!==npc)continue;
      const met=knownSpeaker(prior);
      if(met?.name===name)return met;
    }
    return;
  }
  return {npc,name};
}

export function locateSpeaker(speaker,guide){
  if(!speaker)return;
  const pos=guide(speaker.npc);
  const point={...speaker,x:pos%4096,y:Math.floor(pos/4096)};
  if(Number.isInteger(pos)&&validPlace(point))return point;
}

// Supply lists can name a building before we've met its occupant. Once
// introduced, reuse the same moving pin as the conversation index.
export function supplyDestination(talks,place,contact,guide){
  for(let i=talks.length-1;i>=0;i--){
    const speaker=knownSpeaker(talks[i]);
    if(speaker?.name===contact)return locateSpeaker(speaker,guide)??place;
  }
  return place;
}

// A first visit still leads to a building. Within sight of the destination,
// let the normal approach and talk controls follow the merchant in the room.
// Never persist a new acquaintance or look up their remote schedule here.
const suppliers=[
  ['Rudyom',1638,1255,74],['Nystul',930,1177,24,40],['Mariah',2682,1546,153],
  ['Castle Britannia',936,1169,23,40]
];
export function nearbySupplier(point,at){
  if(!point||point.npc||at?.map!==0||at.dungeon||at.ship||at.vision||at.wizardEye)return;
  const found=suppliers.find(([name,x,y])=>point.name===name&&point.x===x&&point.y===y);
  // Both castle suppliers can be across the courtyard from their pin.
  if(!found||Math.max(Math.abs(at.x-point.x),Math.abs(at.y-point.y))>(found[4]??20))return;
  const npc=found[3],actor=at.actors?.find(o=>o.actor&&o.npc===npc);
  if(actor&&!actor.party&&!actor.hostile&&!actor.hidden&&!actor.invisible&&actor.hp>0&&
      Math.max(Math.abs(actor.x-point.x),Math.abs(actor.y-point.y))<=(found[4]??18))return npc;
}

// Spell vendors quote the regional price in the statement immediately
// before the purchase decision. Skip to choice can hide that entire page.
export function spellQuote(lines,face,answers){
  if(!lines||answers.length!==2||!answers.includes('Yes')||!answers.includes('No'))return;
  const question=lines.at(-1),price=lines.at(-2);
  if(question?.face!==face||price?.face!==face||price?.reply||question?.reply||
      !/^["“]?Agreeable\?["”]?$/.test(question.text))return;
  const quote=/^["“]?The (.+?) spell will cost (\d+) gold\.["”]?$/.exec(price.text);
  if(quote)return {name:quote[1],cost:Number(quote[2])};
}

// The engine pages through each of Batlin's alternatives separately.
// Redisplay the original statements together only while awaiting that reply.
export function decisionPrompt(lines,face,answers,tail){
  if(!lines?.length||!tail||answers.length!==2)return;
  const last=lines.at(-1);
  if(last.reply||last.face!==face)return;
  // A yes/no prompt can start on an earlier subtitle page, including
  // a companion's whispered warning in the middle of another NPC's sermon.
  if(answers.includes('Yes')&&answers.includes('No')&&last.text!==tail&&
    last.text.endsWith(' '+tail))return last.text;
  if(face!==26||!answers.some(a=>a.startsWith('A:'))||
      !answers.some(a=>a.startsWith('B:'))||last.text!==tail)return;
  const parts=[];
  for(let i=lines.length-1;i>=0&&parts.length<8;i--){
    const line=lines[i];
    if(line.reply||line.face!==face)return;
    parts.unshift(line.text);
    if(/^["“]?Question (One|Two|Three|Four|Five|Six|Seven|Eight):/.test(line.text)){
      if(parts.at(-2)?.startsWith('A:')&&tail.startsWith('B:'))
        return [parts.slice(0,-2).join(' '),...parts.slice(-2)].join('\n');
      return;
    }
  }
}

function encode(record){
  const bytes=new TextEncoder().encode(JSON.stringify(record));
  if(bytes.toBase64)return bytes.toBase64();
  let raw='';
  for(let start=0;start<bytes.length;start+=16384)
    raw+=String.fromCharCode(...bytes.subarray(start,start+16384));
  return btoa(raw);
}
function decode(data){
  const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}
const empty=()=>({version:1,talks:[],track:null,point:null,documents:[],leftItems:{},blackrock:{}});
const trackedItems=[797,693,642,'plans','folded',955,'locket',749,815,730,286,636];
// Use the source item from book_mode. Carried and unopened papers, and
// lookalikes with a different quality, must not grant the same discovery.
const validDocument=d=>Array.isArray(d)&&d.length===3&&([642,797].includes(d[0])||
  d[0]===715&&d[1]===0&&d[2]===3)&&
  d.every(Number.isInteger)&&d[1]>=0&&d[1]<64&&d[2]>=0&&d[2]<256;
// 0495 uses three separate face IDs for a single actor. The first
// meeting flag is set even if nobody has introduced the brothers.
export function hydraSpeaker(face,talks){
  if(![280,281,282].includes(face))return;
  const known=talks.some(t=>t.lines.some(l=>l.face===280&&!l.reply&&l.text.includes('My name is Shandu')));
  return (known?['Shandu','Shanda','Shando']:['Hydra · Left','Hydra · Centre','Hydra · Right'])[face-280];
}
// Lord British's equipment offer in 0x417 does not set a global flag.
const royalGrant=line=>line.face===23&&!line.reply&&
  /^["“]?Thou art welcome to any of mine equipment\. I keep it in a locked storeroom here in the castle\. Thou wilt find the key in my study\./.test(line.text);
// An ordinary topic list has a farewell. Questions, tests and trade
// submenus need an explicit choice, as do actions mixed in with topics.
const manualReply=/^(?:bye|leave|join|buy|sell|trade|heal|cure|resurrect|train|pay|give|donate|return venom|report|sail|depart|attack|fight|steal|gamble|bet|hire|rent|sleep|rest|nothing)\b/;

// Two scripts leave the guest's portrait up after their last line.
// In 040F Amanda only interrupts *after* Eiko has answered. In 0895
// Adjhar greets Bollux once, before the first choice is offered.
function returningSpeaker(lines,face,index){
  if(face===48&&lines[0]?.face===15&&lines[index-1]?.reply&&
      lines.slice(0,index).some(l=>l.reply&&l.text==='Stay thine hand!'))return lines[0];
  if(face===288&&lines[0]?.face===289&&lines.slice(0,index).some(l=>l.reply))return lines[0];
}

// Publish only words already spoken, accepted replies and the meeting
// details used by the journal. The save also contains private pins, clues
// and travel history, so never send the chronicle object itself.
function conversationFeed(talks){
  const changes=[],encoder=new TextEncoder(),source={};
  function append(id,talk,line,first){
    const {x,y,map,dungeon,day,hour,minute,player}=talk;
    const event={id,speaker:line.speaker,text:line.text};
    if(line.reply){event.reply=true;event.speaker=player||'Host';}
    else event.face=line.face;
    if(first)event.meeting={x,y,map,dungeon,day,hour,minute,player};
    changes.push({event,size:encoder.encode(JSON.stringify(event)).length+1});
  }
  talks.forEach((talk,id)=>talk.lines.forEach((line,i)=>append(id,talk,line,i===0)));
  return {
    add(talk,line){
      // A speaker can return to a conversation after several other
      // players have started theirs. Slots can be reused on disconnect.
      append(talks.lastIndexOf(talk),talk,line,talk.lines.length===1);
    },
    share(view){
      const fresh=view.talkCursor?.source!==source;
      if(fresh)view.talkCursor={source,next:0};
      const cursor=view.talkCursor,from=cursor.next;
      if(!fresh&&from===changes.length)return;
      // Backfill late joiners in small batches alongside the game frames.
      // Keep a single statement intact, including one spanning many pages.
      const lines=[];
      let size=0;
      while(cursor.next<changes.length){
        const next=changes[cursor.next];
        if(lines.length&&size+next.size>12000)break;
        lines.push(next.event);
        size+=next.size;
        cursor.next++;
      }
      return {from,lines};
    }
  };
}

export function createChronicle(engine,clean){
  const caves=createCaveMap(),carpet=carpetMarker(engine),vehicles=vehicleMarkers(engine);
  // Seed co-op from the host's existing map records once per world. Tile
  // zero is valid, so reserve 0 for an unknown vehicle. The engine checks
  // the party's actual deeds before sharing any of these positions.
  engine.fpVehicleIndex=key=>{
    const p=key===840?carpet.location:vehicles.position(key);
    return p?1+p.x+p.y*3072:0;
  };
  engine.fpVehicleParked=(key,x,y)=>{
    if(key===840)carpet.load({x,y});
    else vehicles.park(key,x,y);
  };
  let record=empty(),active=null,speaking,partner,restored=true;
  // The campaign remembers every encounter, but corrections, answers
  // and the next suggested topic belong to the current conversation.
  const conversations=[];
  let slot=0,players=[],feed,revision=0;
  function append(line){
    active.lines.push(line);
    feed?.add(active,line);
    revision++;
  }
  engine.fpTranscriptContext=next=>{
    if(slot===next)return;
    conversations[slot]={active,speaking,partner};
    ({active,speaking,partner}=conversations[next]??{});
    slot=next;
  };
  // The engine calls this only after a successful drop, placement or
  // transfer into a world container. Keep coordinates, never object IDs.
  engine.fpLeftItem=(shape,x,y,z,map,dungeon,stored,quality,frame)=>{
    if(shape===955&&frame===2)shape='locket';
    // Keep the existing 797 key for contracts in older saves. The
    // ship plans and the folded note can be left in separate places.
    if(shape===797&&quality!=null){
      if(quality===11)shape='plans';
      else if(quality===10)shape='folded';
      else if(quality!==3)return;
    }
    if(!trackedItems.includes(shape)||!validPlace({x,y})||!Number.isInteger(z)||z<0||z>255||
      !Number.isInteger(map)||map<0||map>255||![0,1].includes(dungeon)||![0,1].includes(stored))return;
    record.leftItems[shape]={x,y,z,map,dungeon,stored};
  };
  engine.fpRoyalGift=false;
  engine.fpHeardIskander=()=>record.talks.some(t=>t.lines.some(line=>line.face===107&&
    !line.reply&&line.text.includes('I killed Kalideth in self-defense')));
  engine.fpReadChronicle=encoded=>{
    conversations.length=0;
    feed=undefined;
    revision++;
    slot=0;
    active=null;
    restored=true;
    record=empty();
    caves.load();
    carpet.load();
    vehicles.reset();
    engine.fpRoyalGift=false;
    if(!encoded)return;
    try{
      const saved=decode(encoded);
      if(saved?.version!==1||!Array.isArray(saved.talks))return;
      record.talks=saved.talks.filter(t=>validPlace(t)&&Array.isArray(t.lines)&&t.lines.length&&
        t.lines.every(line=>typeof line?.text==='string'&&typeof line.speaker==='string'));
      for(const talk of record.talks)if(typeof talk.player!=='string')delete talk.player;
      for(const talk of record.talks)for(const [i,line] of talk.lines.entries()){
        if(line.reply)continue;
        const lead=returningSpeaker(talk.lines,line.face,i);
        if(lead)line.face=lead.face;
        line.speaker=portraitName(line.face,talk,line.text)??lead?.speaker??line.speaker;
      }
      engine.fpRoyalGift=record.talks.some(t=>t.lines.some(royalGrant));
      if(Array.isArray(saved.documents))record.documents=saved.documents.filter(validDocument);
      if(typeof saved.workshop==='boolean')record.workshop=saved.workshop;
      if(saved.blackrock?.empty===true)record.blackrock.empty=true;
      if(saved.blackrock?.preferMine===true)record.blackrock.preferMine=true;
      const placed=saved.blackrock?.placed;
      if(Number.isInteger(placed)&&placed>=0&&placed<=4)record.blackrock.placed=placed;
      if(saved.destardSearched===true)record.destardSearched=true;
      if(typeof saved.sailedAnkh==='boolean')record.sailedAnkh=saved.sailedAnkh;
      if(Array.isArray(saved.visits))record.visits=[220,226,240].filter(id=>saved.visits.includes(id));
      if(Array.isArray(saved.sawmill))
        record.sawmill=['north','south'].filter(side=>saved.sawmill.includes(side));
      for(const shape of trackedItems){
        const spot=saved.leftItems?.[shape];
        if(spot)engine.fpLeftItem(shape,spot.x,spot.y,spot.z,spot.map,spot.dungeon,spot.stored);
      }
      if(record.leftItems[730]&&saved.leftItems[730].cradled===true)record.leftItems[730].cradled=true;
      if(typeof saved.track==='string')record.track=saved.track;
      if(validPlace(saved.point)&&typeof saved.point.name==='string'){
        const {name,x,y,npc}=saved.point;
        record.point={name,x,y};
        if(!record.track&&npc&&record.talks.some(t=>{
          const speaker=knownSpeaker(t);
          return speaker?.npc===npc&&speaker.name===name;
        }))record.point.npc=npc;
      }
      caves.load(saved.caves);
      carpet.load(saved.carpet);
    }catch{/* Missing or malformed optional history must never block a game load. */}
  };
  engine.fpWriteChronicle=()=>encode({...record,caves:caves.save(),carpet:carpet.save()});
  engine.fpStatement=(raw,name,words,day,hour,minute,x,y,map,dungeon)=>{
    const text=terfinStatement(raw,clean(words),engine);
    if(!text)return;
    if(!active){
      speaking=partner=undefined;
      active={day,hour,minute,x,y,map,dungeon,lines:[]};
      const player=players.find(p=>p.slot===slot)?.name;
      if(player)active.player=player;
      record.talks.push(active);
    }
    const lead=returningSpeaker(active.lines,raw,active.lines.length);
    const face=lead?.face??raw;
    const speaker=portraitName(face,active,text)||shrineSpeaker(face,engine.fpPortraitFrame)?.name||
      golemName(face,engine)||dragonName(face,engine)||arcadionName(face,engine)||mageName(face,engine)||
      hydraSpeaker(face,record.talks)||lead?.speaker||clean(name)?.replaceAll('_',' ')||'Stranger';
    const multiple=!!speaking&&(speaking.multiple||speaking.face!==face);
    speaking={raw,face,name:speaker,multiple};
    const line={face,speaker,text};
    // Keep the original contact's latest words and introduction through
    // other speakers' pages. Portrait frames are only needed for this visit.
    if(face>0&&face!==5000&&(!partner||partner.face===face))
      partner={...line,portraitFrame:engine.fpPortraitFrame};
    append(line);
    if(royalGrant(line))engine.fpRoyalGift=true;
  };
  engine.fpReplyAccepted=words=>{
    const text=clean(words);
    if(active&&text)append({reply:true,speaker:active.player||'You',text});
  };
  engine.fpConversationEnded=()=>{active=null;};
  const read=(shape,frame=-1,quality=-1)=>record.documents.some(([s,f,q])=>
    shape===s&&(frame===-1||frame===f)&&(quality===-1||quality===q));
  return {
    caves,carpet,vehicles,
    roster(next){
      players=next;
      if(!next.length)feed=undefined;
    },
    share(view){return (feed??=conversationFeed(record.talks)).share(view);},
    get revision(){return revision;},
    // Watch the handover before the next movement or deferred quicksave.
    // A journal refresh can come too late to recognize the original berth.
    observeTravel(at,objects){
      carpet.observe(at);
      vehicles.observe(at,objects);
      if(!record.sailedAnkh&&boardingAnkh(at))record.sailedAnkh=true;
      // The visit flag fires in the tunnel. Only remember an actual
      // search of the marked chest, never the scene-specific handle.
      if(at.loot&&inDestard(at)&&objects?.some(o=>o.id===at.loot&&fellowshipChest(o)))
        record.destardSearched=true;
    },
    get destardSearched(){return !!record.destardSearched;},
    get sailedAnkh(){return record.sailedAnkh??=sailedBefore(engine.FS,vehicles.saved);},
    read,
    // The engine records a whole statement before showing its wrapped
    // pages. Keep its identity through page waits and accepted replies.
    get speaking(){return active?speaking:undefined;},
    choiceSpeaker(answers){
      if(!active||!partner||speaking.face===partner.face||!answers.length)return;
      // Keep scripted tests and a companion's own questions with them.
      // An aside can also fall between our contact's question and Yes/No.
      if(answers.some(a=>/^[ab]:/i.test(a)))return;
      if(answers.includes('Yes')&&answers.includes('No')){
        const question=active.lines.findLast(l=>l.reply||l.text.includes('?'));
        if(question?.face!==partner.face)return;
      }
      return partner;
    },
    nextTopic(answers,omitted){
      const topic=text=>clean(text).toLowerCase();
      const topics=answers.map((text,i)=>i===omitted?'':topic(text));
      const bye=topics.indexOf('bye');
      if(!active||bye<0||topics.some(t=>/^(yes$|no$|[ab]:)/.test(t)))return -1;
      // Use accepted replies in this exchange. Asking about a subject can
      // reorder the list, add new topics or leave the same one at the top.
      const asked=new Set(active.lines.filter(line=>line.reply).map(line=>topic(line.text)));
      const next=topics.findIndex(t=>t&&!manualReply.test(t)&&!asked.has(t));
      if(next>=0)return next;
      // Actions like buying or joining still count, even though Space skips them.
      return topics.every(t=>!t||t==='bye'||asked.has(t))?bye:-1;
    },
    decisionPrompt:(face,answers,tail)=>decisionPrompt(active?.lines,face,answers,tail),
    spellQuote:(face,answers)=>spellQuote(active?.lines,face,answers),
    sextantSale(face,answers){
      if(face!==173)return;
      const receipt=line=>line?.face===173&&!line.reply&&line.text.includes('Thou mayest take thy sextant!');
      if(receipt(active?.lines.at(-1))&&engine._u7_fp_party_has(650,-1,-1))
        return {note:'Sextant added to party inventory · 20 gold paid'};
      // Older saves can have a receipt while the item is still on display.
      // The shop script offers this topic only while the table has stock.
      const omit=answers.indexOf('sextant');
      if(omit>=0&&record.talks.some(t=>t.lines.some(receipt)))
        return {omit,note:'Already paid. Aim at the sextant between the mirror and the bell and press R to take it.'};
    },
    openedDocument(shape,frame,quality){
      const item=[shape,frame,quality];
      if(validDocument(item)&&!read(...item))record.documents.push(item);
    },
    get talks(){return record.talks;},
    get exchange(){return active?.lines??[];},
    get leftItems(){return record.leftItems;},
    get blackrock(){return record.blackrock;},
    get visits(){return record.visits??[];},
    witness(id){
      record.visits??=[];
      if(!record.visits.includes(id))record.visits.push(id);
    },
    get sawmill(){return record.sawmill??[];},
    examinedVictim(side){
      if(side!=='north'&&side!=='south')return;
      record.sawmill??=[];
      if(!record.sawmill.includes(side))record.sawmill.push(side);
    },
    workshop(ready,at){
      // 06c1 sets up the scene as far away as the road south of town.
      // Remember an actual visit separately from that script trigger.
      if(!ready){record.workshop=false;return false;}
      if(!at||at.vision||at.wizardEye)return !!record.workshop;
      const local=at.map===0&&!at.dungeon&&!at.ship;
      if(local&&at.z===0&&at.x>2215&&at.x<2239&&at.y>=1905&&at.y<1919)
        record.workshop=true;
      // Earlier journals recorded only the script flag. Keep a completed
      // visit for someone already far away when loading an older save.
      if(record.workshop===undefined)
        record.workshop=!local||Math.max(Math.abs(at.x-2230),Math.abs(at.y-1910))>48;
      return record.workshop;
    },
    get track(){return record.track;},
    get point(){return record.point;},
    choose(track,point){
      record.track=track||null;
      record.point=point?{name:point.name,x:point.x,y:point.y}:null;
      if(!track&&point?.npc)record.point.npc=point.npc;
    },
    takeRestore(){
      const fresh=restored;
      restored=false;
      return fresh;
    }
  };
}

export function participants(talk){
  // The first page may still say 'peasant' when an introduction changes
  // the speaker's display name. Keep the last known name for the index.
  const names=new Map();
  for(const {face,speaker,reply} of talk.lines)
    if(!reply&&(!names.has(face)||speaker!=='Stranger'))names.set(face,speaker);
  return [...new Set(names.values())].join(' & ');
}

export function conversationDestination(talk){
  // Taylor (usecode 4f2) mentions the honey before giving directions.
  // Only his actual answer reveals the surface entrance in this exchange.
  if(talk.lines.some(line=>line.face===242&&!line.reply&&
    /^["“]?Bee Cave is located to the southwest of the Abbey\./.test(line.text)))
    return {...beeMouth};
  return null;
}
