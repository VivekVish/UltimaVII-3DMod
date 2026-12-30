import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,unlinkSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as sleep} from 'node:timers/promises';
import {attachSpokenNames} from './spoken-names.mjs';
import {spokenNameClient} from '../dist/first-person/spoken-name-client.js';

test('voice replies are paired with their request and a closing host releases pending requests',async()=>{
  let receive;
  const messages=[];
  const send=spokenNameClient(msg=>messages.push(msg),fn=>{receive=fn;});
  const first=send('status','A'),second=send('status','B');
  receive({spokenName:2,value:{state:'ready'}});
  receive(null);
  assert.equal((await second).state,'ready');
  assert.equal((await first).state,'unavailable');
  await assert.rejects(send('read','B','../file'));
  await assert.rejects(send('generate','X|remove'));
  assert.equal(messages.length,2);
});

test('the native pipe and WebGL store expose only complete local or downloaded voices',
  {skip:process.platform!=='win32'},async t=>{
  const root=mkdtempSync(join(tmpdir(),'u7 spoken test '));
  const launcher=resolve(import.meta.dirname,'../launcher');
  const compiler=join(process.env.WINDIR,'Microsoft.NET/Framework64/v4.0.30319/csc.exe');
  const exe=join(root,'Play Ultima VII 3D Mod.exe');
  const tone=Buffer.alloc(2044);
  tone.write('RIFF');tone.writeUInt32LE(tone.length-8,4);tone.write('WAVEfmt ',8);
  tone.writeUInt32LE(16,16);tone.writeUInt16LE(1,20);tone.writeUInt16LE(1,22);
  tone.writeUInt32LE(24000,24);tone.writeUInt32LE(48000,28);
  tone.writeUInt16LE(2,32);tone.writeUInt16LE(16,34);tone.write('data',36);tone.writeUInt32LE(2000,40);
  for(let i=0;i<1000;i++)tone.writeInt16LE(Math.round(6500*Math.sin(i*.24)),44+i*2);
  writeFileSync(join(root,'tone.wav'),tone);
  let close;
  t.after(async()=>{
    await close?.();
    rmSync(root,{recursive:true,force:true,maxRetries:8,retryDelay:75});
  });
  execFileSync(compiler,['/nologo','/platform:x64','/target:winexe','/out:'+exe,
    '/reference:System.Web.Extensions.dll',join(launcher,'SpokenNames.cs'),join(launcher,'SpokenNameDownloads.cs'),
    join(launcher,'tests/SpokenNamesTest.cs')],{windowsHide:true});
  const window={};
  close=attachSpokenNames(window,root,root);
  const call=(...args)=>window.ultimaSpokenName(...args);
  async function until(name,state,done){
    for(let i=0;i<150;i++){
      const next=await call('status',name);
      if(next.state===state&&(done===undefined||next.done===done))return next;
      await sleep(25);
    }
    assert.fail('Expected '+state);
  }
  const name="O'Neil";
  assert.equal((await call('status',name)).state,'missing');
  assert.equal(existsSync(join(root,'test')),false);
  assert.equal((await call('generate','Avatar')).state,'unavailable');
  assert.equal((await call('generate','Stop')).state,'running');
  await until('Stop','running',1);
  assert.equal(await call('read','Stop','1-1'),null);
  assert.equal((await call('generate',name)).state,'error');
  await call('cancel','Stop');
  await until('Stop','missing');
  assert.equal((await call('generate','Incomplete')).state,'running');
  await until('Incomplete','error');
  assert.equal(await call('read','Incomplete','1-1'),null);
  assert.equal((await call('generate',name)).state,'running');
  await until(name,'ready');
  const bytes=await call('read',name.toLowerCase(),'1-1');
  assert.equal(bytes.length,2);
  assert.deepEqual(Buffer.from(bytes[0]),tone);
  assert.equal(await call('read','Different','1-1'),null);
  assert.equal((await call('remove',name)).state,'missing');
  assert.equal(await call('read',name,'1-1'),null);
  await call('generate',name);
  await until(name,'ready');
  await close();

  // Fake byte ranges exercise the real archive parser and transport without
  // shipping any recordings or contacting a server.
  const digest=data=>createHash('sha256').update(data).digest('hex');
  const {lines}=JSON.parse(readFileSync(new URL('../scripts/spoken-name/lines.json',import.meta.url)));
  const clip=Buffer.alloc(45+288*4);
  clip.write('ID3');
  clip.writeUInt16BE(0xfffb,45);
  const layout=Object.keys(lines).sort().map(id=>[id,...lines[id].map(()=>clip.length)]);
  const [split,...sizes]=layout.find(row=>row.length===3);
  const voice='Example';
  const header=Buffer.from(JSON.stringify({name:voice,lines:layout}));
  const start=Buffer.alloc(8);
  start.write('U7V1');start.writeUInt32LE(header.length,4);
  const pack=Buffer.concat([start,header,...Array(348).fill(clip)]);
  const sha=digest(pack);
  const cache=join(root,'test','SpokenNames','packs-v1',sha+'.u7voice');
  const folder=join(root,'dist','first-person','name-packs');
  mkdirSync(folder,{recursive:true});
  const count=JSON.parse(readFileSync(new URL('../dist/first-person/name-packs/names.json',import.meta.url))).length;
  const tags=Array.from({length:count-2},(_,i)=>'Sample '+String.fromCharCode(
    65+Math.floor(i/676),65+Math.floor(i/26)%26,65+i%26));
  const names=[voice,name,...tags];
  const packs=names.map((n,i)=>[n,i===0?sha:digest(n),pack.length]);
  writeFileSync(join(folder,'names.json'),JSON.stringify(names));
  function open(rows,pin){
    const data=JSON.stringify({version:1,packs:rows})+'\n';
    writeFileSync(join(folder,'catalog.json'),data);
    writeFileSync(join(root,'fixture-digest'),pin??digest(data));
    close=attachSpokenNames(window,root,root);
  }
  // A partial index or changed digest cannot authorize downloads. The
  // original local generator and existing WAVs remain available.
  for(const [index,pin] of [[packs.slice(1)],[packs,'wrong']]){
    open(index,pin);
    assert.equal((await call('status',voice)).state,'missing');
    assert.equal((await call('status',name)).state,'ready');
    assert.equal((await call('download',voice)).state,'unavailable');
    await close();
  }
  open(packs);
  const request=join(root,'requested'),hold=join(root,'hold'),response=join(root,'response');
  assert.equal((await call('status',name)).state,'ready');
  assert.deepEqual(Buffer.from((await call('read',name,'1-1'))[0]),tone);
  assert.equal((await call('remove',name)).state,'download');
  const offer=await call('status',voice.toLowerCase());
  assert.equal(offer.state,'download');
  assert.equal(offer.size,pack.length);
  assert.equal((await call('download','Unlisted')).state,'unavailable');
  assert.equal(await call('read',voice,split),null);
  assert.equal(existsSync(request),false);
  writeFileSync(hold,'');
  await call('download',voice);
  const active=await until(voice,'running',1024);
  assert.equal(active.size,pack.length);
  assert.equal((await call('status',name)).state,'busy');
  assert.equal(active.total,pack.length);
  assert.equal(await call('read',voice,split),null);
  assert.equal(readFileSync(request,'utf8'),
    'https://github.com/VivekVish/UltimaVII-3DMod/releases/download/name-packs-v1-750/'+sha+'.u7voice');
  await call('cancel',voice);
  await until(voice,'download');
  assert.equal(existsSync(cache),false);
  unlinkSync(hold);
  writeFileSync(response,Buffer.alloc(pack.length));
  await call('download',voice);
  assert.match((await until(voice,'download')).message,/failed/i);
  assert.equal(existsSync(cache),false);
  writeFileSync(response,pack);
  await call('download',voice);
  await until(voice,'ready');
  assert.deepEqual(readFileSync(cache),pack);
  await close();
  unlinkSync(request);
  unlinkSync(response);
  open(packs);
  assert.equal((await call('status',voice)).state,'ready');
  const clips=await call('read',voice.toLowerCase(),split);
  assert.equal(clips.length,sizes.length);
  for(const bytes of clips)assert.deepEqual(Buffer.from(bytes),clip);
  writeFileSync(cache,pack.subarray(1));
  assert.equal(await call('read',voice,split),null);
  assert.equal((await call('status',voice)).state,'download');
  assert.equal(existsSync(request),false);
  assert.equal((await call('remove',voice)).state,'download');
  assert.equal(existsSync(cache),false);
});
