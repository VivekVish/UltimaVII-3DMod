const {sin,cos,abs,exp}=Math;
function ease(x,low,high){
  const t=Math.max(0,Math.min(1,(x-low)/(high-low)));
  return t*t*(3-2*t);
}

// Schedule::Schedule_types from Exult. A schedule describes the day's
// activity, while the actual frame tells us when someone has sat down,
// kneeled, or reached a bed. A walker on the way to bed stays upright.
const work={
  4:'dance',5:'eat',6:'field',7:'trade',8:'field',13:'smith',18:'knead',
  19:'sew',21:'desk',23:'trade',25:'play',26:'eat',28:'speak',30:'desk',33:'field'
};

// Each actor keeps an independent pose and attention filter. Reuse the
// result object every frame, including in busy town squares.
export function motion(seed){
  const p={pace:0,turn:0,focus:0,reach:0,lean:0,working:0,crouch:0,seated:0,sleep:0};
  let previous,started=false;
  return (time,walking,speaking,frame,framed,context)=>{
    const dt=previous===undefined?0:Math.min(.15,Math.max(0,time-previous));
    previous=time;
    const t=time+seed*.738;
    const schedule=context?.actor?.schedule;
    const watch=context?.watch??0,distance=context?.distance??100;
    const mode=work[schedule];
    const pose=frame&15;
    const sleep=!walking&&pose===13, kneeling=!walking&&pose===12, sitting=!walking&&pose===10;
    const busy=!!mode&&!walking&&!sleep&&!kneeling&&!framed;
    p.busy=busy;
    const late=context?.hour<6||context?.hour>=21;
    const easeTo=(a,b,rate)=>started&&a!==b?a+(b-a)*(1-exp(-dt*rate)):b;
    p.crouch=easeTo(p.crouch,+kneeling,12);
    p.seated=easeTo(p.seated,+sitting,12);
    p.sleep=easeTo(p.sleep,+sleep,10);
    p.pace=easeTo(p.pace,+walking,walking?13:10);
    // Turn the gaze and shoulders into the corner before the hips finish
    // turning. A strafing fighter keeps looking at the opponent.
    const move=context?.move;
    const turning=walking&&!context?.battle&&!context?.combat&&move?.heading!=null&&move.yaw!=null;
    p.bank=easeTo(p.bank,turning?sin(move.heading-move.yaw):0,13);
    const nearby=ease(distance,schedule===29?8.5:6,2.4)*ease(abs(watch),1.83,1.16);
    const attention=sleep||framed?0:nearby*(busy?.47:walking?.55:1);
    p.focus=easeTo(p.focus,attention,4);
    p.turn=easeTo(p.turn,Math.max(-.77,Math.min(.77,watch)) * attention,5.5);
    // Hold a glance for several seconds between short shifts of attention.
    const glance=t*.201,interval=Math.floor(glance);
    const scan=(sin(interval*83.51+seed)+.46)*
      ease(glance-interval,.09,.18)*ease(glance-interval,.81,.66);
    const idle=(framed?.045:1)*(1-p.sleep)*(1-p.focus)*(1-p.pace);
    const breath=sin((1.71+.133*sin(seed))*t);
    p.breath=breath*(framed?.12:1);
    p.gaze=framed?0:p.turn+.154*idle*scan+.014*idle*sin(1.1*t);
    p.tilt=idle*(.021*cos(t*.9)-.024*scan)+p.sleep*.17;
    p.pitch=idle*(.019+.013*cos(t*.81)+(late?.036:0))+speaking*.006*sin(t*2.35);
    const cue=sleep?null:context?.delivery;
    const free=!walking&&!kneeling&&!context?.battle&&!context?.casting;
    p.handGesture=easeTo(p.handGesture,free?cue?.handGesture||0:0,16);
    // Follow the narrated beat, including its release on an early page turn.
    // Let the eyes lead the head and use faster filters for short pulses.
    p.glance=easeTo(p.glance,cue?.glance||0,24);
    p.roll=easeTo(p.roll,cue?.roll||0,20);
    p.blush=easeTo(p.blush,cue?.blush||0,7);
    p.brow=easeTo(p.brow,cue?.brow||0,16);
    p.eyebrow=easeTo(p.eyebrow,cue?.eyebrow||0,16);
    p.laugh=easeTo(p.laugh,cue?.laugh||0,23);
    p.sob=easeTo(p.sob,cue?.sob||0,21);
    p.sigh=easeTo(p.sigh,cue?.sigh||0,10);
    p.gasp=easeTo(p.gasp,cue?.gasp||0,20);
    p.shrug=easeTo(p.shrug,cue?.shrug||0,15);
    p.bow=easeTo(p.bow,cue?.bow||0,14);
    p.shake=easeTo(p.shake,cue?.shake||0,21);
    p.headTilt=easeTo(p.headTilt,cue?.tilt||0,13);
    p.lookDown=easeTo(p.lookDown,cue?.pitch||0,12);
    p.nod=easeTo(p.nod,cue?.nod||0,15);
    p.gaze+=.30*p.shake+.16*p.glance;
    p.tilt+=.187*p.headTilt;
    p.pitch+=.18*p.nod+.235*p.lookDown;
    p.smile=easeTo(p.smile,cue?.smile||0,11);
    p.wink=easeTo(p.wink,cue?.wink||0,30);
    p.close=easeTo(p.close,cue?.blink||0,34);
    const blinkPhase=(t+.2*sin(t*.83))%(3.2+.83*cos(seed));
    // A spontaneous blink mustn't hide the open eye during a wink.
    p.blink=sleep?1:Math.max(p.close,(1-p.wink)*ease(abs(blinkPhase-.17),.089,.019));
    const pause=ease(sin(t*.81),-.92,-.45);
    let lean=0,reach=0,left=1,turn=0;
    if(busy){
      switch(mode){
        case 'sew':   reach=.52+.095*sin(7.3*t);lean=.099;left=.63;break;
        case 'desk':  reach=.46+.08*cos(4.1*t);lean=.114;left=.43;break;
        case 'knead': reach=.49+.145*sin(3.2*t);lean=.082+.034*sin(3.2*t);break;
        case 'field': reach=.43+.23*sin(2.72*t);lean=.091-.056*sin(2.72*t);left=.71;break;
        case 'eat':   reach=.82*ease(cos(1.33*t),-.06,.92);lean=.042;left=.12;break;
        case 'trade': reach=.21*ease(cos(1.55*t),-.41,.25);left=.37;break;
        case 'speak': {
          // Public preaching runs outside the dialogue camera too.
          const age=t%10;
          if(!cue)reach=.42*ease(age,0,.55)*ease(age,1.6,.65);
          turn=.13*cos(t);
          break;
        }
        case 'dance': reach=.32+.15*sin(3*t);turn=.2*sin(3*t);break;
        case 'play':  reach=.21+.17*sin(2.7*t);turn=.12*sin(1.74*t);break;
      }
    }
    p.reach=easeTo(p.reach,reach*pause,6);
    p.lean=easeTo(p.lean,lean*pause,5);
    p.working=easeTo(p.working,turn*pause,5);
    if(mode==='smith'){
      // The work schedule uses the same frame numbers for reaching into
      // a pit and for striking an anvil. Check both station and held item.
      // These phases are driven by the native worker, never a free loop.
      const s=p.smith??={pump:0,press:0,work:0,lift:0,hit:0,reach:0,dip:0};
      const station=busy&&!sitting&&!speaking&&!context.battle&&context.station;
      const {tool,stock,facing}=context.actor;
      const pump=station?.shape===431&&!tool&&!stock&&(pose===0||pose===11)&&
        (facing===6||facing==null);
      const work=station?.shape===991&&tool===623;
      const press=pump?(station.compression??(station.frame&31)%3*.5):0;
      const reach=!!station&&station.shape!==431&&tool!==623&&(pose===11||pose===5||pose===15);
      s.pump=easeTo(s.pump,+pump,13);
      s.press=pump?press:easeTo(s.press,0,14);
      s.work=easeTo(s.work,+work,13);
      s.lift=easeTo(s.lift,work?(pose===4?1:pose===5?.53:pose===3?.16:0):0,pose===6?26:14);
      s.hit=easeTo(s.hit,+(work&&pose===6),pose===6?27:14);
      s.reach=easeTo(s.reach,+reach,14);
      // Reach over the boards before tipping the hot end. The cooling
      // frame leaves a short interval to lift clear before releasing the tongs.
      // The displayed frame can still be settling from the last stride.
      // Start on the native reaching cue as soon as the feet are planted.
      const water=station?.shape===719&&tool===994&&!!stock&&
        (reach||(context.actor.frame&15)===11);
      if(!s.dip&&water)s.level=station.frame&3;
      s.dip=water?Math.min(1,Math.max(0,s.dip+dt*(stock>1?2.6:-5.5))):0;
      s.bend=s.pump*(.23+.55*s.press)+s.work*.16-.23*s.lift+.46*s.hit+.43*Math.max(s.reach,s.dip);
      // Non-smith outfits also follow temporary work assignments.
      p.reach=s.pump*.83+s.work*.48+.36*s.lift+.68*s.reach;
      p.lean=s.bend*.53;
      left=s.pump+.35*(1-s.pump);
    }else p.smith=undefined;
    // Brace against the first jolt, look for its source and regain
    // balance. Stagger the reactions without changing feet or schedules.
    if(context?.quake?.opening&&!sleep&&!sitting&&!kneeling&&!context.battle){
      const age=context.quake.age-.06-.035*(seed%5);
      const jolt=at=>ease(age,at,at+.14)*ease(age,at+1.04,at+.34);
      const brace=jolt(0)+.83*jolt(2.45);
      const glance=ease(age,.35,1.12)*ease(age,3.73,2.81);
      const side=seed%2?1:-1;
      p.pitch+=.175*brace-.16*glance;
      p.gaze+=side*glance*(.46-.84*ease(age,1.55,2.17));
      p.tilt+=side*.078*brace;
      p.blink=Math.max(p.blink,ease(age,.025,.09)*ease(age,.22,.11));
      p.lean=Math.max(p.lean,.115*brace);
      p.reach=Math.max(p.reach,.55*brace);
    }
    p.offhand=left;
    p.kneel=kneeling;
    p.sitting=sitting;
    p.rest=idle*(.52+.48*cos(.82*t));
    started=true;
    return p;
  };
}
