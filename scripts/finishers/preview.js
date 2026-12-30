import * as T from 'three'
import {createPerson} from '../../dist/first-person/people.js'
import {court,lens,v,PI,sin,cos,mix,ease,exp,shadow} from './stage.js'
import {fighter} from './motion.js'
import {fracture} from './fracture.js'
import {effects} from './effects.js'
import {shots} from './shots.js'

function shotCamera(id,t,age,flight){
  const p=t/3,hit=ease(-.55,.02,age),fall=ease(.18,1.12,age)
  let eye,look,fov,roll=0
  if(id==='hammer'){
    const a=-.95+1.46*p
    eye=v(3.46*sin(a)-.14,.58+.67*p+.78*fall,3.46*cos(a))
    look=v(-.026+.23*hit+.38*fall,1.34+.079*hit-.7*fall,0)
    fov=44-10.4*hit+10*fall
    roll=.043-.07*p
  }else if(id==='sword'){
    const a=-1.08+1.56*p
    eye=v(.21+3.54*sin(a),1.01+.37*cos(4*p)+1.09*fall,3.54*cos(a))
    look=v(.08-.11*hit+.566*fall,1.197+.154*sin(PI*hit)-.346*hit-.137*fall,0)
    fov=43+.7*sin(PI*hit)-10*hit+9*fall
    roll=-.045+.115*hit-.07*fall
  }else if(id==='bolt'){
    if(t<.79){
      eye=v(-2.64-1.31*t,1.355+.17*t,1.36-.62*t)
      look=v(-2.974,1.39,.145)
      fov=42-14*t
    }else{
      const u=ease(.79,1.68,t),r=ease(.05,.78,age)
      const pos=flight.clone().lerp(v(3.52,.68,0),ease(-.14,.55,age))
      eye=pos.clone().add(v(-.52-.906*u+.13*r,.146+.22*u+.43*r,.46+.317*u+1.35*r))
      look=pos.clone().add(v(.146+.203*u-.12*r,-.008-.145*r,-.028))
      fov=37+5*hit+.6*r
      roll=-.13+.19*u-.067*r
    }
  }else{
    const a=-.96+1.23*p
    eye=v(4.15*sin(a),1.55-.59*hit+.246*fall,4.15*cos(a))
    look=v(-.19+.194*hit+.062*fall,1.453-.189*hit-.159*fall,0)
    fov=35-3*hit+2*fall
    roll=.04-.06*p
  }
  const kick=age>0?exp(-age*10)*(id==='hammer'?.08:.037):0
  eye.x+=kick*sin(age*79);eye.y+=kick*sin(age*56)
  return {eye,look,fov,roll:roll+kick*.41*sin(age*64)}
}

function victim(scene,id,shot){
  const obj={shape:shot.enemy,npc:-1,id:7,actor:1,hp:20,frame:0,hostile:1}
  const foe=createPerson(obj)
  foe.position.set(shot.foe,0,0)
  foe.rotation.y=-PI/2
  scene.add(foe)
  const split=id==='hammer'&&fracture(scene,foe)
  const shade=shadow(scene,shot.foe,0,2.48,1.74)
  const start={sword:.17,hammer:10,bolt:.31,storm:.484}[id]
  function update(t,age){
    const flinch=ease(0,.087,age)*(1-ease(.1,.41,age))
    const wind=ease(-1.042,-.29,age)*(1-ease(-.28,.04,age))
    const thrust=ease(-.325,-.06,age)*(1-ease(-.04,.21,age))
    obj.hp=age>start?0:20
    const context={actor:obj,battle:{wind,thrust:id==='hammer'?.06*thrust:thrust,flinch},distance:2}
    if(id==='sword'){
      const jump=ease(-.32,-.045,age),tuck=ease(.02,.52,age)
      const toss=T.MathUtils.clamp((age-.029)/.831,0,1)
      foe.position.x=shot.foe-.155*jump+.51*(1-(1-toss)**2)
      foe.position.y=(.16*jump)*(1-toss)+1.35*toss*(1-toss)+.066*sin(PI*ease(.86,1.084,age))
      foe.rotation.set(.068*tuck,-PI/2+.27*tuck,.54*sin(tuck*PI)-.08*tuck,'YXZ')
      foe.userData.animate(.9+t*.62,false,0,0,false,context)
      shade.material.opacity=.79-foe.position.y
    }
    if(id==='hammer'){
      context.battle.wind=wind*.69
      foe.userData.animate(.8+t*.65,false,0,0,false,context)
      split(age)
      shade.scale.x=1+ease(.31,.9,age)*1.3
    }
    if(id==='bolt'){
      context.battle.wind=.62*(1-ease(-.08,.05,age))
      context.battle.thrust=.03
      const down=ease(.16,.7,age)
      foe.position.x=shot.foe+.11*(1-ease(-1.6,-.04,age))+.59*(1-(1-ease(0,.75,age))**2)
      foe.position.y=.23*(1-down)+.24*sin(PI*ease(.03,.66,age))
      foe.rotation.y=-PI/2+.18*ease(-1.6,0,age)+.59*ease(.04,.74,age)
      foe.userData.animate(.19+t*.66,false,0,0,false,context)
      const root=foe.children[0].skeleton.bones[0]
      root.rotation.x-=.54*sin(PI*ease(0,.763,age))
      root.rotation.z+=.32*sin(PI*ease(.06,.73,age))+.082*ease(.46,.85,age)
      shade.material.opacity=.42+.46*down
    }
    if(id==='storm'){
      foe.position.set(shot.foe-.435*thrust+.27*ease(0,.487,age),.135*ease(.032,.61,age),0)
      foe.rotation.y=-PI/2+.52+.41*ease(.09,.9,age)
      foe.userData.animate(.63+t*.92,false,0,0,false,context)
      // Let the cloak evaporate at full height rather than folding down twice.
      foe.children[0].scale.y=1-.114*ease(.471,.88,age)
      shade.material.opacity=.46*(1-ease(.46,.99,age))
    }
    shade.position.x=foe.position.x
  }
  return {foe,update,dispose(){split?.dispose?.();foe.userData.dispose()}}
}

let renderer,render
export async function start(id,w,h){
  const canvas=document.querySelector('canvas')
  if(!renderer){
    renderer=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true,powerPreference:'high-performance'})
    renderer.setSize(w,h)
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    render=lens(renderer,w,h)
    const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
    console.log(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'WebGL')
  }
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,w/h,.04,60)
  const lights=await court(scene,id)
  const shot=shots[id],hero=fighter(scene,id,shot),enemy=victim(scene,id,shot)
  shadow(scene,shot.hero,.02,1.59,1.22,.93)
  const fx=effects(scene,id,shot,enemy.foe)
  let frame=-1,flight
  const draw=t=>{
    // Fixed substeps let the real game skeletons and their damped motion
    // evolve identically for stills, 24/48 fps exports and impact checks.
    const hz=240,end=Math.round(t*hz)
    for(;frame<end;){
      const time=++frame/hz,age=time-shot.hit
      const strike=hero.update(time,1/hz)
      enemy.update(time,age)
      flight=fx.step(time,age,strike)
    }
    const age=t-shot.hit
    lights(t)
    fx.draw(t,age)
    const {eye,look,fov,roll}=shotCamera(id,t,age,flight)
    camera.position.copy(eye)
    camera.lookAt(look)
    camera.rotateZ(roll)
    camera.fov=fov
    camera.updateProjectionMatrix()
    render(scene,camera,look,t)
  }
  draw.close=()=>{
    hero.dispose()
    enemy.dispose()
    scene.traverse(o=>{
      o.geometry?.dispose()
      o.material?.dispose?.()
      o.shadow?.dispose()
    })
    renderer.renderLists.dispose()
  }
  return draw
}
