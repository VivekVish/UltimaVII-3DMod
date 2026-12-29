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
  function mouse(el,type,options={}){
    assert.ok(el,'Missing pointer target');
    const r=el.nativeRect;
    assert.ok(r&&r.width>0&&r.height>0,'Missing hit-test area for '+el.textContent);
    const x=r.left+r.width/2,y=r.top+r.height/2;
    hud.event({type,x,y,button:0,buttons:Number(type==='mousedown'),...options});
  }
  function click(el,options){
    for(const type of ['mousedown','mouseup'])mouse(el,type,options);
  }
  const find=selector=>document.querySelector(selector);
  function image(selector){
    const canvas=find(selector);
    assert.ok(canvas&&!canvas.closest('[hidden]'),'Missing preview '+selector);
    const pixels=Buffer.from(canvas.nativeImage.data());
    let opaque=0,empty=0;
    for(let i=3;i<pixels.length;i+=68){
      if(pixels[i]>96)opaque++;
      if(!pixels[i])empty++;
    }
    assert.ok(opaque>10&&empty>10,'Missing model or transparent background in '+selector);
    return pixels;
  }
  // Yield at frame boundaries so the original animation callbacks run and
  // every check is made against the actual composited preview.
  function* character(){
    click($('newGame'));
    yield;
    assert.ok($('adventure').open);
    const male=image('#adventure canvas');
    yield 'character';
    press('KeyA','A');
    assert.equal($('avatarName').value,'A');
    click(find('#adventure [value=female]'));
    yield;
    assert.equal(find('#adventure form').elements.appearance.value,'female');
    assert.ok(!male.equals(image('#adventure canvas')),'Appearance did not change');
    const canvas=find('#adventure canvas');
    click(canvas);
    press('Space',' ');
    yield;
    assert.ok(canvas.classList.contains('full-figure'));
    yield 'character-full';
    click(find('#adventure [type=button]'));
    yield;
    assert.equal($('adventure').open,false);
  }
  function* inventory(){
    const stage='.fit-stage canvas',viewer='.inspect-item canvas';
    image(stage);
    image('.inv-slot canvas.inv-model');
    const weapon=find('.inv-slot[data-slot="3"]');
    assert.ok(weapon.querySelector('canvas.inv-model'),'Missing starting weapon');
    click(weapon);
    yield;
    yield 'inventory';
    click(find('.fit-open'));
    yield;
    assert.ok(find('.fit-full[open]'));
    const figure=image(stage);
    yield 'outfit';
    const body=find(stage);
    mouse(body,'mousedown');
    mouse(body,'mousemove',{x:body.nativeRect.left+body.nativeRect.width*.7,buttons:1});
    mouse(body,'mouseup');
    yield;
    assert.ok(!figure.equals(image(stage)),'Outfit drag did not rotate');
    press('Home');
    click(find('.fit-portrait'));
    yield;
    assert.equal(find('.fit-portrait').getAttribute('aria-pressed'),'true');
    assert.ok(!figure.equals(image(stage)),'Portrait did not change the framing');
    yield 'portrait';
    mouse(body,'wheel',{deltaY:-120});
    yield;
    assert.notEqual(find('.fit-zoom [title]').textContent,'100%');
    press('Escape');
    yield;
    assert.ok(find('.inv-equipment .fit-stage')&&!find('.fit-full[open]'));
    press('KeyF','f');
    yield;
    const object=image(viewer);
    yield 'inspect';
    press('ArrowRight');
    yield;
    assert.ok(!object.equals(image(viewer)),'Inspect did not rotate');
    mouse(find(viewer),'wheel',{deltaY:-120});
    yield;
    assert.notEqual(find('.inspect-zoom [title]').textContent,'100%');
    press('Escape');
    yield;
    const slot=find('.inventory .quick-editor [data-quick="1"]');
    mouse(weapon,'mousedown');
    mouse(slot,'mousemove',{buttons:1});
    mouse(slot,'mouseup');
    yield;
    assert.ok(slot.querySelector('canvas'),'Drag to quick slot failed');
    click(slot,{button:2});
    yield;
    assert.ok(slot.matches('.empty'),'Right-click did not clear quick slot');
    click(weapon,{button:2});
    yield;
    assert.ok(find('.inspect-item[open]'));
    click(find('.inspect-item .inv-close'));
    yield;
    assert.ok(!find('.inspect-item'));
    // Move the starting dagger into the backpack, preview it without
    // equipping, then drag it back into the original ready position.
    click(find('.inventory [data-action=unequip]'));
    yield;
    while(find('.inventory[aria-busy=true]'))yield;
    const carried=find('.inv-grid button[aria-label*="Dagger"]');
    assert.ok(carried,'Could not pack starting dagger');
    click(carried);
    yield;
    const leftHand=find('.inv-slot[data-slot="3"]');
    assert.ok(leftHand.matches('.inv-vacant'));
    assert.ok(!find('.fit-try').hidden,'No try-on option for the dagger');
    press('KeyT','t');
    yield;
    assert.equal(find('.fit-try').getAttribute('aria-pressed'),'true');
    assert.ok(leftHand.matches('.inv-vacant'),'Try on changed real equipment');
    yield 'try-on';
    mouse(carried,'mousedown');
    mouse(leftHand,'mousemove',{buttons:1});
    mouse(leftHand,'mouseup');
    yield;
    while(find('.inventory[aria-busy=true]'))yield;
    assert.match(find('.inv-slot[data-slot="3"]').getAttribute('aria-label'),/Dagger/);
  }
  const panels=[
    ['KeyH','#help','controls'], ['KeyI','.inventory','inventory'],
    ['KeyK','#company','party'], ['KeyN','#journal','journal'],
    ['KeyM','#atlas','atlas'], ['KeyJ','#atlas.local','local-map']
  ];
  let phase='title',lastReply,choice=0,initial,entered=0,started=0,panel=0;
  let walking,steady=0,sequence;
  function transition(next){
    phase=next;
    entered=performance.now();
    console.log('DirectX test · '+phase);
  }
  function step({sceneCount}){
    const now=performance.now();
    started||=now;
    if(window.ultimaStartup.failed)throw Error($('failure').textContent);
    assert.ok(now-started<180000,'DirectX test timed out in '+phase+' · '+$('notice').textContent);
    if(sequence){
      const result=sequence.next();
      if(!result.done)return result.value;
      sequence=null;
    }
    switch(phase){
    case 'title':
      assert.equal(engine.resume,false,'DirectX tests require a fresh save profile.');
      assert.equal($('start').disabled,false);
      sequence=character();
      transition('begin');
      return 'title';
    case 'begin':
      click($('start'));
      transition('arrival');
      break;
    case 'arrival':
      if(!sceneCount||!$('title').hidden||$('skip').hidden||!$('skip').nativeRect)break;
      transition('opening');
      return 'arrival';
    case 'opening':
      if($('speech').hidden||!$('answers').firstElementChild?.nativeRect){
        if(now-entered>400&&!$('next').hidden&&$('next').nativeRect){
          click($('next'));
          entered=now;
        }
        break;
      }
      assert.equal($('speech').nativeRect.width,window.innerWidth);
      assert.ok($('line').textContent.trim());
      transition('opening-line');
      break;
    case 'opening-line':
      if(now-entered<350)break;
      click($('skip'));
      transition('dialogue');
      return 'conversation';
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
      if(name==='inventory')sequence=inventory();
      transition('resume');
      return sequence?undefined:name;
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
