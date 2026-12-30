// Offline assembly only. The studio's scripts, original game text, cast
// references and working filenames never enter the payload.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,linkSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,
  renameSync,rmdirSync,unlinkSync,writeFileSync} from 'node:fs';
import {isAbsolute,join,resolve} from 'node:path';
import {openPack} from './archive.mjs';

const root=resolve(import.meta.dirname,'../..');
const override=process.env.U7_VOICE_OUTPUT;
assert(!override||isAbsolute(override),'U7_VOICE_OUTPUT must be an absolute path');
export const output=override?resolve(override):join(root,'build/name-voices');
export const shipped=join(root,'dist/first-person/name-packs');
export const names=Object.freeze(JSON.parse(readFileSync(join(shipped,'names.json'))));
export const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
assert.equal(names.length,750);
assert.equal(digest(JSON.stringify(names)+'\n'),'342115c1b90acea8e05995671bab2045afa663b32dc8eba52288eb13a2a18bed',
  'Expected the full ranked name list');
const ready=join(output,'.ready'),dest=join(output,'.bundles');
// Sorted [face-lineId, actorRunCount] pairs from the v1 studio plan.
// Pin all 336 player lines, excluding generic placeholders for NPC names.
const layout='d4a99d04b8b195231ea8d18c842a49614f43670bbd266032b475c28c6b6f3ef1';

function stampFor(name){
  const path=join(ready,name+'.json'),stat=lstatSync(path);
  assert(stat.isFile()&&stat.size<=128*1024,'Invalid verification record');
  const raw=readFileSync(path),stamp=JSON.parse(raw);
  assert.equal(stamp.name,name);
  assert(Number.isSafeInteger(stamp.bytes)&&stamp.bytes>0&&stamp.bytes<=32*1024*1024);
  const files=Object.keys(stamp.files).sort(),runs=new Map();
  assert.equal(files.length,348,'Incomplete verification record for '+name);
  for(const file of files){
    const match=/^(\d{1,3}-\d{1,16})-([012])\.mp3$/.exec(file);
    assert(match,'Unexpected actor turn');
    const [,id,run]=match;
    assert.equal(runs.get(id)??0,Number(run),'Out-of-order actor turns');
    runs.set(id,Number(run)+1);
    const record=stamp.files[file];
    assert(Array.isArray(record)&&record.length===2&&typeof record[0]==='string'&&
      /^\d{1,3}-[a-f0-9]{16}$/.test(record[0])&&typeof record[1]==='string'&&
      /^[a-f0-9]{64}$/.test(record[1]),'Invalid take record for '+name);
  }
  const schema=[...runs].sort(([a],[b])=>a<b?-1:a>b?1:0);
  assert.equal(digest(JSON.stringify(schema)),layout,'Missing or unexpected actor turns');
  return {stamp,files,sha:digest(raw)};
}

// In-memory inspection is useful while recording. Only assemble writes files.
export function bundle(name){
  assert(names.includes(name),'Name is outside the ranked list');
  const dir=join(output,name),lines=new Map(),clips=[];
  const {stamp,files,sha}=stampFor(name);
  assert(lstatSync(dir).isDirectory(),'Invalid pack directory');
  const actual=readdirSync(dir,{withFileTypes:true});
  assert(actual.every(file=>file.isFile()),'Unexpected link or directory');
  assert.deepEqual(actual.map(file=>file.name).sort(),files,'Unexpected or missing voice files');
  let size=0;
  for(const file of files){
    const id=file.slice(0,file.lastIndexOf('-'));
    if(!lines.has(id))lines.set(id,[]);
    const clip=readFileSync(join(dir,file));
    size+=clip.length;
    assert(clip.length>1000&&clip.length<500000&&size<=stamp.bytes,'Unexpected recording size');
    assert.equal(digest(clip),stamp.files[file]?.[1],'Clip changed since the audio check');
    // The studio mixer outputs constant-rate 96 kb/s mono MP3 at 48 kHz.
    // Reject truncated frames and unexpected ID3 fields or embedded art.
    assert(clip.toString('ascii',0,3)==='ID3'&&clip.toString('ascii',10,14)==='TSSE'&&
      clip.readUInt32BE(6)===35&&(clip.length-45)%288===0,'Unexpected recording format');
    for(let p=45;p<clip.length;p+=288){
      assert(clip.readUInt16BE(p)===0xfffb&&clip[p+2]===0x74&&clip[p+3]>=192,'Invalid MP3 frame');
    }
    lines.get(id).push(clip.length);
    clips.push(clip);
  }
  assert.equal(size,stamp.bytes,'Wrong total recording size');
  const metadata=Buffer.from(JSON.stringify({name,lines:[...lines].map(([id,sizes])=>[id,...sizes])}));
  const start=Buffer.alloc(8);
  start.write('U7V1');
  start.writeUInt32LE(metadata.length,4);
  const bytes=Buffer.concat([start,metadata,...clips]);
  const opened=openPack(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),name);
  let i=0;
  for(const runs of opened.values())for(const read of runs)assert(clips[i++].equals(Buffer.from(read())));
  assert.equal(i,348);
  return {bytes,entry:[name,digest(bytes),bytes.length],stampSha:sha};
}

export function assemble(){
  assert.equal(arguments.length,0,'Subset assembly is disabled');
  const available=new Set(existsSync(ready)?readdirSync(ready):[]);
  const missing=names.filter(name=>!available.has(name+'.json'));
  assert(!missing.length,'Incomplete voice library: '+missing.length+' of 750 names missing');
  // Preflight every stamp and pin the same verification records for the
  // duration of the run. Keep at most one complete pack in memory at a time.
  const checks=names.map(name=>stampFor(name).sha);
  mkdirSync(dest,{recursive:true});
  assert(lstatSync(dest).isDirectory(),'Invalid archive directory');
  const stage=mkdtempSync(join(dest,'.assembling-'));
  const pending=[],created=[],packs=[];
  try{
    for(const [i,name] of names.entries()){
      const {bytes,entry,stampSha}=bundle(name);
      assert.equal(stampSha,checks[i],'Verification changed during assembly');
      const file=entry[1]+'.u7voice',path=join(dest,file);
      if(existsSync(path)){
        assert(lstatSync(path).isFile()&&readFileSync(path).equals(bytes),'Damaged existing archive: '+file);
      }else{
        const temp=join(stage,entry[1]+'.part');
        writeFileSync(temp,bytes,{flag:'wx'});
        assert(readFileSync(temp).equals(bytes),'Failed archive read-back');
        pending.push([temp,path]);
      }
      packs.push(entry);
    }
    assert.equal(new Set(packs.map(entry=>entry[1])).size,750,'Incomplete library');
    for(const [i,name] of names.entries()){
      assert.equal(digest(readFileSync(join(ready,name+'.json'))),checks[i],'Verification changed during assembly');
    }
    const catalog={version:1,packs},temp=join(stage,'catalog.part');
    const data=JSON.stringify(catalog)+'\n';
    writeFileSync(temp,data,{flag:'wx'});
    assert.equal(readFileSync(temp,'utf8'),data);
    // Publish local filenames only after every archive passed verification.
    // Hard links never overwrite pre-existing files. The catalog appears last.
    for(const [source,target] of pending){
      linkSync(source,target);
      created.push(target);
    }
    renameSync(temp,join(dest,'catalog.json'));
    return catalog;
  }catch(error){
    for(const file of created)unlinkSync(file);
    throw error;
  }finally{
    for(const file of readdirSync(stage))unlinkSync(join(stage,file));
    rmdirSync(stage);
  }
}

if(import.meta.main){
  assert.equal(process.argv.length,2,'Subset assembly is disabled. Run bundle.mjs with no arguments.');
  console.log('Verified and assembled',assemble().packs.length,'names');
}
