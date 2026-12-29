// Link every static import without evaluating game code, starting a window,
// opening a profile or requiring a GPU. Catch missing files AND missing exports.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

for(const renderer of ['WebGL','DirectX12']){
  test(renderer+' startup modules link as a complete set',()=>{
    const source=String.raw`
      import {readFileSync} from 'node:fs';
      import {SourceTextModule,SyntheticModule} from 'node:vm';
      import {fileURLToPath} from 'node:url';
      import {registerModules} from './modules.mjs';
      const dist=new URL('../dist/',import.meta.url);
      const page=readFileSync(new URL('3d.html',dist),'utf8');
      const {imports}=JSON.parse(page.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
      const direct=process.argv[1]==='DirectX12';
      if(direct)registerModules(fileURLToPath(dist));
      const cache=new Map();
      function load(identifier){
        if(!cache.has(identifier)){
          cache.set(identifier,new SourceTextModule(readFileSync(new URL(identifier),'utf8'),{identifier}));
        }
        return cache.get(identifier);
      }
      await load(new URL('first-person/game.js',dist).href).link(async (name,parent)=>{
        if(direct){
          const id=import.meta.resolve(name,parent.identifier);
          if(id.includes('/node_modules/')||id.startsWith('node:')){
            const exports=Object.keys(await import(id));
            return new SyntheticModule(exports,()=>{},{identifier:id});
          }
          return load(id);
        }
        const path=Object.keys(imports).find(k=>k===name||k.endsWith('/')&&name.startsWith(k));
        if(path)return load(new URL(imports[path]+name.slice(path.length),dist).href);
        if(!name.startsWith('.'))throw Error('Missing import map entry for '+name);
        return load(new URL(name,parent.identifier).href);
      });
    `;
    const result=spawnSync(process.execPath,['--experimental-vm-modules','--experimental-import-meta-resolve',
      '--input-type=module','--eval',source,renderer],{cwd:import.meta.dirname,windowsHide:true,encoding:'utf8'});
    assert.equal(result.status,0,result.error?.message||result.stderr);
  });
}
