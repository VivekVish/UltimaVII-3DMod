import {prisonSpeaker} from './prison.js';
import {expressionPlan,playExpressions} from './conversation-expressions.js';
import {voiceText} from './voice-lookup.js';
import {trentPerformance} from './trent-dialogue.js';

// Test the actual camera ray to the speaker's upper chest. A companion
// in the foreground can obscure the shot even with a clear path at eye level.
export function screensSpeaker(camera,lead,eyes,other,height,width=1){
  const x=lead.x-camera.x,z=lead.z-camera.z,length=x*x+z*z;
  if(length<.01)return false;
  const dx=other.x-camera.x,dz=other.z-camera.z,t=(x*dx+z*dz)/length;
  if(t<=0||t>=1)return false;
  const y=camera.y+(lead.y+eyes*.84-camera.y)*t-other.y;
  if(y<0||y>height+.18)return false;
  // Allow for a raised shield or a shoulder across the edge of the portrait.
  const radius=.5*width+.16*t;
  return (dx-t*x)**2+(dz-t*z)**2<radius*radius;
}

// A passing camera is neither participant. Use the actual two actors in
// this survey so wrapped coordinates and a shared portrait stay unambiguous.
export function overheardBearing(actor,frame,rows,players,people){
  if((frame&15)>2||actor.hostile||actor.incapacitated||actor.asleep||actor.hp<=0||actor.aboard||
      actor.attackPhase||actor.incomingMs>=0||actor.meleeTarget)return;
  for(const {slot,id,reply} of rows){
    if(reply)continue;
    const owner=players?.find(p=>p.slot===slot);
    if(!owner||actor.id!==owner.id&&actor.id!==id)continue;
    const other=people.get(actor.id===id?owner.id:id)?.o;
    if(!other||other.hp<=0||other.asleep||Math.abs(other.z-actor.z)>=5)continue;
    const x=other.x-actor.x,y=other.y-actor.y;
    if(x||y)return Math.atan2(x,y);
  }
}

// Usecode 0608 shows the original portraits while the chamber uses
// a second set of actors. Outside this room 26 is Batlin in Britain.
const chamberCast={
  26:{npc:301,name:'Batlin'},273:{npc:291,name:'Hook'},
  274:{npc:298,name:'Forskis'},275:{npc:299,name:'Abraham'},276:{npc:300,name:'Elizabeth'}
};
export function gatePortrait(face,state){
  if(state?.map===0&&!(state.z>4)&&state.x>=2584&&state.x<2616&&state.y>=2580&&state.y<2624)
    return chamberCast[face];
}

// A face number is not always an NPC number. In particular NPC 259 is
// the Juggernaut, and a summoned guard or Emp can have no NPC number.
const sharedShapes={258:[394,720,806,946],259:[806],283:[479]};
const roles={258:'Guard',259:'Guard',277:'The Guardian',283:'Emp',284:'Time Lord',
  285:'The Ferryman',296:'The Guardian'};
export function portraitName(face,state,text){
  if((face===0||face===5000)&&text?.startsWith('The daemon responds, using your mouth.'))return 'Arcadion';
  return gatePortrait(face,state)?.name??roles[face];
}

export function conversationActor(shot,state,delivery,targetId){
  if(!(shot>0))return;
  if(shot<=256||delivery.chamber||delivery.prison)
    return state.objects.find(o=>o.actor&&o.npc===shot);
  const shapes=sharedShapes[shot];
  if(!shapes)return;
  let nearest,best=Infinity;
  for(const o of state.objects){
    if(!o.actor||!shapes.includes(o.shape)||o.hp<=0||o.asleep||o.z!==state.z)continue;
    const x=o.x-state.x,y=o.y-state.y,d=x*x+y*y;
    if(Math.max(Math.abs(x),Math.abs(y))>24)continue;
    if(targetId!=null&&o.id===targetId)return o;
    if(d<best){nearest=o;best=d;}
  }
  return nearest;
}

// A bark reports a live NPC number, even when that number also names an
// unrelated portrait. For summoned actors Exult only supplies the shape.
// Keep the same nearby speaker through the call as guards move past us.
function barkActor({face,barkShape},state,id){
  if(face>0)return state.objects.find(o=>o.actor&&o.npc===face);
  if(face!==-1||!(barkShape>0))return;
  let nearest,best=Infinity;
  for(const o of state.objects){
    if(!o.actor||o.npc!==-1||o.shape!==barkShape||o.hp<=0||o.asleep||o.z!==state.z)continue;
    if(id!=null){
      if(o.id===id)return o;
      continue;
    }
    const x=o.x-state.x,y=o.y-state.y,d=x*x+y*y;
    if(Math.max(Math.abs(x),Math.abs(y))<=18&&d<best){nearest=o;best=d;}
  }
  return nearest;
}

// Narration shares the speaker's text box. Quoted dialogue may follow
// a stage direction, and a spoken line may continue on an unquoted page.
const wispLight=/^The Wisp glows brightly\b/i;
// The first offer is narrated for all four Emps. Their other greetings
// mix narration and spoken text. Never mute an introduction with quotes.
function empDirection(face,text){
  if(![6,98,100,101].includes(face)||!text||/["“”]/.test(text))return;
  const line=text.trim();
  if(/^The ape-like creature slowly and cautiously walks up to you\./.test(line)&&
    line.includes('points to the honey'))return 'honey';
  if(face===98&&/^The (?:ape-like female|female Emp) appears nervous\./.test(line))return 'nervous';
  if(face===101&&/^You see a wizened female (?:ape-like creature|Emp)\./.test(line))return 'elder';
}
function narrated(line) {
  if(/["“”]/.test(line))return false;
  const action=/^(?:[A-Z]\w+|(?:A|An|The) [^.!?]{1,55}) (?:smiles|beams|grins|nods|frowns|winks|shakes|looks|laughs|bows|shrugs|sighs|turns)\b/;
  return /^You see\b/.test(line)||action.test(line)||wispLight.test(line.trim());
}

// Only act on stage directions. Words inside spoken quotes, commands to
// the player and references to another character aren't performance cues.
function reaction(text,name,face,statement,objects) {
  const stage=text.replace(/["“][^"”]*(?:["”]|$)/g,' ');
  const cue={};
  if(wispLight.test(stage.trim()))cue.wispGlow=true;
  if(face===167&&/\bHe looks you up and down\b/.test(stage))cue.appraise=true;
  // These introductions put the spoken words and the direction on
  // the same page. Only the quoted part drives speech without audio.
  if(face===251||face===225||face===226){
    const bow=face===251&&/\bThe man overdoes a majestic bow\./.test(stage);
    const grunt=face===225&&/\bthe man grunts\./.test(stage);
    if(face===226&&/\bsmiles, revealing his teeth\b/.test(stage))cue.grin=true;
    if(bow||grunt||cue.grin||stage.trim()==='Danag says.'||stage.trim()==='The Cube vibrates.')
      cue.spoken=text.match(/["“][^"”]*["”]/)?.[0]||'';
    if(bow)cue.bow=cue.spoken ? .44 : 0;
  }
  if(!cue.grin){
    const page=expressionPlan(text,face,name);
    if(page.events.length){
      cue.spoken??=page.spoken;
      if(face===142||page.intervals.length>1)cue.intervals=page.intervals;
    }
    // A page may begin inside the previous page's quotation. Use the
    // statement that the audio player actually scheduled for this line.
    const visible=statement&&voiceText(text);
    cue.plan=visible&&statement!==visible&&statement.includes(visible)?
      expressionPlan(statement,face,name):page;
    // Lucy calls the attention of the whole Blue Boar to the Avatar.
    // Give nearby patrons the laugh, keeping the speaker and camera on Lucy.
    if(face===37&&/^Everyone in the Blue Boar laughs\./i.test(stage)){
      const host=objects?.find(o=>o.actor&&o.npc===face);
      const laugh=cue.plan.events.find(e=>e.kind==='laugh');
      if(host&&laugh)for(const o of objects){
        if(o.actor&&o.human&&o.npc>0&&o.npc!==face&&!o.asleep&&o.hp>0&&o.z===host.z&&
          Math.hypot(o.x-host.x,o.y-host.y)<10)
          cue.plan.events.push({...laugh,actor:o.npc});
      }
    }
  }
  return cue;
}

// Count voiced time across page turns. Once a gesture starts, the hand
// follows a single arc even if the speaker pauses mid-sentence.
function handGestures(){
  let speaker,last,wait,started=-Infinity,strength,gesture;
  return (time,canStart,delivery,line)=>{
    const {shot,speech}=delivery;
    const dt=Math.max(0,Math.min(.15,time-(last??time)));
    last=time;
    if(speaker!==shot){
      speaker=shot;
      started=-Infinity;
      wait=1.8+.3*(shot%7);
    }
    if(!shot||shot===247)return; // Caine only moves on his narrated sweep.
    if(canStart&&speech>.12){
      wait-=dt;
      if(wait<=0){
        const variation=Math.sin(shot+time*2.7);
        started=time;
        // Keep the same take across page turns, even when the next
        // sentence has a different tone.
        gesture=/\b(hail|greetings|welcome|well met|good morrow)\b/i.test(line)?'welcome':
          /[!?]|\b(beware|remember|must|never)\b/i.test(line)?'emphasis':'explain';
        strength=.8+.15*variation;
        wait=9+2*variation;
      }
    }
    const age=time-started;
    const u=Math.min(1,age/.5,(1.4-age)/.85);
    if(u>0){
      delivery.handGesture=strength*u*u*(3-2*u);
      delivery.gesture=gesture;
      delivery.gesturePhase=age/1.4;
    }
  };
}

// Exult ends a click wait between pages, even while the same NPC is still
// speaking. Keep the shot through that gap, independently of the mouth pose.
export function conversationMotion() {
  const hands=handGestures();
  const smith=trentPerformance();
  let shot=null,portrait,prison=false,lastVisible=-Infinity,lineId=-1,start=0,duration=0,cue;
  let pointAt=-Infinity,barkId;
  return (dialogue,state,time,looking=false)=>{
    const line=dialogue.active||dialogue.bark;
    if(dialogue.active)portrait=gatePortrait(dialogue.face,state);
    if(line && dialogue.lineId!==lineId) {
      lineId=dialogue.lineId;
      barkId=undefined;
      start=time;
      const text=dialogue.active?dialogue.line:dialogue.barkText;
      const name=portrait?.name??(dialogue.active&&dialogue.face<=256?
        state.objects?.find(o=>o.actor&&o.npc===dialogue.face)?.name:undefined);
      cue=dialogue.active?reaction(text||'',name,dialogue.face,dialogue.voice?.statement,state.objects):null;
      if(cue)cue.emp=empDirection(dialogue.face,text);
      const spoken=cue?.spoken??text;
      const gesture=dialogue.active&&portrait?.npc===291&&text?.trim()==='Hook points to you.';
      if(gesture)pointAt=time;
      const words=dialogue.active&&(gesture||cue?.emp||narrated(text))?0:spoken?.match(/\S+/g)?.length||0;
      duration=words?Math.min(6,.28+words*.28):0;
    }
    if(dialogue.active) {
      // Only follow the watchman during Weston's exchange. A guard
      // addressed directly can use the same portrait elsewhere.
      const actor=(dialogue.face!==258||prison)&&prisonSpeaker(dialogue.face,state);
      prison=!!actor;
      shot=actor?.npc??portrait?.npc??dialogue.face;
      lastVisible=time;
    } else if(dialogue.bark || time-lastVisible>(state.locked?1.1:.26) ||
      (!state.locked && (state.moving || looking))) {
      shot=null;portrait=undefined;prison=false;
    }
    const age=time-start;
    // A quick attack and a soft release. Leave the lips still while the
    // reader waits to advance or chooses an answer.
    const result={shot};
    if(dialogue.bark&&!dialogue.active){
      result.barker=barkActor(dialogue,state,barkId);
      barkId??=result.barker?.id;
    }
    const recorded=line?dialogue.voice?.level(result):undefined;
    let speech=recorded??0;
    if(recorded===undefined&&line&&!dialogue.choosing){
      let from=0,to=duration;
      if(cue?.intervals){
        const interval=cue.intervals.find(part=>age>=part.from&&age<part.to);
        from=interval?.from??0;
        to=interval?.to??0;
      }
      speech=Math.max(0,Math.min(1,(age-from)/.12,(to-age)/.26));
    }
    result.speech=speech;
    if(recorded!==undefined)result.mouth=recorded;
    if(portrait)result.chamber=true;
    if(prison)result.prison=true;
    // Carry the motion into the following line if the player advances
    // early. The direction itself is silent, even while the arm rises.
    const elapsed=time-pointAt;
    if(shot!==291||!portrait)pointAt=-Infinity;
    else if(elapsed>=0&&elapsed<2.2){
      const u=Math.min(1,elapsed/.5,(2.2-elapsed)/.88);
      result.point=u*u*(3-2*u);
    }
    if(cue?.wispGlow&&dialogue.active&&age<1.65)
      result.wispGlow=Math.sin(Math.PI*age/1.65)**2;
    if(cue?.emp&&dialogue.active&&age<3.6){
      result.emp=cue.emp;
      result.empAge=age;
    }
    if(cue&&dialogue.active&&!dialogue.choosing){
      if(cue.bow!=null){
        const bowAge=dialogue.voice?.directionAge?.(0)??age-cue.bow;
        if(bowAge>0&&bowAge<1.68)result.bow=Math.sin(Math.PI*bowAge/1.68)**2;
      }
      if(cue.grin){
        const grinAge=dialogue.voice?.sinceSpeech?.()??age-duration;
        if(grinAge>0)result.smile=Math.min(1,grinAge/.36);
      }else playExpressions(cue.plan,dialogue.face,dialogue.voice,age,result);
      // Feridwyn sizes up the visitor once, before his first spoken line.
      if(cue.appraise&&age>.5&&age<2.1)result.nod=Math.sin(Math.PI*(age-.5)/1.6)**2;
    }
    const blueEyes=shot===142&&state.objects?.find(o=>o.npc===142)?.acceptedRing;
    const acting=smith(result,time,!dialogue.active&&state.locked,blueEyes);
    if(acting)result.smith=acting;
    const scripted=cue?.plan?.events.length||cue?.emp||cue?.bow!=null||result.point;
    hands(time,dialogue.active&&!dialogue.choosing&&!scripted,result,dialogue.line);
    if(state.combat||scripted)result.gesture=undefined;
    return result;
  };
}

// A single 2D recoil frame can reuse kneeling or prone art. Require a
// sustained change before dropping a standing 3D character to the ground.
// The initial pose, standing up, and ordinary action frames are immediate.
export function settledPose(frame) {
  let shown=frame&15, candidate=shown, since=0;
  return (frame,time,alreadySeated=false)=>{
    // On reload Sit_schedule can replay the bow before the sit frame.
    // Keep an occupied chair through that bow even on a slow first draw.
    let pose=frame&15;
    if(alreadySeated&&shown===10&&pose===11)pose=10;
    if(candidate!==pose) { candidate=pose; since=time; }
    if(pose<10||pose>13||time-since>=.3)shown=pose;
    return (frame&~15)|shown;
  };
}
