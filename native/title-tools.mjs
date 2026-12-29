import {execFile,spawn} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {promisify} from 'node:util';

const revisionUrl='https://api.github.com/repos/VivekVish/UltimaVII-3DMod/git/ref/heads/main';
const archiveUrl='https://github.com/VivekVish/UltimaVII-3DMod/archive/refs/heads/main.zip';
const updater='Update Ultima VII 3D Mod.exe';

// Mirror GameWindow.CheckoutRevision. ZIPs already have the revision in
// 3d.html. A checkout can have a detached HEAD, a loose ref or packed refs.
export function checkoutRevision(root){
  const read=name=>readFileSync(join(root,'.git',name),'utf8').trim();
  try{
    let sha=read('HEAD');
    if(sha==='ref: refs/heads/main'){
      try{sha=read('refs/heads/main');}
      catch{sha=read('packed-refs').match(/^([a-f0-9]{40}) refs\/heads\/main\r?$/m)?.[1];}
    }
    if(/^[a-f0-9]{40}$/.test(sha))return sha;
  }catch{/* Exported builds need no Git metadata. */}
}

function openArchive(){
  return promisify(execFile)(join(process.env.SystemRoot,'System32','rundll32.exe'),
    ['url.dll,FileProtocolHandler',archiveUrl],{windowsHide:true});
}

function startUpdater(root,sha){
  return new Promise((resolve,reject)=>{
    const worker=spawn(join(root,updater),[sha,String(process.pid)],{cwd:root,stdio:'ignore',detached:true});
    worker.once('error',reject);
    worker.once('spawn',()=>{worker.unref();resolve();});
  });
}

// Retain the platform request function before the local-only asset loader
// takes over fetch. Only an explicit click can request this public revision.
export async function installTitleTools(root,request=globalThis.fetch,open=openArchive,
  start=existsSync(join(root,updater))?startUpdater:null){
  window.ultimaCheckoutRevision=checkoutRevision(root);
  let pending;
  if(start)window.ultimaInstallUpdate=async sha=>{
    if(pending||typeof sha!=='string'||!/^[a-f0-9]{40}$/.test(sha)||document.getElementById('title').hidden||
      !document.getElementById('updates').open)throw Error('Invalid update request');
    pending=sha;
    window.requestQuit();
  };
  window.ultimaUpdateRequest=(url,options)=>{
    if(url!==revisionUrl)throw Error('Unexpected update URL');
    return request(revisionUrl,{...options,redirect:'error'});
  };
  await import('../dist/first-person/updates.js');
  const link=document.getElementById('downloadUpdate');
  link.onclick=async event=>{
    event.preventDefault();
    if(link.hidden||!document.getElementById('updates').open)return;
    try{await open();}
    catch{
      document.getElementById('updateStatus').textContent=
        'Could not open your browser. Download the ZIP from GitHub at VivekVish/UltimaVII-3DMod.';
    }
  };
  // main.mjs calls this only after the engine flushed saves and closed cleanly.
  return ()=>pending&&start(root,pending);
}
