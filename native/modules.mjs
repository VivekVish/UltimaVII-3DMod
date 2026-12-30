import Module from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join} from 'node:path';

// The generated Three build and its add-ons are shared with the game. Both
// the main thread and geometry workers must use the same revision.
export function registerModules(dist) {
  const lib=pathToFileURL(join(dist,'first-person','lib')+'/');
  const source=new URL('../',lib).href;
  const ui=new URL('./ui-art.mjs',import.meta.url).href;
  const presentation=new Map([
    ['./save-preview.js',ui],
    ['./intro-player.js',new URL('./movie-player.mjs',import.meta.url).href],
    ['./lib/three.module.min.js',new URL('./three.mjs',import.meta.url).href],
    ['three',new URL('./three.mjs',import.meta.url).href]
  ]);
  function target(specifier,parent){
    if(presentation.has(specifier)&&parent?.startsWith(source)&&!parent.startsWith(lib.href))
      return presentation.get(specifier);
    const name=specifier==='three'?'three.module.min.js':
      specifier.startsWith('three/addons/')?specifier.slice('three/addons/'.length):null;
    if(name)return new URL(name,lib).href;
  }
  // Bun's runtime plugins use filesystem paths. Keep the same mapping for
  // the Node development tests, whose import hooks operate on file URLs.
  if(globalThis.Bun){
    Bun.plugin({name:'ultima-dx12',setup(build){
      build.onResolve({filter:/^(three|\.\/)/},({path,importer})=>{
        if(!presentation.has(path)&&!path.startsWith('three/addons/'))return;
        const parent=importer&&!importer.startsWith('file:')?pathToFileURL(importer).href:importer;
        const url=target(path,parent);
        if(url)return {path:fileURLToPath(url)};
      });
    }});
    return;
  }
  Module.registerHooks({
    resolve(specifier,context,nextResolve) {
      const url=target(specifier,context.parentURL);
      if(url)return {url,format:'module',shortCircuit:true};
      return nextResolve(specifier,context);
    }
  });
}
