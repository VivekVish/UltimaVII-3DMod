import {combatAudio} from './combat-audio.js';
import {doorSound} from './door-sound.js';
import {earthquakeSound} from './earthquake-sound.js';
import {hearthSound} from './hearth-sound.js';
import {flexEntry} from './intro-data.js';
import {hiveSound} from './hive-sound.js';
import {cubeSound} from './cube-sound.js';
import {dialogueVoice} from './dialogue-voice.js';

// A separate, quiet acoustic layer for the 3D view. Like the engine's own
// audio it reaches the page volume control via AudioContext.destination.
const tau=2*Math.PI, rate=24000;
const clamp=n=>Math.max(0,Math.min(1,n));
const random=(lo,hi)=>lo+Math.random()*(hi-lo);
const silent=()=>{};

function surface(value) {
  if(value==null||value===65535)return '';
  const s=value&32767;
  if(s===22||s>=113&&s<=117)return 'marsh';
  if(value&32768||[7,8,13,14,15,84,112].includes(s))return 'water';
  if(s===17||s===150)return 'wood';
  if([1,5,18,21,24].includes(s)||s>=49&&s<=63)return 'stone';
  if(s===10||s===111||s>=118&&s<=133)return 'sand';
  if([0,27,47,23,16,25,29,67,149].includes(s)||s>=85&&s<=109)return 'earth';
  return s<150?'grass':'';
}

// Read only on tile changes or scene refresh. A pond beyond the wall
// should be much quieter than a stretch of open water on the same tile.
function surroundings(state,scene) {
  const cells=scene?.cells;
  const r=scene?.radius, stride=2*r+1;
  let sea=0,green=0,floor='';
  if(cells&&scene.map===state.map){
    const x=state.x-scene.x+r,y=state.y-scene.y+r;
    for(let dz=-12;dz<=12;dz++)for(let dx=-12;dx<=12;dx++){
      const d=dx*dx+dz*dz;
      if(d>=144||x+dx<0||x+dx>=stride||y+dz<0||y+dz>=stride)continue;
      const ground=surface(cells[(y+dz)*stride+x+dx]);
      if(!d)floor=ground;
      if(ground==='water')sea+=(1-d/144)**2;
      if(d<36&&(ground==='grass'||ground==='marsh'))green+=1-d/36;
    }
  }
  return {sea:clamp(sea/77),green:clamp(green/36),
    floor:floor||(state.inside||state.dungeon?'stone':'earth')};
}

// A short burst of filtered noise for one bead. Larger drops sound
// softer and ring for longer. The ends meet silence at the loop boundary.
function bead(left,at,strength,right,pan=0) {
  const start=Math.round(at*rate),length=.054*rate;
  const size=Math.random(),band=.66-.45*size;
  const decay=Math.exp(-(188-115*size)/rate);
  let body=0,low=0;
  for(let i=0;i<length;i++){
    body+=band*(random(-1,1)-body);
    low+=.046*(body-low);
    const sample=(body-low)*strength*Math.min(i/19,1,(length-1-i)/56);
    left[start+i]+=sample*(1-pan);
    if(right)right[start+i]+=sample*pan;
    strength*=decay;
  }
}

function patter(ctx) {
  const sample=ctx.createBuffer(2,rate*9,rate);
  const left=sample.getChannelData(0),right=sample.getChannelData(1);
  for(let t=.003;t<8.946;t+=random(.005,.061))
    bead(left,t,.19+.76*Math.random()**2,right,random(.07,.93));
  return sample;
}

// Cache several short sole contacts per surface. Low frequencies carry the
// weight, a second lighter contact rolls off the toe, and only the upper
// band contains the scattered grains, leaves or droplets.
function contact(ctx,ground,wet) {
  const sample=ctx.createBuffer(1,Math.round(.29*rate),rate);
  const data=sample.getChannelData(0);
  const hard=ground==='stone'||ground==='wood';
  const splash=ground==='water'||ground==='marsh';
  const tone=ground==='wood'?158:hard?236:92;
  const brush=ground==='grass'?.72:splash?.94:ground==='sand'?.63:.37;
  const grain=splash?83:ground==='grass'?55:hard?8:27;
  let low=0,mid=0,click=0;
  for(let i=0;i<data.length;i++){
    const t=i/rate,n=random(-1,1);
    low+=.052*(n-low);
    mid+=.31*(n-mid);
    click*=.9;
    if(Math.random()<grain/rate)click=random(.29,.92);
    const heel=Math.min(1,t*360)*Math.exp(-t*32);
    const toe=t<.046?0:Math.min(1,(t-.046)*64)*Math.exp(-20*(t-.046));
    const scuff=(heel*.51+toe)*brush;
    const knock=Math.sin(tau*t*tone*(1-.46*t))*heel*(hard?.185:.054);
    data[i]=knock+low*(2.4*heel+.98*toe)
      +(mid-low)*(scuff+.39*heel)+(n-mid)*(.34*heel*(hard?1:.18)+scuff*(.19+click));
  }
  // The heel displaces a thin film and the toe trails a lighter spray.
  // Water and marsh already have a full splash in their dry sample.
  if(wet){
    const amount=wet*(hard?1:ground==='grass'?.56:.32);
    for(let i=0;i<17;i++){
      const heel=i<9;
      bead(data,heel?random(.004,.036):random(.068,.144),
        amount*random(.075,.22)*(heel?1:.78));
    }
  }
  return sample;
}

// A short train of individually tapered pulses, played only occasionally.
function cricket(ctx) {
  const chirp=ctx.createBuffer(1,Math.round(rate*.224),rate);
  const data=chirp.getChannelData(0);
  for(let i=0;i<data.length;i++){
    const t=i/rate,phase=t%.056;
    if(phase>.032)continue;
    const window=Math.sin(Math.PI*phase/.032)**2;
    data[i]=window*(.81*Math.sin(tau*phase*(3550-4300*phase))+
      .14*Math.sin(tau*phase*3714));
  }
  return chirp;
}

function soundscape(ctx,fs) {
  const master=ctx.createGain();
  master.gain.value=0;
  master.connect(ctx.destination);
  const targets=new Map();
  function fade(node,to,seconds) {
    if(targets.get(node)===to)return;
    node.gain.setTargetAtTime(to,ctx.currentTime,seconds);
    targets.set(node,to);
  }
  const noise=ctx.createBuffer(2,rate*5,rate);
  for(let c=0;c<2;c++){
    const samples=noise.getChannelData(c);
    for(let i=0;i<samples.length;i++)samples[i]=random(-1,1);
  }
  // Independently filtered stereo noise at unrelated speeds prevents the
  // surf and the trees from rising together on each pass through the loop.
  function layer(low,high,speed,period,depth,sample=noise) {
    const source=ctx.createBufferSource(), highpass=ctx.createBiquadFilter(), lowpass=ctx.createBiquadFilter();
    source.buffer=sample;
    source.loop=true;
    source.playbackRate.value=speed;
    highpass.type='highpass';
    highpass.frequency.value=low;
    lowpass.frequency.value=high;
    highpass.Q.value=lowpass.Q.value=-3;
    const swell=ctx.createGain(), volume=ctx.createGain();
    volume.gain.value=0;
    source.connect(highpass).connect(lowpass).connect(swell).connect(volume).connect(master);
    const tide=ctx.createOscillator(), amplitude=ctx.createGain();
    tide.frequency.value=1/period;
    amplitude.gain.value=depth;
    tide.connect(amplitude).connect(swell.gain);
    tide.start();
    source.start(0,random(0,4));
    return volume;
  }
  const air=layer(76,440,.79,11.4,.34);
  const leaves=layer(490,2400,.63,7.9,.52);
  const undertow=layer(92,700,.87,6.4,.62);
  const wash=layer(390,3550,.73,6.1,.75);
  const rain=layer(330,6000,.98,4.7,.13);
  // Crossfade close drops against the softer resonance through a roof.
  // Both paths share one pre-rendered stereo buffer even in heavy rain.
  const drops=patter(ctx);
  const nearby=layer(320,6400,1.04,7.7,.14,drops);
  const overhead=layer(135,1350,.73,5.9,.19,drops);
  const steps=new Map(),song=cricket(ctx);
  function once(buffer,level,speed,pan) {
    const source=ctx.createBufferSource(), gain=ctx.createGain();
    source.buffer=buffer;
    source.playbackRate.value=speed;
    gain.gain.value=level;
    source.connect(gain);
    if(ctx.createStereoPanner){
      const stereo=ctx.createStereoPanner();
      stereo.pan.value=pan;
      gain.connect(stereo).connect(master);
    } else gain.connect(master);
    source.start();
  }

  const impact=combatAudio(ctx);
  const swing=doorSound(ctx);
  const rumble=earthquakeSound(ctx);
  const hearth=hearthSound(ctx,once);
  // Use the same iron-on-iron sample as the patrol during conversation.
  // Only decode it when the player reaches the smithy.
  let hammer;
  const wings=hiveSound(ctx,once);
  const bridge=cubeSound(ctx,once);
  const voice=dialogueVoice(ctx);
  let room=0,shield=false;
  let focused=document.hasFocus(),pausedForSpeech=false,previousScene,land;
  let x,y,map,dungeon,beat=-1,side=1,chirpAt=0;
  const mute=()=>{
    fade(master,0,.006);
    previousScene=land=null;
  };
  const resume=()=>{
    // Focus can return before the asynchronous suspend has settled.
    if(pausedForSpeech||ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume()?.catch(silent);
    pausedForSpeech=false;
  };
  const onBlur=()=>{
    focused=false;mute();rumble(0);
    voice.overhear();
    // Keep a reading's audio clock, page boundaries and any pending load
    // together. Passing barks should still be discarded when leaving.
    if(!voice.reading)voice.stop();
    else if(!pausedForSpeech){
      pausedForSpeech=true;
      ctx.suspend().catch(silent);
    }
  };
  const onFocus=()=>{focused=document.hasFocus();if(focused&&!document.hidden)resume();};
  window.addEventListener('blur',onBlur);
  window.addEventListener('focus',onFocus);
  document.addEventListener('visibilitychange',()=>document.hidden?onBlur():onFocus());
  // WebView2 can miss a focus transition after closing a modal.
  const wake=()=>{if(!document.hidden&&(pausedForSpeech||ctx.state!=='running'))resume();};
  window.addEventListener('keydown',wake,true);
  window.addEventListener('pointerdown',wake,true);
  resume();
  function update(state,scene,level=1,fire,yaw,span) {
    // Keep equipment and room acoustics even with outdoor ambience off.
    room=state?.dungeon?2:state?.inside?1:0;
    shield=!!state?.shield;
    const audible=state&&focused&&!document.hidden&&level>0&&ctx.state==='running';
    if(span||audible&&state.dungeon)bridge(span,audible?state:null,yaw);
    if(!audible){
      if(land)mute();
      return;
    }
    const now=ctx.currentTime;
    const samePlace=land&&map===state.map&&dungeon===state.dungeon;
    const delta=samePlace?Math.max(Math.abs(state.x-x),Math.abs(state.y-y)):Infinity;
    if(!land)chirpAt=now+random(1,4);
    if(delta||scene!==previousScene){
      land=surroundings(state,scene);
      if(fs&&hammer===undefined&&state.objects?.some(o=>o.npc===142)){
        hammer=null;
        Promise.resolve().then(()=>{
          const wav=flexEntry(fs.readFile('/audio/sqsfxbg.flx'),45);
          return ctx.decodeAudioData(wav.slice().buffer);
        }).then(buffer=>hammer=buffer).catch(silent);
      }
    }
    x=state.x;y=state.y;map=state.map;dungeon=state.dungeon;
    previousScene=scene;
    // Limit gain automation during the visual fade. Native-only snapshots
    // may arrive before the view has sampled the weather cycle.
    const storm=state.dungeon?0:Math.round(24*clamp(state.rain??(state.weather===2?1:0)))/24;
    const outside=!state.inside&&!state.dungeon;
    const shelter=state.dungeon?0:outside?1:.16;
    fade(master,clamp(level)*(state.combat?.23:1),state.combat?.06:.15);
    fade(air,state.dungeon?.017:shelter*(.047+.036*storm),.63);
    fade(leaves,shelter*(.002+.009*land.green),.77);
    fade(undertow,.071*land.sea*shelter,.82);
    fade(wash,.019*land.sea*shelter,.79);
    fade(rain,storm*(outside?.024:.0035),.23);
    fade(nearby,outside?.125*storm:0,.17);
    fade(overhead,outside?0:.124*storm,.24);
    hearth(fire,now,hammer);
    wings(state,yaw);

    if(delta===1&&!state.ship&&!state.locked&&now-beat>.145){
      const exposed=outside&&land.floor!=='water'&&land.floor!=='marsh';
      const wet=exposed?Math.round(3*clamp(state.wetness??storm)):0;
      const key=land.floor+wet+Math.floor(Math.random()*3);
      if(!steps.has(key))steps.set(key,contact(ctx,land.floor,wet/3));
      side=-side;
      once(steps.get(key),random(.087,.112),random(.93,1.09),side*.105);
      beat=now;
    }
    if(now>=chirpAt) {
      const dusk=state.hour>=18||state.hour<6;
      if(outside&&dusk&&!storm&&!state.combat&&land.green>.18)
        once(song,random(.003,.006)*land.green,random(.81,1.11),random(-.83,.83));
      chirpAt=now+random(1.7,5.8);
    }
  }
  // Use the existing context and page volume control. Reading has its own
  // effects level, independent of the outdoor ambience slider.
  const clips={};
  for(const key of ['open','turn','collapse']) {
    fetch(new URL('./sounds/'+key+'.wav',import.meta.url))
      .then(response=>response.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes))
      .then(buffer=>clips[key]=buffer).catch(silent);
  }
  let paperUntil=0;
  function paper(opening,level) {
    if(!focused||document.hidden||!(level>0)||ctx.state!=='running'||ctx.currentTime<paperUntil)return;
    const buffer=opening?clips.open:clips.turn;
    if(!buffer)return;
    const source=ctx.createBufferSource(),volume=ctx.createGain();
    source.buffer=buffer;
    source.playbackRate.value=random(.94,1.04);
    volume.gain.value=clamp(level/100);
    source.connect(volume).connect(ctx.destination);
    source.start();
    paperUntil=ctx.currentTime+source.buffer.duration/source.playbackRate.value;
  }
  function combatContact(key,heavy,level){
    if(!focused||document.hidden||!(level>0)||ctx.state!=='running')return;
    impact(key,heavy,shield,room);
  }
  function door(event,level){
    if(!focused||document.hidden||!(level>0)||ctx.state!=='running')return;
    swing(event);
  }
  function quake(seconds,level,generator){
    // This is an effect. The outdoor ambience slider only controls the weather bed.
    return rumble(focused&&!document.hidden&&level>0&&ctx.state==='running'?seconds:0,
      generator?clips.collapse:null);
  }
  function overhear(state,rows,heading){
    if(focused&&!document.hidden&&ctx.state==='running')voice.overhear(state,rows,heading);
    else voice.overhear();
  }
  return {update,paper,contact:combatContact,door,quake,voice,overhear};
}

export function createAmbience(fs) {
  const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!Audio)return {update:silent,paper:silent,contact:silent,door:silent,quake:silent,overhear:silent};
  let ctx;
  try {
    ctx=new Audio();
    return soundscape(ctx,fs);
  } catch {
    ctx?.close?.()?.catch(silent);
    return {update:silent,paper:silent,contact:silent,door:silent,quake:silent,overhear:silent};
  }
}
