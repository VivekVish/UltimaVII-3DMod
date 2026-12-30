import {townTopics} from './town-topics.js';
import {adventureTopics} from './adventure-topics.js';
import {errandTopics} from './journal-errands.js';
import {courtTopics} from './journal-court.js';
import {jobTopics} from './journal-jobs.js';

// These are menu keys, in the order the script can reveal them. A return
// visit often starts several questions earlier than the journal entry.
// Crossroads (e.g. two separate tasks for Batlin) use the current lead.
const pair=['Elizabeth and Abraham'];
const projects=['job','Abraham','Elizabeth','Special Projects'];
const skara={
  23:['job','homeland','aid','equipment'],
  74:['job','spells'],
  247:({has})=>has(0x1c0)&&!has(0x1d0)&&!has(0x1aa)?
    ['name','need formula','instructions']:['name','questions','Liche'],
  143:({has})=>has(0x1a8)?['cage made','formula','ingredients']:['job','lives','Caine','ingredients'],
  142:({has})=>has(0x1a5)?['What next?']:['name','iron cage','wife','Rowena','ring']
};
const sacrifice=['sacrifice'];
const helmets=['Caddellite','helmet'];
export const questTopics={
  ...townTopics,...adventureTopics,...errandTopics,...courtTopics,...jobTopics,
  trinsic:{
    12:({has})=>has(0x45)?['Pay me now, please']:has(0x5b)?['report']:has(0x48)?['murder']:[],
    2:['murder','find','something','man','hook'],
    13:['murder','knocked','blow','Crown Jewel']
  },
  gates:{12:({has})=>has(0x44)?['job','Trinsic','password']:has(0x45)?['Pay me now, please']:
    has(0x5b)&&has(0x43)&&has(0x40)?['report']:[]},
  ship:{57:['Crown Jewel']},
  jester:{25:['job','Game'],83:['job','destiny']},
  britain:{23:['murder in Britain','ritualistic'],43:['body','opinions','enemies']},
  travellers:{
    16:['murder','Christopher','argument','companions'],
    26:pair,81:pair,167:pair,120:pair,209:pair,250:pair,185:pair,202:pair,251:pair
  },
  minoc:{93:['job','Minoc','murders'],92:['Hook']},
  induction:{
    81:['job','deliver'],
    26:({step})=>step.destard?['chest','join']:['delivered package','package delivered','mission']
  },
  wisps:{
    242:({has})=>has(0x138)?['Emps','Bee Cave']:['job','fauna','wisps'],
    6:({has})=>has(0x158)||has(0x155)?['No permission',"Saralek's idea",'whistle']:
      ['Want honey?','wisps','talk to wisps','go there'],
    98:({has})=>has(0x131)?['Trellek',"Salamon's permission",'wisps']:['job','family','Trellek','join party'],
    101:['job','Trellek'],
    116:['job','Silverleaf','Emps','sign contract'],
    256:({has,step})=>has(0x157)||step.carry===642?['notebook','message']:['job','information','trade'],
    246:({has})=>has(0x196)?['answers']:['notebook','learn'],
    ...skara
  },
  alagner:skara,
  well:{140:sacrifice,142:sacrifice,143:sacrifice,144:sacrifice,145:sacrifice,146:sacrifice,
    147:sacrifice,247:sacrifice,285:sacrifice},
  generators:{
    284:({has,step})=>step.noise?['Cube','noise']:step.fixMagic?['fix magic','Penumbra']:
      !has(0x1d3)?['crisis','mission']:['Moongate','hourglass','Nicodemus'],
    173:['job','House of Items','buy','many fine things','hourglass'],
    102:['hourglass','enchant'],
    150:({step})=>step.shield?['blackrock']:['ether','protect','Tetrahedron','Draxinusom','ring'],
    180:['job','Fellowship','Terfin','give up','selling','Sultan'],
    191:['Ethereal Ring'],
    248:helmets,87:helmets,249:['name','North East sea'],159:['job','North East sea'],
    151:['job','Ambrosia','lost isle','stones','Caddellite','hydra'],
    280:['job','Caddellite'],281:['job','Caddellite'],282:['job','Caddellite']
  },
  hook:{251:({has})=>has(0x104)||has(0x135)?['Hook']:[...projects,'Black Gate'],
    225:['Hook','key'],92:['Hook']},
  'black-gate':{251:[...projects,'complex','key'],74:['blackrock','experiments','transmuter']},
  wheat:{166:['delivery']},
  polly:{179:['Thurston'],166:['Polly']},
  venom:{172:({has})=>has(0x218)?['return venom']:['Tobias stole venom','Garritt'],171:['found venom']},
  orrery:{164:['job','crystal'],248:['have crystal','want crystal']}
};

// Some witnesses are reached through an area, a summoned portrait or a
// party member rather than an ordinary compass contact.
function isWitness(id,step,face,has){
  const npc=step.contact?.[0]??step.witness??step.seeking;
  // A single compass pin can represent more than one valid witness.
  if(id==='kreg'&&!has(0x159)&&(npc===114||npc===245))return face===114||face===242;
  if(id==='statue'&&npc===193&&face===195)return true;
  if(id==='locket'&&step.carry==='locket'&&face===132)return true;
  if(id==='orrery'&&face===248)return true; // The offer can outlive the written account.
  if(typeof npc==='number')return npc===face;
  switch(id){
    case 'weston':return face===69&&step.topic;
    case 'hermits':return face===241&&step.hermits&&!step.hunting;
    case 'monument':return face===8&&step.carry==='plans';
    case 'cells':return face===220;
    case 'shrines':return !!step.fire;
    case 'well':return face===285&&step.point?.name==='The Ferryman';
    case 'generators':return face===284&&(step.shrine||step.noise)||face===150&&step.visitHouse||
      step.metHydra===false&&(face===151||[280,281,282].includes(face));
    case 'black-gate':return face===74&&step.workshop&&step.experiments;
    default:return false;
  }
}

// No input is submitted or reordered. Only mark a reply the engine is
// actually offering. Never infer a Yes/No answer or solve a dialogue test.
export function questTopic(entries,history,flags,face,answers,omitted=-1){
  if(!answers.length||answers.some(a=>/^(yes$|no$|[ab]:)/i.test(a)))return;
  const lines=history.exchange;
  // A companion or guard can still be on screen when the menu reappears.
  const speaker=lines.find(l=>!l.reply&&l.face>0)?.face??face;
  const asked=lines.filter(l=>l.reply).map(l=>l.text);
  const has=flag=>flags.has(flag);
  const heard=(id,words)=>history.talks.some(t=>t.lines.some(l=>!l.reply&&l.face===id&&l.text.includes(words)));
  let fallback;
  for(const {id,title,steps} of entries){
    // The eight witnesses at the Well can answer in any order.
    const step=steps.find(s=>!s.done&&(id!=='well'||isWitness(id,s,speaker,has)||isWitness(id,s,face,has)));
    if(!step)continue;
    const npc=isWitness(id,step,speaker,has)?speaker:face;
    if(!isWitness(id,step,npc,has))continue;
    const route=questTopics[id]?.[npc];
    const topics=typeof route==='function'?route({has,heard,step,asked}):route;
    if(!topics)continue;
    for(let i=topics.length-1;i>=0;i--){
      const topic=topics[i],index=answers.indexOf(topic);
      // The first job answer in Minoc may only announce the murders.
      // Elynor and Xanthia give their regular job answers on a second ask.
      if(asked.includes(topic)&&!(topic==='job'&&(npc===81||npc===86)&&
          answers.includes('murders')&&asked.filter(t=>t===topic).length===1))break;
      if(index<0||index===omitted)continue;
      const hint={title,topic,index};
      if(id===history.track)return hint;
      fallback??=hint;
      break;
    }
  }
  return fallback;
}
