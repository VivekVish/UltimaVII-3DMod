// Run the existing Exult WebAssembly build directly in V8. Provide its
// loader's resource hooks from disk. No page, server or URL fetch is needed.
import {compileFunction} from 'node:vm';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {openProfile,root} from './engine-profile.mjs';
import {readPackage} from './engine-package.mjs';
import {startAudio} from './engine-audio.mjs';

export async function loadEngine({dist,saveDir,gameDir,audio=true,log=()=>{},onExit,onInstallation}) {
  const engine=join(dist,'engine-3d');
  const data=readPackage(engine,gameDir,onInstallation);
  const loader=join(engine,'exult.js');
  // SDL probes gamepad and WebGL support even for its 2D software surface.
  // The scoped constructor only enables Emscripten's instanceof check.
  const run=compileFunction(readFileSync(loader,'utf8'),
    ['Module','navigator','WebGLRenderingContext'],{filename:loader});
  const wasmBinary=readFileSync(join(engine,'exult.wasm'));
  const ready=Promise.withResolvers();
  let profile,stopAudio;
  let started=false,closed=false,failed=false;
  const config=root+'/exult.cfg';
  const module=window.Module={
    canvas:document.getElementById('canvas'),noInitialRun:true,wasmBinary,
    getPreloadedPackage(name,size){
      // Emscripten invokes this hook from an async task it doesn't await.
      // Reject our startup explicitly if the data and the loader differ.
      if(name!=='exult.data'||size!==data.length)
        ready.reject(Error('Engine package does not match the build.'));
      return data.buffer;
    },
    print:log,printErr:log,
    fpAnswers:[],fpLine(){},fpWaiting(){},fpBark(){},
    fail(message){
      failed=true;
      window.ultimaStartup.fail(message);
    },
    onAbort(message){
      const error=Error('Engine stopped. '+message);
      ready.reject(error);
      module.fail(error.message);
    },
    onRuntimeInitialized(){ready.resolve();},
    async flush(){profile.save(module.FS);},
    async close(){
      if(closed)return;
      closed=true;
      try {
        if(started&&!failed)await module.flush();
      } finally {
        module.fpMusic?.close?.();
        profile?.close();
        await stopAudio?.();
      }
    },
    onGameExit(){
      module.u7Exited=true;
      module.close().then(()=>onExit?.(),error=>module.fail(error.message));
    }
  };
  try {
    run(module,{getGamepads:()=>[],language:navigator.language},class {});
    await ready.promise;
    const fs=module.FS;
    profile=openProfile(saveDir);
    profile.restore(fs);
    stopAudio=startAudio(audio);
    if(!fs.analyzePath(config).exists) {
      const original=fs.readFile('/default.cfg',{encoding:'utf8'});
      fs.writeFile(config,original.replaceAll('/persist/',root+'/'));
    }
    module.resume=fs.analyzePath(root+'/blackgate/gamedat/identity').exists;
    module.play=()=>{
      if(started||closed)return;
      started=true;
      module.canvas.focus({preventScroll:true});
      try {
        const code=module.callMain(['-c',config,'--game','blackgate','--nomenu']);
        if(code)module.fail('Engine stopped with status '+code);
      } catch(error) {
        if(error!=='unwind')module.fail(String(error));
      }
    };
    return module;
  } catch(error) {
    await module.close();
    throw error;
  }
}
