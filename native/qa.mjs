// Drive the same keyboard, pointer and hit-testing path as a Windows player.
// The host allocates a fresh, private save profile before loading the engine.
import assert from 'node:assert/strict';

export async function createTest({engine,hud,window}){
  const {document}=window;
  const $=id=>document.getElementById(id);
  const read=()=>JSON.parse(engine.ccall('u7_fp_state','string',['number'],[0]));
  const key=(type,code,key=code)=>hud.event({type,code,key});
  function press(code,value){
    key('keydown',code,value);
    key('keyup',code,value);
  }
  function click(el){
    const r=el.nativeRect;
    assert.ok(r&&r.width>0&&r.height>0,'Missing hit-test area for '+el.textContent);
    const x=r.left+r.width/2,y=r.top+r.height/2;
    for(const type of ['mousedown','mouseup'])hud.event({type,x,y,button:0,buttons:Number(type==='mousedown')});
  }
  const panels=[
    ['KeyH','#help','controls'], ['KeyI','.inventory','inventory'],
    ['KeyK','#company','party'], ['KeyN','#journal','journal'],
    ['KeyM','#atlas','atlas'], ['KeyJ','#atlas.local','local-map']
  ];
  let phase='title',lastReply,choice=0,initial,entered=0,started=0,panel=0;
  let walking,steady=0;
  function transition(next){
    phase=next;
    entered=performance.now();
    console.log('DirectX test · '+phase);
  }
  function step({sceneCount}){
    const now=performance.now();
    started||=now;
    if(window.ultimaStartup.failed)throw Error($('failure').textContent);
    assert.ok(now-started<150000,'DirectX test timed out in '+phase+' · '+$('notice').textContent);
    switch(phase){
    case 'title':
      assert.equal(engine.resume,false,'DirectX tests require a fresh save profile.');
      assert.equal($('start').disabled,false);
      transition('begin');
      return 'title';
    case 'begin':
      click($('start'));
      transition('arrival');
      break;
    case 'arrival':
      if(!sceneCount||!$('title').hidden||$('skip').hidden||!$('skip').nativeRect)break;
      click($('skip'));
      transition('dialogue');
      return 'arrival';
    case 'dialogue': {
      if($('speech').hidden){
        if(choice===2&&hud.capture()){
          steady||=now;
          if(now-steady>500){
            initial=read();
            assert.ok(initial.ready&&!initial.locked);
            transition('look');
            return 'street';
          }
        }else steady=0;
        break;
      }
      steady=0;
      const first=$('answers').firstElementChild;
      if(!first||!first.nativeRect||first===lastReply)break;
      if(!engine.fpAnswers.length){
        if(!$('hud').classList.contains('skipping')){
          press('Space',' ');
          lastReply=first;
        }
        break;
      }
      assert.match($('speaker').textContent,/Finnigan/i);
      assert.match($('line').textContent,choice?/searched the stables/i:/dost thou accept/i);
      const wanted=choice?'No':'Yes';
      const answer=[...$('answers').children].find(b=>b.textContent.endsWith(wanted));
      assert.ok(answer,'Missing dialogue answer '+wanted);
      click(answer);
      lastReply=first;
      choice++;
      return choice===1?'commission':'question';
    }
    case 'look': {
      const marks=[...$('scale').children],i=marks.findIndex(el=>!el.hidden);
      assert.ok(i>=0,'Missing compass');
      const heading=i*5-(parseFloat(marks[i].style.left)-50)/.93;
      const degrees=(270-heading+540)%360-180;
      if(Math.abs(degrees)>7){
        assert.ok(now-entered<3000,'Mouse look did not turn west');
        const dx=Math.round(degrees*Math.PI/180/(Number($('speed').value)*.00022));
        hud.event({type:'mousemove',movementX:dx,movementY:0,x:window.innerWidth/2,y:window.innerHeight/2});
        break;
      }
      key('keydown','KeyW','w');
      transition('walk');
      break;
    }
    case 'walk':
      walking=read();
      assert.ok(now-entered<6000,'Walking west did not move the Avatar');
      if(initial.x-walking.x<2)break;
      key('keyup','KeyW','w');
      transition('stop');
      return 'walk';
    case 'stop':
      if(now-entered>250&&hud.capture()&&!read().moving){
        press('KeyV','v');
        transition('third-person');
      }
      break;
    case 'third-person':
      if(now-entered<350)break;
      assert.match($('world').dataset.view,/^(third|close)$/);
      transition('first-person');
      return 'third-person';
    case 'first-person':
      press('KeyV','v');
      transition('panel');
      break;
    case 'panel':
      if(!hud.capture())break;
      assert.equal($('world').dataset.view,'first');
      if(panel>=panels.length){
        press('F5');
        transition('save');
      }else{
        const code=panels[panel][0];
        press(code,code.slice(-1).toLowerCase());
        transition('check-panel');
      }
      break;
    case 'check-panel': {
      const [,selector,name]=panels[panel];
      assert.ok(document.querySelector(selector+'[open]'),'Failed to open '+name);
      assert.equal(hud.capture(),false,'Mouse must be released for '+name);
      if(name==='inventory')assert.ok(document.querySelector('.inv-slot canvas'),'Missing item sprites');
      transition('resume');
      return name;
    }
    case 'resume':
      press('Escape');
      assert.ok(!document.querySelector('dialog[open]'),'Escape must return from '+panels[panel][2]);
      panel++;
      transition('panel');
      break;
    case 'save':
      assert.ok(now-entered<8000,'Quicksave failed · '+$('notice').textContent);
      if($('notice').textContent!=='Game saved')break;
      press('F9');
      transition('gallery');
      break;
    case 'gallery':
      assert.ok($('saves').open);
      assert.match($('saves').querySelector('.save-rows').textContent,/Quicksave/i);
      transition('finish');
      return 'saves';
    case 'finish':
      press('Escape');
      assert.equal($('saves').open,false);
      assert.ok(sceneCount>1);
      console.log('DirectX checks passed', {choices:choice,from:[initial.x,initial.y],to:[walking.x,walking.y],sceneCount});
      return 'done';
    }
  }
  return {step};
}
