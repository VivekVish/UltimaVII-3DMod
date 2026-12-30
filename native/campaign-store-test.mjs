// Exercise the real Windows WebGL store against the DirectX player's SQLite connection.
// Build the test executable and both profiles under a unique ignored folder.
import assert from 'node:assert/strict';
import {execFileSync,spawn} from 'node:child_process';
import {once} from 'node:events';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {test} from 'node:test';
import {campaignDirectory,openProfile,root} from './engine-profile.mjs';

test('a failed profile flush rolls back and the next save survives reopening',t=>{
  const parent=resolve(import.meta.dirname,'../build/dx12');
  mkdirSync(parent,{recursive:true});
  const dir=mkdtempSync(join(parent,'campaign-rollback-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const stamp=1798505719417;
  const files=new Map([['quick.sav',Uint8Array.of(0,128,255)],['empty.dat',new Uint8Array()]]);
  const fs={
    readdir:()=>[...files.keys()],
    lstat:()=>({mode:1,mtime:new Date(stamp)}),
    isDir:()=>false,isFile:()=>true,
    readFile(path){
      const bytes=files.get(path.slice(root.length+1));
      if(!bytes)throw Error('Interrupted profile read');
      return bytes;
    }
  };
  function snapshot(store){
    const rows=new Map();
    store.restore({
      mkdirTree(){},
      writeFile(path,bytes){rows.set(path,[...bytes]);},
      utime(path,atime,mtime){assert.equal(mtime,stamp);}
    });
    return rows;
  }
  const store=openProfile(dir);
  try {
    store.save(fs);
    files.set('quick.sav',Uint8Array.of(1,128,255)); // Same date and length.
    files.set('empty.dat',null); // Fail after the first INSERT.
    assert.throws(()=>store.save(fs),/Interrupted profile read/);
    assert.deepEqual(snapshot(store),new Map([[root+'/quick.sav',[0,128,255]],[root+'/empty.dat',[]]]));
    files.delete('empty.dat');
    store.save(fs);
    assert.throws(()=>openProfile(dir),/already open/);
  } finally {store.close();}
  const reopened=openProfile(dir);
  try {assert.deepEqual(snapshot(reopened),new Map([[root+'/quick.sav',[1,128,255]]]));}
  finally {reopened.close();}
});

test('an imported adventure stays selected across launches without replacing a missing database',t=>{
  const parent=resolve(import.meta.dirname,'../build/dx12');
  mkdirSync(parent,{recursive:true});
  const home=mkdtempSync(join(parent,'campaign-choice-'));
  t.after(()=>rmSync(home,{recursive:true,force:true}));
  const marker=join(home,'campaigns-v1'),choice=join(home,'campaign.txt');
  const old=join(home,'DirectX12'),imported=join(home,'WebGL');
  assert.equal(campaignDirectory(home),old);
  openProfile(old).close();
  writeFileSync(marker,'both');
  assert.throws(()=>campaignDirectory(home),/missing/);
  openProfile(imported).close();
  assert.equal(campaignDirectory(home),imported);
  writeFileSync(choice,'DirectX12\r\n');
  assert.equal(campaignDirectory(home),old);
  writeFileSync(choice,'WebGL\r\n');
  assert.equal(campaignDirectory(home),imported);
  writeFileSync(marker,'single');
  assert.equal(campaignDirectory(home),old);
});

test('the installed launcher identifies adventures by saves without opening a writer',
  {skip:process.platform!=='win32'},t=>{
    const parent=resolve(import.meta.dirname,'../build/dx12');
    mkdirSync(parent,{recursive:true});
    const dir=mkdtempSync(join(parent,'summary-test-'));
    t.after(()=>rmSync(dir,{recursive:true,force:true}));
    const dbPath=join(dir,'campaign.sqlite');
    const summary=()=>JSON.parse(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',[
      "$ErrorActionPreference='Stop'",
      "$binary=Join-Path $pwd 'Play Ultima VII 3D Mod.exe'",
      "$type=[Reflection.Assembly]::Load([IO.File]::ReadAllBytes($binary)).GetType('AdventureSummary',$true)",
      "$type::Read($env:U7_TEST_FOLDER) | ConvertTo-Json -Compress"
    ].join(';')],{cwd:resolve(import.meta.dirname,'..'),env:{...process.env,U7_TEST_FOLDER:dir},
      windowsHide:true,encoding:'utf8',stdio:'pipe'}));
    assert.throws(summary);
    assert.equal(existsSync(dbPath),false);
    openProfile(dir).close();
    const stamp=1798505719417;
    const db=new DatabaseSync(dbPath);
    function put(path,data='',time=stamp-1000){
      db.prepare('INSERT OR REPLACE INTO saves VALUES(?,?,?)').run(root+'/'+path,time,Buffer.from(data));
    }
    try {
      put('blackgate/gamedat/saveinfo.dat');
      put('blackgate/gamedat/npc.dat');
      put('blackgate/exult00bg.sav');
      put('blackgate/exult100bg.sav');
      put('blackgate/exult000bg.sav'); // not a valid gallery slot
      put('checkpoints/0.sav');
      put('checkpoints/4.sav'); // only 0-2 are real checkpoints
      assert.equal(summary().Count,4);
      put('quick.sav','',stamp);
      const preview={location:'Minoc',level:6,day:3,time:stamp};
      put('previews/-1.json',JSON.stringify(preview));
      const before=readFileSync(dbPath);
      assert.deepEqual(summary(),{Count:4,Named:2,LastSaved:stamp,Level:6,Location:'Minoc',Day:4});
      assert.deepEqual(readFileSync(dbPath),before);
      put('quick.sav','',stamp+1);
      assert.equal(summary().Location,null,'old metadata must not describe a replaced slot');
      put('previews/-1.json','{');
      assert.equal(summary().Count,4,'invalid preview must not hide saves');
    } finally {db.close();}
    const open=openProfile(dir);
    try {assert.throws(summary,/already open/);}
    finally {open.close();}
  });

const helper=String.raw`
using System;
using System.Collections.Generic;
using System.IO;
using Entry = CampaignStore.Entry;

internal static class TestStore
{
    private const string Root = "/first-person/";
    private static void Expect(bool result)
    {
        if (!result) throw new Exception("Invalid campaign state");
    }
    public static void Main(string[] args)
    {
        if (args[0] == "locked")
        {
            try { using (var db = new CampaignStore(args[1])) {} }
            catch (IOException error) { Expect(error.Message.Contains("already open")); return; }
            throw new Exception("The native lock was ignored");
        }
        using (var db = new CampaignStore(args[1]))
        {
            if (args[0] == "hold")
            {
                Console.WriteLine("locked");
                Console.ReadLine();
                return;
            }
            var rows = db.Read();
            var changes = new Dictionary<string, Entry>();
            changes[Root + "quick.sav"] = new Entry(1798505719417L, new byte[] { 0, 128, 253, 0 });
            changes[Root + "empty.dat"] = new Entry(0, new byte[0]);
            string[] removed = { Root + "blackgate/exult03bg.sav" };
            if (args[0] == "edit")
            {
                Expect(!db.Imported && rows.Count == 3);
                var quick = rows[Root + "quick.sav"];
                Expect(quick.Modified == 1798505719001L && quick.Bytes.Length == 196608);
                for (int i = 0; i < quick.Bytes.Length; i++) Expect(quick.Bytes[i] == i % 256);
                Expect(rows[Root + "keep.dat"].Bytes.Length == 0);
                foreach (string path in new[] { "/classic/foo", Root, Root + "../bad", Root + "a//b",
                    Root + "a/./b", Root + "a\\b", Root + "a\0b" })
                {
                    changes[path] = quick;
                    try { db.Apply(changes, removed, true); throw new Exception("Invalid path accepted"); }
                    catch (InvalidDataException) { changes.Remove(path); }
                    Expect(!db.Imported && db.Read().Count == 3);
                }
            }
            else if (args[0] == "new") Expect(!db.Imported && rows.Count == 0);
            else if (args[0] == "check")
            {
                Expect(db.Imported && rows[Root + "empty.dat"].Bytes.Length == 0);
                Expect(rows[Root + "quick.sav"].Bytes[1] == 128);
                return;
            }
            else throw new Exception("Unknown action");
            db.Apply(changes, removed, true);
            Expect(db.Imported);
        }
    }
}
`;

test('WebGL and DirectX share one SQLite writer and preserve files, exact dates and migration state',
  {skip:process.platform!=='win32'},async t=>{
    const parent=resolve(import.meta.dirname,'../build/dx12');
    mkdirSync(parent,{recursive:true});
    const dir=mkdtempSync(join(parent,'campaign-test-'));
    t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:3}));
    const source=join(dir,'TestStore.cs'),exe=join(dir,'TestStore.exe');
    writeFileSync(source,helper);
    const csc=join(process.env.WINDIR,'Microsoft.NET/Framework64/v4.0.30319/csc.exe');
    const options={windowsHide:true,timeout:15000};
    execFileSync(csc,['/nologo','/platform:x64','/out:'+exe,source,
      resolve(import.meta.dirname,'../launcher/CampaignStore.cs')],options);
    const run=(mode,path)=>execFileSync(exe,[mode,path],options);
    const dx=join(dir,'DirectX'),web=join(dir,'Web');
    const native=openProfile(dx);
    try { run('locked',dx); } finally { native.close(); }

    const db=new DatabaseSync(join(dx,'campaign.sqlite'));
    try {
      const insert=db.prepare('INSERT INTO saves VALUES(?,?,?)');
      insert.run(root+'/quick.sav',1798505719001,Buffer.from(Uint8Array.from({length:196608},(_,i)=>i)));
      insert.run(root+'/keep.dat',123,Buffer.alloc(0));
      insert.run(root+'/blackgate/exult03bg.sav',321,Buffer.from('old slot'));
    } finally { db.close(); }
    run('edit',dx);
    run('new',web);
    for(const path of [dx,web]){
      const store=openProfile(path),files=new Map();
      try {
        store.restore({
          mkdirTree(){},
          writeFile(name,bytes){files.set(name,{bytes:[...bytes]});},
          utime(name,atime,mtime){files.get(name).mtime=mtime;}
        });
      } finally { store.close(); }
      assert.deepEqual(files.get(root+'/quick.sav'),{bytes:[0,128,253,0],mtime:1798505719417});
      assert.deepEqual(files.get(root+'/empty.dat'),{bytes:[],mtime:0});
      if(path===dx)assert.deepEqual(files.get(root+'/keep.dat'),{bytes:[],mtime:123});
      assert.equal(files.size,path===dx?3:2);
      run('check',path);
    }

    const holder=spawn(exe,['hold',web],{...options,stdio:['pipe','pipe','inherit']});
    const exited=once(holder,'exit');
    try {
      const ready=await Promise.race([once(holder.stdout,'data'),exited]);
      assert.equal(String(ready[0]).trim(),'locked');
      assert.throws(()=>openProfile(web),/already open/);
    } finally {
      holder.stdin.end('\n');
      assert.equal((await exited)[0],0);
    }
    openProfile(web).close();
  });
