// Maintainer only, like scripts/export-voices.mjs. Taking the trusted cast
// project and installed USECODE as inputs, export offsets and clip IDs only.
// node scripts/spoken-name/index-lines.mjs <studio> <STATIC/USECODE> [--check]
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,statSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {voiceId,voiceText} from '../../dist/first-person/voice-lookup.js';

const [studio,path,option]=process.argv.slice(2);
if(!path||option&&option!=='--check')throw Error('Supply the trusted cast project, USECODE and optional --check.');
const {narrationParts}=await import(pathToFileURL(resolve(studio,'scripts/voice/narration-parts.mjs')));
const dist=file=>new URL('../../dist/'+file,import.meta.url);
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const source=file=>read(resolve(studio,'build/voice',file+'.json'));
const sounds=folder=>read(dist('first-person/sounds/'+folder+'/manifest.json')).lines;
const key=r=>r.face+'-'+(r.id??voiceId(voiceText(r.text)));
const index=rows=>new Map(rows.map(r=>[key(r),r]));
const actors=index(sounds('cast')),narrators=index(sounds('narrator'));
const {takes,lines:production}=source('production');
const recorded=index(production);
const data=readFileSync(path);
const sha=createHash('sha256').update(data).digest('hex');
const layout=readFileSync(dist('engine-3d/static.tsv'),'utf8').split(/\r?\n/);
assert(layout.includes(['usecode',data.length,sha].join('\t')),'Wrong edition of USECODE');
const script=data.toString('latin1');

// A statement can concatenate variables and strings from several functions.
// Find contiguous byte ranges for the resolved speech, with null at every
// player-name slot. Offsets refer only to this exact edition of USECODE.
function ranges(speech){
  const parts=[];
  for(let [i,text] of speech.split('{avatar}').entries()){
    if(i)parts.push(null);
    while(text){
      let low=1,high=text.length;
      while(low<high){
        const n=Math.ceil((low+high)/2);
        if(script.includes(text.slice(0,n)))low=n;
        else high=n-1;
      }
      const start=script.indexOf(text.slice(0,low));
      assert(start>=0,'Cannot resolve a voice segment from USECODE');
      parts.push([start,low]);
      text=text.slice(low);
    }
  }
  const restored=parts.map(p=>p?script.slice(p[0],p[0]+p[1]):'{avatar}').join('');
  assert(restored===speech&&/^[ -~]+$/.test(restored),'Voice segment mismatch');
  return parts;
}

// Prefer a neutral, roughly six-second reading by the same synthetic actor.
// Use a single complete clip with a verbatim reference in the installed game.
const clips=new Set([...actors.values()].flatMap(r=>r.files));
function reference(face){
  let best,score=Infinity;
  for(const t of takes){
    if(t.actor!==face||!clips.has(t.file)||!script.includes(t.speech))continue;
    if(!new RegExp('^'+face+'-[a-f0-9]{16}\\.mp3$').test(t.file))continue;
    const bytes=statSync(dist('first-person/sounds/cast/'+t.file)).size;
    const cost=Math.abs(bytes/12000-6)+(['calm','warm','formal'].includes(t.mood)?0:1);
    if(cost<score){best=t;score=cost;}
  }
  assert(best,'No matched voice reference for actor '+face);
  return [best.file,...ranges(best.speech)];
}

const references={},lines={};
const rows=source('dialogue').lines.filter(r=>r.text.includes('{avatar}'));
for(const row of rows){
  const id=key(row),actor=actors.get(id),cue=recorded.get(id);
  assert(!lines[id]&&actor?.pattern?.includes('name')&&cue?.actor===row.face);
  assert.deepEqual(actor.files,cue.files,id);
  const parts=narrationParts(row.text,row.spoken);
  const playback=narrators.get(id)?.parts??[{actor:true}];
  assert.deepEqual(parts.map(p=>p.kind==='speech'),playback.map(p=>!!p.actor),id);
  const runs=parts.filter(p=>p.kind==='speech').map(p=>ranges(p.text));
  assert.equal(runs.flat().filter(p=>p===null).length,row.text.split('{avatar}').length-1,id);
  lines[id]=runs;
  references[row.face]??=reference(row.face);
}
assert.equal(Object.keys(references).length,59);
assert.equal(Object.keys(lines).length,336);
assert.equal(Object.values(lines).flat().length,348);
const section=table=>'{\n'+Object.entries(table).map(([k,v])=>'    '+JSON.stringify(k)+':'+JSON.stringify(v)).join(',\n')+'\n  }';
const body='{\n  "usecode":"'+sha+'",\n  "references":'+section(references)+',\n  "lines":'+section(lines)+'\n}\n';
const target=new URL('lines.json',import.meta.url);
if(option==='--check'){
  if(readFileSync(target,'utf8').replace(/\r\n/g,'\n')!==body)throw Error('Spoken name index is out of date.');
}else writeFileSync(target,body);
console.log('Verified 348 speech segments, 336 statements and 59 voice references.');
