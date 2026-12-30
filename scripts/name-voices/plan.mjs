// Trusted studio inputs only. The text and casting references stay private.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {voiceId,voiceText} from '../../dist/first-person/voice-lookup.js'

const source=resolve(process.argv[2])
const studio=file=>import(pathToFileURL(resolve(source,'scripts/voice',file)))
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const {perform}=await studio('plan.mjs')
const {narrationParts}=await studio('narration-parts.mjs')
const {lines:original}=read(resolve(source,'build/voice/dialogue.json'))
const {lines,cast}=read(resolve(source,'build/voice/production.json'))
const installed=folder=>read(new URL('../../dist/first-person/sounds/'+folder+'/manifest.json',import.meta.url)).lines
const key=row=>row.face+'-'+(row.id??voiceId(voiceText(row.text)))
const index=rows=>new Map(rows.map(row=>[key(row),row]))
const production=index(lines), actors=index(installed('cast')), narration=index(installed('narrator'))
const takes=[],voices={},seen=new Set()
for(const row of original){
  if(!row.text.includes('{avatar}'))continue
  const id=key(row), cue=production.get(id)
  assert(!seen.has(id)&&row.kind==='speech'&&row.frame==null&&cue?.text===row.text,id)
  seen.add(id)
  assert(actors.get(id)?.pattern?.includes('name'),id)
  assert.deepEqual(actors.get(id).files,cue.files,id)
  const runs=narrationParts(row.text,row.spoken).filter(part=>part.kind==='speech')
  assert.equal(runs.length,narration.get(id)?.parts.filter(p=>p.actor).length??1,id)
  const {actor,mood,note,pace,pitch,db,reference}=cue
  voices[actor]=cast[actor]
  // Use the original spoken template. The default performance sometimes
  // rephrases the entire greeting to avoid repeating the player's title.
  let replacements=0
  for(const [i,part] of runs.entries()){
    const speech=perform(part.text,cue).replace(/\{avatar\}/gi,()=>{
      replacements++
      return '{avatar}'
    }).replace(/([.!?])(?=[A-Z])/g,'$1 ')
    assert(speech&&!/[{}]/.test(speech.replaceAll('{avatar}','')),id)
    takes.push({actor,mood,note,pace,pitch,db,reference,speech,file:id+'-'+i+'.mp3',priority:0})
  }
  assert.equal(replacements,row.text.split('{avatar}').length-1,id)
}
assert(seen.size>0)
process.stdout.write(JSON.stringify({cast:voices,takes}))
