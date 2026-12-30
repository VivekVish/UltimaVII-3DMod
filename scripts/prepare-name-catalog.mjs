// Run without arguments to check the packaged catalog offline.
// --write downloads the pinned Name Census sample and rebuilds it.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';

const folder=new URL('../dist/first-person/name-packs/',import.meta.url);
const catalog=new URL('names.json',folder),license=new URL('COPYING.txt',folder);
const revision='e3eab4280c639055cb7c871edc568b73c18dbc9f';
const sha256=text=>createHash('sha256').update(text).digest('hex');

async function download(file){
  const url='https://raw.githubusercontent.com/Ninble/name-census-top-100/'+revision+'/'+file;
  const response=await fetch(url,{signal:AbortSignal.timeout(60000)});
  if(!response.ok)throw Error('HTTP '+response.status+' downloading '+file);
  return response.text();
}

function rank(rows){
  const counts=new Map(),countries=new Set();
  for(const row of rows){
    const key=row['Name ASCII'],count=Number(row.Frequency);
    if(row.Quality!=='ok'||!key||key.length>16||!/^[a-z]+(?:[ '-][a-z]+)*$/.test(key))continue;
    assert(Number.isSafeInteger(count)&&count>=0);
    countries.add(row['Country code']);
    counts.set(key,(counts.get(key)??0)+count);
  }
  assert.equal(countries.size,209);
  return [...counts.keys()]
    .sort((a,b)=>counts.get(b)-counts.get(a)||(a<b?-1:a>b?1:0))
    .slice(0,750)
    .map(name=>name.replace(/\b[a-z]/g,c=>c.toUpperCase()));
}

const [mode,...extra]=process.argv.slice(2);
if(extra.length||mode&&mode!=='--write'&&mode!=='--check')throw Error('Use --check or --write');
const rebuild=mode==='--write';
const names=rebuild?rank(JSON.parse(await download('first-name-database.json'))):JSON.parse(await readFile(catalog,'utf8'));
const terms=rebuild?await download('LICENSE'):(await readFile(license,'utf8')).replace(/\r\n/g,'\n');
assert.equal(names.length,750);
assert(names.every(name=>name.length<=16&&/^[A-Za-z]+(?:[ '-][A-Za-z]+)*$/.test(name)));
assert.equal(new Set(names.map(name=>name.toLowerCase())).size,names.length);
for(const name of ['Maria','David','Ahmed','Vivek'])assert(names.includes(name));
const body=JSON.stringify(names)+'\n';
assert.equal(sha256(body),'342115c1b90acea8e05995671bab2045afa663b32dc8eba52288eb13a2a18bed');
assert.equal(sha256(terms),'3972dc9744f6499f0f9b2dbf76696f2ae7ad8af9b23dde66d6af86c9dfb36986');
if(rebuild){
  await mkdir(folder,{recursive:true});
  await writeFile(license,terms);
  await writeFile(catalog,body);
}
console.log('Verified 750 distinct player names and the Name Census license.');
