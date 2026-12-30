import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const {chromium}=createRequire(import.meta.url)('playwright-core')
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',headless:true})
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  const dir=resolve(import.meta.dirname,'../../build/finishers')
  await page.goto(pathToFileURL(resolve(dir,'review.html')).href)
  const p=page.locator('video')
  await page.waitForFunction(()=>document.querySelector('video').duration===12)
  assert.ok(await page.getByRole('checkbox').isChecked())
  await page.getByRole('checkbox').uncheck()
  assert.equal(await page.locator('#result').textContent(),'0 of 20 kills')
  await page.getByRole('checkbox').check()
  await page.getByRole('button',{name:'Simulate 20 kills'}).click()
  assert.equal(await page.locator('#rolls i').count(),20)
  for(const [i,name] of ['Stone golem','Gazer','Giant spider','Ghost'].entries()){
    await page.getByRole('button',{name:new RegExp(name)}).click()
    await page.waitForFunction(n=>!document.querySelector('video').seeking&&document.querySelector('video').currentTime>n,i*3+.06)
    const t=await p.evaluate(v=>v.currentTime)
    assert.ok(t>=3*i&&t<3*i+.8,String(t))
  }
  await page.locator('#loop').click()
  await p.evaluate(v=>{v.currentTime=11.87})
  await page.waitForFunction(()=>document.querySelector('video').currentTime<10)
  await page.locator('#slow').click()
  assert.equal(await p.evaluate(v=>v.playbackRate),.5)
  await page.locator('#all').click()
  assert.equal(await page.locator('#loop').getAttribute('aria-pressed'),'false')
  await page.waitForFunction(()=>{const v=document.querySelector('video');return !v.seeking&&v.currentTime>.04&&v.currentTime<1})
  await p.evaluate(v=>{v.pause();v.currentTime=1.28})
  await page.waitForFunction(()=>!document.querySelector('video').seeking)
  await page.screenshot({path:resolve(dir,'review-check.jpg'),fullPage:true,quality:90})
  await page.setViewportSize({width:380,height:800})
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.deepEqual(errors,[])
  console.log('Verified playback, switching, speed, loop, simulator, and mobile layout.')
}finally{await browser.close()}
