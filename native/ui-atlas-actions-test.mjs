// Verify the entire native atlas legend through the real HUD and controller,
// including route controls that only appear once a path has been calculated.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {createHud} from './hud.mjs';
import {createAtlas} from '../dist/first-person/atlas.js';
import {createCaveMap} from '../dist/first-person/atlas-caves.js';

const here={x:1076,y:2214,z:0,dungeon:0,map:0,sextant:1};
const entrance={x:here.x+7,y:here.y,dungeon:true,name:'Cave mouth'};
const cave=createCaveMap();
const underground={...here,dungeon:1,radius:16,objects:[
  {shape:959,x:entrance.x,y:here.y+2,z:5,w:1,d:4,h:1},
  {shape:931,x:here.x+3,y:here.y+9,z:5,w:4,d:1,h:1},
  {shape:776,x:here.x-5,y:here.y,z:0,w:1,d:1,h:1},
  {shape:931,x:here.x+3,y:here.y+15,z:5,w:4,d:1,h:1}
]};
const carpet={location:{x:here.x-9,y:here.y,name:'Flying carpet'},select(yes){
  this.detour=yes?this.location:null;
}};
const $=id=>document.getElementById(id);
let profile,hud,map,routes=0;
before(async()=>{
  profile=mkdtempSync(join(tmpdir(),'dx12-routing-'));
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir:profile,width:1280,height:720});
  await w.titleArt;
  $('title').hidden=true;
  hud=createHud();
  const fs={readFile:()=>new Uint8Array(2*192*192)};
  const walker={arrived:()=>false,plan:async(a,b)=>[a,b]};
  map=createAtlas(fs,[],null,walker,()=>routes++,null,cave,carpet,null,async(a,b)=>({path:[a,b]}));
  map.survey({...here,radius:10,objects:[
    {x:here.x,y:here.y,w:2,d:2,shape:189,z:4,h:1,solid:true}
  ]});
});
after(()=>{
  window.happyDOM.close();
  rmSync(profile,{recursive:true,force:true});
});
async function paint(){
  await new Promise(resolve=>setImmediate(resolve));
  window.invalidateOverlay();
  hud.draw();
}
function bounds(el){
  const r=el.nativeRect;
  assert.ok(!el.closest('[hidden]')&&r?.width>0&&r.height>0&&
    r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,el.outerHTML.slice(0,100));
  return r;
}
async function click(el){
  const r=bounds(el),x=r.left+r.width/2,y=r.top+r.height/2;
  for(const type of ['mousedown','mouseup'])hud.event({type,x,y,button:0,buttons:Number(type==='mousedown')});
  await paint();
}
async function legend(){
  for(const [width,height] of [[1920,1080],[1024,600],[640,480],[390,844]]){
    hud.event({type:'resize',width,height});
    await paint();
    const occupied=[];
    for(const el of $('atlas').querySelectorAll('section button,section select')){
      if(el.disabled||el.closest('[hidden]'))continue;
      const a=bounds(el);
      assert.ok(!occupied.some(b=>a.top+1<b.bottom&&a.bottom-1>b.top&&a.left+1<b.right&&a.right-1>b.left),
        'Overlapping atlas action '+el.outerHTML.slice(0,100));
      occupied.push(a);
    }
  }
}
test('panning the local atlas moves the sextant route without leaving copies',async t=>{
  hud.event({type:'resize',width:1920,height:1080});
  map.pin({x:here.x+24,y:here.y});
  map.open(here,0,true);
  t.after(()=>{$('atlas').close();map.pin(null);});
  await paint();
  const r=bounds($('chart')),trail=$('roadMap');
  const drag=(type,y)=>hud.event({type,x:r.left+r.width/4,y:r.top+r.height*y,button:0,buttons:Number(type!=='mouseup')});
  // The local view spans 96 tiles. Sample halfway to the pin 24 tiles east.
  const ink=y=>trail.getContext('2d').getImageData(trail.width*.625,trail.height*y,1,1).data[3]>0;
  const rows=[.5,.625,.75];
  assert.deepEqual(rows.map(ink),[true,false,false]);
  drag('mousedown',.25);
  drag('mousemove',.375);
  await paint();
  assert.deepEqual(rows.map(ink),[false,true,false]);
  drag('mousemove',.5);
  drag('mouseup',.5);
  await paint();
  assert.deepEqual(rows.map(ink),[false,false,true]);
  hud.event({type:'resize',width:3840,height:2160});
  await paint();
  const chart=bounds($('chart'));
  assert.equal(chart.width,r.width);
  assert.equal(trail.width,chart.width*2);
  assert.ok(ink(.75));
  hud.event({type:'wheel',x:chart.left+chart.width/2,y:chart.top+chart.height/2,deltaY:120});
  await paint();
  assert.ok(!ink(.75)&&ink(.5+.25/1.35));
  hud.event({type:'resize',width:1280,height:720});
});
test('local floor selection, carpet detour, original route and walking handoff',async()=>{
  map.open(here,0,true);
  await paint();
  await click($('chart'));
  assert.equal(map.manual.z,0);
  await legend();
  await click($('waypointFloor'));
  await click($('waypointFloor').options[1]);
  assert.equal(map.manual.z,5);
  await click($('findCarpet'));
  assert.equal(carpet.detour,carpet.location);
  assert.equal($('clearPin').textContent,'Resume route');
  await click($('clearPin'));
  assert.equal(carpet.detour,null);
  assert.equal(map.manual.z,5);
  const n=routes;
  await click($('followRoute'));
  assert.equal($('atlas').open,false);
  assert.equal(routes,n+1);
});
test('the cave map labels each discovered exit once and keeps the nearest one in reach',async t=>{
  t.after(()=>{$('atlas').close();cave.load(null);});
  hud.event({type:'resize',width:1280,height:720});
  map.survey(underground);
  cave.load(cave.save());
  const labels=()=>[...$('chart').querySelectorAll('.exit span')];
  map.open(underground,0,true);
  await paint();
  // The gate and the third arch outside sight range get no label.
  assert.deepEqual(labels().map(el=>el.textContent),['Exit','Exit']);
  assert.equal(cave.waypoint,undefined);
  const south=labels().find(el=>bounds(el).top>bounds($('you')).bottom);
  await click(south);
  assert.equal(cave.waypoint.name,'Cave mouth');
  assert.equal(cave.waypoint.y,here.y+9);
  assert.equal(labels().length,2);
  await click($('clearPin'));
  await click(labels().find(el=>bounds(el).left>bounds($('you')).right));
  assert.deepEqual(cave.waypoint,entrance);
  assert.ok($('caveExit').hidden);
  $('atlas').close();

  const deep={...underground,x:here.x-36};
  for(let x=here.x-1;x>=deep.x;x--)cave.survey({...underground,x});
  cave.mark(deep.x+1,deep.y);
  const pin=cave.waypoint;
  map.open(deep,0,true);
  await paint();
  assert.equal(cave.waypoint,pin);
  assert.equal(labels().length,1);
  const edge=labels()[0].parentElement;
  assert.ok(bounds(edge).left>bounds($('you')).right);
  await click(edge);
  assert.deepEqual(cave.waypoint,cave.entrance(deep));
  assert.ok(!$('pin').classList.contains('offscreen'));
  assert.ok(!$('followRoute').hidden);
  await click($('localMap'));
  assert.ok(labels().every(el=>el.closest('[hidden]')));
});
test('cave exit, flight and sailing use visible controls and distinct paths',async()=>{
  map.survey(underground);
  for(const [state,button,label] of [
    [{dungeon:1},'caveExit','Route through explored passages'],
    [{ship:{carpet:true}},'chart','Flight path'],
    [{ship:{}},'chart','Sailing route']
  ]){
    map.open({...here,...state},0,!!state.dungeon);
    await paint();
    await click($(button));
    assert.equal($('roadMap').getAttribute('aria-label'),label);
    if(state.dungeon)assert.deepEqual(cave.waypoint,entrance);
    await legend();
    const n=routes;
    await click($('followRoute'));
    assert.equal(routes,n+1);
  }
});
test('without a sextant the atlas still has a working Return button',async()=>{
  map.open({...here,sextant:0},0);
  await paint();
  assert.ok($('you').hidden&&$('followRoute').hidden&&$('locate').disabled);
  assert.match($('roadInfo').textContent,/sextant/);
  await legend();
  await click($('atlas').querySelector('form button'));
  assert.equal($('atlas').open,false);
});
