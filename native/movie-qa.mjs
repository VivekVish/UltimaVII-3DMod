// Run through main.mjs --test-movies only. Use the same isolated profile,
// silent audio sink, physical GPU and Win32 input path as the gameplay test.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import {introTimeline} from '../dist/first-person/intro-timeline.js';
import {introTiming} from '../dist/first-person/intro-scene.js';
import {decodeIntroSpeech} from '../dist/first-person/intro-speech.js';

async function inspect(directory) {
  const canvas=createCanvas(320,180),ctx=canvas.getContext('2d');
  // Ignore replay controls and captions when checking for actual 3D content.
  async function sample(name,x=48,width=224){
    ctx.drawImage(await loadImage(join(directory,name+'.png')),0,0,320,180);
    const p=ctx.getImageData(x,12,width,115).data;
    let red=0,light=0,energy=0,orange=0;
    for(let i=0;i<p.length;i+=4){
      const r=p[i],g=p[i+1],b=p[i+2];
      if(r>60&&r>2*g&&r>1.6*b)red++;
      if(r>150&&r>1.35*g&&g>55&&g>2*b)orange++;
      if(r>122&&g>97&&b>58)light++;
      energy+=r+g+b;
    }
    assert.ok(energy>p.length*1.5,'Blank cinematic frame: '+name);
    return {red,light,energy,orange};
  }
  const sky=await sample('intro-plasma'),face=await sample('intro-voice');
  assert.ok(face.red>sky.red+300,'Missing animated portrait');
  // The two brief appearances come from opposite sides. No head should
  // remain in the plasma between the second glimpse and the final rise.
  for(const [name,side,opposite] of [['first',48,160],['second',160,48]]){
    const near=await sample('intro-'+name,side,112);
    const far=await sample('intro-'+name,opposite,112);
    assert.ok(near.red>far.red+50&&near.red<face.red/2,'Missing partial reveal: '+name);
  }
  assert.ok(sky.red<face.red/10,'Portrait stayed visible between appearances');
  assert.ok((await sample('intro-credit')).light>200,'Missing opening credit');
  const forest=await sample('intro-forest'),wings=await sample('intro-butterfly');
  assert.ok(wings.orange>forest.orange+200,'Butterfly did not fly past the title');
  assert.ok((await sample('intro-perched')).orange>forest.orange+80,'Butterfly did not land');
  const desk=await sample('intro-desk'),map=await sample('intro-map');
  assert.ok(desk.light>(await sample('intro-slap')).light+500,'Monitor did not come back on');
  assert.ok(desk.light>map.light+500,'Desk pan did not reach the map');
  const trees=await sample('intro-trees'),gate=await sample('intro-gate');
  assert.ok(gate.red>trees.red+500,'Trees did not part to reveal the moongate');
  assert.ok((await sample('intro-rush')).light>gate.light*2,'Camera did not enter the gate');
  // Seeking back from the 3D clearing must restore the portrait's GPU state.
  assert.deepEqual(await sample('intro-rewind'),sky,'Portrait changed after seeking back');
  // The original narration is part of the picture, even with captions off.
  async function cyan(name,x,y,w,h){
    ctx.drawImage(await loadImage(join(directory,'intro-'+name+'.png')),0,0,320,180);
    const p=ctx.getImageData(x,y,w,h).data;
    let count=0;
    for(let i=0;i<p.length;i+=4)if(p[i+1]>145&&p[i+2]>145&&p[i]<120)count++;
    return count;
  }
  assert.ok(await cyan('desk',40,130,240,32)>100,'Missing original lettering on the desk');
  assert.equal(await cyan('desk',0,125,32,40),0,'Stray lettering on the retracted hand');
  assert.ok(await cyan('stones',40,115,240,50)>100,'Missing story card before the gate');
  // Count only the opening of the Gate. Torches and warm stone on either
  // side can otherwise pass for the Guardian even in an empty hall.
  const inGate=name=>sample('ending-'+name,110,100);
  // Check the intact Gate before the first crossing and between attempts.
  // The violet recess is visible outside the silhouette in both shots.
  for(const name of ['hall','withdrawn']){
    await inGate(name);
    const center=ctx.getImageData(136,60,48,56).data;
    assert.ok(center.every((v,i)=>i%4===3||v===0),'Light inside the Black Gate: '+name);
  }
  const empty=Math.max((await inGate('withdrawn')).red,(await inGate('shards')).red);
  for(const name of ['press','reach','voice','replay']){
    assert.ok((await inGate(name)).red>empty+700,'Guardian failed to emerge or withdraw: '+name);
  }
  const approach=await sample('ending-hall'),shards=await sample('ending-shards');
  assert.notEqual(shards.energy,approach.energy,'Ending froze before the gate broke');
  for(const card of ['ending-story','ending-departure']){
    assert.ok((await sample(card)).light>50,'Missing story lettering: '+card);
  }
}

export function createTest({engine,hud,sandbox}){
  const $=id=>document.getElementById(id);
  const dialog=$('introMovie'),seek=$('introSeek');
  const status=()=>dialog.querySelector('p').textContent;
  const caption=()=>dialog.querySelector('.intro-caption').textContent;
  const played=()=>Number(seek.value);
  const marker='/first-person/blackgate/endgame.flg';
  assert.equal(engine.resume,false,'Cinematic checks require a fresh profile.');
  const endgame=()=>engine.FS.analyzePath(marker).exists;
  function key(code){
    for(const type of ['keydown','keyup'])hud.event({type,code,key:code==='Space'?' ':code});
  }
  function click(element,fraction=.5){
    const r=element.nativeRect;
    assert.ok(r?.width&&r?.height,'Missing control: '+element.id);
    const x=r.left+r.width*fraction,y=r.top+r.height/2;
    for(const type of ['mousedown','mouseup'])hud.event({type,x,y,button:0,buttons:+(type==='mousedown')});
  }
  function jump(time){
    click(seek,time/Number(seek.max));
    assert.ok(Math.abs(played()-time)<.1,'Movie slider did not seek');
  }
  function* pause(id){
    click($(id));
    assert.ok(dialog.open);
    while(status()||played()<.08)yield;
    key('Space');
    assert.equal($('introPlay').textContent,'Play');
    yield;
    assert.ok(!hud.capture());
  }
  async function* run(){
    while(!engine.fpFilmStart)yield;
    assert.ok(!endgame()&&$('watchEnding').hidden);
    assert.ok(!$('watchIntro').hidden);
    yield* pause('watchIntro');
    const voice=decodeIntroSpeech(engine.FS.readFile('/blackgate/static/introsnd.dat'));
    const times=introTimeline(introTiming(voice.duration));
    assert.ok(Math.abs(Number(seek.max)-times.duration)<.01);
    function* still(time,name){
      jump(time);
      assert.ok(!caption());
      yield;
      yield 'intro-'+name;
    }
    yield* still(3,'credit');
    yield* still(times.trees+2,'forest');
    yield* still(times.flight+2.05,'butterfly');
    yield* still(times.guardian-1,'perched');
    yield* still(times.guardian+1.98,'first');
    yield* still(times.guardian+3.81,'second');
    yield* still(times.guardian+4.85,'plasma');
    key('ArrowRight');
    assert.ok(Math.abs(played()-times.guardian-9.85)<.15);
    click($('introCC'));
    assert.ok(caption());
    yield;
    yield 'intro-voice';
    key('ArrowLeft');
    assert.ok(!caption());
    yield* still(times.hit+.09,'slap');
    yield* still(times.amiss+1,'desk');
    yield* still(times.pan+8,'pan');
    yield* still(times.down+1,'map');
    yield* still(times.orb+1,'orb');
    yield* still(times.gate+2,'stones');
    yield* still(times.part+2,'trees');
    yield* still(times.run-1,'gate');
    yield* still(times.run+.68,'rush');
    yield* still(times.guardian+4.85,'rewind');
    click(dialog.querySelector('canvas'));
    assert.equal($('introPlay').textContent,'Pause');
    while(played()<times.guardian+5.1)yield;
    key('Escape');
    assert.ok(!dialog.open&&!endgame());
    yield;
    yield* pause('watchIntro');
    jump(times.duration-.3);
    key('Space');
    while(dialog.open)yield;
    assert.ok(!endgame()&&!caption());
    yield;
    // Exercise the replay without recording a victory or changing a save.
    $('watchEnding').hidden=false;
    while(!$('watchEnding').nativeRect)yield;
    yield* pause('watchEnding');
    assert.ok(Number(seek.max)>100);
    jump(18);
    assert.ok(caption());
    yield;
    yield 'ending-replay';
    click($('introClose'));
    assert.ok(!dialog.open&&!endgame());
    $('watchEnding').hidden=true;
    // The engine owns the audio and time in these callbacks. Sample each
    // speech cue, the shatter, story cards and the alternative sequence.
    for(const victory of [true,false]){
      assert.equal(engine.fpFilmStart(victory,true),true);
      assert.equal($('endingFilm')?.width,1920);
      yield;
      try {
        const cues=victory?[
          [3,0,'hall'],[9.1,0,'press'],[11,0,'withdrawn'],[14,0,'reach'],
          [18,1,'voice'],[22.6,2,'shards'],[37,3,'echo'],[70,3,'story']
        ]:
          [[4,0,'departure'],[19,0,'departure-final']];
        for(const [time,stage,name] of cues){
          assert.equal(engine.fpFilmTick(time),stage);
          yield 'ending-'+name;
        }
        assert.equal(engine.fpFilmTick(victory?112:25),4);
      } finally {engine.fpFilmClose();}
      assert.ok(!$('endingFilm'));
      yield;
    }
    assert.ok(!endgame());
    yield 'movie-return';
    await inspect(sandbox);
    return 'done';
  }
  const steps=run(),began=performance.now();
  return {async step(){
    assert.doesNotMatch(status(),/Could not/);
    assert.ok(performance.now()-began<150000,'Cinematic test timed out: '+status());
    return (await steps.next()).value;
  }};
}
