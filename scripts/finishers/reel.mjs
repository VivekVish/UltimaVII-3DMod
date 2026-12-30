import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {shots} from './shots.js'
import './foley.mjs'

const cwd=resolve(import.meta.dirname,'../../build/finishers')
const options={cwd,windowsHide:true}
const ids=['hammer','bolt','sword','storm']
const poster=[1.28,1.625,1.066,1.31]
const name='Cinematic-finishers.mp4'
const run=(...a)=>execFileSync('ffmpeg',['-loglevel','error','-y',...a],options)
mkdirSync(cwd,{recursive:true})
const meta=[';FFMETADATA1','title=Cinematic finishers','artist=Ultima VII 3D Mod']
const video=[],sound=[]
for(const [i,id] of ids.entries()){
  meta.push('[CHAPTER]','TIMEBASE=1/1000','START='+3000*i,'END='+3000*(i+1),'title='+shots[id].label)
  video.push("file '"+id+"-picture.mp4'")
  sound.push("file '"+id+".wav'")
  run('-ss',String(poster[i]),'-i',id+'-picture.mp4','-frames:v','1','-q:v','2','-vf','scale=480:270',id+'-still.jpg')
}
for(const [file,lines] of Object.entries({video,sound,meta}))writeFileSync(join(cwd,file+'.txt'),lines.join('\n')+'\n')
run('-f','concat','-i','video.txt','-f','concat','-i','sound.txt','-i','meta.txt',
  '-map','0:v','-map','1:a','-map_metadata','2','-map_chapters','2','-c:v','copy','-c:a','aac','-b:a','224k','-movflags','+faststart',name)
run('-ss','1.28','-i',name,'-frames:v','1','-q:v','2','Cinematic-finishers.jpg')
const player=readFileSync(new URL('./player-template.html',import.meta.url),'utf8')
const selector=readFileSync(new URL('./shots.js',import.meta.url),'utf8').replaceAll('export ','')
writeFileSync(join(cwd,'review.html'),player.replace('/* SHOTS */',selector))
console.log(join(cwd,name))
