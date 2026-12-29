// Mirror the virtual /first-person mount only. A transaction includes the
// archive, world, metadata and camera together. The database's exclusive
// lock is released by Windows even if the player exits unexpectedly.
import {DatabaseSync} from 'node:sqlite';
import {existsSync,mkdirSync,readFileSync} from 'node:fs';
import {join, posix} from 'node:path';

export const root='/first-person';

// Match CampaignBridge.DirectoryFor. The original DirectX folder remains
// in place. The second directory exists only for two pre-upgrade campaigns.
export function campaignDirectory(home){
  const marker=join(home,'campaigns-v1'),choice=join(home,'campaign.txt');
  const both=existsSync(marker)&&readFileSync(marker,'utf8').trim()==='both';
  const alternate=both&&(!existsSync(choice)||readFileSync(choice,'utf8').trim()==='WebGL');
  const path=join(home,alternate?'WebGL':'DirectX12');
  if(both&&!existsSync(join(path,'campaign.sqlite')))
    throw Error('The selected campaign is missing. Restore it from backup or choose the other campaign in the startup menu.');
  return path;
}

export function openProfile(saveDir) {
  mkdirSync(saveDir,{recursive:true});
  const db=new DatabaseSync(join(saveDir,'campaign.sqlite'));
  try {
    db.exec(`
      PRAGMA locking_mode=EXCLUSIVE;
      BEGIN EXCLUSIVE;
      CREATE TABLE IF NOT EXISTS saves(path TEXT PRIMARY KEY, modified INTEGER, bytes BLOB NOT NULL);
      COMMIT;
    `);
  } catch(error) {
    db.close();
    if(error.errcode===5)throw Error('This campaign is already open. Close the other game before switching versions.');
    throw error;
  }

  function restore(fs) {
    fs.mkdirTree(root+'/blackgate/gamedat');
    for(const {path,modified,bytes} of db.prepare('SELECT * FROM saves').iterate()) {
      if(!path.startsWith(root+'/')||posix.normalize(path)!==path||path.includes('\0'))
        throw Error('Invalid path in the shared campaign.');
      fs.mkdirTree(posix.dirname(path));
      fs.writeFile(path,bytes);
      fs.utime(path,modified,modified);
    }
  }

  function save(fs) {
    const old=new Set(db.prepare('SELECT path FROM saves').all().map(row=>row.path));
    const write=db.prepare(`
      INSERT INTO saves VALUES (?, ?, ?)
      ON CONFLICT(path) DO UPDATE SET modified=excluded.modified, bytes=excluded.bytes
      WHERE modified!=excluded.modified OR bytes!=excluded.bytes
    `);
    function visit(directory) {
      for(const name of fs.readdir(directory)) {
        if(name==='.'||name==='..')continue;
        const path=directory+'/'+name, info=fs.lstat(path);
        if(fs.isDir(info.mode))visit(path);
        else if(fs.isFile(info.mode)) {
          old.delete(path);
          write.run(path,info.mtime.getTime(),fs.readFile(path));
        } else throw Error('Unexpected file in game profile: '+path);
      }
    }
    db.exec('BEGIN');
    try {
      visit(root);
      const remove=db.prepare('DELETE FROM saves WHERE path=?');
      for(const path of old)remove.run(path);
      db.exec('COMMIT');
    } catch(error) {
      if(db.isTransaction)db.exec('ROLLBACK');
      throw error;
    }
  }
  return {restore,save,close:()=>db.close()};
}
