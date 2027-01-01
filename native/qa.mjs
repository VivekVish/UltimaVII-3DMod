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
  // Check every enabled control in the current panel, including ones this
  // route does not press. Nested, closed dialogs have no visible buttons.
  function checkControls(root){
    const controls=root.querySelectorAll('button,input,textarea,select,a[href]');
    for(const el of controls){
      if(el.disabled||el.closest('[hidden],[inert],dialog:not([open])'))continue;
      assert.ok(hud.reachable(el),'Missing or obstructed control in '+(root.id||root.className)+
        ' · '+(el.id||el.getAttribute('aria-label')||el.textContent.trim()||el.name));
    }
  }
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
  function* selectDisplay(id,value){
    const select=$(id);
    click(select);yield;
    click([...select.options].find(el=>el.value===value));yield;
    assert.equal(select.value,value);
    assert.equal(JSON.parse(window.localStorage.getItem('u7.3d.controls'))[id],value);
  }
  function* character(){
    click($('titleDisplay'));yield;
    assert.ok($('displayOptions').open);
    checkControls($('displayOptions'));
    yield 'display-title';
    yield* selectDisplay('resolution','1080p');
    assert.match($('displayReadout').textContent,/1920 × 1080/);
    click($('displayBack'));yield;
    assert.ok(!$('displayOptions').open);
    click(find('#title [data-help]'));
    yield;
    assert.ok($('help').open);
    assert.ok($('manageSaves').hidden);
    assert.ok(!$('exitGame').hidden);
    checkControls($('help'));
    yield 'title-help';
    press('Escape');
    yield;
    assert.ok(!$('help').open);
    click($('newGame'));
    yield;
    assert.ok($('adventure').open);
    checkControls($('adventure'));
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
    click($('cancelAdventure'));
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
    checkControls(find('.fit-full[open]'));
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
    checkControls(find('.inspect-item[open]'));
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
  function* controls(){
    const help=$('help'),guide=$('exploreGuide'),options=help.querySelector('.options');
    const tabs=[...help.querySelectorAll('.guide-tabs button')];
    assert.equal(tabs.length,4);
    assert.equal(guide.hidden,false);
    assert.ok(tabs.every(b=>b.nativeRect&&b.nativeRect.y===tabs[0].nativeRect.y));
    assert.ok(guide.nativeRect.right<options.nativeRect.left);
    assert.ok(help.querySelector('form button').nativeRect.top>=options.nativeRect.bottom);
    const leave=$('exitGame'),saves=$('manageSaves');
    assert.equal(leave.hidden,false);
    assert.match(leave.textContent,/exit game/i);
    assert.ok(leave.nativeRect.right<saves.nativeRect.left);
    yield 'controls';
    click($('openDisplay'));yield;
    assert.ok($('displayOptions').open&&help.open&&engine.u7Paused);
    assert.equal($('resolution').value,'1080p');
    assert.deepEqual([$('world').width,$('world').height],[1920,1080]);
    yield* selectDisplay('resolution','720p');
    yield* selectDisplay('uiScale','1.25');
    assert.deepEqual([$('world').width,$('world').height],[1280,720]);
    assert.match($('displayReadout').textContent,/1280 × 720/);
    checkControls($('displayOptions'));
    yield 'display-game';
    yield* selectDisplay('uiScale','1');
    yield* selectDisplay('resolution','auto');
    press('Escape');yield;
    assert.ok(!$('displayOptions').open&&help.open&&engine.u7Paused);
    // Exercise the actual menu handler. The hidden device takes the
    // confirmation's safe default without displaying a Windows prompt.
    const quit=window.requestQuit;
    let requested=false;
    window.requestQuit=()=>{requested=true;quit();};
    try {click(leave);} finally {window.requestQuit=quit;}
    assert.ok(requested,'Exit game did not reach the desktop player');
    yield;
    assert.equal(help.open,true);
    mouse(guide,'wheel',{deltaY:240});
    yield;
    assert.ok(guide.scrollTop>0&&options.scrollTop===0);
    mouse(options,'wheel',{deltaY:240});
    yield;
    assert.ok(options.scrollTop>0);
    mouse(options,'wheel',{deltaY:-1200});
    yield;
    for(const button of [...tabs.slice(1),tabs[0]]){
      click(button);
      yield;
      assert.equal(button.getAttribute('aria-pressed'),'true');
      assert.equal($(button.getAttribute('aria-controls')).hidden,false);
      if(button===tabs[1])yield 'combat-guide';
    }
    assert.equal(guide.scrollTop,0);
    click($('thirdCamera'));
    yield;
    click($('thirdCamera').options[1]);
    yield;
    assert.equal($('thirdCamera').value,'adaptive');
    click($('thirdCamera'));
    yield;
    click($('thirdCamera').options[0]);
    yield;
    assert.equal($('thirdCamera').value,'fixed');
    const kills=$('cinematicKills');
    assert.equal(kills.checked,true);
    click(kills);yield;
    assert.equal(kills.checked,false);
    assert.equal(JSON.parse(window.localStorage.getItem('u7.3d.controls')).cinematicKills,false);
    click(kills);yield;
    assert.equal(kills.checked,true);
    const invert=$('invert'),old=invert.checked;
    click(invert);yield;
    assert.notEqual(invert.checked,old);
    click(invert);yield;
    assert.equal(invert.checked,old);
    click(help.querySelector('header button'));yield;
    assert.equal(help.open,false);
    press('KeyH','h');yield;
    assert.equal(help.open,true);
  }
  function* journal(){
    assert.ok(find('.journal-book > canvas').nativeImage.width>300);
    yield 'journal';
    click(find('#journal [data-tab="1"]'));yield;
    assert.equal(find('#journal [data-tab="1"]').getAttribute('aria-pressed'),'true');
    yield 'conversations';
    click(find('#journal [data-tab="2"]'));yield;
    click(find('#journal [data-cmd=add]'));yield;
    const editor=find('#journal textarea');
    assert.equal(document.activeElement,editor);
    press('KeyA','A');press('KeyB','b');yield;
    assert.equal(editor.value,'Ab');
    click(find('#journal [data-cmd=keep]'));yield;
    assert.match(find('.journal-list').textContent,/Ab/);
    click(find('#journal [data-tab="0"]'));yield;
  }
  function* autoPath(){
    // Let the fresh party navigate without adding anything to its inventory.
    const has=engine._u7_fp_party_has;
    let sampled=false;
    engine._u7_fp_party_has=(shape,...args)=>{
      if(shape!==650)return has(shape,...args);
      sampled=true;
      return 1;
    };
    const following=()=>assert.ok(!$('travel').hidden,'Lost route · '+$('notice').textContent);
    function* start(){
      press('KeyM');yield;
      assert.ok($('atlas').open&&!$('you').hidden);
      click([...$('chart').querySelectorAll('button')].find(b=>b.textContent==='Trinsic'));
      const since=performance.now();
      while($('followRoute').hidden){
        assert.ok(performance.now()-since<5000,'Trinsic route · '+$('roadInfo').textContent);
        yield;
      }
      press('KeyP');yield;
      assert.ok(!$('atlas').open);
      following();
    }
    function* advance(tiles){
      const from=read(),since=performance.now();
      for(;;){
        following();
        const at=read();
        if(Math.max(Math.abs(at.x-from.x),Math.abs(at.y-from.y))>=tiles)return;
        assert.ok(performance.now()-since<5000,'Travel did not resume');
        yield;
      }
    }
    // Show a fire warning and a poison tick for a full step, then a
    // separate hit while still poisoned. Leave the actual party unharmed.
    function* hitOnRoute(companion){
      const ccall=engine.ccall;
      let hit=false;
      try{
        engine.ccall=(name,...args)=>{
          const result=ccall(name,...args);
          if(name!=='u7_fp_state')return result;
          const s=JSON.parse(result);
          s.fireFrom=0;
          const member=s.companions[companion?1:0];
          member.poisoned=1;
          member.poisonLoss=1;
          member.hp-=hit?2:1;
          if(!companion){s.hp=member.hp;s.poisonLoss=1;}
          return JSON.stringify(s);
        };
        yield* advance(1);
        hit=true;
        const since=performance.now();
        while(!$('travel').hidden){
          assert.ok(performance.now()-since<2000,'Travel continued after damage');
          yield;
        }
        assert.match($('notice').textContent,companion?/Iolo took damage/:/You took damage/);
      }finally{engine.ccall=ccall;}
    }
    try{
      while(!sampled)yield;
      yield* start();
      // Windows maps volume keys to Unidentified. Browsers name them.
      for(const code of ['Unidentified','AudioVolumeUp','AudioVolumeDown','AudioVolumeMute','F8']){
        press(code);following();
      }
      // Move beyond the planner's two-tile cache before previewing the route.
      yield* advance(2);
      yield* hitOnRoute(true);
      press('KeyP');yield;
      following();
      press('KeyT');
      for(const [code,panel] of [['KeyI','.inventory'],['KeyN','#journal'],['KeyM','#atlas'],['KeyK','#company'],['KeyH','#help']]){
        press(code);yield;
        assert.ok(find(panel+'[open]')&&engine.u7Paused,'Did not pause for '+panel);
        if(code==='KeyM'){
          press('KeyJ');yield;
          assert.ok(find('#atlas.local[open]'));
        }
        press(code==='KeyN'?'KeyN':'Escape');
        assert.ok(!find('dialog[open]'));
        yield* advance(1);
        assert.match($('travel').textContent,/Passing time/);
      }
      press('KeyT');
      assert.doesNotMatch($('travel').textContent,/Passing time/);
      press('KeyT');
      yield* hitOnRoute(false);
      press('KeyP');yield;
      following();
      for(const code of ['KeyW','KeyP','Escape']){
        press(code);yield;
        assert.ok($('travel').hidden,code+' did not stop travel');
        if(code==='Escape')press('Escape');
        press('KeyP');yield;
        following();
      }
      press('KeyN');yield;
      click(find('#journal [data-cmd=track]'));
      assert.equal(find('#journal [data-cmd=track]').textContent,'Stop tracking');
      press('Escape');yield;
      assert.ok($('travel').hidden,'Tracking a quest kept the old route');
      yield* start();
      press('KeyM');yield;
      click($('clearPin'));
      assert.ok($('clearPin').disabled);
      press('Escape');yield;
      assert.ok($('travel').hidden,'Clearing the waypoint kept the old route');
      press('KeyQ');
      press('KeyI');yield;
      assert.ok(find('.inventory[open]'));
      press('KeyI');yield;
      assert.ok(!find('.inventory[open]'));
      following();
      press('KeyQ');
      assert.ok($('travel').hidden,'Q did not stop cruising');
    }finally{engine._u7_fp_party_has=has;}
  }
  // Split the engine callbacks across frames even on machines where the
  // next page normally arrives in the same tick. Iolo is beside us here.
  // Feed a confirmed kill through the normal frame loop between gameplay
  // and dialogue. The engine scenarios exercise the producer separately.
  function* skipFinisher(){
    const ccall=engine.ccall;
    const active=()=>$('hud').classList.contains('finishing');
    const ally=read().objects.find(o=>o.npc===1);
    assert.ok(ally?.party,'Iolo already in party');
    let serial=read().killSerial,killer;
    function* victory(){
      const start=performance.now(),random=Math.random;
      // Keep the simulated victory on the winning side of the roll.
      // Restore normal randomness as soon as the close-up starts.
      serial++;
      try{
        Math.random=()=>random()*.5;
        while(!active()){
          assert.ok(performance.now()-start<3000,'Missing victory close-up');
          yield;
        }
      }finally{Math.random=random;}
    }
    try{
      engine.ccall=(name,...args)=>{
        const result=ccall(name,...args);
        if(name!=='u7_fp_state')return result;
        const s=JSON.parse(result);
        s.killSerial=serial;
        s.kill={serial,killer,victory:1,weapon:killer?598:707,ranged:+!!killer,age:0,
          victim:{id:-42,npc:-1,actor:1,hostile:1,shape:528,
            x:killer?killer.x-3:s.x-1,y:killer?.y??s.y,z:s.z,w:1,d:1,h:3}};
        return JSON.stringify(s);
      };
      yield* victory();
      yield 'finisher';
      assert.ok(active());
      for(let click=0;click<4;click++){
        hud.event({type:'mousedown',x:630,y:380,button:0,buttons:1});
        hud.event({type:'mouseup',x:630,y:380,button:0,buttons:0});
        yield;
        assert.ok(active(),'Combat clicks must not skip a finisher');
      }
      press('F8');
      yield;
      assert.ok(!active(),'F8 should skip the finisher');
      // Hold the companion victory serial throughout the whole shot.
      killer=ally;
      yield* victory();
      yield 'party-finisher';
      const began=performance.now();
      while(active()){
        assert.ok(performance.now()-began<5000,'Party close-up did not release the world');
        hud.event({type:'mousedown',x:630,y:380,button:0,buttons:1});
        hud.event({type:'mouseup',x:630,y:380,button:0,buttons:0});
        yield;
      }
      assert.ok(performance.now()-began>1600,'Attack spam bypassed the party shot');
      yield;
      assert.equal($('world').dataset.view,'third');
      assert.equal(read().attackMs||0,0);
    }finally{engine.ccall=ccall;}
    yield* conversationCamera();
  }
  function* conversationCamera(){
    const mode=()=>$('world').dataset.view;
    assert.equal(mode(),'third');
    // A voice-over keeps mouse look and the current camera. A passing
    // remark can't replace its subtitle or make it wait for a click.
    const start=performance.now();
    engine.fpGuardian('"Keep walking."*',0);
    engine.fpBark('@Passing remark@');
    while(performance.now()-start<100)yield; // Allow a full HUD refresh.
    assert.equal($('bark').textContent,'The Guardian · "Keep walking."');
    assert.ok(!$('bark').hidden&&$('speech').hidden&&$('next').hidden&&hud.capture());
    assert.equal(mode(),'third');
    yield 'guardian-caption';
    press('Space',' ');
    assert.ok(read().jump,'Space should still jump during the voice-over');
    assert.ok($('bark').matches('.guardian'));
    while($('bark').matches('.guardian')){
      assert.ok(performance.now()-start<5000,'Guardian subtitle failed to clear');
      yield;
    }
    // A theft warning can follow the goodbye in the same engine tick.
    engine.fpBark('@I am leaving!@',4,488);
    engine.fpBark('@Must we do this?@',4,488);
    assert.equal($('bark').textContent,'I am leaving!');
    yield;
    engine.fpBark('@Avatar?!@',1,465);
    assert.equal($('bark').textContent,'I am leaving!');
    const {day,hour,minute,x,y,map,dungeon}=read();
    const decision=['Yes','No'],topics=['name','job','bye'];
    // Menu waits have no new line. A guest can interrupt a question,
    // ask his own, then leave the topic list to the original speaker.
    for(const [face,name,text,answers] of [
      [1,'Iolo','Hello.'],[1,'Iolo','Shall we go?'],[11,'Petre','One moment!'],
      [1,'Iolo','Shall we go?',decision],
      [1,'Iolo','Very well.'],[11,'Petre','May I come?'],
      [11,'Petre','May I come?',decision],
      [1,'Iolo','Very well.',topics]
    ]){
      if(answers)engine.fpAnswers=answers;
      else{
        engine.fpQuestion=text;
        engine.fpStatement(face,name,text,day,hour,minute,x,y,map,dungeon);
        engine.fpLine(face,text);
      }
      engine.fpWaiting(true,true);
      yield;
      assert.equal(mode(),'close');
      assert.equal($('speaker').textContent,name);
      assert.equal($('line').textContent,text);
      assert.equal($('answers').children.length,answers?.length??1);
      if(answers===topics)yield 'conversation-return';
      engine.fpWaiting(false,false);
      if(answers){
        engine.fpAnswers=[];
        engine.fpReplyAccepted(answers===topics?'bye':'Yes');
      }
      yield;
      assert.equal(mode(),'close','Shoulder camera flashed between dialogue pages');
    }
    engine.fpConversationEnded();
    const end=performance.now();
    while(mode()!=='third'){
      assert.ok(performance.now()-end<2000,'Shoulder camera did not return');
      yield;
    }
    // The entire party reacts on the same tick. A combat cry must not
    // erase either caption, interrupt playback or move the camera.
    engine.fpBark('!defend-toddler',2,489);
    engine.fpBark('!defend-toddler',1,465);
    engine.fpBark('@Avatar?!@',3,487);
    for(const caption of ["Spark · It's just a baby! I HATE THEE!",'Iolo · A babe?! Damn thee! Damn thee to hell!']){
      while($('bark').textContent!==caption){
        assert.ok(performance.now()-end<12000,'Missing reaction from '+caption);
        yield;
      }
      engine.fpBark('@Help!@',11,319);
      assert.equal($('bark').textContent,caption);
      assert.equal(mode(),'third');
      assert.ok($('speech').hidden&&hud.capture());
      yield;
      if(caption.startsWith('Spark'))yield 'child-defense';
    }
  }
  function* gallery(){
    const action=name=>find('#saves [data-action="'+name+'"]');
    const photo=find('.save-scene img');
    if(!photo.hidden)while(!photo.nativeImage)yield;
    assert.ok(!action('exit').hidden&&!action('quit').hidden);
    checkControls($('saves'));
    yield 'saves';
    click(find('#saves .save-row'));yield;
    assert.equal(action('load').hidden,false);
    assert.ok(find('.save-thumb img')?.nativeImage);
    yield 'quicksave';
    click(action('new'));yield;
    assert.equal(document.activeElement,find('#saves input'));
    press('KeyA','A');yield;
    assert.equal(find('#saves input').value,'A');
    click(action('save'));yield;
    while(find('#saves[aria-busy=true]'))yield;
    assert.equal(action('remove').hidden,false);
    click(action('remove'));yield;
    assert.equal(find('.save-check').hidden,false);
    checkControls(find('.save-check'));
    yield 'confirm';
    click(action('cancel'));yield;
    assert.equal(find('.save-check').hidden,true);
    assert.ok([...document.querySelectorAll('.save-row b')].some(b=>b.textContent==='A'));
  }
  const panels=[
    ['Escape','#help','controls'], ['KeyI','.inventory','inventory'],
    ['KeyK','#company','party'], ['KeyN','#journal','journal'],
    ['KeyM','#atlas','atlas'], ['KeyJ','#atlas.local','local-map']
  ];
  let phase='title',lastReply,choice=0,initial,entered=0,started=0,panel=0;
  let walking,steady=0,sequence,aimLeft;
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
      checkControls($('title'));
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
      checkControls($('answers'));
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
      sequence=skipFinisher();
      transition('cycle-view');
      return 'third-person';
    case 'cycle-view':
      press('KeyV','v');
      transition('isometric');
      break;
    case 'isometric':
      if(now-entered<350)break;
      assert.equal($('world').dataset.view,'isometric');
      assert.ok($('reticle').style.left.endsWith('%'));
      aimLeft=parseFloat($('reticle').style.left);
      hud.event({type:'mousemove',movementX:120,movementY:60,x:window.innerWidth/2,y:window.innerHeight/2});
      hud.event({type:'wheel',deltaY:-120,x:window.innerWidth/2,y:window.innerHeight/2});
      transition('first-person');
      return 'isometric';
    case 'first-person':
      if(now-entered<250)break;
      assert.ok(parseFloat($('reticle').style.left)>aimLeft,'Mouse aim should move right in isometric view');
      press('KeyV','v');
      transition('panel');
      return 'isometric-zoom';
    case 'panel':
      if(!hud.capture())break;
      assert.equal($('world').dataset.view,'first');
      assert.equal($('reticle').style.left,'');
      if(panel>=panels.length){
        sequence=autoPath();
        transition('auto-path');
      }else{
        const code=panels[panel][0];
        press(code,code==='Escape'?'Escape':code.slice(-1).toLowerCase());
        transition('check-panel');
      }
      break;
    case 'check-panel': {
      const [,selector,name]=panels[panel];
      assert.ok(document.querySelector(selector+'[open]'),'Failed to open '+name);
      assert.equal(hud.capture(),false,'Mouse must be released for '+name);
      checkControls(document.querySelector(selector+'[open]'));
      if(name==='inventory')sequence=inventory();
      if(name==='controls')sequence=controls();
      if(name==='journal')sequence=journal();
      transition('resume');
      return sequence?undefined:name;
    }
    case 'resume':
      press('Escape');
      assert.ok(!document.querySelector('dialog[open]'),'Escape must return from '+panels[panel][2]);
      panel++;
      transition('panel');
      break;
    case 'auto-path':
      press('F5');
      transition('save');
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
      sequence=gallery();
      transition('finish');
      break;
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
