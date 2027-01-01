// Exercise the live combat controller against in-memory canvas pixels. No
// world, game window, installation, controller input or saved game needed.
import assert from 'node:assert/strict';
import {before,after,beforeEach,test} from 'node:test';
import {createCanvas} from '@napi-rs/canvas';
import {mkdtempSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {createCombatHud} from '../dist/first-person/combat.js';
import {paintCombat,combatSnapshot} from './ui-combat.mjs';

const $=id=>document.getElementById(id);
const W=1280,H=720,cx=W/2,cy=H/2;
const profile=mkdtempSync(join(tmpdir(),'native-combat-'));
let original,update;
before(async()=>{
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir:profile,width:W,height:H});
  await w.titleArt;
  original=$('hud').innerHTML;
});
after(()=>{
  window.happyDOM.close();
  rmdirSync(profile);
});
beforeEach(()=>{
  const hud=$('hud');
  hud.innerHTML=original;
  hud.hidden=false;hud.className='';
  update=createCombatHud(hud);
});
const state={x:0,y:0,skipLift:2,hp:18,maxHp:18,combat:true,swing:0,blocks:0,parries:0,
  opponent:{id:2,name:'brigand',dx:0,dy:-2,hp:10,maxHp:20}};
function paint(){
  const g=createCanvas(W,H).getContext('2d');
  const labels=[];
  const fill=g.fillText.bind(g);
  g.fillText=(label,...args)=>{labels.push(label);fill(label,...args);};
  paintCombat({g,W,H});
  const pixel=(x,y)=>[...g.getImageData(x,y,1,1).data];
  return {labels,pixel};
}

test('Opponent heading follows yaw and health uses the true fraction, including scenery without HP',()=>{
  update(state,0,false);
  const before=combatSnapshot(),{labels,pixel}=paint();
  assert.deepEqual(labels,['10 / 20','Brigand']);
  assert.ok(pixel(cx-75,101)[0]>140);
  assert.ok(pixel(cx+75,101)[0]<50);
  assert.ok(pixel(cx-124,76)[0]>180);
  update(state,Math.PI/2,false);
  assert.notEqual(combatSnapshot(),before);
  assert.ok(paint().pixel(cx-124,76)[0]<120);
  update({...state,opponent:{...state.opponent,id:9,name:'door',maxHp:0}},0,false);
  assert.deepEqual(paint().labels,['Door']);
  assert.ok(paint().pixel(cx-75,101)[0]<50);
});

test('Charge, guard, counter opening, danger and directional parry warning use the live combat SVG',()=>{
  const attacker={hostile:true,hp:2,x:1,y:0,z:0,w:1,d:1,incomingMs:0};
  update({...state,guard:true,parryWindow:100,counterMs:140,objects:[attacker]},0,false,1,{hostile:true});
  const {labels,pixel}=paint();
  assert.ok(labels.includes('RELEASE GUARD'));
  assert.ok(pixel(cx,cy-23)[0]>230);
  assert.ok(pixel(cx+39,cy)[1]>180);
  assert.ok(pixel(cx+18,cy+9)[2]>150);
  assert.ok(pixel(cx,cy)[0]>200);
  update(state,0,false,.5);
  const partial=paint();
  assert.ok(partial.pixel(cx+23,cy)[0]>220);
  assert.equal(partial.pixel(cx-23,cy)[3],0);
  assert.equal(partial.pixel(cx+39,cy)[3],0);
  assert.ok(!partial.labels.includes('RELEASE GUARD'));
});

test('danger and charge track the moving reticle while the opponent stays under the compass',()=>{
  update(state,0,false,1,{hostile:true});
  const aim=$('reticle').style;
  aim.left='62.5%';aim.top='25%';
  const {pixel}=paint();
  assert.ok(pixel(800,180)[0]>200);
  assert.ok(pixel(800,180-23)[0]>230);
  assert.equal(pixel(cx,cy)[3],0);
  assert.ok(pixel(cx-75,101)[0]>140);
});

test('Impairment hides the drawn weapon and reports recovery, while bolt and fire warnings retain their direction',()=>{
  const avatar={id:0,hp:18,paralyzed:true,recoveryMs:621};
  update({...state,companions:[avatar],deathBolt:0},0,false,1);
  const {labels,pixel}=paint();
  assert.ok(labels.includes('PARALYZED'));
  assert.ok(labels.includes('0.7 s'));
  assert.ok(labels.includes('Death bolt · Ahead · T Guard'));
  assert.equal(pixel(cx,cy-23)[3],0);
  assert.ok(pixel(1230,221)[2]>20);
  update({...state,companions:[{...avatar,paralyzed:false}],incomingFire:2},0,false);
  assert.ok(paint().labels.includes('You can act again'));
  assert.ok(paint().labels.includes('Incoming fire · Right'));
});

test('Repeated hits cancel old HTML and SVG pulses without unhandled rejections, then fade completely',async()=>{
  update(state,0,false);
  const hit={...state,strike:1,swing:1,hp:16,opponent:{...state.opponent,hp:7}};
  update(hit,0,false);
  update({...hit,swing:2,hp:13,opponent:{...state.opponent,hp:5}},0,false);
  const hp=$('vitals').querySelector('.hp');
  hp.style.setProperty('--fraction','72%');
  const before=combatSnapshot(),{labels,pixel}=paint();
  assert.ok(labels.includes('−2')&&labels.includes('−3'));
  assert.ok(pixel(1,1)[3]>130);
  assert.ok(pixel(204,667)[0]>200);
  assert.ok(pixel(cx+14,cy+14)[0]>200);
  for(const el of $('hud').querySelectorAll('*'))for(const anim of el.getAnimations())anim.finish();
  await new Promise(resolve=>setImmediate(resolve));
  assert.notEqual(combatSnapshot(),before);
  const faded=paint();
  assert.deepEqual(faded.labels,['5 / 20','Brigand']);
  assert.equal(faded.pixel(1,1)[3],0);
  assert.equal(faded.pixel(cx+14,cy+14)[3],0);
  update(state,0,true);
  assert.deepEqual(paint().labels,[]);
});
