import {registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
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
  registerHooks({
    resolve(specifier,context,nextResolve) {
      if(context.parentURL?.startsWith(source)&&presentation.has(specifier)&&!context.parentURL.startsWith(lib.href))
        return {url:presentation.get(specifier),format:'module',shortCircuit:true};
      const name=specifier==='three'?'three.module.min.js':
        specifier.startsWith('three/addons/')?specifier.slice('three/addons/'.length):null;
      if(name)return {url:new URL(name,lib).href,format:'module',shortCircuit:true};
      return nextResolve(specifier,context);
    }
  });
}
