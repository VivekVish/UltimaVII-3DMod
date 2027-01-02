import {openSpellShop,openReagentShop} from './spell-shop.js';
import {foodSummary} from './food-trade.js';
import {stoneSpell,stoneRequirement} from './spells.js';
import {carriedStones,openStoneDialog} from './virtue-stones.js';
import {nearbySpeech} from './nearby-speech.js';

// Exult writes these fields directly while running a conversation. A
// suspended guest keeps its own copy between turns. The host's controls
// continue to see their own fields while the world is running.
export function talkContexts(engine,done){
  const fields=['fpAnswers','fpQuestion','fpPortraitFrame','fpReply','fpReagentShop','fpSpellShop'];
  const host={},guests=new Map(),lastLine=[];
  let slot=-1;
  function get(id){
    if(!id)return engine;
    if(!guests.has(id))guests.set(id,{fpAnswers:[],dialogue:{lineId:lastLine[id]??0,face:-1,line:''}});
    return guests.get(id);
  }
  function copy(from,to){
    for(const field of fields)to[field]=from[field];
  }
  engine.fpTalkContext=next=>{
    if(slot===next)return;
    if(slot>0&&guests.has(slot))copy(engine,get(slot));
    if(slot<=0&&next>0)copy(engine,host);
    if(next>0)copy(get(next),engine);
    else if(slot>0)copy(host,engine);
    slot=next;
    engine.fpTranscriptContext?.(Math.max(slot,0));
  };
  engine.fpTalkDone=id=>{
    done?.(id);
    if(id>0)lastLine[id]=get(id).dialogue.lineId;
    guests.delete(id);
  };
  return {get,get slot(){return slot;}};
}

// A page is addressed by both its owner and its serial. The host resolves
// visible choices to their actual usecode indices before waking the owner.
export function multiplayerDialog({engine={},dialogue,send,answer,key,options,highlight,release,
    thumbnail,numbers,reader,tablet,cloth,atlas,aim,notice,openInventory}){
  const $=id=>document.getElementById(id);
  const prompts=new Map();
  const nearby=nearbySpeech();
  const talks=talkContexts(engine,slot=>{
    nearby.done(slot);
    if(slot)return prompts.delete(slot);
    // Cancelling a parked trade can unwind past the slider's normal
    // finish callback. Leave no controls or replies for the next talk.
    if(numbers?.open)numbers.finish();
    engine.fpAnswers=[];
    engine.fpReply=engine.fpQuestion=undefined;
    engine.fpSpellShop=engine.fpReagentShop=null;
  });
  // Preserve the chronicle's full statements. A single recording can
  // span several fpLine pages, and only usecode can confirm a reply.
  const statement=engine.fpStatement,accepted=engine.fpReplyAccepted;
  engine.fpStatement=(...args)=>{
    statement?.(...args);
    nearby.begin(talks.slot);
  };
  engine.fpReplyAccepted=words=>{
    accepted?.(words);
    nearby.accepted(talks.slot,words);
  };
  // Non-NPC scripts such as books and spell targets can still use the
  // original engine wait. Keep that modal separate from parked talks.
  let serial=0,players=[],modal=0;
  function request(details,onRead){
    const conversation=talks.slot>0&&['speech','number','reagent','spell'].includes(details.kind);
    const cooperative=conversation||details.kind==='map'&&details.local;
    const slot=conversation?talks.slot:engine._u7_fp_guest_owner?.();
    if(!slot||!players.some(p=>p.slot===slot))return false;
    const pending={...details,serial:++serial,slot};
    prompts.set(slot,{pending,cooperative,read:onRead});
    if(!cooperative)modal=slot;
    return true;
  }
  function snapshot(slot=modal){
    const pending=prompts.get(slot)?.pending;
    // Read the caster's own pack once after Exult enters the click wait.
    if(pending?.kind==='target'&&!pending.pack&&!pending.stones&&engine.ccall){
      const pack=JSON.parse(engine.ccall('u7_fp_guest_pack','string',['number'],[pending.slot]));
      if(stoneSpell(pending.spell)){
        pending.stones=carriedStones(pack?.items??[],pending.spell)
          .map(({id,frame,destination})=>({id,frame,destination}));
      }else if(pack)pending.pack=pack;
    }
    return pending??null;
  }
  function speech(space){
    if(!players.length)return;
    const choices=Array.from($('answers').children,button=>({
      text:button.lastChild.textContent,directions:button.classList.contains('directions')
    }));
    const {face,portraitFrame,lineId,line,freed,concession,captionOnly,choosing}=dialogue;
    if(request({kind:'speech',face,portraitFrame,lineId,line,freed,concession,captionOnly,choosing,
        speaker:$('speaker').textContent,text:$('line').textContent,space,choices,
        question:$('speech').classList.contains('question'),trade:$('foodTrade')?.textContent,
        hint:$('lastDirections')?.textContent,statement:engine.fpQuestion,silent:!!dialogue.shopResult})){
      const name=players.find(p=>p.slot===modal).name;
      $('speaker').textContent=[$('speaker').textContent,name+'’s turn'].filter(Boolean).join(' · ');
    }
  }
  function finish(){
    const slot=talks.slot>0?talks.slot:modal;
    const page=prompts.get(slot);
    if(!page)return;
    if(!page.cooperative){
      if(page.pending.kind==='speech')$('speaker').textContent=page.pending.speaker;
      modal=0;
    }
    prompts.delete(slot);
  }
  function roster(next){
    players=next;
    nearby.roster(next);
    for(const [slot,{cooperative,pending,replied}] of prompts){
      if(players.some(p=>p.slot===slot))continue;
      // Cooperative sessions are cancelled by the engine. Never offer
      // a new player or the host the departed player's unanswered page.
      if(cooperative)prompts.delete(slot);
      else if(pending.kind==='speech')finish();
      else if(!replied)reply(slot,{type:'reply',serial:pending.serial,cancel:true});
    }
  }
  function reply(slot,message){
    const page=prompts.get(slot);
    if(!page||page.replied||message?.type!=='reply'||message.serial!==page.pending.serial)return;
    const {pending,cooperative,read}=page;
    const {kind,min,max,step}=pending;
    const {choice,value,order,target}=message;
    const cancel=message.cancel===true;
    function wake(code){
      if(cooperative)page.replied=!!engine._u7_fp_talk_reply(slot,code);
      else {page.replied=true;key(code);}
    }
    if(kind==='speech'){
      if(!cancel&&(!Number.isInteger(choice)||choice<0||choice>=pending.choices.length))return;
      if(cooperative){
        talks.get(slot).fpReply=!cancel&&pending.choosing?pending.choices[choice].reply:undefined;
        wake(cancel?27:32);
      }else{
        page.replied=true;
        if(cancel){dialogue.voice?.stop();key(27);}
        else answer(choice,true);
      }
    }else if(kind==='number'){
      if(!cancel&&(!Number.isInteger(value)||value<min||value>max||(value-min)%Math.max(1,step)))return;
      page.amount=cancel?0:value;
      wake(cancel?27:13);
    }else if(kind==='target'){
      if(cancel){page.replied=true;engine._u7_fp_cancel_target();return;}
      if(!Array.isArray(target)||target.length!==3||!target.every(Number.isInteger)||
          target[0]<0||target[0]>0x7fffffff||target.slice(1).some(n=>Math.abs(n)>32767))return;
      if(stoneSpell(pending.spell)&&
          (target[1]||target[2]||!pending.stones?.some(o=>o.id===target[0])))return;
      if(engine._u7_fp_target(...target))page.replied=true;
      else page.pending={...pending,serial:++serial,miss:true,stones:undefined};
    }else if(kind==='book'||kind==='sign'||kind==='map'){
      // The co-op chart never entered a global click wait. Its owner
      // may close it while a different script is waiting for input.
      if(kind==='map'&&cooperative)return prompts.delete(slot);
      page.replied=true;
      if(!cancel)read?.(message.lastPage===true);
      engine._u7_fp_continue();
    }else if(kind==='spell'||kind==='reagent'){
      const shop=pending.shop;
      if(!shop||!cancel&&!validOrder(shop,kind,order))return;
      shop.order=cancel?[]:order;
      wake(32);
    }
  }

  // The guest runs the same HUD controls with local portraits and voices.
  // Keep their current page and keyboard selection across world snapshots.
  let current,sent,selected,shop,lastPage,picker,inventory;
  function dismissPack(){
    inventory?.dismiss();
    inventory=null;
  }
  function submit(data){
    if(!current||sent)return;
    sent=true;
    send({type:'reply',serial:current.serial,...data});
  }
  function close(){
    if(!current)return;
    if(shop){shop.dismiss();shop=null;}
    if(numbers.open)numbers.finish();
    if(reader.open)reader.dismiss();
    if(tablet.open)tablet.dismiss();
    if(cloth?.open)cloth.dismiss();
    picker?.close(true);
    dismissPack();
    if(current.kind==='speech'){
      dialogue.voice?.advance();
      dialogue.active=dialogue.choosing=false;
      $('speech').hidden=true;
      $('answers').replaceChildren();
    }
    current=null;
    window.invalidateOverlay?.();
  }
  function note(id,text){
    let el=$(id);
    if(!el&&text){
      el=document.createElement('p');
      el.id=id;
      if(id==='foodTrade')el.className='trade-note';
      $('answers').before(el);
    }
    if(el)el.textContent=text||'';
  }
  function select(i){
    const n=current.choices.length;
    selected=(i+n)%n;
    highlight(selected);
  }
  function show(p){
    const {speaker,face,lineId,line,portraitFrame,freed,concession,captionOnly,choosing,space}=p;
    Object.assign(dialogue,{speaker,face,lineId,line,portraitFrame,freed,concession,captionOnly,choosing,
      active:true,bark:false,lookAround:false});
    $('speaker').textContent=speaker;
    $('line').textContent=p.text;
    $('line').scrollTop=0;
    $('speech').classList.toggle('question',p.question);
    $('speech').hidden=false;
    note('foodTrade',p.trade);
    note('lastDirections',p.hint);
    $('answers').replaceChildren(...p.choices.map(({text,directions},i)=>{
      const button=document.createElement('button');
      function shortcut(key){
        const label=document.createElement('kbd');
        label.textContent=key;
        button.append(label,' ');
      }
      if(choosing)shortcut(options[i]?.toUpperCase()||'↵');
      if(space===i)shortcut('Space');
      button.append(text);
      if(directions)button.className='directions';
      button.onmouseenter=()=>{if(current===p)select(i);};
      button.onclick=()=>{if(current===p)submit({choice:i});};
      return button;
    }));
    select(space<0?0:space);
    if(!p.silent&&!document.hidden)dialogue.voice?.play(dialogue,p.statement||'');
  }
  function receive(p){
    if(p?.serial===current?.serial)return;
    close();
    if(!p)return;
    release();
    current=p;
    sent=false;
    if(p.kind==='speech')show(p);
    else if(p.kind==='number')numbers.show(p.question,p.min,p.max,p.step,p.value,n=>foodSummary(p.order,n));
    else if(p.kind==='book'){
      lastPage=false;
      reader.show(p.text,p.scroll,p.level,{...p.art,onLastPage:()=>{lastPage=true;}});
    }else if(p.kind==='sign')tablet.show(p.content);
    else if(p.kind==='map')cloth.show(atlas(),p.x,p.y,p.sextant);
    else if(p.kind==='target'&&p.stones){
      if(!p.stones.length){
        notice(stoneRequirement(p.spell));
        submit({cancel:true});
      }else{
        picker=openStoneDialog({stones:p.stones,spell:p.spell,atlas:atlas(),
          select(id){submit({target:[id,0,0]});return true;},
          onClose(confirmed){picker=null;if(!confirmed)submit({cancel:true});}
        });
      }
    }else if(p.kind==='target'){
      if(p.miss)notice('That target is out of reach. Try again or press Esc.');
    }else if(p.kind==='spell'||p.kind==='reagent'){
      const open=p.kind==='spell'?openSpellShop:openReagentShop;
      // The stock renderer expects numeric records from the game.
      if(!validStock(p.shop,p.kind))throw Error('Invalid shop');
      shop=open({...p.shop,thumbnail,seller:p.seller,submit:order=>{
        if(current===p)submit({order});
      }});
    }else throw Error('Unknown multiplayer prompt');
    window.invalidateOverlay?.();
  }
  function advance(self=false){
    if(current?.kind==='target'&&!current.stones&&!inventory){
      const target=aim(self);
      if(target)submit({target});
      else notice('Aim at a nearby object or the ground.');
    }else if(current?.kind==='speech'&&!current.choosing)submit({choice:0});
  }
  function keyboard(event){
    if(shop)return shop.key(event);
    if(picker)return picker.keydown(event);
    if(inventory)return;
    if(!current||!['speech','target'].includes(current.kind))return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if(event.repeat||sent)return;
    const {code}=event;
    if(code==='Escape')return submit({cancel:true});
    if(current.kind==='target'){
      if(code==='KeyI'&&current.pack&&openInventory){
        release();
        inventory=openInventory({targeting:true,atlas:atlas(),snapshot:()=>current.pack,
          close:dismissPack,action(verb,id){
            if(verb!=='target')return;
            dismissPack();
            submit({target:[id,0,0]});
          }});
      }
      if(['KeyE','Space','Enter'].includes(code))advance(event.shiftKey);
      return;
    }
    const i=options.indexOf(event.key.toLowerCase());
    if(code==='ArrowRight'||code==='ArrowDown')select(selected+1);
    else if(code==='ArrowLeft'||code==='ArrowUp')select(selected-1);
    else if(code==='Space'&&current.space>=0)submit({choice:current.space});
    else if(code==='Enter'||code==='KeyE'&&!current.choosing)submit({choice:selected});
    else if(i>=0&&i<current.choices.length&&current.choosing)submit({choice:i});
  }
  return {request,speech,reply,roster,finish,snapshot,
    spoken:(speaker,statement)=>nearby.spoken(talks.slot,speaker,statement),
    nearby:nearby.listen,clearNearby:nearby.clear,
    finishNumber(){
      const amount=prompts.get(talks.slot>0?talks.slot:modal)?.amount;
      finish();
      return amount??0;
    },
    get guestTalk(){return talks.slot>0?talks.get(talks.slot).dialogue:null;},
    get owned(){return !!modal;},
    get privateModal(){return ['book','sign','map','target'].includes(prompts.get(modal)?.pending.kind);},
    receive,advance,key:keyboard,close,readDone:()=>submit(current?.kind==='book'?{lastPage}:{}),
    number(code){const value=numbers.finish();submit(code===27?{cancel:true}:{value});},
    get active(){return !!current;},
    get targeting(){return current?.kind==='target'&&!current.stones&&!inventory;}
  };
}

function validStock({offers,gold,avatarGold},kind){
  const reagent=kind==='reagent';
  return Number.isInteger(gold)&&Number.isInteger(avatarGold)&&Array.isArray(offers)&&
    offers.length<=(reagent?8:64)&&offers.every(o=>Number.isInteger(o.price)&&
      (reagent?Number.isInteger(o.frame)&&o.frame>=0&&o.frame<8&&Number.isInteger(o.owned)&&Number.isInteger(o.max):
        Number.isInteger(o.id)&&o.id>=8&&o.id<72));
}

function validOrder(shop,kind,order){
  if(order==='haggle')return kind==='reagent'&&shop.canHaggle;
  if(!Array.isArray(order)||order.length>(kind==='spell'?32:8))return false;
  const seen=new Set();
  let total=0;
  for(const row of order){
    const id=kind==='spell'?row:row?.frame;
    const count=kind==='spell'?1:row?.quantity;
    const item=shop.offers.find(o=>(kind==='spell'?o.id:o.frame)===id);
    if(!item||seen.has(id)||!Number.isInteger(count)||count<1||
        (kind==='spell'?!shop.hasBook||item.owned:count>item.max))return false;
    seen.add(id);
    total+=count*item.price;
  }
  return total<=shop.gold;
}
