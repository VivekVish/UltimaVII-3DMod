// No remote requests until the complete, ranked set is verified locally.
// --stage writes one draft. --release cannot add missing recordings or
// publish the release before all assets pass a second, server-side inventory.
import assert from 'node:assert/strict';
import {existsSync,lstatSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {digest,names,output} from './bundle.mjs';
import {openPack} from './archive.mjs';

const directory=join(output,'.bundles');
const repo='VivekVish/UltimaVII-3DMod',tag='name-packs-v1-750';
const title='Optional voice packs for 750 names';
const guard=()=>{
  if(existsSync(join(output,'.studio/pause-after-batch')))throw Error('Paused');
};

function archive([name,sha,size]){
  const path=join(directory,sha+'.u7voice'),stat=lstatSync(path);
  assert(stat.isFile()&&stat.size===size,'Wrong file size for '+name);
  const bytes=readFileSync(path);
  assert.equal(digest(bytes),sha,'Damaged archive for '+name);
  return bytes;
}

export function expectedPacks(catalog){
  assert(catalog?.version===1&&Array.isArray(catalog.packs)&&catalog.packs.length===750,'Incomplete catalog');
  const seen=new Set();
  for(const [i,entry] of catalog.packs.entries()){
    assert(Array.isArray(entry)&&entry.length===3);
    const [name,sha,size]=entry;
    assert.equal(name,names[i],'Wrong name or order at '+(i+1));
    assert(typeof sha==='string'&&/^[a-f0-9]{64}$/.test(sha)&&!seen.has(sha),'Invalid or repeated digest');
    assert(Number.isSafeInteger(size)&&size>0&&size<=33554432,'Invalid size');
    seen.add(sha);
  }
  return catalog.packs;
}

function preflight(){
  guard();
  const path=join(directory,'catalog.json');
  assert(existsSync(path),'No complete local catalog. Finish all 750 names before publishing.');
  const expected=expectedPacks(JSON.parse(readFileSync(path)));
  let checked=0;
  for(const entry of expected){
    guard();
    const name=entry[0],bytes=archive(entry);
    const pack=openPack(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),name);
    const stamp=JSON.parse(readFileSync(join(output,'.ready',name+'.json')));
    assert(stamp.name===name&&Object.keys(stamp.files).length===348);
    let count=0;
    for(const [id,runs] of pack)for(const [i,clip] of runs.entries()){
      const file=id+'-'+i+'.mp3';
      assert.equal(digest(new Uint8Array(clip())),stamp.files[file]?.[1],'Unverified recording for '+name);
      count++;
    }
    assert.equal(count,348);
    if(++checked%100===0)console.log('Checked',checked,'archives');
  }
  assert.equal(checked,750);
  return expected;
}

export function checkAssets(list,assets,requireAll=true){
  const wanted=new Map(list.map(entry=>[entry[1]+'.u7voice',entry]));
  for(const asset of assets){
    const entry=wanted.get(asset.name);
    assert(entry,'Unexpected release asset');
    assert.equal(asset.state,'uploaded');
    assert.equal(asset.size,entry[2]);
    assert.equal(asset.digest,'sha256:'+entry[1],'Remote digest mismatch');
    wanted.delete(asset.name);
  }
  if(requireAll)assert.equal(wanted.size,0,'Incomplete draft');
  return [...wanted.values()];
}

// All authenticated requests go directly to this repository's release API.
// Refuse redirects. Do not forward a token to an external asset host.
function github(){
  const token=process.env.GH_TOKEN;
  assert(token,'Set GH_TOKEN using the authorized GitHub CLI account');
  async function api(path,method='GET',data){
    guard();
    const upload=Buffer.isBuffer(data);
    const base=upload?'https://uploads.github.com/':'https://api.github.com/';
    const response=await fetch(base+'repos/'+repo+'/releases'+path,{
      method,redirect:'error',signal:AbortSignal.timeout(upload?300000:30000),
      headers:{Authorization:'Bearer '+token,'User-Agent':'UltimaVII-3DMod',
        Accept:'application/vnd.github+json','Content-Type':upload?'application/octet-stream':'application/json'},
      body:upload?data:JSON.stringify(data)
    });
    if(!response.ok)throw Error('GitHub '+method+' '+path.split('?')[0]+' returned '+response.status);
    return response.json();
  }
  async function list(path){
    const out=[];
    for(let page=1;;page++){
      const rows=await api(path+'?per_page=100&page='+page);
      assert(Array.isArray(rows));
      out.push(...rows);
      if(rows.length<100)return out;
    }
  }
  return {api,list};
}

async function run(mode){
  assert(['--check','--stage','--release','--verify'].includes(mode),'Unknown action');
  const expected=preflight();
  if(mode==='--check')return;
  const {api,list}=github();
  const inventory=await list('');
  const matches=inventory.filter(item=>item.tag_name===tag);
  assert(matches.length<=1,'Ambiguous release tag');
  let release=matches[0];
  if(!release&&mode==='--stage'){
    release=await api('','POST',{tag_name:tag,target_commitish:'main',name:title,draft:true,prerelease:true,
      body:'In New adventure, type your name and choose Download voice pack. The game downloads only that name, about 17 MB. You can skip the download and keep the standard Avatar voice lines.'});
    assert.equal(release.draft,true);
  }
  assert(release&&release.name===title&&release.tag_name===tag&&Number.isSafeInteger(release.id),'Missing or unexpected release');
  const route='/'+release.id+'/assets';
  if(mode==='--stage'&&release.draft){
    const missing=checkAssets(expected,await list(route),false);
    let count=expected.length-missing.length;
    for(const entry of missing){
      const file=entry[1]+'.u7voice';
      const start=Date.now();
      const asset=await api(route+'?name='+file,'POST',archive(entry));
      checkAssets([entry],[asset]);
      console.log(new Date().toISOString(),'Verified draft asset',++count,'of',expected.length);
      // Include the transfer time when spacing requests.
      if(count<expected.length)await wait(Math.max(0,8000-(Date.now()-start)));
    }
  }
  checkAssets(expected,await list(route));
  if(mode==='--verify')assert(!release.draft,'Still a draft');
  if(mode==='--release'&&release.draft){
    const result=await api('/'+release.id,'PATCH',{draft:false,prerelease:true,make_latest:'false'});
    assert(!result.draft&&result.tag_name===tag);
  }
  console.log('Verified 750 name packs',mode);
}

if(import.meta.main){
  assert(process.argv.length<=3,'No subsets or extra arguments permitted');
  await run(process.argv[2]??'--check');
}
