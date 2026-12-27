const $=id=>document.getElementById(id);
const timestamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');

function sizeCanvas(canvas){
  const pixels=Math.min(innerWidth,innerHeight*16/9)*devicePixelRatio;
  canvas.width=pixels>=3840?3840:pixels>=2560?2560:1920;
  canvas.height=canvas.width*9/16;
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
  const readFile=name=>fs.readFile(name==='exult_bg.flx'||name==='exult.flx'?'/data/'+name:'/blackgate/static/'+name);
  // Unavailable movie modules leave the original player in charge.
  import('./ending-scene.js').then(mod=>installEndings(engine,readFile,mod))
    .catch(error=>console.warn('Using classic ending',error));
  let context,scene,buffer,source,origin,pausedAt,frame,timer,session=0;
  const position=()=>pausedAt??(context.currentTime-origin);

  function showControls(){
    clearTimeout(timer);
    dialog.classList.remove('idle');
    if(scene&&pausedAt==null)timer=setTimeout(()=>dialog.classList.add('idle'),2400);
  }
  function silence(){
    if(!source)return;
    source.stop();
    source.disconnect();
    source=null;
  }
  function finish(){
    session++;
    cancelAnimationFrame(frame);
    silence();
    buffer=null;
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
      if(pausedAt==null)frame=requestAnimationFrame(render);
    }catch(error){failed(error);}
  }

  // Start the recording at its cue, or at the corresponding offset if
  // seeking into the speech. Picture and captions use the same clock.
  function move(t,paused){
    if(!scene)return;
    cancelAnimationFrame(frame);
    silence();
    t=Math.max(0,t);
    pausedAt=paused?t:null;
    play.textContent=paused?'Play':'Pause';
    showControls();
    if(!paused){
      origin=context.currentTime-t;
      const offset=t-scene.audio.start;
      if(offset<buffer.duration){
        source=context.createBufferSource();
        source.buffer=buffer;
        source.connect(context.destination);
        source.start(origin+Math.max(t,scene.audio.start),Math.max(0,offset));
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
    dialog.setAttribute('aria-label',ending?'The Black Gate ending':'The Guardian');
    // Use a fresh context when switching between the two renderers.
    if(canvas.dataset.film!==String(ending)){
      const fresh=canvas.cloneNode();
      fresh.dataset.film=String(ending);
      fresh.onclick=play.onclick;
      canvas.replaceWith(fresh);
      canvas=fresh;
    }
    canvas.setAttribute('aria-label',ending?'Victory sequence':'The Guardian addresses the Avatar');
    sizeCanvas(canvas);
    canvas.hidden=false;
    dialog.showModal();
    try{
      context??=new AudioContext();
      const [movie]=await Promise.all([
        ending?import('./ending-scene.js'):import('./intro-scene.js'),context.resume()
      ]);
      if(!dialog.open||current!==session)return;
      scene=ending?movie.createEndingScene(canvas,readFile,{exportAudio:true}):movie.createIntroScene(canvas,readFile);
      const {samples,sampleRate}=scene.audio;
      buffer=context.createBuffer(1,samples.length,sampleRate);
      buffer.copyToChannel(samples,0);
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
