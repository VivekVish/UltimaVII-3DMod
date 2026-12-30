// Equivalent to launcher/GameData.cs. Reconstruct the package in memory
// on every launch, using only a verified local Black Gate installation.
import {existsSync,readFileSync,statSync} from 'node:fs';
import {basename,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';

export const profileName='UltimaVII-3DMod';

function* candidates() {
  const env=process.env;
  if(env.LOCALAPPDATA) {
    const settings=join(env.LOCALAPPDATA,'UltimaVII-3DMod','installation.txt');
    if(existsSync(settings))yield readFileSync(settings,'utf8').trim();
  }
  if(env.SystemRoot)for(const view of ['32','64']) {
    try {
      const result=execFileSync(join(env.SystemRoot,'System32','reg.exe'),
        ['query','HKLM\\SOFTWARE\\GOG.com\\Games\\1207662623','/v','path','/reg:'+view],
        {windowsHide:true,encoding:'utf8',stdio:['ignore','pipe','ignore']});
      const path=result.match(/\bpath\s+REG_SZ\s+(.+)$/im)?.[1].trim();
      if(path)yield path;
    } catch {} // GOG's standalone installers may omit registry entries.
  }
  for(const path of [env.ProgramFiles,env['ProgramFiles(x86)']])
    if(path)yield join(path,'GOG Galaxy','Games','Ultima 7');
  if(env.SystemDrive)yield join(env.SystemDrive+'\\','GOG Games','Ultima 7');
}

const checksum=bytes=>createHash('sha256').update(bytes).digest('hex');
function assemble(engine,folder) {
  const directory=basename(folder).toLowerCase()==='static'?folder:join(folder,'STATIC');
  const [head,...files]=readFileSync(join(engine,'static.tsv'),'utf8').trimEnd().split(/\r?\n/);
  const [start,total,expected]=head.split('\t');
  const base=readFileSync(join(engine,'exult.base'));
  const malformed=()=>Error('Damaged mod resources. Extract a fresh copy of the complete mod.');
  if(!/^\d+$/.test(start)||!/^\d+$/.test(total)||+start>base.length||+total<=base.length||
      !/^[a-f0-9]{64}$/.test(expected))throw malformed();
  const chunks=[base.subarray(0,+start)],names=new Set();
  for(const row of files) {
    const [name,size,hash,...extra]=row.split('\t');
    if(extra.length||!/^[a-z0-9_][a-z0-9_.-]*$/.test(name)||names.has(name)||
        !/^\d+$/.test(size)||!/^[a-f0-9]{64}$/.test(hash))throw malformed();
    names.add(name);
    const path=join(directory,name);
    const wrong=()=>Error('Unsupported game file '+path+'. Select an unmodified English Black Gate installation with Forge of Virtue.');
    if(statSync(path).size!==+size)throw wrong();
    const bytes=readFileSync(path);
    if(bytes.length!==+size||checksum(bytes)!==hash)throw wrong();
    chunks.push(bytes);
  }
  chunks.push(base.subarray(+start));
  if(!['usecode','u7map','u7chunks','shapes.vga','initgame.dat'].every(name=>names.has(name)))throw malformed();
  const data=Buffer.concat(chunks);
  if(data.length!==+total||checksum(data)!==expected)throw malformed();
  return data;
}

export function readPackage(engine,gameDir,onInstallation) {
  function load(folder){
    const data=assemble(engine,folder);
    onInstallation?.(folder);
    return data;
  }
  if(gameDir)return load(gameDir);
  let error;
  for(const folder of candidates()) {
    if(!folder||!existsSync(folder))continue;
    try {return load(folder);} catch(reason){error=reason;}
  }
  throw error??Error('Black Gate installation required. Pass --game-dir with the path to the game or STATIC folder.');
}
