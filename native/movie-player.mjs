// The game's player already owns the film clocks, seeking, captions and
// voice cues. Route its active surface to the Direct3D compositor. The main
// scene and Exult's original 2D surface remain available when a film ends.
import {installMovies as installPlayer} from '../dist/first-person/intro-player.js';

export function installMovies(engine) {
  const dialog=document.getElementById('introMovie');
  const present=canvas=>{
    window.directXMovie(canvas);
    window.invalidateOverlay?.();
  };
  const clear=()=>present(null);
  // The player imports its ending scene asynchronously. Forward the three
  // callbacks as they arrive, including cleanup if a scene fails to draw.
  installPlayer({
    FS:engine.FS,
    fpMusic:engine.fpMusic,
    set fpFilmStart(start){
      engine.fpFilmStart=(victory,subtitles)=>{
        const started=start(victory,subtitles);
        if(started)present(document.getElementById('endingFilm'));
        return started;
      };
    },
    set fpFilmTick(tick){engine.fpFilmTick=tick;},
    set fpFilmClose(close){
      engine.fpFilmClose=()=>{
        try {close();}
        finally {clear();}
      };
    }
  });
  // Opening replaces the canvas when switching between the intro and
  // ending, before awaiting audio initialization or the first draw call.
  for(const id of ['watchIntro','watchEnding']){
    const button=document.getElementById(id),open=button.onclick;
    button.onclick=()=>{
      const playback=open();
      if(dialog.open)present(dialog.querySelector('canvas'));
      return playback;
    };
  }
  dialog.addEventListener('close',clear);
}
