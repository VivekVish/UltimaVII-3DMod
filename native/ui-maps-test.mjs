// Exercise the original atlas logic with synthetic terrain and the Win32
// pointer bridge. No game installation, graphics device or real save needed.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createCanvas} from '@napi-rs/canvas';
import {setupDom} from './dom.mjs';
import {inputBridge,modal} from './ui-input.mjs';
import {paintMaps} from './ui-maps.mjs';
import {createAtlas} from '../dist/first-person/atlas.js';
import {createClothMap} from '../dist/first-person/cloth-map.js';
import {playerColors} from '../dist/first-person/player-pins.js';
import {vehicleMarkers} from '../dist/first-person/vehicle-markers.js';

const avatar={x:1076,y:2214,z:0,dungeon:0,map:0,sextant:1};
const ship={x:avatar.x,y:avatar.y,name:'Golden Ankh',kind:'ship',quality:44};
const crew=['Hazel','River','Briar','Juniper'].map((name,slot)=>({slot,name}));
const vessels=[
  {...ship,id:11,map:0,pilot:1,crew:[crew[2],crew[1]]},
  {id:12,map:0,x:626,y:1054,kind:'carpet',pilot:0,crew:[crew[0]]},
  {id:13,map:0,x:1630,y:1924,kind:'cart',pilot:3,crew:[crew[3]]}
];
const parked=vessels.map(v=>({...v,pilot:-1,crew:[],parked:true}));
const others=crew.filter(p=>p.slot!==2).map(p=>({...avatar,...p,vehicle:vessels.find(v=>v.crew.includes(p)).id}));
const find=selector=>document.querySelector(selector);
const town=name=>[...modal().querySelectorAll('.east,.west')].find(el=>el.textContent.trim()===name);
let profile,map,input,hits;
before(async()=>{
  profile=mkdtempSync(join(tmpdir(),'dx12-map-'));
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir:profile,width:1280,height:760});
  await w.titleArt;
  input=inputBridge((x,y)=>hits.findLast(el=>{
    const r=el.nativeRect;
    return x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom;
  }),()=>{},()=>{});
  const fs={readFile:()=>new Uint8Array(2*192*192)};
  const vehicles=vehicleMarkers({_u7_fp_party_has:(shape,frame,q)=>q===ship.quality});
  vehicles.observe({objects:[0,1].map(i=>({shape:251,quality:ship.quality,frame:3*i,
    x:ship.x+2*i,y:ship.y+2,z:5}))});
  map=createAtlas(fs,[],null,null,null,null,null,null,null,null,vehicles);
});
after(()=>{
  window.happyDOM.close();
  rmSync(profile,{recursive:true,force:true});
});

function paint(){
  const W=innerWidth,H=innerHeight;
  const g=createCanvas(W,H).getContext('2d');
  hits=[];
  paintMaps({W,H,g,dialog:modal(),input,hit(el,x,y,w,h){
    assert.ok(x>=-1&&y>=-1&&w>0&&h>0&&x+w<=W+1&&y+h<=H+1,
      'Invalid map control '+el.className+' '+el.id+' '+[x,y,w,h].join(', '));
    el.nativeRect=new DOMRect(x,y,w,h);
    hits.push(el);
  }});
  return g;
}
function point(el,u=.5,v=.5){
  const r=el.nativeRect;
  return {x:r.x+r.width*u,y:r.y+r.height*v};
}
function event(type,xy,args={}){
  input.event({type,...xy,button:0,buttons:Number(type!=='mouseup'),...args});
}
function click(el,u,v,options){
  assert.ok(hits.includes(el),'Unpainted '+el?.outerHTML.slice(0,80));
  const pos=point(el,u,v);
  event('mousedown',pos,options);event('mouseup',pos,options);
  if(modal())paint();
}

test('world atlas preserves towns, exact ground clicks, cursor zoom and drag',()=>{
  map.open(avatar,-.75);
  paint();
  const chart=find('#chart'),plate=find('#geography');
  assert.equal(chart.nativeRect.width,667);
  assert.ok(find('#localMap').nativeRect.left>chart.nativeRect.right);
  assert.ok(town('Trinsic').nativeRect.right<chart.nativeRect.x+chart.nativeRect.width/2);
  click(town('Minoc'));
  assert.equal(map.manual.name,'Minoc');
  click(town('Minoc'),.6,.5,{shiftKey:true});
  assert.equal(map.manual.name,'Waypoint');
  click(chart,.5,.5);
  assert.deepEqual([map.manual.x,map.manual.y],[1536,1536]);
  event('wheel',point(chart,.25,.3),{deltaY:-120});
  paint();
  assert.equal(plate.style.width,'135%');
  assert.ok(Math.abs(parseFloat(plate.style.left)+8.75)<.01);
  event('mousedown',point(chart,.5,.65));
  event('mousemove',point(chart,.37,.65));
  event('mouseup',point(chart,.37,.65));
  paint();
  assert.ok(Math.abs(parseFloat(plate.style.left)+21.75)<.01);
  assert.deepEqual([map.manual.x,map.manual.y],[1536,1536]);
  click(find('#clearPin'));
  assert.equal(map.manual,undefined);
  find('#atlas').close();
});

test('local street name retains its offset and clickable survey position through resizing',()=>{
  map.survey({...avatar,radius:32,objects:[
    {shape:379,x:avatar.x+12,y:avatar.y-8,z:0,sign:{text:'Market Lane',street:true}}
  ]});
  map.open(avatar,0,true);
  paint();
  const label=find('#chart .board span');
  assert.equal(label.textContent,'Market Lane');
  assert.notEqual(label.nativeRect.top,label.parentElement.nativeRect.top);
  click(label);
  assert.equal(map.manual.name,'Market Lane');
  assert.deepEqual([map.manual.x,map.manual.y],[avatar.x+12,avatar.y-8]);
  for(const [width,height] of [[920,540],[390,844],[1600,900]]){
    input.event({type:'resize',width,height});
    paint();
    assert.equal(find('#streets').width,find('#chart').clientWidth);
    assert.ok(hits.includes(find('#chart .board span')));
    assert.ok(hits.includes(find('#atlas .gold')));
  }
  click(find('#localMap'));
  assert.ok(!find('#atlas').classList.contains('local'));
  click(find('#clearPin'));
  find('#atlas').close();
});

test('other players move across the atlas and local sheet without revealing the viewer or replacing a pin',async()=>{
  input.event({type:'resize',width:1280,height:760});
  const remote={...avatar,slot:0,x:637,y:1001,dungeon:1,name:'Hazel'};
  const peers=[remote,{...avatar,slot:1,name:'River'}, {...avatar,slot:2,name:'River'}];
  const opened=[];
  const open=()=>opened.push(find('#atlas').open);
  map.setPlayers(peers,open);
  map.open({...avatar,sextant:0},0);
  const chart=find('#chart'),gate=find('#openPlayerGate'),layer=find('#chart .player-pins');
  const at=(g,u,v)=>{
    const {x,y}=point(chart,u,v);
    return '#'+Buffer.from(g.getImageData(x,y,1,1).data.slice(0,3)).toString('hex');
  };
  let g=paint();
  assert.ok(find('#you').hidden);
  assert.equal(at(g,remote.x/3072,remote.y/3072),playerColors[0]);
  assert.match(layer.getAttribute('aria-label'),/Host · Hazel · Dungeon Despise.*P2 · River.*P3 · River/);
  assert.ok(hits.includes(gate)&&!hits.includes(layer));
  click(chart,.5,.5);
  const mark=map.manual;
  map.setPlayers([{...remote,x:2200,y:2200,dungeon:0}],open);
  g=paint();
  assert.equal(at(g,2200/3072,2200/3072),playerColors[0]);
  assert.notEqual(at(g,remote.x/3072,remote.y/3072),playerColors[0]);
  assert.doesNotMatch(layer.getAttribute('aria-label'),/River/);
  map.setPlayers(peers,open);
  map.showPage(true);
  g=paint();
  // The Trinsic sheet cannot show Despise. Its bearing lands on the
  // top edge, next to the name of the player's actual dungeon.
  const u=.5+(.5-11/chart.clientWidth)*(remote.x-1056)/(2208-remote.y);
  assert.equal(at(g,u,11/chart.clientWidth),playerColors[0]);
  assert.equal(map.manual,mark);
  input.event({type:'resize',width:390,height:844});
  paint();
  click(gate);
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.deepEqual(opened,[false]);
  map.setPlayers([]);
  map.open(avatar,0);
  paint();
  assert.ok(layer.hidden&&gate.hidden&&!hits.includes(gate));
  assert.equal(map.manual,mark);
  click(find('#clearPin'));
  find('#atlas').close();
});

test('moving vehicles group every pilot and passenger and update after a handover',async()=>{
  input.event({type:'resize',width:1280,height:760});
  const switched=[];
  const set=active=>map.setPlayers(others,()=>assert.fail('wrong button'),active,2,()=>switched.push(modal()?.id));
  set(vessels);
  map.open(avatar,0);
  paint();
  const layer=find('#chart .player-pins'),legend=()=>layer.getAttribute('aria-label');
  assert.match(legend(),/Ship · Golden Ankh · Pilot · P2 · River · Passenger · P3 · Briar \(you\)/);
  assert.match(legend(),/Flying carpet · Pilot · Host · Hazel/);
  assert.match(legend(),/Cart · Pilot · P4 · Juniper/);
  for(const {name} of crew)assert.equal(legend().split(name).length,2,'one label per player');
  assert.ok(!find('#chart .vehicle.ship'),'occupied ship must not also appear parked');
  const moved={...vessels[0],x:avatar.x+12,pilot:2};
  set([moved,...vessels.slice(1)]);
  paint();
  assert.match(legend(),/Pilot · P3 · Briar \(you\) · Passenger · P2 · River/);
  assert.ok(Math.abs(parseFloat(find('#you').style.left)-moved.x/3072*100)<.001);
  map.showPage(true);
  for(const [width,height] of [[1280,760],[640,360],[390,844]]){
    input.event({type:'resize',width,height});
    paint();
    assert.ok(hits.includes(find('#openCrew'))&&hits.includes(find('#openPlayerGate')));
    assert.match(legend(),/Passenger · P2 · River/);
  }
  click(find('#openCrew'));
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.deepEqual(switched,[undefined]);
  map.setPlayers([]);
  assert.ok(find('#openCrew').hidden);
});

test('empty vehicles are live, selectable moongate destinations without a sextant or another player',async()=>{
  input.event({type:'resize',width:1280,height:760});
  const here={...avatar,sextant:0},opened=[];
  const show=fleet=>map.setPlayers([], (...args)=>opened.push(args),fleet,0);
  const pin=kind=>find('#chart button.vehicle.'+kind);
  const gate=find('#openPlayerGate'),layer=find('#chart .player-pins');
  show(parked);
  map.open(here,0);
  paint();
  assert.equal(document.querySelectorAll('#chart button.vehicle').length,3,'no duplicate for an owned ship');
  assert.ok(find('#you').hidden&&hits.includes(gate));
  for(const v of parked){
    assert.ok(hits.includes(pin(v.kind)));
    assert.match(pin(v.kind).getAttribute('aria-label'),/Empty/);
  }
  assert.match(layer.getAttribute('aria-label'),/Golden Ankh · Empty.*Flying carpet · Empty.*Cart · Empty/);
  click(pin('carpet'));
  assert.equal(map.manual.name,'Flying carpet');
  assert.match(find('#destination').textContent,/Flying carpet · Empty/);
  click(gate);
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.deepEqual(opened,[[undefined,parked[1].id]]);

  map.open(here,0,true);
  paint();
  assert.ok(hits.includes(pin('ship'))&&!hits.includes(pin('carpet')));
  assert.equal(layer.getAttribute('aria-label'),'Golden Ankh · Empty');
  click(pin('ship').querySelector('.vehicle-caption'));
  assert.equal(map.manual.name,ship.name);
  const old=pin('ship').style.left;
  show([vessels[0],...parked.slice(1)]);
  paint();
  assert.ok(!pin('ship'));
  assert.match(layer.getAttribute('aria-label'),/Pilot · P2 · River/);
  assert.doesNotMatch(find('#destination').textContent,/Empty/);
  show([{...parked[0],x:avatar.x+10},...parked.slice(1)]);
  paint();
  assert.notEqual(pin('ship').style.left,old);
  assert.equal(map.manual.x,avatar.x);
  click(gate);
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.deepEqual(opened[1],[],'do not silently follow a vehicle that moved away from the pin');
  map.setPlayers([]);
  map.open(avatar,0);
  paint();
  assert.ok(gate.hidden&&layer.hidden&&hits.includes(pin('ship'))&&!pin('cart'));
  click(find('#clearPin'));
  find('#atlas').close();
});

test('cloth map retains its town icons, course, ship selection and waypoint controls',()=>{
  input.event({type:'resize',width:1280,height:760});
  let action;
  const cloth=createClothMap(key=>{action=key;},()=>{});
  const button=act=>find('#clothMap [data-act="'+act+'"]');
  cloth.show(map,avatar.x,avatar.y,true);
  paint();
  const layer=find('.cloth-field .player-pins');
  assert.ok(layer.hidden);
  map.setPlayers([{...avatar,name:'Hazel',slot:1}]);
  paint();
  assert.match(layer.getAttribute('aria-label'),/Hazel · Trinsic/);
  map.setPlayers(others,null,vessels,2);
  paint();
  assert.match(layer.getAttribute('aria-label'),/Pilot · P2 · River · Passenger · P3 · Briar \(you\)/);
  assert.ok(!find('#clothMap .ship'));
  const pos=find('.cloth-field .cloth-fix').style.left;
  map.setPlayers(others,null,[{...vessels[0],x:avatar.x+20},...vessels.slice(1)],2);
  paint();
  assert.notEqual(find('.cloth-field .cloth-fix').style.left,pos);
  map.setPlayers([]);
  paint();
  assert.ok(layer.hidden);
  map.setPlayers([],null,parked,2);
  paint();
  assert.match(layer.getAttribute('aria-label'),/Golden Ankh · Empty/);
  click(find('#clothMap .cart .vehicle-caption'));
  assert.equal(find('.cloth-mark strong').textContent,'Cart · Empty');
  map.setPlayers(others,null,vessels,2);
  paint();
  assert.ok(!find('#clothMap .cart'));
  assert.doesNotMatch(find('.cloth-mark strong').textContent,/Empty/);
  map.setPlayers([]);
  paint();
  click(find('#clothMap .ship'));
  assert.equal(find('.cloth-mark strong').textContent,ship.name);
  click(town('Britain'));
  assert.equal(find('.cloth-mark strong').textContent,'Britain');
  assert.ok(find('.cloth-course line').hasAttribute('x1'));
  click(button('mark'));
  assert.equal(map.manual.name,'Britain');
  click(button('in'));
  assert.equal(button('fit').textContent,'160%');
  click(button('fit'));
  assert.equal(button('fit').textContent,'100%');
  input.event({type:'resize',width:390,height:844});
  paint();
  click(button('atlas'));
  assert.equal(action,'atlas');
  cloth.dismiss();
});
