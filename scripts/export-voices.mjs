// Node 22.12+ / trusted developer inputs only. Run from the mod root:
// node scripts/export-voices.mjs <original-dist/first-person> [--check]
// MP3s must already be present. No transcripts or audio are copied.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createVoiceLookup,voiceText,voiceId} from '../dist/first-person/voice-lookup.js';

const [dir,option]=process.argv.slice(2);
if(!dir||option&&option!=='--check')throw Error('Supply the original dist/first-person directory and optional --check');
const source=resolve(dir),destination=fileURLToPath(new URL('../dist/first-person/sounds/',import.meta.url));
const original=file=>import(pathToFileURL(join(source,file)));
const pack=JSON.parse(readFileSync(join(source,'sounds/cast/manifest.json'),'utf8'));
const narration=JSON.parse(readFileSync(join(source,'sounds/narrator/manifest.json'),'utf8'));
assert.equal(pack.version,1);
assert.equal(pack.counts.pending,0);
assert.equal(narration.version,1);
assert(Array.isArray(narration.lines));
assert.equal(narration.lines.length,narration.counts.ready);
const full=await original('voice-lookup.js');
const {lines:petre}=await original('sounds/petre/lines.js');
const {shandaLines:shanda}=await original('sounds/shanda/lines.js');
const clips=new Set(readdirSync(join(destination,'cast')));
const readings=new Set(readdirSync(join(destination,'narrator')).filter(file=>/\.mp3$/i.test(file)));
const usedReadings=new Set();
const ids=new Map();
function identify(text){
  const id=voiceId(text);
  if(ids.has(id)&&ids.get(id)!==text)throw Error('Voice ID collision');
  ids.set(id,text);
  return id;
}
const slots=/\{(avatar|name|number|insult|value|price)\}/g;
const types={avatar:'name',name:'name',insult:'name',number:'number',price:'value',value:'value'};
function encode({face,kind,frame,text,files,numbers}){
  const words=voiceText(text);
  assert(words);
  const row={face,frame,id:identify(words),files,numbers};
  if(kind!=='speech')row.kind=kind;
  const pieces=words.replace(/\{value\}(?: \{value\})+/g,'{value}').split(slots);
  if(pieces.length>1)row.pattern=pieces.map((piece,i)=>i%2?types[piece]:[piece.length,identify(piece)]);
  return row;
}
const lines=pack.lines.map(row=>{
  for(const clip of [...row.files,...Object.values(row.numbers??{})]){
    if(clip!=='{number}')assert(/^[\w.-]+\.mp3$/.test(clip)&&clips.has(clip),'Missing or invalid clip '+clip);
  }
  return encode(row);
});
const index={version:2,npcs:pack.npcs,shapes:pack.shapes,lines};
function reading(file){
  assert(/^n-[0-9a-f]{16}\.mp3$/.test(file)&&readings.has(file),'Missing or invalid narrator clip '+file);
  usedReadings.add(file);
  return file;
}
// numberWords uses 0–19, the tens, hundred and thousand.
const amounts=[...Array(20).keys(),20,30,40,50,60,70,80,90,100,1000].map(String);
const narrated=narration.lines.map(row=>{
  assert(row.kind==='speech'&&Number.isInteger(row.face)&&(row.frame===undefined||Number.isInteger(row.frame)));
  const out=encode(row);
  // Only clip names, numeric actor boundaries and playback flags can
  // leave the studio. Never copy the original row or arbitrary metadata.
  const actors=row.parts.filter(p=>p.actor);
  let i=0,offset=0;
  out.parts=row.parts.map(p=>{
    if(p.actor===true){
      if(actors.length===1)return {actor:true};
      assert.equal(p.start,offset);
      if(++i===actors.length)assert.equal(p.end,undefined);
      else assert(Number.isFinite(p.end)&&p.end>offset);
      offset=p.end;
      return {actor:true,start:p.start,...(p.end===undefined?{}:{end:p.end})};
    }
    if(p.number===true)return {number:true};
    return {file:reading(p.file)};
  });
  assert(out.parts.some(p=>p.file));
  const inserts=out.parts.filter(p=>p.number).length;
  if(inserts){
    assert.equal(inserts,1);
    assert.equal(out.pattern?.filter(p=>p==='number').length,1);
    assert.deepEqual(out.files,['{number}']);
    assert.deepEqual(Object.keys(out.numbers),amounts);
    for(const file of Object.values(out.numbers))reading(file);
  }else assert(out.files===undefined&&out.numbers===undefined);
  return out;
});
// An empty narrator index is valid while casting. Keep unused takes out of the mod.
assert.equal(usedReadings.size,narration.counts.recordings);
assert.equal(readings.size,usedReadings.size,'Unreferenced narrator clips');
let checked=0;
function verify(input,output){
  const before=full.createVoiceLookup(input),after=createVoiceLookup(output);
  function compare({kind,face,frame},text){
    const key={face,kind,frame,text};
    const prior=before(key),now=after(key);
    assert.deepEqual(now?.files,prior?.files,'Changed reading for actor '+face);
    assert.deepEqual(now?.parts,prior?.parts,'Changed narration for actor '+face);
    assert.equal(now?.id,prior&&voiceId(voiceText(prior.text)),'Changed match for actor '+face);
    checked++;
  }
  for(const row of input){
    compare(row,row.text);
    if(row.frame!=null)compare({...row,frame:99},row.text);
    if(row.face===0&&row.kind==='speech')compare({...row,face:5000},row.text);
    if(row.text.includes('{')){
      for(const value of ['Ari','Sir James','0','37','100','1312','987654']){
        compare(row,row.text.replace(slots,value));
      }
      let number=0;
      compare(row,row.text.replace(slots,(_,slot)=>slot==='number'?String(++number*19):'Robin'));
    }
  }
}
verify(pack.lines,lines);
verify(narration.lines,narrated);
function pinned(folder,name,entries,normalize){
  const out={};
  for(const [key,text] of Object.entries(entries)){
    assert(/^\w+$/.test(key));
    out[key]=identify(normalize(text));
  }
  return [folder+'/lines.js','// Generated by scripts/export-voices.mjs\nexport const '+name+' = '+JSON.stringify(out,null,2)+';\n'];
}
const outputs=[
  ['cast/manifest.json',JSON.stringify(index)+'\n'],
  ['narrator/manifest.json',JSON.stringify({version:2,lines:narrated})+'\n'],
  pinned('petre','lines',petre,text=>text),
  pinned('shanda','shandaLines',shanda,voiceText)
];
for(const [relative,body] of outputs){
  const file=join(destination,relative);
  if(option==='--check'){
    if(readFileSync(file,'utf8').replace(/\r\n/g,'\n')!==body)throw Error('Index out of date: '+relative);
  }else writeFileSync(file,body);
}
const {petreClip}=await import('../dist/first-person/dialogue-voice.js');
const {shandaLines}=await import('../dist/first-person/sounds/shanda/lines.js');
for(const [key,text] of Object.entries(petre))assert.equal(petreClip(11,'"'+text+'"'),key);
for(const [key,text] of Object.entries(shanda))assert.equal(shandaLines[key],voiceId(voiceText(text)));
console.log('Verified',lines.length,'cast lines,',narrated.length,'narrated statements,',checked,
  'lookup comparisons,',lines.concat(narrated).filter(row=>row.pattern).length,'templates and both special casts.');
