// Drive the original compass controllers through the native input bridge.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {createCanvas} from '@napi-rs/canvas';
import {setupDom} from './dom.mjs';
import {inputBridge} from './ui-input.mjs';
import {caveSize,navigationSnapshot,paintNavigation} from './ui-navigation.mjs';
import {createCaveDial} from '../dist/first-person/cave-dial.js';
import {createCaveMap} from '../dist/first-person/atlas-caves.js';
import {createOrbCompass} from '../dist/first-person/orb-compass.js';
import {orbPrompt,orbStops} from '../dist/first-person/orb.js';

const get=id=>document.getElementById(id);
const chart={revision:1,tile:x=>Math.abs(x-500)<4?1:Math.abs(x-500)<6?2:0};
const pose={x:500,y:500,dungeon:1,map:0};
let saveDir,input,hits,orb,dial,picked,wheel;
before(async()=>{
  saveDir=mkdtempSync(join(tmpdir(),'dx12-nav-'));
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir,width:1280,height:720});
  await w.titleArt;
  input=inputBridge((x,y)=>hits.findLast(el=>{
    const r=el.nativeRect;
    return x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom;
  }),()=>{},()=>{});
  orb=createOrbCompass(get('orbCompass'),i=>picked=i,event=>{wheel=event.deltaY;event.preventDefault();});
  dial=createCaveDial(get('caveDial'),chart);
});
after(()=>{
  window.happyDOM.close();
  rmSync(saveDir,{recursive:true,force:true});
});

function paint(W=1280,H=720){
  const g=createCanvas(W,H).getContext('2d');
  hits=[];
  paintNavigation({g,W,H,input,hit(el,x,y,w,h){
    assert.ok(w>0&&h>0&&x>=0&&y>=0&&x+w<=W+1&&y+h<=H+1,'Control outside viewport '+el.textContent);
    el.nativeRect=new DOMRect(x,y,w,h);
    hits.push(el);
  }});
  return g;
}
function center(el){
  const {x,y,width,height}=el.nativeRect;
  return {x:x+width/2,y:y+height/2};
}
const pixel=(g,x,y)=>Array.from(g.getImageData(Math.floor(x),Math.floor(y),1,1).data);
function aim(index,route,heard=true,hp=8){
  const stops=orbStops(heard),target=get('target');
  target.replaceChildren();
  orb(true,heard,stops[index],stops[route]);
  orbPrompt(target,stops[index],hp,stops[route]);
}

test('Cave dial rotates independently from explored terrain and follows the original waypoint',()=>{
  const canvas=get('caveDial').querySelector('canvas');
  const pin=get('caveDial').querySelector('.cave-pin');
  assert.equal(caveSize(1280,720),149);
  assert.equal(caveSize(640,480),108);
  assert.equal(caveSize(2560,1440),198);
  chart.waypoint={x:520,y:500};
  dial(pose,0,true);
  const original=navigationSnapshot(),background=canvas.nativeImage.toBuffer('image/png');
  const x=1280*.97-75.5,y=720*.04+75.5;
  const first=paint();
  assert.ok(pin.classList.contains('distant'));
  assert.equal(pixel(first,x-70,y-70)[3],0,'canvas clipped to circle');
  assert.ok(pixel(first,x,y)[3]>200);
  const far=pixel(first,x+.43*149,y);
  assert.ok(far[0]>far[1]&&far[0]<150,'brown distant pin');
  dial(pose,Math.PI,true);
  const next=paint();
  assert.notEqual(navigationSnapshot(),original);
  assert.deepEqual(canvas.nativeImage.toBuffer('image/png'),background);
  assert.notDeepEqual(pixel(next,x,y-6),pixel(first,x,y-6));
  chart.waypoint={x:508,y:500};
  dial(pose,Math.PI,true);
  const near=pixel(paint(),x+149*8/37,y);
  assert.ok(!pin.classList.contains('distant'));
  assert.ok(near[0]>230&&near[1]>170,'gold nearby pin');
  dial({...pose,vision:true},0,true);
  assert.equal(get('caveDial').hidden,true);
  assert.equal(pixel(paint(),x,y)[3],0);
});

test('the dial shows a discovered arch even before its facing is known',()=>{
  const map=createCaveMap(),element=get('caveDial'),canvas=element.querySelector('canvas');
  const update=createCaveDial(element,map);
  const scene={...pose,z:0,radius:16,objects:[{shape:959,x:512,y:502,z:5,w:1,d:4,h:1}]};
  map.survey(scene);
  update(scene,0,true);
  // At the sight limit only the middle tile of the east arch is known.
  const g=canvas.getContext('2d'),unit=canvas.width/37;
  const [r,green,b]=pixel(g,canvas.width/2+12*unit,canvas.height/2);
  assert.ok(green>r&&green>b,'green doorway without a directional arrow');
  const closer={...scene,x:501};
  map.walk(closer);
  update(closer,0,true);
  const arrow=pixel(g,canvas.width/2+11*unit,canvas.height/2+unit/2);
  assert.ok(arrow[0]>200&&arrow[1]>200,'light arrow after the rest of the opening comes into view');
  update(closer,0,false);
});

test('Orb rose, route, aim and reticle update even when the destination list is unchanged',()=>{
  aim(0,1);
  const g=paint(),sig=navigationSnapshot();
  const {x,y}=center(get('orbCompass'));
  assert.equal(hits.length,9);
  assert.ok(pixel(g,x,y)[0]>175,'lit jewel');
  assert.ok(pixel(g,640,360)[3]>100,'reticle');
  assert.ok(pixel(g,640,528)[3]>100,'placement hint');
  const tip=1280*.31*.53*119/264;
  aim(2,1);
  const rotated=navigationSnapshot();
  assert.notEqual(rotated,sig);
  assert.notDeepEqual(pixel(g,x,y-tip),pixel(paint(),x,y-tip));
  aim(2,7);
  assert.notEqual(navigationSnapshot(),rotated);
  aim(undefined,7,false,2);
  assert.match(hits.at(-1).textContent,/Moonglow/);
  assert.match(get('target').textContent,/Rest first/);
  assert.notDeepEqual(pixel(g,x,y-tip),pixel(paint(),x,y-tip));
});

test('All eight directions are clickable and the wheel reaches the original panel on every layout',()=>{
  aim(7,6);
  for(const [width,height] of [[1920,1080],[1024,600],[900,630],[640,480]]){
    paint(width,height);
    assert.equal(hits.length,9);
    const [panel,...options]=hits;
    assert.ok(options.at(-1).textContent.includes('Shrine of Spirituality'));
    if(width>1000){
      assert.ok(center(options[0]).y<center(panel).y);
      assert.ok(center(options[2]).x>center(panel).x);
    }else{
      assert.equal(center(options[0]).y,center(options[3]).y);
      assert.equal(center(options[0]).x,center(options[4]).x);
    }
    for(const [index,el] of options.entries()){
      picked=undefined;
      input.event({type:'mousedown',...center(el),button:0});
      input.event({type:'mouseup',...center(el),button:0});
      assert.equal(picked,index);
    }
    for(const [el,deltaY] of [[panel,120],[options[2],-120]]){
      wheel=0;
      input.event({type:'wheel',...center(el),deltaY});
      assert.equal(wheel,deltaY);
    }
  }
  orb(false);
  paint();
  assert.equal(hits.length,0);
});

test('A straight walk refreshes the chart without an angle or marker change',()=>{
  const canvas=get('caveDial').querySelector('canvas');
  assert.equal(canvas.clientWidth,caveSize(innerWidth,innerHeight));
  chart.waypoint=null;
  dial(pose,0,true);
  const old=navigationSnapshot(),redraw=window.invalidateOverlay;
  let draws=0;
  try{
    window.invalidateOverlay=()=>draws++;
    dial(pose,0,true);
    assert.equal(draws,0);
    dial({...pose,x:501},0,true);
    assert.equal(navigationSnapshot(),old);
    assert.equal(draws,1);
  }finally{
    window.invalidateOverlay=redraw;
    dial(pose,0,false);
  }
});

test('Quest witness SVG respects the HUD clearance and vertical movement',()=>{
  const marker=get('questContact');
  marker.toggleAttribute('hidden',false);
  marker.style.left='50%';
  marker.style.top='max(calc(4vh + 118px), 5%)';
  const first=paint(),high=navigationSnapshot();
  assert.ok(pixel(first,640,127)[0]>200);
  assert.equal(pixel(first,640,17)[3],0);
  marker.style.top='max(calc(4vh + 118px), 50%)';
  assert.notEqual(navigationSnapshot(),high);
  assert.ok(pixel(paint(),640,340)[0]>200);
  marker.style.left='15%';
  marker.style.top='25%';
  assert.ok(pixel(paint(),192,160)[0]>200);
  get('hud').classList.add('wizard-eye');
  assert.equal(pixel(paint(),192,160)[3],0);
  get('hud').classList.remove('wizard-eye');
  marker.toggleAttribute('hidden',true);
  assert.equal(pixel(paint(),192,160)[3],0);
});
