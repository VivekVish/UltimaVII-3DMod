import {cadence} from './library.js'

// The engine has already awarded the kill. Hold that exact sample while the
// old world is on screen, then consume it normally, including on a skip.
export function playback({stage,pause,save,random}){
  const timer=cadence(random)
  let shot,held,time,skip
  function finish(){
    const state=held
    try{shot.dispose()}catch(error){console.warn('Finisher cleanup',error)}
    finally{
      shot=held=null
      pause(false)
    }
    return state
  }
  return {
    get remaining(){return timer.remaining},
    restore:timer.restore,
    get active(){return !!shot},
    skip(){skip=true},
    observe(light,enabled){
      const before=timer.remaining
      const kill=timer.observe(light,enabled)
      if(!kill){
        if(before!==timer.remaining)save()
        return false
      }
      try{
        shot=stage(light,kill)
        if(shot){
          time=0
          skip=false
          held=light
          pause(true)
          if(shot.render(0)){
            timer.played()
            return true
          }
          finish()
        }
      }catch(error){
        console.warn('Skipping finisher',error)
        if(shot)finish()
      }finally{
        save()
      }
      return false
    },
    advance(dt){
      time+=dt*1.5
      try{
        if(!skip&&time<3){
          if(shot.render(time))return
          timer.interrupted()
          save()
        }
      }catch(error){
        console.warn('Ending finisher',error)
        timer.interrupted()
        save()
      }
      return finish()
    }
  }
}

// Repeated combat clicks are neither a skip nor input for the next target.
// Swallow the matching release and click even when the shot ends first.
export function skipInput(target,player){
  let swallowed=false
  function input(event){
    const type=event.type
    const down=type==='pointerdown'||type==='mousedown'
    if(down)swallowed=player.active
    if(!player.active&&!swallowed)return
    event.preventDefault()
    event.stopImmediatePropagation()
    if(type==='click'||type==='contextmenu'||type==='auxclick')swallowed=false
  }
  for(const name of ['pointerdown','mousedown','pointerup','mouseup','click','dblclick','auxclick','contextmenu'])
    target.addEventListener(name,input,true)
  target.addEventListener('blur',()=>{swallowed=false;player.skip()})
}
