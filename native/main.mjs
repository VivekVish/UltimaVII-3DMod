import {loadBinary} from './binaries.mjs';
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync,unlinkSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {join,relative,isAbsolute,resolve,extname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {setTimeout as sleep} from 'node:timers/promises';
import {createFramePacer} from './frame-pacing.mjs';
import {createCanvas,ImageData} from '@napi-rs/canvas';
import {registerModules} from './modules.mjs';
import {installWorkers} from './scene-worker.mjs';
import {loadEngine} from './engine.mjs';
import {campaignDirectory} from './engine-profile.mjs';
import {profileName} from './engine-package.mjs';
import {setupDom} from './dom.mjs';
import {createHud} from './hud.mjs';
import {pollInput} from './input.mjs';
import {installTitleTools} from './title-tools.mjs';
import {attachSpokenNames} from './spoken-names.mjs';
import {attachMultiplayer} from './multiplayer.mjs';

const {values:options}=parseArgs({options:{
  launcher:{type:'boolean'},test:{type:'boolean'},'test-movies':{type:'boolean'},'test-effects':{type:'boolean'},
  'test-finishers':{type:'boolean'},'test-cinematics':{type:'boolean'},'test-greeting':{type:'boolean'},'test-stables':{type:'boolean'},
  'test-variants':{type:'boolean'},'record-shaders':{type:'boolean'},'verify-shaders':{type:'boolean'},
  'test-multiplayer':{type:'boolean'},'test-guest':{type:'boolean'},
  'game-dir':{type:'string'},silent:{type:'boolean'},fullscreen:{type:'boolean'}
}});
const root=resolve(import.meta.dirname,'..'),dist=join(root,'dist'),build=join(root,'build','dx12');
const player=loadBinary('player.node');
const mode=options['test-stables']?'walk':options['test-greeting']?'smoke':options['test-cinematics']?'qa':null;
const testModule=options['test-finishers']?'./finishers-qa.mjs':mode?'./cinematic-qa.mjs':options['test-movies']?'./movie-qa.mjs':options['test-effects']?'./effects-qa.mjs':
  options['test-variants']?'./variants-qa.mjs':options['test-multiplayer']||options['test-guest']?'./multiplayer-qa.mjs':options.test?'./qa.mjs':null;
const testing=!!testModule;
const record=!!options['record-shaders'],verify=!!options['verify-shaders'];
if((record||verify)&&(!testing||record&&verify))throw Error('Select one shader check and a hidden test suite');
const sandbox=testing?mkdtempSync(join(build,'test-')):null;
const saveDir=testing?join(sandbox,'profile'):campaignDirectory(join(process.env.LOCALAPPDATA,profileName));
const start=performance.now();
const log=(...args)=>console.log(Math.round(performance.now()-start)+' ms',...args);
if(testing)log('Test output',sandbox);
let engine,library,finishTitleTools,finishSpeech,finishMultiplayer,quit=false;
const stop=()=>{quit=true;};

let startupId=options.launcher&&!testing&&process.env.U7_RENDERER_STARTUP;
function completeStartup(){
  if(!startupId||!/^[0-9a-f]{32}$/.test(startupId))return;
  try{unlinkSync(join(root,'build','renderer-'+startupId+'.pending'));}
  catch(error){if(error.code!=='ENOENT')console.warn('Could not clear the startup marker.',error.code);}
  startupId=null;
}

function assets(){
  const base=pathToFileURL(join(dist,'3d.html'));
  const types={'.wav':'audio/wav','.ogg':'audio/ogg','.json':'application/json','.glb':'model/gltf-binary'};
  globalThis.fetch=window.fetch=async (input,{signal}={})=>{
    const url=new URL(input?.url??input,base);
    if(url.protocol!=='file:')throw Error('The native game uses local resources only');
    const path=fileURLToPath(url),part=relative(dist,path);
    if(part.startsWith('..')||isAbsolute(part))throw Error('Resource outside the game directory');
    try{
      const data=await readFile(path,{signal});
      return new Response(data,{headers:{'content-type':types[extname(path)]||'application/octet-stream'}});
    }catch(error){
      if(error.code==='ENOENT')return new Response(null,{status:404});
      throw error;
    }
  };
}

function animationClock(){
  const callbacks=new Map();
  let next=0;
  globalThis.requestAnimationFrame=window.requestAnimationFrame=fn=>{
    callbacks.set(++next,fn);
    return next;
  };
  globalThis.cancelAnimationFrame=window.cancelAnimationFrame=id=>callbacks.delete(id);
  return now=>{
    for(const id of [...callbacks.keys()]){
      const fn=callbacks.get(id);
      callbacks.delete(id);
      fn?.(now);
    }
  };
}
function saveFrame(name,rgba) {
  const {width,height}=window.nativeFrame;
  const output=createCanvas(width,height);
  const pixels=new Uint8ClampedArray(rgba.buffer,rgba.byteOffset,rgba.byteLength);
  const image=new ImageData(pixels,width,height);
  output.getContext('2d').putImageData(image,0,0);
  writeFileSync(join(sandbox,name+'.png'),output.toBuffer('image/png'));
  log('Captured',name);
}

async function run(){
  const width=testing?1280:1440,height=testing?720:900;
  const code=readFileSync(join(import.meta.dirname,'world.hlsl'),'utf8');
  const deviceName=player.init(width,height,+testing,code);
  log('Direct3D 12 hardware',deviceName);
  if(options.fullscreen&&!testing)player.toggle();
  mkdirSync(saveDir,{recursive:true});
  registerModules(dist);
  const window=setupDom({dist,saveDir,width,height,fullscreen:!!options.fullscreen&&!testing,onQuit:stop,
    // Exit 42 asks run.ps1 to reopen this renderer without the chooser.
    // Any failure flushing or cleaning up below overrides that request.
    onTitle:options.launcher||testing?()=>{process.exitCode=42;stop();}:null,
    confirmQuit:()=>player.confirmQuit(),onFullscreen:()=>player.toggle()});
  globalThis.ProgressEvent=window.ProgressEvent;
  finishTitleTools=await installTitleTools(root);
  assets();
  installWorkers();
  const tick=animationClock();
  let sceneCount=0,draws=0;
  const {installRenderer}=await import('./renderer.mjs');
  const {ShaderLibrary}=await import('./shader-library.mjs');
  library=new ShaderLibrary({record});
  const renderer=installRenderer(player,{
    cacheDir:join(verify?sandbox:build,'shaders'),deviceName,library,
    onFrame(count){
      if(!sceneCount)log('First 3D pass',count,'draws');
      sceneCount++;
      draws+=count;
    }
  });
  window.captureFrame=()=>{renderer.display();return player.present(2);};
  const hud=createHud();
  const uploadLayer=(layer,surface)=>player.hud(surface.width,surface.height,surface.data(),layer);
  const drawHud=()=>{
    const surface=hud.draw();
    if(surface)uploadLayer(0,surface);
    return hud.drawLayers(uploadLayer)||!!surface;
  };
  drawHud();
  player.present(0);
  console.log('Startup step Preparing shaders');
  await renderer.prepare(async (ready,count)=>{
    pollInput(player,hud,stop);
    if(quit)return false;
    document.getElementById('status').textContent='Preparing shaders  '+ready+' / '+count;
    const progress=document.getElementById('progress');
    progress.max=count;progress.value=ready;
    console.log('Startup step Preparing shaders '+ready+' / '+count);
    window.invalidateOverlay();
    drawHud();
    player.present(0);
    await sleep(0);
  });
  if(quit)return;
  document.getElementById('status').textContent='';
  document.getElementById('progress').removeAttribute('value');
  window.invalidateOverlay();
  log('DirectX startup',library.stats(player));
  console.log('Startup step Loading game data and engine');
  engine=await loadEngine({dist,saveDir,gameDir:options['game-dir'],onExit:stop,
    onInstallation:testing?null:folder=>{finishSpeech=attachSpokenNames(window,root,folder);},
    audio:testing||options.silent?'silent':true});
  finishMultiplayer=attachMultiplayer(window,root,testing);
  const {cinematics}=await import('../dist/first-person/game.js');
  await window.titleArt;
  const qa=testing?await (await import(testModule)).createTest({engine,hud,window,saveDir,renderer,sandbox,cinematics,mode}):null;
  let index=0,lastDraw=0;
  let total=0,game=0,ui=0,gpu=0,n=0;
  const nextFrame=createFramePacer(player);
  while(!quit){
    pollInput(player,hud,window.requestQuit);
    if(quit)break;
    const now=performance.now(),before=sceneCount;
    tick(now);
    if(window.ultimaStartup.failed)throw Error(document.getElementById('failure').textContent);
    const rendered=performance.now();
    const dirty=drawHud();
    const painted=performance.now();
    player.capture(+hud.capture());
    const mark=await qa?.step({index,sceneCount,now});
    if(mark==='done'){
      if(!draws)throw Error('No world draw calls');
      if(record)library.capture.save(join(sandbox,'materials.json'));
      const stats=library.stats(player);
      log('DirectX shaders',stats);
      if(verify&&(!stats.prepared||stats.compiled||stats.diskHits||stats.lazy!==0))
        throw Error('Unprepared DirectX shaders or pipelines');
      log('Native frame count',index,'draws',draws);
      break;
    }
    if(mark||dirty||sceneCount!==before||now-lastDraw>250){
      renderer.display(hud.menu(),hud.layers);
      const pixels=player.present(+!!mark);
      // The title can work even if the first world frame fails to present.
      if(startupId&&window.ultimaStartup.finished)completeStartup();
      // The renderer submits the world before the player presents it.
      cinematics.presented();
      if(testing&&sceneCount!==before&&!mark){
        const end=performance.now();
        total+=end-now;
        game+=rendered-now;
        ui+=painted-rendered;
        gpu+=end-painted;
        if(++n===60){
          log('Mean CPU frame time (ms)',{total:total/n,game:game/n,ui:ui/n,submit:gpu/n});
          total=game=ui=gpu=n=0;
        }
      }
      if(mark)saveFrame(mark,pixels);
      lastDraw=now;
    }
    index++;
    await nextFrame();
  }
}

try {
  await run();
} catch(error) {
  console.error(error);
  process.exitCode=1;
} finally {
  await finishMultiplayer?.();
  // Scenery preparation can still dispose GPU buffers while saves flush.
  // Close the device last, immediately before leaving the event loop.
  try {await engine?.close();}catch(error){console.error(error);process.exitCode=1;}
  await finishSpeech?.();
  await library?.close();
  player.close();
}
if(!process.exitCode){
  completeStartup(); // A clean quit from the title screen is not a crash.
  await finishTitleTools?.();
}
// Emscripten's suspended main loop and game timers have process lifetime.
process.exit(process.exitCode||0);
