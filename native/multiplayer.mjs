import {spawn} from 'node:child_process';
import {join} from 'node:path';
import {createInterface} from 'node:readline';

// The helper exits on EOF, including when the player is forcibly closed.
// Invitations and microphone data never appear on a process command line.
export function attachMultiplayer(window,root,testing=false){
  let child;
  function start(){
    const host=spawn(join(root,'Play Ultima VII 3D Mod.exe'),[testing?'--multiplayer-test':'--multiplayer'],{
      windowsHide:true,cwd:root,stdio:['pipe','pipe','ignore']
    });
    function lost(){
      if(host!==child)return;
      child=null;
      host.stdin.destroy();
      window.onMultiplayer?.({type:'closed',message:'The multiplayer service stopped. Restart the game and try again.'});
    }
    host.on('error',lost);
    host.on('close',lost);
    host.stdin.on('error',lost);
    createInterface({input:host.stdout,crlfDelay:Infinity}).on('line',line=>{
      if(host!==child)return;
      let event;
      try{event=JSON.parse(line);}catch{return lost();}
      window.onMultiplayer?.(event);
    });
    return host;
  }
  window.ultimaMultiplayer=command=>{
    child??=start();
    child.stdin.write(JSON.stringify(command)+'\n');
  };
  return ()=>{
    const host=child;
    child=null;
    if(host)return new Promise(resolve=>{
      host.once('close',resolve);
      host.stdin.end();
    });
  };
}
