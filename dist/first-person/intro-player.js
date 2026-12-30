import {renderFrames} from './render-frames.js';

const $=id=>document.getElementById(id);
const timestamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');

function sizeCanvas(canvas){
  const pixels=Math.min(innerWidth,innerHeight*16/9)*devicePixelRatio;
  canvas.width=pixels>=3840?3840:pixels>=2560?2560:1920;
  canvas.height=canvas.width*9/16;
}

// Match Exult's intro and ending selections, including the instrument
// player and its fallback. Keep stereo music separate from mono dialogue.
function movieMusic(context,engine,ending,active){
  const names=ending?['end01bg.ogg','end02bg.ogg']:['00bg.ogg','02bg.ogg','01bg.ogg'];
  return Promise.all(names.map(async name=>{
    try{
      const bytes=engine.FS.readFile('/music/'+name);
      if(!engine.fpMusic?.decode)return await context.decodeAudioData(new Uint8Array(bytes).buffer);
      return await engine.fpMusic.decode(context,name,bytes,false,active);
    }catch(error){
      // A missing Vorbis decoder should still leave the movie playable.
      console.warn('Could not play movie music',name,error);
      return null;
    }
  }));
}

// Keep Exult's focus and input on its original canvas. Its clock drives
// the film and native speech, including the user's subtitle settings.
function installEndings(engine,readFile,{createEndingScene}){
  let canvas,scene;
  engine.fpFilmStart=(victory,subtitles)=>{
    canvas=document.createElement('canvas');
    canvas.id='endingFilm';
    canvas.setAttribute('aria-hidden','true');
    sizeCanvas(canvas);
    scene=createEndingScene(canvas,readFile,{victory,subtitles});
    scene.draw(0);
    document.body.append(canvas);
    return true;
  };
  engine.fpFilmTick=t=>scene.draw(t);
  engine.fpFilmClose=()=>{
    canvas?.remove();
    canvas=null;
    scene?.dispose();
    scene=null;
  };
}

// The title screen is ready before Exult has opened its own audio device.
// Reuse one context across replays. boot.js applies the master volume at
// its destination, just as it does for the in-game voices.
export function installMovies(engine){
  const fs=engine.FS;
  const replay=$('watchEnding');
  const watch=$('watchIntro'),dialog=$('introMovie');
  let canvas=dialog.querySelector('canvas');
  const play=$('introPlay'),seek=$('introSeek'),time=$('introTime'),cc=$('introCC');
  const status=dialog.querySelector('p'),caption=dialog.querySelector('.intro-caption');
  // Campaign films must start synchronously. Load the shared model once,
  // before registering the callbacks, and reuse it for both replays.
  // Voice and effects still come from the verified game and Exult files.
  const face=fetch(new URL('./guardian-face.bin',import.meta.url)).then(async response=>{
    if(!response.ok)throw Error('Missing Guardian performance');
    const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  });
  function resources(data){
    return name=>name==='guardian-face.bin'?data:
      fs.readFile(name==='exult_bg.flx'||name==='exult.flx'?'/data/'+name:'/blackgate/static/'+name);
  }
  // Unavailable movie modules leave the original player in charge.
  Promise.all([import('./ending-scene.js'),face]).then(([mod,data])=>installEndings(engine,resources(data),mod))
    .catch(error=>console.warn('Using classic ending',error));
  const frames=renderFrames();
  let context,scene,origin,pausedAt,timer,session=0;
  const tracks=[],sources=[];
  const position=()=>pausedAt??(context.currentTime-origin);

  function showControls(){
    clearTimeout(timer);
    dialog.classList.remove('idle');
    if(scene&&pausedAt==null)timer=setTimeout(()=>dialog.classList.add('idle'),2400);
  }
  function silence(){
    for(const source of sources){
      source.stop();
      source.disconnect();
    }
    sources.length=0;
  }
  function finish(){
    session++;
    frames.cancel();
    silence();
    for(const track of tracks)track.gain?.disconnect();
    tracks.length=0;
    context?.suspend().catch(console.warn);
    const previous=scene;
    scene=null;
    showControls();
    caption.textContent='';
    canvas.hidden=true;
    previous?.dispose();
    canvas.width=canvas.height=1;
  }
  function failed(error){
    console.warn('Movie playback',error);
    status.textContent='Could not play the movie. Close to return to the title screen.';
    finish();
  }
  function render(){
    if(!dialog.open||!scene)return;
    const t=position();
    if(t>=scene.duration)return dialog.close();
    try{
      scene.draw(t);
      seek.value=t;
      const label=timestamp(t)+' / '+timestamp(scene.duration);
      if(time.textContent!==label){
        time.textContent=label;
        seek.setAttribute('aria-valuetext',label);
      }
      const line=cc.getAttribute('aria-pressed')==='true'?scene.caption(t):'';
      if(caption.textContent!==line)caption.textContent=line;
      if(pausedAt==null)frames.request(render);
    }catch(error){failed(error);}
  }

  function addTrack(buffer,start,end,level=1){
    if(!buffer)return;
    let gain;
    if(level!==1){
      gain=context.createGain();
      gain.gain.value=level;
      gain.connect(context.destination);
    }
    tracks.push({buffer,start,end:Math.min(end,start+buffer.duration),gain});
  }

  // Schedule future cues and resume active ones at the seek offset.
  // Picture, captions, speech and music share one clock.
  function move(t,paused){
    if(!scene)return;
    frames.cancel();
    silence();
    t=Math.max(0,t);
    pausedAt=paused?t:null;
    play.textContent=paused?'Play':'Pause';
    showControls();
    if(!paused){
      origin=context.currentTime-t;
      for(const {buffer,start,end,gain} of tracks){
        if(t>=end)continue;
        const cue=Math.max(t,start);
        const source=context.createBufferSource();
        source.buffer=buffer;
        source.connect(gain??context.destination);
        source.start(origin+cue,cue-start,end-cue);
        sources.push(source);
      }
    }
    render();
  }
  watch.hidden=false;
  replay.hidden=!fs.analyzePath('/first-person/blackgate/endgame.flg').exists;
  watch.onclick=()=>openMovie(false);
  replay.onclick=()=>openMovie(true);
  async function openMovie(ending){
    const current=++session;
    status.textContent=ending?'Loading ending…':'Loading introduction…';
    dialog.setAttribute('aria-label',ending?'The Black Gate ending':'The Black Gate introduction');
    // Use a fresh context when switching between the two renderers.
    if(canvas.dataset.film!==String(ending)){
      const fresh=canvas.cloneNode();
      fresh.dataset.film=String(ending);
      fresh.onclick=play.onclick;
      canvas.replaceWith(fresh);
      canvas=fresh;
    }
    canvas.setAttribute('aria-label',ending?'Victory sequence':'Ultima VII opening sequence');
    sizeCanvas(canvas);
    canvas.hidden=false;
    dialog.showModal();
    try{
      context??=new AudioContext();
      const [movie,music,data]=await Promise.all([
        ending?import('./ending-scene.js'):import('./intro-scene.js'),
        movieMusic(context,engine,ending,()=>dialog.open&&current===session),face,context.resume()
      ]);
      if(!dialog.open||current!==session)return;
      const readFile=resources(data);
      scene=ending?movie.createEndingScene(canvas,readFile,{exportAudio:true}):movie.createIntroScene(canvas,readFile);
      const {samples,sampleRate}=scene.audio;
      const buffer=context.createBuffer(1,samples.length,sampleRate);
      buffer.copyToChannel(samples,0);
      // Leave headroom for the stereo score at full master volume.
      addTrack(buffer,scene.audio.start,scene.duration,ending?1:.94);
      if(ending){
        // In the campaign Exult makes this switch at the second voice.
        // Replay owns its own clock, including when the user seeks.
        addTrack(music[0],0,scene.musicChange,.34);
        addTrack(music[1],scene.musicChange,scene.duration,.34);
      }else{
        const [birds,guardian,home]=music;
        const times=scene.times;
        addTrack(birds,times.birds,times.guardian);
        // The music begins after the last static burst, then cuts to
        // interference again as the Guardian disappears.
        addTrack(guardian,times.guardian+1.06,times.guardian+times.portrait.staticOut,.1);
        addTrack(home,times.desk,times.run,.42);
      }
      seek.max=scene.duration;
      status.textContent='';
      canvas.focus();
      move(0,false);
    }catch(error){if(current===session)failed(error);}
  }
  dialog.onclose=finish;
  $('introClose').onclick=()=>dialog.close();
  dialog.onpointermove=showControls;
  dialog.addEventListener('focusin',showControls);
  play.onclick=canvas.onclick=()=>{if(scene)move(position(),pausedAt==null);};
  seek.oninput=()=>move(seek.valueAsNumber,pausedAt!=null);
  cc.onclick=()=>{
    cc.setAttribute('aria-pressed',String(cc.getAttribute('aria-pressed')!=='true'));
    if(pausedAt!=null)render();
  };
  dialog.onkeydown=event=>{
    showControls();
    if(!scene||event.altKey||event.ctrlKey||event.metaKey)return;
    if(event.code==='Space'){
      event.preventDefault();
      if(!event.repeat)play.click();
    }else if(event.code==='ArrowLeft'||event.code==='ArrowRight'){
      event.preventDefault();
      move(position()+(event.code==='ArrowLeft'?-5:5),pausedAt!=null);
    }
  };
}
