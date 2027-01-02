import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {createHud} from './hud.mjs';
import {createOverheardCaptions} from '../dist/first-person/overheard-captions.js';
import {speechLifetime} from '../dist/first-person/nearby-speech.js';

async function setup(t){
  const saveDir=mkdtempSync(join(tmpdir(),'overheard-'));
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir,width:1280,height:720});
  t.after(async()=>{await w.happyDOM.close();rmSync(saveDir,{recursive:true,force:true});});
  await w.titleArt;
  const el=id=>document.getElementById(id);
  el('title').hidden=true;
  el('hud').hidden=false;
  const hud=createHud();
  const npc={id:113,npc:11,actor:1,x:103,y:101,z:0,name:'Petre'};
  const player={id:913,guest:1,actor:1,x:105,y:101,z:0,name:'Rowan'};
  const state={map:0,x:105,y:104,z:0,objects:[npc,player]};
  const points=new Map([[npc,{x:28,y:52}],[player,{x:69,y:50}]]);
  const view={actorPosition(actor){return points.get(actor);}};
  const captions=createOverheardCaptions({document,view});
  const question={...npc,map:0,age:0,slot:1,serial:1,text:'Art thou really the Avatar?'};
  const answer={...player,map:0,age:0,slot:1,serial:2,text:'Yes.',reply:true};
  const current=()=>el('overheardCaptions').firstElementChild;
  return {hud,el,npc,player,state,points,view,captions,question,answer,current};
}

test('a bystander sees the NPC, then the responding Avatar, with no dialogue controls',async t=>{
  const {el,hud,npc,points,state,captions,question,answer,current}=await setup(t);
  const draw=()=>{const s=hud.draw();assert.ok(s);return s.getContext('2d');};
  draw();
  captions.update(state,[question],0);
  const tag=current();
  assert.equal(tag.textContent,question.text);
  assert.equal(tag.dataset.actor,String(question.id));
  const left=parseInt(tag.style.left),top=parseInt(tag.style.top);
  assert.ok(draw().getImageData(left+7,top+9,1,1).data[3]>180);
  points.get(npc).x+=10;
  captions.update(state,[question],.1);
  assert.equal(current(),tag);
  assert.equal(parseInt(tag.style.left),left+128);
  assert.equal(draw().getImageData(left+7,top+9,1,1).data[3],0);
  captions.update(state,[question,answer],.2);
  assert.equal(current().dataset.actor,String(answer.id));
  assert.equal(current().textContent,answer.text);
  assert.ok(parseInt(current().style.left)>640);
  assert.equal(el('overheardCaptions').childElementCount,1);
  assert.ok(el('speech').hidden&&!hud.reachable(current()));
  draw();
  captions.clear();
  assert.equal(current(),null);
  draw();
  captions.dispose();
  assert.equal(el('overheardCaptions'),null);
});

test('range, map, floor, visibility, expiry and local dialogue gate each frame',async t=>{
  const {el,npc,state,points,view,captions,question,current}=await setup(t);
  const show=(changes={})=>{
    captions.update(state,[{...question,...changes}],1);
    return !!current();
  };
  assert.ok(show());
  assert.ok(!show({x:114}));
  assert.ok(!show({map:1}));
  assert.ok(!show({z:5}));
  assert.ok(!show({serial:2,age:speechLifetime(question)}));
  assert.ok(!show({text:'',line:'Petre shakes his head.'}));
  assert.ok(!show({id:999}));
  npc.x=114;
  assert.ok(!show());
  npc.x=103;
  view.waitingForCast=true;
  assert.ok(!show());
  view.waitingForCast=false;
  el('hud').classList.add('cinematic');
  assert.ok(!show());
  el('hud').classList.remove('cinematic');
  assert.ok(show());
  points.delete(npc);
  assert.ok(!show());
  state.objects=[];
  assert.ok(!show());
});

test('a stalled remote sample cannot revive an expired line',async t=>{
  const {state,captions,answer,current}=await setup(t);
  captions.update(state,[answer],0);
  assert.ok(current());
  for(const now of [1.7,1.8,3.4]){
    captions.update(state,[answer],now);
    assert.equal(current(),null);
  }
});

test('a nearby player name stays clear of both the question and the reply',async t=>{
  const {el,state,captions,question,answer,current}=await setup(t);
  const tag=document.createElement('span');
  tag.textContent='Rowan';
  tag.style.left='17%';tag.style.top='50%';
  el('multiplayerNames').append(tag);
  captions.update(state,[question],0);
  assert.ok(parseInt(current().style.left)>1280*.17+26);
  tag.style.left='69%';
  captions.update(state,[answer],.2);
  const {top,height}=current().style;
  assert.ok(parseInt(top)+parseInt(height)<=360-22);
});

test('long speech wraps and stays within the viewport as window size changes',async t=>{
  const {hud,npc,points,state,captions,question,current}=await setup(t);
  const long={...question,text:'A long sentence. '.repeat(15)+'Farewell!'};
  for(const [width,height] of [[320,480],[640,360],[1280,720],[3840,2160]]){
    hud.event({type:'resize',width,height});
    for(const x of [3,97]){
      captions.clear();
      points.get(npc).x=x;
      captions.update(state,[long],0);
      const {left,top,width:w,height:h}=current().style;
      assert.ok(parseInt(left)>0&&parseInt(left)+parseInt(w)<=width);
      assert.ok(parseInt(top)>0&&parseInt(top)+parseInt(h)<=height*.53);
      assert.ok(current().textContent.startsWith('A long'));
      captions.update(state,[{...long,age:speechLifetime(long)-1}],0);
      assert.ok(current().textContent.endsWith('Farewell!'));
      assert.ok(hud.draw());
    }
  }
});
