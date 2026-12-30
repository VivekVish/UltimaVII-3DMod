// Only the narrator can direct Trent. Each offset is a position within
// one narrator run, independent of the number of pages or quoted lines.
const directions=[
  ['search',/obviously searching|searching for something|looking for his love/i],
  ['pace',/paces around|begins to pace/i],
  ['glare',/trent glares|anger radiates/i],
  ['soften',/manner smoothes|almost tender|much softer than before/i],
  ['look',/looks up from the cage/i],
  ['threat',/for a moment, you think/i],
  ['release',/unclenches his fists/i],
  ['tense',/whole body tenses|like a curse|seems very adamant/i],
  ['tear',/one hot tear/i],
  ['anguish',/turns to you in anguish/i],
  ['resolve',/determination flickers|tinge of the edge/i],
  ['stop',/holds up one hand/i],
  ['puzzled',/odd expression|perplexed/i],
  ['resume',/returns to his work with renewed passion/i],
  ['ring',/recognizing the ring/i],
  ['slump',/something in him snaps/i],
  ['weep',/let the ghost cry/i],
  ['pain',/looks pained/i],
  ['whistle',/now he whistles/i],
  ['relax',/hammer relaxes/i],
  ['tighten',/hammer tightens/i],
  ['take',/holds out his hand/i],
  ['plead',/he pleads/i],
  ['regard',/turns to regard his lovely wife/i]
];

export function trentDirections(stage,events){
  for(const [action,pattern] of directions){
    const index=stage.search(pattern);
    if(index<0)continue;
    const time=index<22?0:(index-5)/stage.length;
    events.push({kind:'trent',actor:142,index,time,action});
  }
}

// The same paragraph may wrap across a click. Follow the narrator's
// clock until the last page, with a reading-time fallback for text only.
export function trentCue(out,event,t,voice){
  const cues=out.trent??={};
  cues[event.action]=t;
  if(event.action==='tear'){
    const end=voice?.directionAge?.(event.run,.735);
    // Let the drop roll for the first part of the sentence. Leave the
    // final fraction of a second for free fall, ending on "sizzles".
    cues.contact=end!=null&&t-end>.8?end:t-3.55;
  }
}

const clamp=x=>Math.max(0,Math.min(1,x));
const ease=(t,a,b)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u);};
const held=(t,until,fade=.7)=>t==null?0:1-ease(t,until,until+fade);
const {max,sin}=Math;

// Bridge page changes, release a gesture on a skip, and let the patrol
// keep its place while a narrated action needs the smith's hands.
export function trentPerformance(){
  let previous,last,accepted=false;
  return (delivery,time,waiting,blueEyes)=>{
    const dt=Math.max(0,Math.min(.15,time-(last??time)));
    last=time;
    if(delivery.shot!==142){previous=null;return;}
    // The portrait change is a cut. Even a skipped handoff must not
    // carry the bowed head or ring into his first blue-eyed line.
    if(blueEyes&&!accepted)previous=null;
    accepted=blueEyes;
    if(waiting&&previous)return {...previous,sizzle:false};
    const c=delivery.trent??{};
    if(!delivery.trent&&!previous)return;
    const p={};
    function blend(key,goal,rate=9){
      const start=previous?.[key]??0;
      const value=goal+(start-goal)*Math.exp(-rate*dt);
      return p[key]=Math.abs(value)<.001&&goal===0?0:value;
    }
    const release=c.release==null?0:ease(c.release,0,1.25);
    const threat=held(c.threat,7)*(1-release);
    const brace=max(held(c.tense,4),held(c.resolve,4),held(c.tighten,4),threat);
    const grief=held(c.weep,4.5),slump=max(held(c.slump,5),grief);
    const tear=c.tear!=null&&c.contact<1.3;
    const slumpWeight=blend('slump',slump,4);
    blend('sob',grief*(.35+.65*sin((c.weep||0)*6.5)**2),13);
    blend('tense',brace);
    blend('soft',max(held(c.relax,3),held(c.soften,2),grief));
    blend('grip',held(c.tighten,3)-held(c.relax,3));
    blend('search',held(c.search,4)*sin((c.search||0)*2));
    blend('pace',held(c.pace,3.3)*sin((c.pace||0)*2));
    blend('puzzled',held(c.puzzled,1.8));
    blend('pain',max(held(c.pain,2),held(c.anguish,4),grief));
    blend('glare',max(held(c.glare,3),held(c.resolve,3),held(c.look,6),threat));
    blend('whistle',held(c.whistle,3.2));
    blend('renew',held(c.resume,3.2));
    blend('regard',held(c.regard,5));
    blend('lean',tear?1:0,4);
    const ring=max(held(c.ring,10),grief),bar=held(c.take,3);
    const reach=max(held(c.ring,.55),held(c.take,.55));
    blend('reach',reach,6);
    blend('palm',held(c.stop,3.2),7);
    blend('unclench',c.release==null?0:ease(c.release,0,.55)*held(c.release,1.15),11);
    blend('fist',threat,7);
    blend('hold',max(ring,bar),6);
    if(ring)p.item=c.ring==null||c.ring>=.72;
    else if(bar)p.item=c.take>=.72&&'bar';
    else if(p.hold>.45)p.item=previous?.item;
    const gaze=max(held(c.look,13)*(1-release),threat,held(c.anguish,6),held(c.plead,2),
      held(c.stop,4.2),held(c.take,.5),held(c.puzzled,2),held(c.tighten,2),held(c.relax,2));
    blend('look',gaze,6);
    const pause=max(gaze,threat,slump,ring,bar,tear?1:0,held(c.tense,1.7),held(c.pace,3.3));
    blend('rest',pause,6);
    p.pause=pause>.1||p.rest>.18;
    const pullBack=c.contact==null?0:ease(c.contact,-1.1,-.25);
    blend('close',max(pause,p.glare*.48,slumpWeight,p.pain*.48)*(1-.76*pullBack),8);
    if(tear){
      p.contact=c.contact;
      p.tear=c.tear;
      p.drop=ease(c.tear,.28,c.tear-c.contact-.43);
      p.fall=clamp(1+c.contact/.43);
      p.sizzle=c.contact>=0&&previous?.fall<1;
    }
    if(!delivery.trent&&!p.pause&&p.close<.001&&!p.search&&!p.whistle&&!p.renew&&!p.regard){
      previous=null;
      return;
    }
    return previous=p;
  };
}
