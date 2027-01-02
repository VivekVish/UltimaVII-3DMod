// Native archives remain valid Exult slots. The gallery stores optional
// screenshots, camera poses and Avatar portraits outside the game files.
import {portraitId} from './avatar-portraits.js';

const root='/first-person',directory=root+'/blackgate',data=directory+'/gamedat';
const previews=root+'/previews',quick=root+'/quick.sav',current=previews+'/current.json';
const staged='/tmp/fp-unpacked';
const automatic=root+'/checkpoints';
export const checkpointSlots=Object.freeze([-3,-4,-5]);
export const isCheckpoint=slot=>checkpointSlots.includes(slot);
// The engine's first day is zero. Match the day shown in the journal.
export function adventureProgress(entry){
  return Number.isInteger(entry?.day)&&entry.day>=0&&entry.location?
    'Day '+(entry.day+1)+' in '+entry.location:'';
}
const exists=(fs,path)=>fs.analyzePath(path).exists;
const stamp=(fs,path)=>Math.round(fs.stat(path).mtime.getTime());

export function archivePath(slot) {
  if(isCheckpoint(slot))return automatic+'/'+(-slot-3)+'.sav';
  if(!Number.isInteger(slot)||slot< -1||slot>9999)throw Error('Invalid save slot');
  return slot===-1?quick:directory+'/exult'+String(slot).padStart(2,'0')+'bg.sav';
}
export function freeSlot(entries) {
  const used=new Set(entries.map(e=>e.slot));
  for(let i=0;i<=9999;i++)if(!used.has(i))return i;
  return null;
}
export function saveName(text) {
  // Both native formats start with an 80-byte zero-terminated title.
  let name='',length=0;
  const encoder=new TextEncoder();
  for(const c of text.replace(/[\x00-\x1f\x7f]/g,' ').trim()){
    length+=encoder.encode(c).length;
    if(length>79)break;
    name+=c;
  }
  return name.trim();
}
function readJson(fs,path) {
  if(exists(fs,path))try{return JSON.parse(fs.readFile(path,{encoding:'utf8'}));}catch{}
  return null;
}
// Detect an incomplete or damaged archive before asking Exult to unpack it.
function checksum(bytes) {
  let hash=2166136261;
  for(let i=0;i<bytes.length;i++)hash=Math.imul(hash^bytes[i],16777619);
  return hash>>>0;
}
function legacyTitle(fs,path) {
  const bytes=new Uint8Array(80),file=fs.open(path,'r');
  try {fs.read(file,bytes,0,bytes.length,0);} finally {fs.close(file);}
  const end=bytes.indexOf(0);
  return new TextDecoder().decode(bytes.subarray(0,end<0?80:end)).trim();
}
function contents(fs,path) {
  const result=new Map();
  function visit(dir) {
    for(const file of fs.readdir(path+dir)) {
      if(file==='.'||file==='..')continue;
      const key=dir+'/'+file;
      if(fs.isDir(fs.stat(path+key).mode))visit(key);
      else result.set(key,fs.readFile(path+key));
    }
  }
  visit('');
  return result;
}
function replace(fs,files,old=contents(fs,data),destination=data) {
  // Preserve every unloaded superchunk from the selected archive and
  // remove any files that belong solely to the world we just left.
  for(const key of old.keys())if(!files.has(key))fs.unlink(destination+key);
  for(const [key,bytes] of files) {
    const parent=key.slice(0,key.lastIndexOf('/'));
    if(parent)fs.mkdirTree(destination+parent);
    fs.writeFile(destination+key,bytes);
  }
}
const infoPath=slot=>previews+'/'+slot+'.json';
const validImage=src=>typeof src==='string'&&src.startsWith('data:image/jpeg;base64,')?src:null;
// Archive, picture and camera form one save. Keep a small undo record
// until the browser has acknowledged this batch, including on overwrite.
function undoRecord(fs,paths) {
  const before=paths.map(path=>exists(fs,path)?{path,time:stamp(fs,path),bytes:fs.readFile(path)}:{path});
  return ()=>{
    for(const {path,time,bytes} of before) {
      if(bytes) {
        fs.writeFile(path,bytes);
        fs.utime(path,time,time);
      } else if(exists(fs,path))fs.unlink(path);
    }
  };
}
export function createSaveStore(engine,report=()=>{}) {
  let job=null,activePortrait;
  function entries() {
    const fs=engine.FS;
    const result=[];
    function add(slot) {
      const file=archivePath(slot),time=stamp(fs,file);
      const meta=readJson(fs,infoPath(slot));
      // A slot changed through the original panel must never display an
      // old preview or restore the previous occupant's camera.
      const known=meta?.time===time?meta:null;
      const name=slot===-1?'Quicksave':isCheckpoint(slot)?'Autosave · '+(known?.location||'Britannia'):
        legacyTitle(fs,file)||'Save '+(slot+1);
      result.push({...known,slot,name,time,image:validImage(known?.image)});
    }
    if(exists(fs,quick))add(-1);
    else if(exists(fs,data+'/saveinfo.dat')&&exists(fs,data+'/npc.dat'))
      result.push({slot:-1,name:'Quicksave',time:stamp(fs,data+'/npc.dat'),portrait:continued()?.portrait});
    for(const slot of checkpointSlots)if(exists(fs,archivePath(slot)))add(slot);
    for(const file of fs.readdir(directory)){
      const match=/^exult(\d{2,4})bg\.sav$/.exec(file);
      if(match&&archivePath(+match[1])===directory+'/'+file)add(+match[1]);
    }
    return result.sort((a,b)=>b.time-a.time||a.slot-b.slot);
  }
  function continued() {
    const fs=engine.FS,meta=readJson(fs,current);
    if(meta&&exists(fs,data+'/npc.dat')&&(meta.time??meta.started)===stamp(fs,data+'/npc.dat'))return meta;
  }
  function continueProgress(){
    const last=continued();
    if(!last)return '';
    if(last.started!=null)return adventureProgress({day:0,location:'Trinsic'});
    const progress=adventureProgress(last);
    if(progress||last.archiveTime==null||!Number.isInteger(last.slot))return progress;
    // Older Continue records point at the preview of the last manual
    // save or load. A newer autosave or replacement slot can be unrelated.
    const preview=readJson(engine.FS,infoPath(last.slot));
    return preview?.time===last.archiveTime?adventureProgress(preview):'';
  }
  function portrait(){
    // A load can open a prompt before Exult finishes reading the staged
    // world. Use its portrait then, retaining the previous one on failure.
    if(job?.backup&&!job.finished)return job.target;
    return activePortrait??=portraitId(continued()?.portrait);
  }
  function restart(choice) {
    const list=entries(),slot=freeSlot(list);
    if(slot==null)return Promise.reject(Error('No free slots to preserve the previous adventure.'));
    const last=continued();
    const before=list.find(item=>item.slot===last?.slot&&item.time===last?.archiveTime);
    const title=before?.location?'Previous adventure · '+before.location:'Previous adventure';
    return request(slot,false,saveName(title),before||{},{portrait:choice});
  }
  function checkpoint(meta) {
    // Rotate only the three recovery files, oldest first. Do not scan
    // hundreds of named archives or decode their previews on a frame.
    const fs=engine.FS;
    const times=checkpointSlots.map(slot=>{
      const path=archivePath(slot);
      return exists(fs,path)?stamp(fs,path):-1;
    });
    const slot=checkpointSlots[times.indexOf(Math.min(...times))];
    return request(slot,false,'Autosave',meta,false,true).then(()=>slot);
  }
  function request(slot,load,title,meta,fresh=false,capture=false) {
    if(job)return Promise.reject(Error('A save operation is already running.'));
    if(capture?(!isCheckpoint(slot)||fresh||load):isCheckpoint(slot)&&!load)
      return Promise.reject(Error('Reserved for automatic saves.'));
    const fs=engine.FS,path=archivePath(slot);
    // Automatic files are always created with a checksum. A missing or
    // stale preview must not turn a damaged checkpoint into a legacy save.
    if(load&&isCheckpoint(slot)&&(!Number.isInteger(meta?.hash)||!exists(fs,path)||meta.time!==stamp(fs,path)))
      return Promise.reject(Error('This autosave is incomplete. Choose a different save.'));
    if(load&&meta?.hash!=null&&meta.hash!==checksum(fs.readFile(path)))
      return Promise.reject(Error('This save is damaged. Choose a different one.'));
    return new Promise((resolve,reject)=>{
      // Exult can archive the world being left as part of a load or new
      // game. That archive always belongs to the outgoing Avatar.
      const source=portrait(),target=fresh?portraitId(fresh.portrait):load?portraitId(meta?.portrait):source;
      job={slot,load,meta,resolve,reject,fresh,capture,source,target,frozen:!!engine.u7Paused,undo:[]};
      try {
        if(!engine.ccall('u7_fp_file','number',['number','number','string'],[slot,capture?3:fresh?2:+load,title]))
          throw Error('Finish the current action first.');
        // The browser's SDL delay blocks the native event loop while a
        // modal is open. Yield one tick to the queued operation, while
        // keeping the 3D UI and input paused throughout.
        if(job.frozen)engine._u7_web_pause(0);
      } catch(error){job=null;reject(error);}
    });
  }
  // The pre-gate death script has left the event loop. Queue a normal
  // load for the engine to stage before its single restart read. A failed
  // native validation asks for the next candidate from this same list.
  let recovery=[];
  engine.fpQueueRecovery=async first=>{
    if(job?.commit)await job.commit;
    if(job)return false;
    if(first){
      // Starting over keeps the previous adventure in the gallery. Don't
      // send a new character back there before their first save.
      const started=readJson(engine.FS,current)?.started;
      recovery=entries().filter(e=>started==null||e.time>started).reverse();
    }
    while(recovery.length){
      const entry=recovery.pop();
      const result=request(entry.slot,true,'',entry);
      result.then(()=>{
        recovery=[];
        report('Restored · '+entry.name);
      },error=>{
        if(error.restored){recovery=[];report(error.message);}
      });
      // Rejected checksums and incomplete checkpoints never reach C++.
      if(job)return true;
    }
    return false;
  };
  engine.fpSeedFiles=()=>{
    try{
      if(!job?.capture)return false;
      const fs=engine.FS;
      replace(fs,contents(fs,data),new Map(),staged);
      return true;
    }catch(error){console.error(error);return false;}
  };
  engine.fpStoreArchive=slot=>{
    const fs=engine.FS,path=archivePath(slot);
    try {
      const bytes=fs.readFile('/tmp/fp-packed.sav');
      if(bytes.length<=80)return false;
      fs.mkdirTree(previews);
      if(isCheckpoint(slot))fs.mkdirTree(automatic);
      const meta=job.slot===slot?job.meta:{};
      job.undo.push(undoRecord(fs,[path,infoPath(slot)]));
      fs.writeFile(path,bytes);
      if(slot===-1&&job.slot!==slot){
        // Packing a legacy quicksave during a load must not make the old
        // world outrank the checkpoint on the next death.
        const time=stamp(fs,data+'/npc.dat');
        fs.utime(path,time,time);
      }
      fs.writeFile(infoPath(slot),JSON.stringify({...meta,portrait:job.source,time:stamp(fs,path),hash:checksum(bytes)}));
      return true;
    } catch(error){console.error(error);return false;}
  };
  engine.fpProtectArchive=async()=>{
    try{
      await engine.flush();
      // This copy is durable, even if installation of the next world
      // fails. No later cleanup may remove the previous adventure.
      job.undo.length=0;
      return true;
    }catch{
      job.protectionFailed=true;
      return false;
    }
  };
  engine.fpRestoreFiles=(fresh=false)=>{
    try {
      const fs=engine.FS,files=contents(fs,staged);
      const required=['/identity','/npc.dat'];
      if(!fresh)required.push('/gamewin.dat','/usecode.dat');
      for(const key of required)
        if(!files.get(key)?.length)return false;
      job.backup=contents(fs,data);
      if(job.backup.has('/npc.dat'))job.oldTime=stamp(fs,data+'/npc.dat');
      replace(fs,files,job.backup);
      return true;
    } catch(error){console.error(error);return false;}
  };
  engine.fpFileDone=(ok,interrupted=false)=>{
    const fs=engine.FS,{backup,oldTime,load,meta,resolve,reject,frozen,undo,fresh,slot}=job;
    job.finished=true;
    if(frozen)engine._u7_web_pause(1);
    const failed=error=>{
      try{for(const rollback of undo.reverse())rollback();}
      catch(reason){console.error(reason);}
      // A successful read changes the world even if its final sync fails.
      // The gallery must discard its snapshot of the previous world.
      if(load&&ok)error.restored=true;
      job=null;reject(error);
    };
    try {
      if(interrupted&&job.capture)throw Object.assign(Error('Checkpoint interrupted.'),{interrupted:true});
      if(!ok){
        if(backup){
          replace(fs,backup);
          if(oldTime!=null)fs.utime(data+'/npc.dat',oldTime,oldTime);
        }
        if(job.protectionFailed)throw Error('Could not back up the previous game. Check browser storage.');
        throw Error(load?'Could not restore this save.':fresh?'Could not start a new adventure. Your last game is still available.':'Could not save now. Finish the current action and try again.');
      }
      if(!job.capture){
        activePortrait=job.target;
        fs.mkdirTree(previews);
        undo.push(undoRecord(fs,[current]));
        const path=archivePath(slot),time=stamp(fs,data+'/npc.dat');
        fs.writeFile(current,JSON.stringify(fresh?{started:time,portrait:activePortrait}:{
          time,portrait:activePortrait,pose:meta?.pose,shortcuts:meta?.shortcuts,slot,
          day:meta?.day,location:meta?.location,
          archiveTime:exists(fs,path)?stamp(fs,path):null
        }));
      }
      // Do not announce success until the browser has committed the data.
      job.commit=engine.flush().then(()=>{job=null;resolve();},()=>{
        failed(Error('Browser storage could not be updated. Keep this tab open.'));
      });
    } catch(error){failed(error);}
  };
  async function remove(slot) {
    if(job||slot<0)throw Error('Cannot remove this save.');
    const fs=engine.FS;
    const rollback=undoRecord(fs,[archivePath(slot),infoPath(slot)]);
    job={};
    try {
      fs.unlink(archivePath(slot));
      if(exists(fs,infoPath(slot)))fs.unlink(infoPath(slot));
      await engine.flush();
    } catch(error){rollback();throw error;}
    finally{job=null;}
  }
  function yieldToPrompt(){
    // Load-time scripts can synchronously request input during read().
    // The gallery has to release the UI before the read can finish.
    if(!job?.load||job.finished)return false;
    job.frozen=false;
    job.prompt=true;
    return true;
  }
  return {entries,continueProgress,portrait,pose:()=>continued()?.pose,shortcuts:()=>continued()?.shortcuts,request,restart,remove,checkpoint,yieldToPrompt,
    get busy(){return !!job;},get capturing(){return !!job?.capture;},get blocking(){return !!job&&!job.capture&&!job.prompt;}};
}
