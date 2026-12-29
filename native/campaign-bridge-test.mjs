// Full save round trip with the installed WebView2 runtime and a prepared
// launcher SDK. No network server, desktop window or real profile is used.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {test} from 'node:test';

// Stand in only for Emscripten's in-memory file operations. The injected
// script, storage proxy, WebView2 messages and Windows SQLite writer are real.
async function exercise(){
  const files=new Map();
  const fs={
    mkdirTree(){},
    writeFile(path,bytes){files.set(path,{bytes:bytes.slice()});},
    readFile(path){return files.get(path).bytes.slice();},
    utime(path,_atime,time){files.get(path).mtime=new Date(time);},
    readdir(dir){
      const names=new Set(['.','..']);
      for(const name of files.keys())if(name.startsWith(dir+'/'))names.add(name.slice(dir.length+1).split('/')[0]);
      return [...names];
    },
    lstat(path){return files.has(path)?{mode:1,mtime:files.get(path).mtime}:{mode:2};},
    isFile:mode=>mode===1,isDir:mode=>mode===2
  };
  const sync=window.ultimaCampaign(fs);
  const flush=populate=>new Promise((resolve,reject)=>sync(null,populate,e=>e?reject(e):resolve()));
  const expect=(ok,detail)=>{if(!ok)throw Error(detail);};
  const controls='u7.3d.controls',destination='u7.3d.destination',reading='u7.3d.readingSize';
  const path='/first-person/checkpoints/test.bin',empty='/first-person/empty.dat',old='/first-person/old.dat';
  const time=1798505719123;
  await flush(true);
  expect(fs.readFile('/first-person/quick.sav').length>80,'Missing quicksave');
  const meta=JSON.parse(new TextDecoder().decode(fs.readFile('/first-person/previews/current.json')));
  expect(meta.pose?.x>0&&meta.time===fs.lstat('/first-person/blackgate/gamedat/npc.dat').mtime.getTime(),
    'Stale Continue metadata');
  if(sessionStorage.getItem('return')){
    expect(localStorage.getItem(controls)==='{"autoEat":true}'&&localStorage.getItem(reading)===null,
      'Return to title lost the settings');
    expect(!files.has(old)&&fs.readFile(empty).length===0,'Bad deletion or empty file');
    expect(fs.readFile(path)[1]===255&&files.get(path).mtime.getTime()===time,'Stale edit');
    chrome.webview.postMessage('PASS');
    return;
  }
  expect(localStorage.getItem(controls)==='{"autoEat":false}'&&localStorage.getItem(reading)==='18',
    'Missing DirectX settings');
  localStorage.setItem(controls,'{"autoEat":true}');
  localStorage.setItem(destination,'Britannia · Minoc');
  localStorage.setItem('unrelated','private');
  localStorage.removeItem(reading);

  // Force every actual archive, map, preview and world file over the bridge
  // in both directions. Restore exact dates before the next engine startup.
  for(const entry of files.values())entry.mtime=new Date(entry.mtime.getTime()+31);
  await flush(false);
  for(const entry of files.values())entry.mtime=new Date(entry.mtime.getTime()-31);
  files.delete(old);
  fs.writeFile(path,Uint8Array.of(1,0,3));fs.utime(path,time,time);
  fs.writeFile(empty,new Uint8Array());fs.utime(empty,0,0);
  await flush(false);
  files.get(path).bytes[1]=255; // Deliberately identical mtime and length.
  await flush(false);
  sessionStorage.setItem('return','1');
  location.reload();
}

const repo=resolve(import.meta.dirname,'..');
const sdk=['build/desktop-launcher','build'].map(folder=>join(repo,folder,'webview2-1.0.4402.50'))
  .find(path=>existsSync(join(path,'lib/net462/Microsoft.Web.WebView2.Core.dll')));
const skip=process.platform!=='win32'||(!sdk&&'Build the desktop launcher to prepare the WebView2 SDK');
test('DirectX quicksave passes through the desktop WebGL bridge and resumes in Exult',{skip},t=>{
  const parent=join(repo,'build/dx12');
  mkdirSync(parent,{recursive:true});
  const temp=mkdtempSync(join(parent,'bridge-test-'));
  t.after(()=>rmSync(temp,{recursive:true,force:true,maxRetries:12,retryDelay:100}));
  const profile=join(temp,'campaign'),site=join(temp,'site'),exe=join(temp,'CampaignTest.exe');
  mkdirSync(site);
  writeFileSync(join(site,'test.html'),'<!doctype html><meta charset="utf-8"><script>('+exercise.toString()+
    ')().catch(e=>chrome.webview.postMessage("FAIL "+e.stack));</script>');
  const libs=['Microsoft.Web.WebView2.Core.dll','WebView2Loader.dll'];
  copyFileSync(join(sdk,'lib/net462',libs[0]),join(temp,libs[0]));
  copyFileSync(join(sdk,'runtimes/win-x64/native',libs[1]),join(temp,libs[1]));
  const launcher=join(repo,'launcher');
  const options={windowsHide:true,timeout:90000,cwd:repo};
  const csc=join(process.env.WINDIR,'Microsoft.NET/Framework64/v4.0.30319/csc.exe');
  execFileSync(csc,['/nologo','/platform:x64','/out:'+exe,'/reference:System.Windows.Forms.dll',
    '/reference:System.Web.Extensions.dll','/reference:'+join(temp,libs[0]),
    '/resource:'+join(launcher,'Campaign.js')+',Campaign.js',join(launcher,'CampaignBridge.cs'),
    join(launcher,'CampaignStore.cs'),join(import.meta.dirname,'CampaignTest.cs')],options);

  const session=mode=>execFileSync(process.execPath,
    [join(import.meta.dirname,'engine-test.mjs'),'--test-session',profile,mode],options);
  session('start');
  const controls=join(profile,'controls.json');
  writeFileSync(controls,JSON.stringify({'u7.3d.controls':'{"autoEat":false}','u7.3d.readingSize':'18'}));
  const database=join(profile,'campaign.sqlite');
  function snapshot(seed=false){
    const db=new DatabaseSync(database);
    try {
      const files=new Map(db.prepare('SELECT * FROM saves').all().map(row=>[row.path,row]));
      if(seed)db.prepare('INSERT INTO saves VALUES(?,?,?)').run('/first-person/old.dat',123,Buffer.of(12));
      return files;
    } finally {db.close();}
  }
  const before=snapshot(true);
  execFileSync(exe,[],options);
  const after=snapshot();
  assert.equal(after.size,before.size+2);
  for(const [path,row] of before)assert.deepEqual(after.get(path),row,path);
  assert.equal(after.has('/first-person/old.dat'),false);
  assert.equal(after.get('/first-person/empty.dat').bytes.length,0);
  const edit=after.get('/first-person/checkpoints/test.bin');
  assert.deepEqual([...edit.bytes],[1,255,3]);
  assert.equal(edit.modified,1798505719123);
  assert.deepEqual(JSON.parse(readFileSync(controls,'utf8')),{
    'u7.3d.controls':'{"autoEat":true}','u7.3d.destination':'Britannia · Minoc'
  });
  session('resume');
});
