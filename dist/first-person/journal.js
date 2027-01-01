import {drawBinding,bookplate} from './reader-art.js';
import {correctSpelling} from './spelling.js';
import {placeAt,caveDestination,inDespise} from './atlas.js';
import {despiseLeg,trailHint} from './despise-trail.js';
import {carpetTrip,retreatLeg,denExit} from './cube-travel.js';
import {hallReturn} from './journal-gate.js';
import {boardingTile} from './carpet-marker.js';
import {createChronicle,participants,conversationDestination,activeStep,samePoint,knownSpeaker,locateSpeaker,supplyDestination,nearbySupplier,cubeReaction} from './chronicle.js';
import {createTracker} from './journal-tracker.js';
import {quests,questFlags,guideToContact,pedestalDirections} from './journal-quests.js';
import {questTopic} from './journal-topics.js';
import {followVisits} from './journal-den.js';
import {observeBlackrock} from './journal-blackrock.js';
import {sistersTrail} from './journal-sisters.js';
import {completedTopic} from './journal-britain.js';
import {rikyResting} from './journal-hold.js';
import {spellStatus,requirements,spells} from './spells.js';
import {ferryPin} from './misty-channel.js';
import {findQuestItem} from './forest-items.js';
import {relicName} from './relics.js';
import {thumbnail} from './inventory-art.js';

const el=(tag,cls,content)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(content!=null)node.textContent=content;
  return node;
};
const pad=n=>String(n).padStart(2,'0');
const stamp=entry=>'Day '+(entry.day+1)+' · '+pad(entry.hour)+':'+pad(entry.minute);
const names=['Quests','Conversations','My notes'];
const hints=['Your discoveries will appear here.','Your conversations will appear here.','Write a note to remember a place or a lead.'];
const address=entry=>entry.surface===false?'':placeAt(entry);
const atTime=entry=>[address(entry),stamp(entry)].filter(Boolean).join('  ·  ');
const noteTitle=entry=>entry.text.trim().split('\n')[0].slice(0,90)||'Note';
const waypoint=(entry,title)=>({x:entry.x,y:entry.y,name:[...title].slice(0,32).join('').trim()});
const normalized=text=>text.toLocaleLowerCase().replaceAll('’',"'");

// A guest never loads a local campaign. Only the host records canonical
// statements and accepted answers. Notes and map pins stay on this client.
function guestJournal(atlas,refresh){
  const talks=[],notes=[];
  let current,serial,lineId,nextNote=0,cursor;
  const place=({x,y,map,dungeon,day,hour,minute})=>({x,y,map,dungeon,day,hour,minute});
  return {
    atlas,talks,notes,
    reset(){
      talks.length=notes.length=0;
      current=serial=lineId=cursor=undefined;
      atlas.markSurface(null);
    },
    receive(batch){
      if(!Array.isArray(batch?.lines)||batch.from!==(cursor??0))return;
      if(cursor===undefined){
        talks.length=0;
        current=null;
        cursor=0;
      }
      for(const event of batch.lines){
        cursor++;
        if(!Number.isInteger(event?.id)||event.id<0||typeof event.text!=='string'||typeof event.speaker!=='string')continue;
        const {id,meeting,face,speaker,text,reply}=event;
        if(meeting){
          if(id!==talks.length||![meeting.x,meeting.y,meeting.day,meeting.hour,meeting.minute].every(Number.isInteger))continue;
          const talk={...place(meeting),lines:[]};
          if(typeof meeting.player==='string')talk.player=meeting.player;
          talks.push(talk);
        }
        talks[id]?.lines.push(reply?{reply:true,speaker,text}:{face,speaker,text});
      }
      if(batch.lines.length)refresh();
    },
    observe(state,pending){
      // Older hosts sent just the personal prompt. Never reconstruct
      // those pages again once the shared transcript stream is present.
      if(cursor!==undefined)return;
      const p=state.prompt;
      if(!p&&!pending)current=null;
      if(p?.kind!=='speech'||p.serial===serial||!p.text)return;
      serial=p.serial;
      if(!current){
        current={...place(state),lines:[]};
        talks.push(current);
        if(talks.length>200)talks.shift();
      }
      // The topic menu can repeat the last displayed page.
      if(lineId===p.lineId&&current.lines.at(-1)?.text===p.text)return;
      lineId=p.lineId;
      current.lines.push({speaker:p.speaker||'Stranger',face:p.face,text:p.text});
    },
    reply(prompt,command){
      if(cursor!==undefined||!current||!prompt?.choosing||command.serial!==serial||command.cancel)return;
      const text=prompt.choices[command.choice]?.text;
      if(text)current.lines.push({reply:true,speaker:'You',text});
    },
    commit(id,body,state){
      if(id<0)notes.push({...place(state),surface:!state.map&&!state.dungeon,gflag:-1,id:++nextNote,text:body});
      else {
        const i=notes.findIndex(n=>n.id===id);
        if(i<0)return false;
        if(body)notes[i].text=body;
        else notes.splice(i,1);
      }
      return true;
    }
  };
}

export function createJournal(engine,{clean,finish,paper,snapshot,location=()=>null}){
  const history=createChronicle(engine,clean);
  let session;
  const dialog=el('dialog');
  dialog.id='journal';
  dialog.setAttribute('aria-label','Journal');
  dialog.innerHTML=`
    <header>
      <h2>Journal</h2>
      <nav aria-label="Journal sections">
        <button data-tab="0">Quests</button>
        <button data-tab="1">Conversations</button>
        <button data-tab="2">My notes</button>
      </nav>
      <button data-cmd="back" aria-label="Close journal" title="Return to game (Esc)">×</button>
    </header>
    <div class="journal-book">
      <canvas aria-hidden="true"></canvas>
      <section class="journal-index" aria-label="Entries">
        <div class="journal-tools">
          <input type="search" maxlength="90" aria-label="Search journal" autocomplete="off" spellcheck="false">
          <button data-cmd="add">＋ New note</button>
        </div>
        <div class="journal-list"></div>
      </section>
      <section class="journal-page">
        <div class="journal-head"><small></small><h3></h3></div>
        <div class="journal-text" tabindex="0"></div>
        <div class="journal-actions"></div>
      </section>
    </div>
    <footer><span role="status"></span><button data-cmd="return"><kbd>Esc</kbd> Return</button></footer>`;
  document.body.append(dialog);
  const find=q=>dialog.querySelector(q);
  const search=find('input'),rows=find('.journal-list'),index=find('.journal-index');
  const cmds=find('.journal-actions'),text=find('.journal-text'),tabs=[...dialog.querySelectorAll('[data-tab]')];
  const heading=find('h3'),label=find('small'),status=find('[role=status]'),create=find('[data-cmd=add]');
  const hud=document.getElementById('hud'),cue=el('aside','journal-cue');
  cue.setAttribute('role','status');
  const badge=el('span'),title=el('strong'),objective=el('span','journal-objective');
  cue.append(badge,title,objective);
  hud.append(cue);
  let tab=0,entries=[],picks=[],editor=null,removing=false,painted='',tracker,clock,supplier;
  let until=0,feedback,oldObjective='',seenTalks;
  function notify(kind,name){
    feedback={kind,name};
    until=performance.now()+4700;
    cue.classList.remove('announced');
    cue.getAnimations().forEach(a=>a.cancel());
    // Re-arm the ink flourish if discoveries arrive in quick succession.
    requestAnimationFrame(()=>cue.classList.add('announced'));
  }
  const supplies={
    read:history.read,
    elapsed:index=>engine._u7_fp_elapsed_hours(index),
    dead:id=>!!engine._u7_fp_dead(id),
    has:(shape,frame,quality)=>!!engine._u7_fp_party_has(shape,frame,quality),
    count:(shape,frame=-1,quality=-1)=>engine._u7_fp_party_count(shape,frame,quality)
  };
  const guide=id=>engine._u7_fp_guide(id);
  // Companion IDs are handles for this scene. Later recruits can have
  // very different handles before and after a save, unlike NPC numbers.
  const partyNumbers=at=>new Set(at?.companions?.map(p=>p.npc??
    at.actors?.find(o=>o.id===p.id&&o.party)?.npc).filter(Boolean));
  const speakerGuide=id=>partyNumbers(location()).has(id)?-1:guide(id);
  const readFlags=()=>new Set(questFlags.filter(flag=>engine._u7_fp_flag(flag)));
  function objectives(flags,at,workshop){
    return quests(flags,flags.has(0x3c)&&!flags.has(0x48)&&engine._u7_fp_stable_key(),history.talks,
      {...supplies,workshop,sawmill:history.sawmill,royalGift:engine.fpRoyalGift,leftItems:history.leftItems,members:at?.companions,
        get seance(){return spellStatus(engine,38);},
        get sailedAnkh(){return history.sailedAnkh;},
        carpetFound:!!at?.ship?.carpet||!!history.carpet.parked,
        blackrock:history.blackrock,visits:history.visits,party:partyNumbers(at)},at?.map===0?at.objects:[]);
  }
  function inquiry(face,answers,omitted){
    if(!answers.length)return;
    // The compass pauses during dialogue. Read the latest flags and lines
    // without moving pins, recording visits or consuming quest updates.
    const flags=readFlags();
    return questTopic(objectives(flags,location()),history,flags,face,answers,omitted);
  }
  function readQuests(){
    const flags=readFlags();
    const at=location();
    supplier=!history.track?nearbySupplier(history.point,at):undefined;
    if(at?.dungeon){
      at.caveMap=history.caves;
      at.caveMarker=caveDestination(at,history.caves.waypoint,history.caves);
      at.destardSearched=history.destardSearched;
    }
    // Let the last few steps to the workbench finish before unpinning.
    const workshop=history.workshop(flags.has(0x194),at)&&!(history.track==='loan'&&at?.walkingRoute);
    followVisits(flags,history,at,engine);
    observeBlackrock(at,history.blackrock);
    const entries=objectives(flags,at,workshop);
    for(const entry of entries)guideToContact(entry,guide,at,history.track);
    if(at&&history.track==='sisters')sistersTrail(history.caves,at,activeStep(entries.find(q=>q.id==='sisters')));
    if(at?.dungeon&&history.track==='black-gate'){
      const step=activeStep(entries.find(q=>q.id===history.track));
      denExit(history.caves,at,step);
      hallReturn(history.caves,at,step);
    }
    if(at?.dungeon&&history.track==='generators'){
      const step=activeStep(entries.find(q=>q.id===history.track));
      const leg=retreatLeg(history.caves,at,step);
      if(leg){
        step.leg=leg;
        step.localHint=at.x===leg.x&&at.y===leg.y?leg.instruction:
          at.walkingRoute?'Following your trail to the Cube.':'Press P to retrace the explored passage to the Cube.';
      }
    }
    if(at&&inDespise(at)&&(!at.caveMarker||at.caveMarker.instruction)){
      const tracked=entries.find(q=>q.id===history.track);
      const step=tracked&&activeStep(tracked);
      if(step?.enchanted||step?.cube&&step.search){
        const leg=at.caveMarker??despiseLeg(history.caves,at,!!step.cube);
        if(leg){
          step.leg=leg;
          step.localHint=step.cube&&at.y<=1127&&Math.abs(at.x-535)<7?
            'Next stop · Fellowship island. Press P to retrace your steps out of the hall.':trailHint(leg,at);
        }
      }
    }
    return entries;
  }
  function update(now,{combat,loot,sextant},stepped=false){
    if(seenTalks!==history.revision)refreshConversations();
    if(!tracker)return;
    // A sprint can cover a whole bend between the usual half-second
    // polls. Update its next destination before walk arrival is tested.
    tracker.update(now,stepped);
    // Only the checklist's supply detour returns to the alchemist on
    // the west bank. Preserve any independently chosen atlas marker.
    if(!history.track&&ferryPin(history.point)){
      const at=location();
      if(at?.map===0&&!at.ship&&!at.dungeon&&at.x>=435&&at.x<=463&&Math.abs(at.y-1624)<=6){
        const lead=tracker.quests.find(q=>activeStep(q)?.seance);
        if(lead)tracker.toggleQuest(lead);
      }
    }
    const active=tracker.tracked,step=activeStep(active);
    if(step?.honey!=='return'&&!step?.leaveHive&&!step?.leaveMine&&!step?.leaveDeceit&&!step?.leaveRetreat&&!step?.leaveAmbrosia&&!step?.leg)
      history.caves.retrace(null);
    // Keep the tracked step in view instead of showing journal alerts mid-fight.
    const message=!combat&&until>now?feedback:null;
    cue.hidden=loot||(!message&&!step);
    if(cue.hidden)return;
    let goal=step?.localHint||step?.text;
    if(!message&&sextant&&(step?.cube||step?.denVoyage||step?.blackGate)&&history.carpet.parked){
      const at=location();
      if(at&&carpetTrip(at,step,history.carpet.parked)){
        const trip=step.blackGate?(step.workshop?'Fly to Cove. ':'Fly to the Isle of the Avatar. '):
          step.denVoyage?'Fly to Buccaneer’s Den. ':step.protected?'Return to the Fellowship island. ':
          (step.contact?.[0]===87?'Bring the ore to Zorn in Minoc. ':'Fly to '+step.point.name+'. ');
        goal=trip+(history.carpet.detour&&at.walkingRoute?'Returning to your flying carpet.':
          history.carpet.detour&&Math.hypot(history.carpet.parked.x-at.x,history.carpet.parked.y-at.y)<=7&&boardingTile(at,at.objects??[])?
            'Board with E, then press P to fly.':'Press P to return to your flying carpet.');
      }
    }
    const heading=message?message.name:active.title;
    const key=[message?.kind,heading,goal].join('|');
    if(key!==oldObjective){
      badge.textContent=message?message.kind+'  ·  N Journal':'N  ·  Tracking';
      title.textContent=heading;
      objective.textContent=!message&&step?goal:'';
      cue.classList.toggle('tracked',!message);
      oldObjective=key;
    }
  }
  function readNotes(){
    if(session)return session.notes;
    return JSON.parse(engine.ccall('u7_fp_notes','string',[],[]));
  }
  function commitNote(id,body){
    if(session)return session.commit(id,body,clock);
    const ok=engine.ccall('u7_fp_note','number',['number','string'],[id,body]);
    if(!ok)status.textContent='Unable to change the note. Close any other notebook and try again.';
    return !!ok;
  }
  function readIndex(){
    if(tab===0)return tracker.quests.map(q=>({
      id:q.id,record:q,title:q.title,meta:q.region,
      content:q.steps.map(step=>step.text).join(' '),
      state:q.complete?'Complete':history.track===q.id?'Tracking':'In progress'
    })).sort((a,b)=>Number(a.record.complete)-Number(b.record.complete));
    if(tab===1)return (session?.talks??history.talks).map((talk,id)=>({
      id,record:talk,title:participants(talk),meta:[talk.player,atTime(talk)].filter(Boolean).join('  ·  '),
      state:talk.lines.some(cubeReaction)?'Cube':undefined,
      content:talk.lines.map(line=>correctSpelling(line.text)).join(' ')
    })).reverse();
    return readNotes().map(note=>({
      id:note.id,record:note,title:noteTitle(note),meta:atTime(note),content:note.text
    })).reverse();
  }
  // Other players can keep talking with this book open. Preserve the
  // selected transcript, scroll position and search box during updates.
  function refreshConversations(){
    if(!dialog.open||tab!==1)return;
    const rowTop=rows.scrollTop,pageTop=text.scrollTop;
    renderIndex(rows.contains(document.activeElement));
    rows.scrollTop=rowTop;
    text.scrollTop=pageTop;
  }
  function renderIndex(focus=false){
    if(tab===1)seenTalks=history.revision;
    const query=normalized(search.value.trim());
    entries=readIndex().filter(e=>!query||normalized([e.title,e.meta,e.content,e.state].join(' ')).includes(query));
    const preferred=picks[tab]??(tab===0?tracker.tracked?.id:undefined);
    const pick=entries.find(e=>e.id===preferred)||entries[0];
    rows.replaceChildren();
    for(const item of entries){
      const row=el('button','journal-row');
      row.dataset.entry=item.id;
      row.append(el('strong','',item.title),el('small','',item.meta));
      if(item.state){
        row.append(el('em','',item.state));
        if(item.record.complete)row.classList.add('complete');
      }
      row.onclick=event=>{
        if(tab===0&&event.detail>1&&picks[tab]===item.id)return;
        paper(false);select(item,true);
      };
      if(tab===0&&!item.record.complete&&activeStep(item.record)&&history.track!==item.id){
        row.title='Double-click to track this quest';
        // The first click selects the quest and creates its Track quest button.
        row.ondblclick=()=>find('[data-cmd=track]').click();
      }
      rows.append(row);
    }
    if(!entries.length)rows.append(el('p','journal-empty',query?'No matches in '+names[tab].toLowerCase()+'.':hints[tab]));
    select(pick,focus);
  }
  function button(cmd,caption,fn,cls=''){
    const b=el('button',cls,caption);
    b.dataset.cmd=cmd;
    b.onclick=fn;
    cmds.append(b);
    return b;
  }
  function carriedItem(step){
    const found=snapshot&&findQuestItem(step.carry,snapshot);
    if(!found)return;
    const {name,owner,item}=found;
    const card=el('button','journal-item');
    card.dataset.cmd='show-item';
    const art=thumbnail(item);
    if(art)card.append(art);
    const details=el('span');
    const mark=step.carry===797?(step.signed?' · Signed by Ben':' · Unsigned'):'';
    details.append(el('strong','',relicName(item)),el('small','',name+mark));
    card.append(details,el('span','journal-show','Inventory ›'));
    card.onclick=()=>{
      dialog.close();
      finish(false,{owner,id:item.id});
    };
    text.append(card);
  }
  function putWords(parent,body){
    const word=search.value.trim(),at=word?normalized(body).indexOf(normalized(word)):-1;
    if(at<0)parent.textContent=body;
    else parent.append(body.slice(0,at),el('mark','',body.slice(at,at+word.length)),body.slice(at+word.length));
  }
  function formulaPanel(rows){
    const panel=el('section','journal-formula');
    const ready=rows.filter(r=>r.status!=='Missing').length;
    const title=el('strong','',rows.length===3?'Mordra’s ingredients':'Caine’s formula');
    title.append(el('span','',ready+' / '+rows.length));
    panel.append(title);
    for(const {name,status} of rows){
      const row=el('div',status==='Missing'?'missing':'met');
      row.append(el('span','',(status==='Missing'?'◇ ':'✓ ')+name),el('span','',status));
      panel.append(row);
    }
    text.append(panel);
  }
  function magicPanel(slot){
    // Refresh the spell and reagent counts when the page opens.
    const spell=spellStatus(engine,slot);
    if(!spell)return;
    const seance=slot===38,live=seance&&engine._u7_fp_flag(0x1b3),name=spells[slot][0];
    const panel=el('section','journal-magic');
    const {needs,reason}=requirements(spell,spell);
    const title=el('strong','',name+' · Fourth circle');
    title.append(el('em',live||spell.ready?'met':'',live?'Active':spell.ready?'Ready':'Prepare'));
    const stats=el('div','supplies');
    function check(label,ok){
      stats.append(el('span',ok?'met':'missing',(ok?'✓ ':'◇ ')+label));
    }
    check('Spellbook',spell.book);
    check(name,spell.learned);
    check('Level '+spell.level,spell.level>=spell.cost);
    check(spell.mana+' mana ('+spell.cost+' needed)',spell.mana>=spell.cost);
    for(const r of needs)check(r.name+' × '+(spell.unlimited?'∞':r.have),spell.unlimited||r.have);
    panel.append(title,stats);
    const links=el('div','supply-marks');
    function mark(name,x,y,contact=name){
      const place={name,x,y},point=supplyDestination(history.talks,place,contact,speakerGuide);
      const selected=!history.track&&(samePoint(history.point,place)||point.npc&&point.npc===history.point?.npc);
      const link=el('button','',(selected?'Clear ':'Mark ')+name);
      if(point.npc)link.title='Follow '+point.name;
      link.onclick=()=>{
        const top=text.scrollTop,index=[...links.children].indexOf(link);
        tracker.togglePlace(selected?history.point:point);
        renderIndex();
        text.scrollTop=top;
        text.querySelector('.supply-marks').children[index].focus({preventScroll:true});
        status.textContent=selected?'Marker cleared.':markerStatus()+' Use Track quest to return to the lead.';
      };
      links.append(link);
    }
    let hint;
    if(live||spell.ready){
      if(seance){
        hint=live?'Speak to the spirits while Seance lasts.':spell.mark===slot?
          'Cast with L on foot before speaking to the spirits.':'Open B, choose the fourth circle and cast Seance. F bookmarks it for L.';
        mark('Misty Channel ferry',512,1624);
      }else hint='Aim at the magical lock and press U to cast Unlock Magic. Press E to open the door.';
    }else if(!spell.book&&engine.fpRoyalGift){
      const key=supplies.has(641,29,236);
      hint=key?'The study key opens the castle storeroom.':'Lord British offered equipment. Look for the key in his study.';
      const link=el('button','',key?'Show storeroom route':'Show study route');
      link.onclick=()=>{
        const entry=entries.find(item=>item.id==='royal-store');
        if(entry)select(entry,true);
        else{search.value='';picks[0]='royal-store';renderIndex(true);}
      };
      links.append(link);
    }else if(!spell.book){
      hint='Ask Lord British at Castle Britannia about “job”, “homeland”, “aid”, then “equipment”.';
      mark('Castle Britannia',936,1169,'Lord British');
    }else if(!spell.learned||needs.some(r=>!r.have&&!spell.unlimited)){
      hint=!spell.learned?'Ask a mage about fourth-circle spells.':'Spells draw from nearby party members. Regroup or visit a mage for supplies.';
      if(seance)mark('Rudyom',1638,1255);
      else mark('Nystul',930,1177);
      mark('Mariah',2682,1546);
    }else hint=reason+'.';
    panel.append(el('p','',hint),links);
    text.append(panel);
  }
  function editing(active){
    index.inert=active;
    find('nav').inert=active;
    dialog.classList.toggle('writing',active);
    if(!active)editor=null;
  }
  function markerStatus(){
    return clock.sextant?'Marked on the compass and atlas.':'Destination saved. Carry a sextant for directions.';
  }
  function pin(item,point,{label,cmd='pin',primary=true}={}){
    const selected=session?samePoint(session.atlas.manual,point):!history.track&&samePoint(history.point,point);
    const caption=point.npc?(selected?'Stop following':'Find '+point.name):
      label?(selected?'Clear ':'Mark ')+label:selected?'Remove marker':clock.sextant?'Mark on compass':'Set destination';
    button(cmd,caption,()=>{
      const top=text.scrollTop;
      if(session)session.atlas.markSurface(selected?null:point);
      else tracker.togglePlace(point);
      select(item);
      text.scrollTop=top;
      cmds.querySelector('[data-cmd="'+cmd+'"]').focus({preventScroll:true});
      status.textContent=selected?'Journal marker cleared.':session?'Marked in your atlas.':markerStatus();
    },primary?'primary':'');
  }
  function removeNote(item){
    removing=true;
    editing(true);
    cmds.replaceChildren();
    cmds.append(el('strong','','Delete this note?'));
    button('cancel','Cancel',()=>select(item)).focus();
    button('confirm','Delete',()=>{
      if(!commitNote(item.id,''))return;
      if(session&&samePoint(session.atlas.manual,waypoint(item.record,item.title)))session.atlas.markSurface(null);
      else if(!session&&!history.track&&samePoint(history.point,waypoint(item.record,item.title)))
        tracker.togglePlace(history.point);
      renderIndex(true);
      status.textContent=session?'Note deleted.':'Note deleted. Save the game to keep this change.';
    },'primary');
  }
  function select(item,focus=false){
    editing(false);
    removing=false;
    status.textContent='';
    text.replaceChildren();cmds.replaceChildren();
    text.scrollTop=0;
    text.classList.remove('editor');
    for(const [i,row] of [...rows.querySelectorAll('button')].entries()){
      const chosen=entries[i]===item;
      row.setAttribute('aria-pressed',String(chosen));row.tabIndex=chosen?0:-1;
      if(chosen&&focus){row.focus({preventScroll:true});row.scrollIntoView({block:'nearest'});}
    }
    if(!item){
      heading.textContent=names[tab];
      label.textContent='Britannia';
      text.append(bookplate());
      return;
    }
    picks[tab]=item.id;
    label.textContent=item.meta;
    heading.textContent=tab===2?'Field note':item.title;
    const record=item.record;
    if(tab===0){
      const active=activeStep(record);
      for(const step of record.steps){
        const row=el('p','journal-step '+(step.done?'done':step===active?'current':''));
        const icon=el('i','',step.done?'✓':step===active?'◆':'◇');
        icon.setAttribute('aria-label',step.done?'Completed':step===active?'Current objective':'Lead');
        const words=el('span');
        // Keep the destination in the journal while the HUD guides the
        // party through the cave. Players can still plan the next trip.
        putWords(words,step.leaveDeceit||step.leaveMine||step.leg?step.text+' '+step.localHint:step.localHint||step.text);
        row.append(icon,words);text.append(row);
        if(step===active&&step.carry)carriedItem(step);
        if(step===active&&step.formula)formulaPanel(step.formula);
        if(step===active&&(step.seance||step.magicDoor))magicPanel(step.seance?38:39);
      }
      if(!record.complete&&active){
        const selected=history.track===item.id;
        if(active.point)cmds.append(el('small','',active.point.name));
        // Older saves may have lost the workshop supply before the
        // journal could observe it. Let the player skip that return trip.
        if(active.gatherStones&&active.point&&!history.blackrock.empty){
          const mine=active.gatherStones==='cove';
          button('blackrock',mine?'Track Vesper mine':'Track Cove',()=>{
            history.blackrock.preferMine=mine;
            if(!selected)tracker.toggleQuest(record);
            tracker.update(performance.now(),true);
            renderIndex();
            status.textContent=markerStatus();
          });
        }
        button('track',selected?'Stop tracking':'Track quest',()=>{
          tracker.toggleQuest(record);
          // Secret waypoints exist only while their quest is tracked.
          tracker.update(performance.now(),true);
          renderIndex();
          status.textContent=selected?'Tracking stopped.':active.point?markerStatus():'Objective pinned to your view.';
        },'primary');
      }else if(record.complete)cmds.append(el('em','','✧  Quest complete  ✧'));
      // Long journeys fill the page. Open on the current objective or
      // the report that closed the trail. Let a search match take priority.
      if(!text.querySelector('mark')){
        const reveal=record.complete?text.lastElementChild:text.querySelector('.journal-item')||text.querySelector('.journal-step.current');
        reveal?.scrollIntoView({block:active?.seance||active?.magicDoor||active?.formula?'start':'nearest'});
      }
    }else if(tab===1){
      let who='';
      const reactions=[];
      for(const line of record.lines){
        const block=el('div',line.reply?'journal-reply':'journal-voice');
        if(cubeReaction(line)){
          block.classList.add('cube-reaction');
          reactions.push(block);
        }
        if(who!==line.speaker)block.append(el('strong','',line.speaker));
        const p=el('p');putWords(p,correctSpelling(line.text));block.append(p);text.append(block);
        who=line.speaker;
      }
      const destination=conversationDestination(record);
      const person=!session&&locateSpeaker(knownSpeaker(record,history.talks),speakerGuide);
      if(!record.dungeon&&!record.map)
        pin(item,waypoint(record,item.title),destination||person?{label:'meeting',primary:false}:undefined);
      if(person)pin(item,person,{cmd:'find-speaker',primary:!destination});
      if(destination)pin(item,destination,{label:destination.name,cmd:'pin-destination'});
      if(reactions.length){
        let next=0;
        button('cube-reaction',reactions.length>1?'Next Cube reaction':'Show Cube reaction',()=>{
          const block=reactions[next];
          text.scrollTop+=block.getBoundingClientRect().top-text.getBoundingClientRect().top-text.clientHeight*.18;
          status.textContent='Cube reaction '+(next+1)+' of '+reactions.length;
          next=(next+1)%reactions.length;
        });
      }
    }else{
      const p=el('p','journal-prose');putWords(p,record.text);text.append(p);
      if(record.gflag<0){
        button('delete','Delete',()=>removeNote(item));
        button('edit','Edit',()=>edit(record));
      }
      if(record.surface)pin(item,waypoint(record,item.title));
    }
    const hit=text.querySelector('mark');
    if(hit)text.scrollTop=Math.max(0,hit.getBoundingClientRect().top-text.getBoundingClientRect().top-text.clientHeight*.3);
  }
  function edit(note){
    editing(true);
    status.textContent=session?'Esc keeps your note for this session.':'Esc keeps your note. F5 saves the game.';
    cmds.replaceChildren();
    label.textContent=note?atTime(note):atTime(clock);
    heading.textContent=note?'Edit note':'New note';
    const field=el('textarea');
    field.setAttribute('aria-label','Note text');
    field.placeholder='What would you like to remember?';
    field.value=note?.text??'';
    field.maxLength=12000;
    text.replaceChildren(field);text.classList.add('editor');
    editor={id:note?.id??-1,note,field};
    button('cancel','Cancel',()=>renderIndex(true));
    button('keep','Keep note',()=>{
      if(!keep())return;
      search.value='';
      renderIndex(true);
      status.textContent=session?'Kept for this session.':'In your journal. Press F5 to save the game.';
    },'primary');
    field.focus();
    field.setSelectionRange(field.textLength,field.textLength);
  }
  function keep(){
    if(!editor)return true;
    const {id,note,field}=editor;
    if(field.value.trim()){
      if(!commitNote(id,field.value))return false;
      if(session&&note&&samePoint(session.atlas.manual,waypoint(note,noteTitle(note))))
        session.atlas.markSurface(waypoint(note,noteTitle({text:field.value})));
      if(!session&&note&&!history.track&&samePoint(history.point,waypoint(note,noteTitle(note)))){
        const renamed=waypoint(note,noteTitle({text:field.value}));
        if(!samePoint(history.point,renamed))tracker.togglePlace(renamed);
      }
      picks[2]=id<0?readNotes().at(-1).id:id;
    }else if(id>=0){
      status.textContent='Use Delete to remove a note, or Cancel to keep the original.';
      field.focus();return false;
    }
    editing(false);
    return true;
  }
  function section(i,focus=false){
    tab=i;
    tabs.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
    create.hidden=i!==2;
    search.value='';
    search.placeholder='Search '+names[i].toLowerCase();
    rows.scrollTop=0;
    renderIndex(focus);
  }
  tabs.forEach((b,i)=>b.onclick=()=>{paper(false);section(i,true);});
  search.oninput=()=>renderIndex();
  create.onclick=()=>edit(null);
  function back(save=false){
    if(removing){renderIndex(true);return;}
    if(!keep())return;
    dialog.close();
    finish(!session&&save);
  }
  find('[data-cmd=return]').onclick=find('[data-cmd=back]').onclick=()=>back();
  dialog.oncancel=e=>{e.preventDefault();back();};
  window.addEventListener('keydown',event=>{
    if(!dialog.open)return;
    event.stopImmediatePropagation();
    if(event.isComposing)return;
    const code=event.code,typing=event.target.matches('input,textarea');
    if(code==='Escape'||code==='F5'||(!typing&&!event.ctrlKey&&!event.metaKey&&code==='KeyN')){
      event.preventDefault();
      if(event.repeat)return;
      if(code==='Escape'&&event.target===search&&search.value){search.value='';renderIndex();return;}
      back(code==='F5');return;
    }
    if(editor&&code==='Enter'&&(event.ctrlKey||event.metaKey)){
      event.preventDefault();find('[data-cmd=keep]').click();return;
    }
    if(editor||removing)return;
    if((event.ctrlKey||event.metaKey)&&code==='KeyF'){
      event.preventDefault();search.focus();search.select();return;
    }
    if(typing&&code!=='ArrowDown')return;
    if(code==='ArrowLeft'||code==='ArrowRight'){
      event.preventDefault();paper(false);section(session?3-tab:(tab+(code==='ArrowLeft'?2:1))%3,true);
    }else if(entries.length&&(code==='ArrowDown'||code==='ArrowUp')&&event.target!==text){
      event.preventDefault();
      const i=entries.findIndex(item=>item.id===picks[tab]);
      select(entries[event.target===search?0:(i+(code==='ArrowUp'?entries.length-1:1))%entries.length],true);
    }else if(code==='PageDown'||code==='PageUp'){
      event.preventDefault();text.scrollBy({top:text.clientHeight*(code==='PageUp'?-.88:.88)});
    }
  },true);
  function paint(){
    const mode=matchMedia('(max-width:700px)').matches?'single':'book';
    if(visible()&&painted!==mode){drawBinding(find('canvas'),mode);painted=mode;}
  }
  const visible=()=>dialog.open;
  window.addEventListener('resize',paint);
  return {
    caves:history.caves,carpet:history.carpet,vehicles:history.vehicles,observeTravel:history.observeTravel,
    openedDocument:history.openedDocument,
    get speaking(){return history.speaking;},
    choiceSpeaker:history.choiceSpeaker,
    get talks(){return session?.talks??history.talks;},
    roster:history.roster,
    share:history.share,
    inquiry,
    completedTopic:(face,answers)=>completedTopic(face,answers,history.talks),
    nextTopic:history.nextTopic,
    connect(atlas){tracker=createTracker(history,atlas,readQuests,notify,speakerGuide);},
    join(atlas){
      // The quest index depends on the host's flags and quest inventory.
      tabs[0].remove();
      tabs[2].textContent='Session notes';
      tab=1;
      session=guestJournal(atlas,refreshConversations);
      return session;
    },
    decisionPrompt:history.decisionPrompt,
    spellQuote:history.spellQuote,
    sextantSale:history.sextantSale,
    manualMark(){
      // F5 can close the atlas and write the save before the next frame.
      history.choose(null,null);
      tracker.update(performance.now(),true);
    },
    reset(){
      cue.hidden=true;until=0;oldObjective='';picks=[];tab=0;
    },
    update,
    get leavingBeeCave(){
      const step=activeStep(tracker.tracked);
      return step?.honey==='return'||!!step?.leaveHive;
    },
    get leavingDeceit(){return !!activeStep(tracker.tracked)?.leaveDeceit;},
    get leavingMine(){return !!activeStep(tracker.tracked)?.leaveMine;},
    get leavingRetreat(){return !!activeStep(tracker.tracked)?.leaveRetreat;},
    get leavingAmbrosia(){return !!activeStep(tracker.tracked)?.leaveAmbrosia;},
    get caveLeg(){return activeStep(tracker.tracked)?.leg;},
    get caveTurn(){return activeStep(tracker.tracked)?.caveTurn;},
    get routePause(){return activeStep(tracker.tracked)?.routePause;},
    get doorApproach(){return activeStep(tracker.tracked)?.approach;},
    rikyResting:(child,objects)=>rikyResting(child,objects,history.talks),
    examinedVictim:side=>history.examinedVictim(side),
    routeToCarpet(at){
      if(!history.carpet.detour&&carpetTrip(at,activeStep(tracker.tracked),history.carpet.parked))
        history.carpet.select(true);
    },
    get knowsPedestals(){return history.talks.some(t=>t.lines.some(l=>!l.reply&&l.face===150&&l.text.includes(pedestalDirections)));},
    // A journal refresh can move a quest pin or a tracked speaker without
    // the player choosing a different destination.
    get tracking(){return history.track??history.point?.npc??history.point;},
    get routeQuest(){return history.point&&!history.carpet.detour?tracker.tracked?.id:undefined;},
    get formulaRoute(){return !history.carpet.detour&&!!activeStep(tracker.tracked)?.formula;},
    get shrine(){return !!activeStep(tracker.tracked)?.shrine;},
    get prisonRoute(){return !history.carpet.detour&&tracker.tracked?.id==='weston'&&!!activeStep(tracker.tracked)?.localHint;},
    get castleRoute(){
      const step=activeStep(tracker.tracked);
      return !history.carpet.detour&&!!step?.localHint&&(tracker.tracked.id==='weston'||!!step.royalStore);
    },
    get contact(){return history.carpet.detour?undefined:activeStep(tracker.tracked)?.contact?.[0]??history.point?.npc??supplier;},
    interrupt(){
      if(!dialog.open)return;
      // Keep a draft just as on Esc when an unexpected script takes over.
      // A blank edit leaves the existing note intact.
      keep();
      dialog.close();
    },
    open(state){
      clock=state;
      if(!session)tracker.update(performance.now(),true);
      dialog.showModal();paint();paper(true);
      if(tab===1)picks[1]=undefined;
      section(tab,true);
    }
  };
}
