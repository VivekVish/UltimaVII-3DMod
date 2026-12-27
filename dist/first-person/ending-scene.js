import * as T from 'three'
import {endingEntry,endingText} from './ending-data.js'
import {readFilm} from './ending-fli.js'
import {readPortrait} from './intro-data.js'
import {readEndingVoices,mixEndingAudio} from './ending-audio.js'
import {endingTimeline,rise} from './ending-timeline.js'
import {buildHall} from './ending-hall.js'
import {buildGate,cameraPath} from './ending-gate.js'
import {createGuardian} from './ending-guardian.js'
import {createShards} from './ending-shards.js'
import {createCards} from './ending-cards.js'

function release(scene,renderer) {
  const resources=new Set()
  scene.traverse(o=>{
    if(o.isInstancedMesh)o.dispose()
    if(o.geometry)resources.add(o.geometry)
    if(o.material)for(const m of [o.material].flat()){
      resources.add(m)
      for(const v of Object.values(m))if(v?.isTexture)resources.add(v)
      for(const u of Object.values(m.uniforms||{}))if(u.value?.isTexture)resources.add(u.value)
    }
  })
  for(const r of resources)r.dispose()
  renderer.dispose()
}

export function createEndingScene(canvas,readFile,{victory=true,subtitles=false,exportAudio=false}={}) {
  const archive=readFile('endgame.dat')
  const [through,broken,torches]=[0,1,2].map(index=>readFilm(endingEntry(archive,index)))
  const voices=readEndingVoices(archive)
  const timeline=endingTimeline(victory,endingText(readFile),voices,through)
  const audio=exportAudio?mixEndingAudio(voices,timeline,victory):null
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(39,16/9,.07,80)
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  try{
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=.88
    scene.background=new T.Color(0x060717)
    scene.fog=new T.FogExp2(0x15112a,.018)
    const hall=buildHall(scene,torches,canvas.height)
    const gate=buildGate(scene)
    const shards=victory?createShards(scene,broken):null
    const guardian=victory?createGuardian(scene,
      readPortrait(readFile('endshape.flx'),readFile('intropal.dat')),through,voices[0]):null
    const cards=createCards(scene,canvas)
    let failed=false
    renderer.debug.onShaderError=(gl,program,vs,fs)=>{
      failed=true
      console.error('Ending shader',gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs))
    }
    return {
      duration:timeline.duration,caption:timeline.caption,audio,
      draw(t){
        const pose=timeline.at(t), h=pose.sinceHit
        if(pose.stage===4)return 4
        const blast=victory?rise(-.33,.04,h)*Math.exp(-Math.max(0,h)*3.1):0
        hall(pose,blast)
        guardian?.(pose)
        gate(pose)
        shards?.(h)
        cards(pose,subtitles?timeline.caption(t):'',blast*.82)
        cameraPath(camera,pose)
        renderer.render(scene,camera)
        if(failed||renderer.getContext().isContextLost())throw new Error('Ending renderer unavailable')
        return pose.stage
      },
      dispose(){release(scene,renderer)}
    }
  }catch(error){
    release(scene,renderer)
    throw error
  }
}
