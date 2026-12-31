// Original Exult panels, number entry and signs with a synthetic SDL canvas.
// No game window, audio device, installation or save profile is opened.
import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import {mkdtempSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {modal,inputBridge} from './ui-input.mjs';
import {paintPanels,paintReadingSign} from './ui-panels.mjs';
import {createPanels,numberPrompt} from '../dist/first-person/panels.js';
import {inscription,inscriptionReader,prepareSigns} from '../dist/first-person/signs.js';

const $=id=>document.getElementById(id);
const dist=resolve(import.meta.dirname,'../dist');
const W=1280,H=760;
const art={};
let profile;
before(async()=>{
  profile=mkdtempSync(join(tmpdir(),'native-panels-'));
  const w=setupDom({dist,saveDir:profile,width:W,height:H});
  await w.titleArt;
  for(const [material,asset] of Object.entries({oak:'medieval_wood_diff_2k.jpg',stone:'rough_plaster_03_diff_1k.jpg',brass:'rusty_metal_diff_1k.jpg'})){
    art[material]=await loadImage(join(dist,'first-person','materials',asset));
  }
});
after(()=>{
  window.happyDOM.close();
  rmdirSync(profile);
});
function fixture(){
  const hits=[];
  const input=inputBridge(target,()=>{},()=>{});
  function hit(el,x,y,width,height,top=0,bottom=H,left=0,right=W){
    el.nativeRect=new DOMRect(x,y,width,height);
    hits.unshift({el,top,bottom,left,right});
  }
  function target(x,y){
    for(const {el,top,bottom,left,right} of hits){
      const r=el.nativeRect;
      if(x>=Math.max(left,r.left)&&x<=Math.min(right,r.right)&&y>=Math.max(top,r.top)&&y<=Math.min(bottom,r.bottom))return el;
    }
  }
  function click(el){
    const {left,top,width,height}=el.nativeRect;
    const x=left+width/2,y=top+height/2;
    assert.ok(x>0&&x<W&&y>0&&y<H);
    assert.equal(target(x,y),el);
    for(const type of ['mousedown','mouseup'])input.event({x,y,type});
  }
  function paint(){
    const canvas=createCanvas(W,H),g=canvas.getContext('2d');
    hits.length=0;
    paintPanels({g,W,H,input,hit,dialog:modal(),art});
    return (x,y)=>g.getImageData(x,y,1,1).data;
  }
  return {target,click,paint,input};
}

test('A reading wait crops SDL hit testing to the visible artwork and preserves both controls',()=>{
  const {click,paint,target}=fixture(),keys=[];
  const controls=createPanels(code=>keys.push(code));
  const canvas=$('canvas'),layer=$('native');
  canvas.width=320;canvas.height=200;
  const g=canvas.getContext('2d');
  g.fillStyle='#e03010';g.fillRect(0,0,320,200);
  g.fillStyle='#28bc2b';g.fillRect(80,50,160,100);
  let continued=0;
  window.Module={_u7_fp_continue(){continued++;}};
  layer.classList.add('open');
  controls.wait(true,80,50,160,100,false);
  controls.update({panelWidth:320,panelHeight:200},true);
  const pixel=paint();
  const cx=W/2,cy=H/2-35;
  assert.equal(target(cx,cy),canvas);
  assert.equal(target(cx-321,cy),undefined);
  assert.equal(target(cx,cy-201),undefined);
  assert.equal(pixel(cx,cy)[1],188);
  assert.ok(pixel(cx-345,cy)[0]<48);
  const [next,close]=layer.querySelectorAll('.panelActions button');
  assert.equal(next.nativeRect.bottom,cy+200+70);
  click(next);
  assert.equal(continued,1);
  click(close);
  assert.deepEqual(keys,[27]);
  controls.wait(true,0,0,0,0,false);
  controls.update({},true);
  paint();
  assert.equal(target(cx,cy),undefined);
  click(next);
  assert.equal(continued,2);
  controls.update({},false);
  paint();
  assert.equal(target(cx,cy),canvas);
  assert.equal(canvas.nativeRect.width,Math.min(W*.96,H*1.38,1280));
  layer.classList.remove('open');
});

test('Inscriptions retain their line breaks, material, clickable face and Continue control',()=>{
  const {paint,click}=fixture();
  let count=0;
  const reader=inscriptionReader(()=>{count++;reader.dismiss();});
  const samples=new Set();
  for(const material of ['oak','stone','brass']){
    reader.show({material,lines:['The old road','','East to the harbour']});
    const pixel=paint();
    const face=modal().querySelector('article'),button=modal().querySelector('button');
    assert.equal(face.nativeRect.width,576);
    assert.equal(button.nativeRect.top,face.nativeRect.bottom+24);
    samples.add(pixel(450,300).join());
    click(material==='oak'?face:button);
    assert.ok(!reader.open);
  }
  assert.equal(samples.size,3);
  assert.equal(count,3);
});

test('Royal Museum harpsichord plaques share the wall and have separate reading targets',()=>{
  const wall={shape:348,x:912,y:1326,z:0,w:1,d:4,h:5,solid:true};
  const instrument={shape:820,frame:1,quality:25,x:912,y:1324,z:2,w:1,d:1};
  const title={...instrument,quality:26,x:913,y:1325};
  const fossil={...instrument,quality:23,y:1314};
  const words=new Map([['820:25','Harpsichord'],['820:26','Ania of Spring']]);
  prepareSigns([wall,title,instrument,fossil],words);
  const upper=instrument.sign,lower=title.sign;
  assert.equal(upper.text,'Harpsichord');
  assert.equal(lower.text,'Ania of Spring');
  assert.ok(upper.cy-upper.height/2>lower.cy+lower.height/2,'clear gap between targets');
  assert.ok(lower.cy-lower.height/2>.581&&upper.cy+upper.height/2<2.072,'clear of the wall trim');
  for(const sign of [upper,lower]){
    assert.ok(sign.plaque&&sign.vertical&&!sign.back);
    assert.equal(sign.cx,wall.x+.5);
    assert.equal(sign.cz,wall.y-(wall.d-1)/2);
    assert.ok(sign.width<wall.d);
  }
  assert.equal(fossil.sign.cz,fossil.y,'the next exhibit keeps its own position');
});

test('Royal Museum rune plaques face the aisle from the stone bays beside the windows',()=>{
  const west={shape:820,frame:3,quality:44,x:885,y:1334,z:0,w:1,d:1};
  const east={...west,x:905};
  const other={...west,quality:37,x:920,y:1318};
  const text='The Runes of the Virtues';
  prepareSigns([west,east,other],new Map([['820:44',text]]));
  for(const [o,wall,face] of [[west,880,1],[east,911,-1]]){
    const sign=o.sign;
    assert.equal(sign.text,text);
    assert.ok(sign.plaque&&sign.vertical&&!sign.back);
    assert.equal(sign.face,face);
    assert.equal(sign.cx,wall+face*.5);
    assert.ok(sign.cz-sign.width/2>1329.5&&sign.cz+sign.width/2<1333.5,'inside the stone bay');
    assert.ok(sign.cy-sign.height/2>1.5&&sign.cy+sign.height/2<2.072,'above the runes and below the trim');
    assert.ok(Math.hypot(sign.cx+face*.131-o.x,sign.cz-o.y)<6,'readable at the railing opening');
  }
  assert.equal(other.sign.cx,other.x);
  assert.ok(!other.sign.vertical&&other.sign.back);
});

test('Skara Brae shows initials on the pedestal and the full dedication when read',()=>{
  const plaque={shape:820,frame:2,quality:53,x:279,y:1670,z:2,w:1,d:1};
  const nearby={...plaque,quality:52,x:294,z:3};
  const words=new Map([['820:53','J R R T a Wise Guide a Dear Friend'],['820:52','Other Memorial']]);
  prepareSigns([plaque,nearby],words);
  const {text,plaque:scripted,back,cx,cy,cz,height,pickDepth}=plaque.sign;
  assert.equal(text,'J R R T');
  assert.ok(scripted&&!back);
  assert.equal(cx,278.5);
  assert.ok(cy-height/2>.276&&cy+height/2<.689,'fits between the stone ledges');
  assert.ok(cz<1669.5&&cz+pickDepth/2>1669.5,'reachable ahead of the pedestal');
  assert.equal(nearby.sign.text,'Other Memorial');
  assert.deepEqual(inscription(51,'|j|r|r|t|\na|wise\nguide\na|dear\nfriend'),
    {material:'brass',lines:['J R R T','A Wise Guide','A Dear Friend']});
});

test('Number prompt changes quantity, validates bounds and keeps the trade summary visible',()=>{
  const {paint,click}=fixture();
  const events=[];
  const prompt=numberPrompt(code=>events.push(code),{id:'testingTrade',unit:'coins',confirm:'Buy'});
  prompt.show('How many wouldst thou like?',1,7,2,3,v=>'Total '+(v*2)+' coins');
  const [less,more,cancel,submit]=modal().querySelectorAll('button');
  paint();
  click(more);paint();
  assert.equal(modal().querySelector('output').textContent,'Total 10 coins');
  click(less);click(less);click(less);paint();
  assert.equal(modal().querySelector('input').value,'1');
  assert.ok(cancel.nativeRect.right<submit.nativeRect.left);
  click(submit);
  assert.deepEqual(events,[13]);
  assert.equal(prompt.finish(),1);
});

test('World sign displays each direction and shortcut inside a compact floating panel',()=>{
  const target=$('target'),canvas=createCanvas(W,H),g=canvas.getContext('2d');
  target.innerHTML='<div>Road sign</div><p><span>East</span>Market</p><p><span>West</span>Castle</p><kbd>E</kbd> Close';
  paintReadingSign({g,W,H,target});
  assert.ok(g.getImageData(W/2,530,1,1).data[3]>175);
  assert.equal(g.getImageData(0,530,1,1).data[3],0);
});

test('a selected trade quantity is replaced, validated, stepped and confirmed by keyboard',()=>{
  const {paint,input}=fixture(),events=[];
  const prompt=numberPrompt(code=>events.push(code),{id:'quantity'});
  const key=(key,code=key)=>input.event({type:'keydown',code,key});
  prompt.show('How many?',1,15,2,3);
  const field=modal().querySelector('input');
  paint();
  key('1','Digit1');key('2','Digit2');
  assert.equal(field.value,'12');
  key('Enter');
  assert.deepEqual(events,[]);
  key('Backspace');key('3','Digit3');
  key('ArrowUp');
  assert.equal(field.value,'15');
  key('ArrowDown');
  assert.equal(field.value,'13');
  key('Enter');
  assert.deepEqual(events,[13]);
  assert.equal(prompt.finish(),13);
});
