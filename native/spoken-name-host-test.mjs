import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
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

test('the native pipe and WebGL store expose only finished, local names',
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
    '/reference:System.Web.Extensions.dll',join(launcher,'SpokenNames.cs'),
    join(launcher,'tests/SpokenNamesTest.cs')],{windowsHide:true});
  const window={};
  close=attachSpokenNames(window,root,root);
  const call=window.ultimaSpokenName;
  async function until(name,state,done){
    for(let i=0;i<150;i++){
      const next=await call('status',name);
      if(next.state===state&&(done===undefined||next.done===done))return;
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
});
