import {spawn} from 'node:child_process';
import {join,resolve} from 'node:path';
import {createInterface} from 'node:readline';
import {spokenNameClient} from '../dist/first-person/spoken-name-client.js';

// Start lazily. On native exit the pipe closes and Serve disposes any job.
export function attachSpokenNames(window,root,installation,launch=spawn){
  let host,receive;
  function start(){
    const child=launch(join(root,'Play Ultima VII 3D Mod.exe'),['--spoken-names'],{
      windowsHide:true,cwd:root,stdio:['pipe','pipe','ignore'],
      env:{...process.env,U7_SPOKEN_GAME:resolve(installation)}
    });
    function close(){
      if(host!==child)return;
      host=null;
      child.stdin.destroy();
      receive(null);
    }
    child.on('error',close);
    child.on('close',close);
    child.stdin.on('error',close);
    const lines=createInterface({input:child.stdout});
    lines.on('line',line=>{
      if(host===child){
        try{receive(JSON.parse(line));}catch{close();}
      }
    });
    return child;
  }
  window.ultimaSpokenName=spokenNameClient(message=>{
    host??=start();
    host.stdin.write(message+'\n');
  },callback=>{receive=callback;});
  return ()=>host&&new Promise(resolve=>{
    host.once('close',resolve);
    host.stdin.end();
  });
}
