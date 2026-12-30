import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expectedPacks,checkAssets} from './publish.mjs';
import {digest,names} from './bundle.mjs';

const entries=names.map(name=>[name,digest(name),1_000_000]);
test('preflight requires the exact full library, in catalog order',()=>{
  const verified=expectedPacks({version:1,packs:entries});
  assert.deepEqual(verified,entries);
  for(const packs of [entries.slice(1),entries.toReversed(),[entries[0],...entries.slice(0,-1)],
      entries.with(1,[entries[1][0],entries[0][1],111])]){
    assert.throws(()=>expectedPacks({version:1,packs}));
  }
});

test('no release mode proceeds with incomplete local audio',t=>{
  const output=mkdtempSync(join(tmpdir(),'u7-offline-'));
  t.after(()=>rmSync(output,{recursive:true,force:true}));
  mkdirSync(join(output,'.bundles'));
  const env={...process.env,U7_VOICE_OUTPUT:output,GH_TOKEN:''};
  for(const packs of [entries.slice(0,5),entries.slice(0,749),entries]){
    writeFileSync(join(output,'.bundles/catalog.json'),JSON.stringify({version:1,packs}));
    for(const mode of ['--stage','--release','--verify','--ready','--follow','Maria']){
      const run=spawnSync(process.execPath,[join(import.meta.dirname,'publish.mjs'),mode],{windowsHide:true,env,encoding:'utf8'});
      assert.equal(run.status,1);
      assert.match(run.stderr,/Incomplete catalog|ENOENT|Unknown action/);
      assert.doesNotMatch(run.stderr,/Set GH_TOKEN/);
    }
  }
});

test('remote inventory must match every expected size, digest and upload state',()=>{
  const subset=entries.slice(0,12);
  const assets=subset.map(([,sha,size])=>({name:sha+'.u7voice',state:'uploaded',size,digest:'sha256:'+sha}));
  assert.deepEqual(checkAssets(subset,assets),[]);
  assert.deepEqual(checkAssets(subset,assets.slice(1),false),[subset[0]]);
  for(const actual of [assets.slice(1),assets.concat(assets[0]),
    ...[{state:'starter'},{size:1},{digest:'mismatch'}].map(change=>assets.with(0,{...assets[0],...change}))])
    assert.throws(()=>checkAssets(subset,actual));
});
