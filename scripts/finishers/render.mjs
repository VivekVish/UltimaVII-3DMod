import {writeFile,mkdir,access} from 'node:fs/promises'
import {resolve,sep,join} from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createRequire} from 'node:module'
import {shots} from './shots.js'

const dir=import.meta.dirname,root=resolve(dir,'../..')
const out=join(root,'build','finishers')
const req=createRequire(import.meta.url)
const {chromium}=req('playwright-core')
const video=process.argv.includes('--video'),fps=Number(process.env.FPS??48)
const width=Number(process.env.WIDTH??(video?1920:960)),height=width*9/16
const ids=process.argv.slice(2).filter(a=>Object.hasOwn(shots,a))
const selected=ids.length?ids:Object.keys(shots)
const executablePath=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const browser=await chromium.launch({executablePath,headless:true,args:['--disable-background-networking','--disable-sync','--enable-webgl','--enable-gpu','--use-angle=d3d11']})
await mkdir(out,{recursive:true})
const base='http://127.0.0.1:54321'
const html='<!doctype html><meta charset=utf-8><link rel=icon href="data:,"><script type="importmap">{"imports":{"three":"/dist/first-person/lib/three.module.min.js","three/addons/":"/dist/first-person/lib/"}}</script><body style="margin:0"><canvas></canvas></body>'
const errors=[]
try{
  const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block'})
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',e=>{
    if(e.type()==='error')errors.push(e.text())
    if(!e.text().includes('GPU stall'))console.log(e.text().slice(0,2000))
  })
  const src=resolve(root,'dist','first-person')
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url())
    if(url.origin!==base)return route.abort()
    if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:html})
    const file=url.pathname.startsWith('/shots/')?resolve(dir,url.pathname.slice(7)):resolve(root,url.pathname.slice(1))
    if(!((file.startsWith(src+sep)&&/\.(js|jpg|png|webp|bin|glb|json)$/.test(file))||(file.startsWith(dir+sep)&&file.endsWith('.js'))))return route.abort()
    try{await access(file);return route.fulfill({path:file})}catch{errors.push(file);return route.abort()}
  })
  await page.goto(base+'/')
  await page.evaluate(async()=>{window.start=(await import('/shots/preview.js')).start})
  for(const id of selected){
    const ts=process.env.TIMES?.split(',').map(Number)??shots[id].stills
    const count=video?3*fps:ts.length
    await page.evaluate(async args=>{window.draw=await window.start(...args)},[id,width,height])
    const encoder=video?spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-r',String(fps),'-i','pipe:0','-an','-vcodec','libx264','-pix_fmt','yuv420p','-preset','fast','-crf','15','-movflags','+faststart',join(out,id+'-picture.mp4')],{windowsHide:true,stdio:['pipe','inherit','inherit']}):null
    const done=encoder&&once(encoder,'exit')
    try{
      for(let i=0;i<count;i++){
        const t=video?i/fps:ts[i]
        const data=await page.evaluate(t=>{window.draw(t);return document.querySelector('canvas').toDataURL('image/jpeg',.966).split(',')[1]},t)
        if(errors.length)throw Error(errors.join('\n'))
        const buffer=Buffer.from(data,'base64')
        if(video){
          if(!encoder.stdin.write(buffer))await once(encoder.stdin,'drain')
        }else await writeFile(join(out,id+'-'+t+'.jpg'),buffer)
        if(!(i%fps))console.log(id,t,buffer.length)
      }
    }finally{encoder?.stdin.end()}
    if(done&&(await done)[0]!==0)throw Error('ffmpeg failed')
    await page.evaluate(()=>window.draw.close())
  }
}finally{await browser.close()}
