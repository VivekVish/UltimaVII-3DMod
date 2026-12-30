// Windows keeps in-use DLLs locked. Each revision loads its own pair of
// modules, so updating the player never replaces a running game's binaries.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';

const hash=createHash('sha256');
for(const file of ['player.cpp','window.h','device.h','raster.h','compiler.cpp','compiler.ps1','build.ps1',
                   '../engine/exult/win32/exult.ico']){
  hash.update(readFileSync(new URL(file,import.meta.url)));
}
const revision='bin-'+hash.digest('hex').slice(0,16);
const require=createRequire(import.meta.url);
export function loadBinary(file){
  return require(join(import.meta.dirname,'..','build','dx12',revision,file));
}
if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename)console.log(revision);
