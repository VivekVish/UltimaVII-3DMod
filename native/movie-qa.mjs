// Run through main.mjs --test-movies only. Use the same isolated profile,
// silent audio sink, physical GPU and Win32 input path as the gameplay test.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {createCanvas,loadImage} from '@napi-rs/canvas';

async function inspect(directory) {
  const canvas=createCanvas(320,180),ctx=canvas.getContext('2d');
  // Ignore replay controls and captions when checking for actual 3D content.
  async function sample(name){
    ctx.drawImage(await loadImage(join(directory,name+'.png')),0,0,320,180);
    const p=ctx.getImageData(48,12,224,115).data;
    let red=0,light=0,energy=0;
    for(let i=0;i<p.length;i+=4){
      const r=p[i],g=p[i+1],b=p[i+2];
      if(r>60&&r>2*g&&r>1.6*b)red++;
      if(r>122&&g>97&&b>58)light++;
      energy+=r+g+b;
    }
    assert.ok(energy>p.length*1.5,'Blank cinematic frame: '+name);
    return {red,light,energy};
  }
  const sky=await sample('intro-plasma'),face=await sample('intro-voice');
  assert.ok(face.red>sky.red+300,'Missing animated portrait');
  assert.ok((await sample('ending-replay')).red>60,'Missing figure in the gate');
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
    jump(4.85);
    yield;
    yield 'intro-plasma';
    key('ArrowRight');
    assert.ok(Math.abs(played()-9.9)<.15);
    click($('introCC'));
    assert.ok(caption());
    yield;
    yield 'intro-voice';
    key('ArrowLeft');
    assert.ok(!caption());
    click(dialog.querySelector('canvas'));
    assert.equal($('introPlay').textContent,'Pause');
    while(played()<5.1)yield;
    key('Escape');
    assert.ok(!dialog.open&&!endgame());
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
        const cues=victory?[[3,0,'hall'],[18,1,'voice'],[22.6,2,'shards'],[37,3,'echo'],[70,3,'story']]:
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
