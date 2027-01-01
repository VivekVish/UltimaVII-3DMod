// A disposable adventure exercises the real title screen, dialogue, save
// gallery and movement, including the isometric walk to the stables.
import assert from 'node:assert/strict'
import {archivePath} from '../dist/first-person/save-store.js'
import {cases,awayFromThrone} from './cinematics/cases.mjs'

export function campaignTest({engine,hud,window,cinematics:director,mode}){
  const doc=window.document,el=id=>doc.getElementById(id),find=q=>doc.querySelector(q)
  const button=name=>find('#saves [data-action="'+name+'"]')
  const read=()=>JSON.parse(engine.ccall('u7_fp_state','string',['number'],[0]))
  const meta=file=>JSON.parse(engine.FS.readFile('/first-person/previews/'+file+'.json',{encoding:'utf8'}))
  const walking=mode==='walk'
  const expected=walking?{version:1,played:['stables']}:{version:1,played:[],passed:['throne']}
  const current=()=>director.capture({}).pose.cinematics
  const ready=o=>o&&!o.disabled&&!o.closest('[hidden],dialog:not([open]),[inert]')&&o.nativeRect?.width>0&&o.nativeRect?.height>0
  function hit(o){
    assert.ok(ready(o),'No hit rectangle for '+(o?.id||o?.textContent))
    const {left,top,width,height}=o.nativeRect
    for(const type of ['mousedown','mouseup'])hud.event({type,x:left+width/2,y:top+height/2,button:0,buttons:+(type==='mousedown')})
  }
  function press(code,key=code){
    for(const type of ['keydown','keyup'])hud.event({type,code,key})
  }
  let frames=0,phase='',since=0
  function next(label){
    since=performance.now()
    phase=label
    console.log('Cinematic smoke · '+phase)
  }
  function* conversation(initial){
    next('isometric conversation with Iolo')
    const iolo=initial.companions.find(o=>o.name==='Iolo')
    assert.ok(iolo?.id)
    assert.equal(engine._u7_fp_use(iolo.id),1)
    const speech=el('speech'),answers=el('answers')
    function portrait(id){
      const canvas=el(id)
      assert.ok(!canvas.hidden,id+' should be visible')
      const pixels=Buffer.from(canvas.nativeImage.data())
      let opaque=0
      for(let i=3;i<pixels.length;i+=68)if(pixels[i]>96)opaque++
      assert.ok(opaque>10,id+' should contain a rendered face')
      return pixels
    }
    // Iolo greets the Avatar, offers several topics, then says goodbye.
    // Exercise the native hit regions and the gaps between engine waits.
    let last,greeted,bye
    for(;;){
      yield
      assert.equal(el('world').dataset.view,'isometric','Conversation changed the player camera')
      if(bye&&speech.hidden&&hud.capture()&&!read().locked)break
      const first=answers.firstElementChild
      if(first===last||!ready(first))continue
      assert.ok(speech.classList.contains('overhead'))
      assert.match(el('speaker').textContent,/Iolo/i)
      assert.ok(el('line').textContent)
      const speaker=portrait('speakerPortrait')
      if(engine.fpAnswers.length){
        assert.ok(greeted&&!bye)
        assert.ok(!speaker.equals(portrait('avatarPortrait')),'Both portraits show the same character')
        bye=[...answers.children].find(o=>/\bbye$/i.test(o.textContent))
        yield 'isometric-replies'
        hit(bye)
      }else{
        assert.ok(el('avatarPortrait').hidden)
        if(!greeted)yield 'isometric-speaker'
        greeted=true
        hit(first)
      }
      last=first
    }
    yield 'isometric-return'
  }
  function* run(){
    next('new adventure')
    while(!ready(el('start')))yield
    hit(el('start'))
    while(!frames||!el('title').hidden||!ready(el('skip')))yield
    next('opening dialogue')
    // Wait for a real line before fast-forwarding. The same native control
    // pauses for both mandatory mayor questions, even with slow shaders.
    let advanced=0
    while(el('speech').hidden||!ready(el('answers').firstElementChild)){
      if(ready(el('next'))&&performance.now()-advanced>450){
        hit(el('next'));advanced=performance.now()
      }
      yield
    }
    if(!engine.fpAnswers.length&&ready(el('skip')))hit(el('skip'))
    yield
    let last,answer=0,steady=0,initial
    while(!initial){
      const item=el('answers').firstElementChild
      if(!el('speech').hidden&&ready(item)&&item!==last){
        if(engine.fpAnswers.length){
          assert.match(el('speaker').textContent,/Finnigan/i)
          const wanted=['Yes','No'][answer]
          assert.ok(wanted,'Unexpected opening choice')
          const choice=[...el('answers').children].find(a=>a.textContent.endsWith(wanted))
          if(ready(choice)){hit(choice);answer++;last=item}
        }else if(!el('hud').classList.contains('skipping')){
          press('Space',' ');last=item
        }
      }
      if(answer===2&&hud.capture()&&el('speech').hidden&&el('skip').hidden){
        steady||=performance.now()
        if(performance.now()-steady>550){
          const s=read()
          if(s.ready&&!s.locked&&!s.boarding&&!s.dialog)initial=s
        }
      }else steady=0
      yield
    }
    console.log('Opening finished at',initial.x,initial.y)
    assert.deepEqual(current(),{version:1,played:[]},'New adventure inherited camera history')
    if(walking){
      next('walking to the stables')
      press('KeyV','v');yield
      press('KeyV','v');yield
      assert.equal(el('world').dataset.view,'isometric')
      yield 'isometric-street'
      yield* conversation(initial)
      // Send real relative mouse events. Project road tiles to the
      // arrow tip in the default view, centred a metre above ground.
      const centre={x:window.innerWidth/2,y:window.innerHeight/2}
      function aim(dx,dy){
        const {left,top}=el('reticle').style
        const x=(parseFloat(left)/50-1)*centre.x/centre.y,y=parseFloat(top)/50-1
        const speed=Number(el('speed').value)*.00022
        hud.event({type:'mousemove',...centre,movementX:((dx-dy)/Math.sqrt(2)/6.5-x)/speed,
          movementY:((dx+dy+2)/Math.sqrt(6)/6.5-y)/speed})
      }
      const mouse=(type,button)=>hud.event({type,button,buttons:type==='mouseup'?0:button||1,...centre})
      next('click open road')
      aim(5.2,0);yield
      assert.equal(el('reticle').dataset.pace,'1')
      mouse('mousedown',0);mouse('mouseup',0)
      yield
      yield 'isometric-walk'
      for(let n=0;n<240&&read().x!==initial.x+5;n++)yield
      for(let n=0;n<15;n++)yield
      const arrived=read()
      assert.deepEqual([arrived.x,arrived.y],[initial.x+5,initial.y],'Click should stop on the exact road tile')
      next('hold right mouse to steer')
      // Inspect the actual engine command while changing distance on
      // a single press. Don't depend on host frame timing for the gait.
      const move=engine._u7_fp_move
      let pace
      engine._u7_fp_move=(...args)=>{pace=args[2];return move(...args)}
      try{
        aim(-2,0);yield
        mouse('mousedown',2);yield
        assert.equal(pace,-1)
        yield 'isometric-short-arrow'
        aim(-4,0);yield
        assert.equal(pace,0)
        yield 'isometric-medium-arrow'
        aim(-4,-4);yield
        assert.equal(pace,1)
        yield 'isometric-long-arrow'
      }finally{engine._u7_fp_move=move}
      for(let n=0;n<180&&read().y>arrived.y-2;n++)yield
      const held=read()
      assert.ok(held.x<arrived.x&&held.y<arrived.y,'Held right mouse should walk northwest')
      mouse('mouseup',2)
      for(let n=0;n<18;n++)yield
      const stopped=read()
      assert.deepEqual([stopped.x,stopped.y],[held.x,held.y],'Releasing right mouse should stop walking')
      next('keyboard takeover and combat guard')
      aim(5,0);yield
      mouse('mousedown',2)
      hud.event({type:'keydown',code:'KeyW',key:'w'})
      for(let n=0;n<90&&read().y===stopped.y;n++)yield
      hud.event({type:'keyup',code:'KeyW',key:'w'})
      for(let n=0;n<18;n++)yield
      const manual=read()
      assert.ok(manual.x<stopped.x&&manual.y<stopped.y,'W should take over without resuming mouse movement')
      mouse('mouseup',2)
      press('KeyC','c')
      for(let n=0;n<60&&!read().combat;n++)yield
      for(let n=0;n<4;n++)yield
      assert.equal(el('reticle').dataset.pace,undefined,'Combat should keep the aiming reticle')
      mouse('mousedown',2)
      for(let n=0;n<8;n++)yield
      assert.ok(read().guard,'Right mouse should still guard in combat')
      mouse('mouseup',2)
      assert.ok(!read().guard)
      press('KeyC','c')
      for(let n=0;n<60&&read().combat;n++)yield
      assert.ok(!read().combat)
      next('approaching the stables')
      function toward(s,x,y){
        const q=[{a:s.x,b:s.y,h:s.z}],seen=new Set()
        for(const v of q){
          if(v.a===x&&v.b===y)return v.step??[0,0]
          for(const [i,j] of [[0,-1],[-1,0],[1,0],[0,1],[1,-1],[-1,-1],[1,1],[-1,1]]){
            const a=v.a+i,b=v.b+j,k=a+4096*b
            if(seen.has(k)||Math.abs(a-x)>40||Math.abs(b-y)>40)continue
            seen.add(k)
            const h=engine._u7_fp_footing(a,b,v.h)
            if(h<0&&h!==-2)continue
            q.push({a,b,h:Math.max(0,h),step:v.step??[i,j]})
          }
        }
        throw Error('Stable entrance not reachable from '+s.x+','+s.y)
      }
      for(const [x,y] of [[1069,2206],[1069,2199]]){
        let last='',dir
        for(;;){
          const s=read()
          if(director.active||director.seen('stables')||s.x===x&&s.y===y)break
          if(!s.dialog&&!s.locked){
            if(last!==s.x+','+s.y){last=s.x+','+s.y;dir=toward(s,x,y)}
            engine._u7_fp_move(...dir,0,0,0)
          }else if(ready(el('answers').firstElementChild))press('Space',' ')
          yield
        }
        engine._u7_fp_move(0,0,0,0,0)
      }
      for(let k=0;k<1200&&director.frames<12;k++)yield
      assert.equal(director.id,'stables','Expected an actual stables presentation')
      assert.ok(director.frames>=12&&!director.seen('stables'))
      press('F8')
      for(let k=0;k<5&&director.active;k++)yield
      assert.ok(director.seen('stables')&&!director.active,'F8 should return to the player camera')
      yield
      assert.equal(el('world').dataset.view,'isometric')
      yield 'isometric-stables'
      console.log('Native stables passed')
    }else{
      // Controlled dialogue input into the real director. Only the temporary
      // profile sees this test. Save, Continue and load use the native UI.
      for(const c of cases.throne().before)assert.equal(director.plan(c),null)
      assert.equal(director.plan(awayFromThrone()),null)
      assert.equal(director.seen('throne'),false)
    }
    next('quick save')
    assert.deepEqual(current(),expected)
    press('F5')
    while(el('notice').textContent!=='Game saved')yield
    assert.ok(engine.FS.stat(archivePath(-1)).size>80,'No quick save')
    assert.deepEqual(meta(-1).pose.cinematics,expected)
    assert.deepEqual(meta('current').pose.cinematics,expected)
    next('manual save')
    press('F9')
    yield
    while(!el('saves').open||!ready(button('new')))yield
    hit(button('new'));yield
    while(doc.activeElement!==find('#saves input'))yield
    press('KeyA','A');yield
    assert.equal(find('#saves input').value,'A')
    hit(button('save'));yield
    while(find('#saves[aria-busy=true]'))yield
    const row=[...doc.querySelectorAll('#saves .save-row')].find(r=>r.querySelector('b').textContent==='A')
    assert.ok(row,'Manual save failed · '+find('#saves [role=status]').textContent)
    const slot=Number(row.dataset.slot)
    assert.ok(Number.isInteger(slot)&&slot>=0)
    assert.ok(engine.FS.stat(archivePath(slot)).size>80,'No native archive')
    const saved=meta(slot)
    if(walking)assert.equal(saved.pose.isometric,true)
    assert.ok(Number.isFinite(saved.pose?.yaw)&&Number.isFinite(saved.pose?.pitch),'Missing camera pose in the manual slot')
    assert.deepEqual(saved.pose.cinematics,expected,'The manual slot did not capture camera history')
    assert.deepEqual(meta('current').pose.cinematics,expected,'Continue did not receive camera history')
    next('manual load')
    // A divergent live history proves the load really replaced this state.
    director.restore({cinematics:{version:1,played:['ship']}})
    assert.deepEqual(current().played,['ship'])
    assert.deepEqual(meta(slot).pose.cinematics,expected)
    while(!ready(row))yield
    hit(row);yield
    while(!ready(button('load')))yield
    hit(button('load'));yield
    while(!ready(button('confirm')))yield
    hit(button('confirm'));yield
    while(el('saves').open){
      if(!find('#saves[aria-busy=true]')&&find('#saves .save-check').hidden)
        throw Error('Load failed · '+find('#saves [role=status]').textContent)
      yield
    }
    next('restored world')
    const drawn=frames
    while(frames<drawn+4||!hud.capture())yield
    const restored=read()
    assert.ok(restored.ready)
    if(walking)assert.equal(el('world').dataset.view,'isometric')
    assert.notEqual(restored.revision,initial.revision,'Exult did not restore the native world')
    assert.deepEqual(current(),expected,'Camera history did not follow the loaded slot')
    assert.deepEqual(meta('current').pose.cinematics,expected)
    assert.deepEqual(meta(slot).pose.cinematics,expected)
    assert.deepEqual(meta(-1).pose.cinematics,expected)
    if(!walking){
      const f=cases.throne()
      for(const c of f.before)assert.equal(director.plan(c),null)
      assert.equal(director.plan(f.trigger),null,'A missed greeting was replayed after load')
      assert.equal(director.seen('throne'),false)
      assert.deepEqual(current(),expected)
      console.log('Earlier greeting suppressed after real native reload, throne still unseen')
    }
    console.log('Cinematic smoke passed', {slot,revision:restored.revision,history:current()})
  }
  const checks=run()
  return {step({sceneCount}){
    frames=sceneCount
    if(phase&&performance.now()-since>90000)throw Error('Timeout during '+phase+' · '+(find('#saves [role=status]')?.textContent||el('notice').textContent||el('line').textContent))
    const result=checks.next()
    return result.done?'done':result.value
  }}
}
