// Run with node --test scripts/name-voices/complete-test.mjs. Offline only.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {bundle,digest,names,output} from './bundle.mjs';

const cli=fileURLToPath(new URL('./bundle.mjs',import.meta.url));
async function fixture(t){
  mkdirSync(output,{recursive:true});
  const dir=mkdtempSync(join(output,'.complete-test-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const old=process.env.U7_VOICE_OUTPUT;
  process.env.U7_VOICE_OUTPUT=dir;
  try{
    const lib=await import('./bundle.mjs?fixture='+encodeURIComponent(dir));
    assert.equal(lib.output,dir);
    return {dir,...lib};
  }finally{
    if(old===undefined)delete process.env.U7_VOICE_OUTPUT;
    else process.env.U7_VOICE_OUTPUT=old;
  }
}

test('only the complete ranked library is eligible for export',async t=>{
  const {dir,assemble}=await fixture(t);
  assert.equal(names.length,750);
  assert.equal(new Set(names).size,names.length);
  assert.throws(()=>assemble(['Maria']),/Subset assembly/);
  assert.throws(()=>assemble(),/750 of 750 names missing/);
  assert.deepEqual(readdirSync(dir),[]);
  const ready=join(dir,'.ready'),archives=join(dir,'.bundles');
  mkdirSync(ready);
  mkdirSync(archives);
  const existing='0'.repeat(64)+'.u7voice';
  writeFileSync(join(archives,existing),'preserve');
  writeFileSync(join(ready,'Maria.json'),'{}');
  assert.throws(()=>assemble(),/749 of 750 names missing/);
  assert.deepEqual(readdirSync(archives),[existing]);
  assert.equal(readFileSync(join(archives,existing),'utf8'),'preserve');
});

test('the CLI refuses subset switches, individual names and an incomplete run',async t=>{
  const {dir}=await fixture(t);
  for(const args of [[],['--snapshot','Maria'],['Maria'],['--all']]){
    const child=spawnSync(process.execPath,[cli,...args],{
      windowsHide:true,encoding:'utf8',env:{...process.env,U7_VOICE_OUTPUT:dir}
    });
    assert.equal(child.status,1);
    assert.match(child.stderr,args.length?/Subset assembly/:/Incomplete voice library/);
  }
  assert.deepEqual(readdirSync(dir),[]);
});

test('750 stamp files cannot bypass the exact actor layout check',async t=>{
  const {dir,assemble}=await fixture(t);
  const ready=join(dir,'.ready');
  mkdirSync(ready);
  // These placeholders are never exported. No audio or transcripts are used.
  for(const name of names)writeFileSync(join(ready,name+'.json'),'{}');
  const files=Object.fromEntries(Array.from({length:348},(_,i)=>[
    '1-'+(100000+i)+'-0.mp3',['1-'+'a'.repeat(16),'b'.repeat(64)]
  ]));
  const name=names[0];
  writeFileSync(join(ready,name+'.json'),JSON.stringify({name,bytes:1000000,files}));
  assert.throws(()=>assemble(),/Missing or unexpected actor turns/);
  assert(!existsSync(join(dir,'.bundles')));
  assert(!existsSync(join(dir,'catalog.json')));
});

test('a single verified pack can be inspected in memory without writing files',t=>{
  if(!existsSync(join(output,'.ready','Maria.json')))return t.skip('No studio recordings on this machine');
  const {entry,bytes}=bundle('Maria');
  assert.deepEqual(entry,['Maria',digest(bytes),bytes.length]);
  const prior=join(output,'.bundles',entry[1]+'.u7voice');
  if(existsSync(prior))assert(readFileSync(prior).equals(bytes));
  assert.throws(()=>bundle('../Maria'),/outside the ranked list/);
});
