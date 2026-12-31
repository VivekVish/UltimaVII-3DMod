// Build a portable SM5.1 archive from the hidden test scenes. Driver PSOs
// are machine-specific and recreated before the title becomes interactive.
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {brotliCompressSync,constants} from 'node:zlib';
import {compilerHash} from './program-state.mjs';
import {libraryFile,checksum} from './shader-library.mjs';

function exercise(suite){
  const run=spawnSync(process.execPath,[join(import.meta.dirname,'main.mjs'),suite,'--record-shaders'],
    {windowsHide:true,encoding:'utf8',maxBuffer:16<<20,stdio:['ignore','pipe','inherit']});
  if(run.error)throw run.error;
  if(run.status!==0)throw Error('Could not record '+suite+'\n'+run.stdout.slice(-500));
  const dir=run.stdout.match(/^\d+ ms Test output (.+)$/m)?.[1];
  if(!dir)throw Error('Missing shader recording for '+suite);
  console.log(suite,dir);
  return join(dir,'materials.json');
}

export function bake(paths,output){
  const entries=new Map(),stages=[],ids=new Map();
  function stage(text){
    if(!ids.has(text)){
      if(text&&Buffer.from(text,'base64').toString('ascii',0,4)!=='DXBC')throw Error('Expected FXC bytecode');
      ids.set(text,stages.length);
      stages.push(text);
    }
    return ids.get(text);
  }
  for(const path of paths){
    const data=JSON.parse(readFileSync(path,'utf8'));
    if(data.compilerHash!==compilerHash)throw Error('Re-record outdated materials in '+path);
    for(const {key,layout,stages,states} of data.programs){
      if(!entries.has(key))entries.set(key,{key,layout,stages,states:new Map()});
      const entry=entries.get(key);
      for(const state of states)entry.states.set(state.join(','),state);
    }
  }
  const programs=[...entries.keys()].sort().map(key=>{
    const {layout,stages:bytes,states}=entries.get(key);
    return {key,layout,code:bytes.map(stage),states:[...states.values()].sort()};
  });
  if(!programs.length)throw Error('No programs recorded');
  const source=JSON.stringify({compilerHash,stages,programs});
  const packed=brotliCompressSync(source,{params:{[constants.BROTLI_PARAM_QUALITY]:8}});
  writeFileSync(output+'.tmp',Buffer.concat([checksum(packed),packed]));
  renameSync(output+'.tmp',output);
  console.log(programs.length,'programs,',stages.length,'unique stages,',packed.length+32,'bytes');
}

if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename){
  const paths=process.argv.slice(2);
  if(!paths.length)for(const suite of ['--test','--test-effects','--test-movies','--test-variants','--test-cinematics','--test-finishers']){
    paths.push(exercise(suite));
  }
  bake(paths,fileURLToPath(libraryFile));
}
