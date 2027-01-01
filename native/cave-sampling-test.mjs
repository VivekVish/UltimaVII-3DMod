import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installedCaves,surveyAt,caveStarts} from './cave-world.mjs';
import {createCaveMap,caveTerrain} from '../dist/first-person/atlas-caves.js';
import {walkingRoute} from '../dist/first-person/footpath.js';
import {createCaveGuide} from '../dist/first-person/cave-guide.js';
import {guideToContact} from '../dist/first-person/journal-quests.js';

// Sample without replacement in each connected section. The flood is
// only for selecting starts. Every trial begins with a blank notebook.
const count=Number(process.env.U7_CAVE_SAMPLES??10),seed=Number(process.env.U7_CAVE_SEED??0);
assert.ok(Number.isSafeInteger(count)&&count>0&&Number.isSafeInteger(seed));
function* sample(starts,seed){
  for(let i=0;i<Math.min(count,starts.length);i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const j=i+Math.floor((starts.length-i)*seed/4294967296);
    [starts[i],starts[j]]=[starts[j],starts[i]];
    yield starts[i];
  }
}

const gap=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
function follow(base,start,goal,caveGuide,firstBend=false){
  const map=createCaveMap();
  let at={...start,map:0,z:0,dungeon:true,revision:1,hp:30,caveMap:map,caveGuide,etherealRing:true,...goal.state};
  const footing=(x,y)=>{
    const tile=caveTerrain(map,x,y);
    return goal.checkDoors&&tile==='door'?-2:tile?0:-1;
  };
  const walker=walkingRoute(null,footing,undefined,map);
  let scene,turn;
  function fail(why){throw Error([start.x,start.y]+' -> '+[at.x,at.y]+' '+why+' '+JSON.stringify(turn));}
  for(let i=0;i<1200;i++){
    if(!scene||gap(at,scene)>=8){
      scene=surveyAt(base,at);
      at.objects=scene.objects;
      map.survey(scene);
      walker.survey(at.objects);
    }
    map.walk(at);
    if(!walker.running){
      const id=goal.id??'generators',step={...goal.step};
      guideToContact({id,steps:[step]},goal.locate??(()=>-1),at,id);
      turn=step.caveTurn;
      if(!turn)fail('missing guidance');
      if(turn.pause||turn.waitForGate){
        if(!goal.done(at,turn))fail('unexpected stop');
        return {x:at.x,y:at.y};
      }
      const yaw=(start.x+start.y*3)%8*Math.PI/4;
      if(!walker.explore(at,yaw,i*.15,turn))fail('stalled');
    }
    const next=walker.update(at,undefined,(i+1)*.15);
    if(next.replan){
      if(firstBend){
        if(!gap(at,start))fail('no progress');
        return;
      }
      continue;
    }
    if(next.door&&goal.checkDoors&&goal.done(at,next))return;
    if(next.message)fail(next.message);
    const {dx,dy}=next;
    if(turn.crossing){
      if(goal.northLoop&&turn.crossing.x===647&&at.y===958){
        at={...at,x:647,y:967};
        walker.stop();
        continue;
      }
      if(!goal.done(at,turn)||caveTerrain(map,at.x+dx,at.y+dy)!=='threshold')fail('wrong crossing');
      return;
    }
    const safe=(x,y)=>footing(x,y)===0&&caveTerrain(map,x,y)!=='threshold';
    if(Math.max(Math.abs(dx),Math.abs(dy))!==1||!safe(at.x+dx,at.y+dy)||
       dx&&dy&&(!safe(at.x+dx,at.y)||!safe(at.x,at.y+dy)))fail('unsafe step');
    at={...at,x:at.x+dx,y:at.y+dy};
  }
  fail('loop');
}

const hive=[290,508,150],destard=[743,1980,218],despise=[633,1060,190],deceit=[2700,984,156],love=[2464,1604,148];
const ambrosia=[2752,280,168],retreat=[1759,2816,105],den=[1488,2024,85];
const mine=[2030,996,177],unicorn=[830,2216,60],north=[859,841,190],isle=[2234,1580,160];
const guardian=[2616,2776,60],gate=[2660,2748,112],chapel=[2880,2672,72];
// The cells and the chamber beyond the first portcullis are separate
// quest stages. Start these trials on the south side of both mechanisms.
const southPassage=(x,y)=>x>=2592&&x<2713&&y>2734&&y<=2775;
const sphere={point:{name:'Serpent’s Spine'}};
const back={cube:true,search:true};
const fire=f=>({fire:{kind:'love',f},point:{name:'Portal of Love'}});
const harvest={scroll:true,bucket:true,pick:true};
const near=(x,y,r=1)=>at=>gap(at,{x,y})<=r;
const person=(id,seeking,x,y)=>({id,step:{seeking},locate:()=>4096*y+x,done:near(x,y,3)});
const cases=[
  ['Honey',hive,[392,558],{step:{honey:'search'},done:(at,t)=>!!t.focus}],
  ['Hermits',hive,[392,558],{id:'hermits',step:{hermits:true},check:[[188,474]],done:near(408,502,6)}],
  ['Bee exit',hive,[392,558],{step:{honey:'return'},done:near(392,559,2)}],
  ['Cosmo',destard,[695,1839],person('cosmo',253,651,1864)],
  ['Lasher',unicorn,[823,2255],person('cosmo',254,839,2203)],
  ['Garok',north,[919,860],person('garok',110,734,899)],
  ['Garok switch',north,[887,815],{...person('garok',110,734,899),done:near(869,790,4)}],
  ['Unicorn exit',unicorn,[823,2255],{...person('cosmo',253,651,1864),done:near(823,2255,2)}],
  ['Lap-Lem',mine,[2151,927],{id:'vesper',step:{contact:[211,'Lap-Lem']},locate:()=>952*4096+2040,done:near(2040,952,3)}],
  ['Blackrock',mine,[2151,927],{step:{gatherStones:'mine'},done:at=>near(2013,935,3)(at)||near(1890,1082,3)(at)}],
  ['Mine exit',mine,[2151,927],{step:{placeStones:true},done:near(2151,927,2)}],
  ['Destard chest',destard,[695,1839],{step:{destard:'seek'},check:[[810,1924]],done:near(770,1942,5)}],
  ['Batlin report',destard,[695,1839],{step:{destard:'report'},state:{destardSearched:true},done:near(695,1839,1)}],
  ['First crossing',despise,[631,1039],{step:sphere,done:(at,t)=>t.crossing?.x===647}],
  ['Mirror room',despise,[569,926],{step:sphere,done:near(567,930,0)}],
  ['Second crossing',despise,[647,967],{step:sphere,northLoop:true,done:(at,t)=>t.crossing?.x===695}],
  ['Caltrops',despise,[695,1031],{step:sphere,done:(at,t)=>at.x===583&&/Jump west/.test(t.pause)}],
  ['Sphere',despise,[580,1207],{step:sphere,done:(at,t)=>at.y===1127&&/moongate/.test(t.pause)}],
  ['Spherical prism',despise,[580,1207],{step:{prism:true},done:(at,t)=>at.y===1127&&/prism/.test(t.pause)}],
  ['Despise exit',despise,[631,1039],{step:back,done:near(631,1039,2)}],
  ['Upper return',despise,[647,967],{step:back,done:(at,t)=>t.crossing?.x===615}],
  ['Lower return',despise,[695,1031],{step:back,done:(at,t)=>t.crossing?.x===615}],
  ['Hall return',despise,[580,1207],{step:back,done:(at,t)=>at.x===580&&/Jump east/.test(t.pause)}],
  ['Tetrahedron',deceit,[2711,1103],{step:{tetrahedron:true},done:(at,t)=>/Tetrahedron/.test(t.pause)}],
  ['Tetrahedral prism',deceit,[2711,1103],{step:{prism:true,tetrahedral:true},done:near(2743,887,4)}],
  ['Sisters',deceit,[2711,1103],{id:'sisters',step:{witness:15},done:near(2616,1097,4)}],
  ['Meadow',deceit,[2711,1103],{id:'sisters',step:{witness:107},done:near(2695,943,2)}],
  ['Deceit exit',deceit,[2711,1103],{step:{etherRestored:true},done:near(2711,1103,2)}],
  ['East tunnel',love,[2487,1695],{step:fire(harvest),done:near(2520,1727,4)}],
  ['Clearing',love,[2487,1695],{step:fire({}),done:near(2487,1695,2)}],
  ['Grove',love,[2439,1495],{step:fire(harvest),done:near(2423,1536,3)}],
  ['Platform',love,[2439,1495],{step:fire({}),done:near(2439,1495,6)}],
  ['Truth',isle,[2168,1662],{step:fire({}),done:near(2118,1614,1)}],
  ['Truth portal',isle,[2168,1638],{step:fire({}),done:near(2167,1646,0)}],
  ['Courage portal',isle,[2216,1638],{step:fire({}),done:near(2216,1646,0)}],
  ['Courage levers',isle,[2216,1652],{step:fire({}),done:at=>near(2280,1639,4)(at)||near(2341,1639,4)(at)}],
  ['Sword',isle,[2264,1616],{step:fire({}),done:near(2288,1622,2)}],
  ['Dragon',isle,[2312,1516],{step:fire({challenge:true}),done:at=>at.y<=1517&&at.x>=2292&&at.x<=2331}],
  ['Hydra',ambrosia,[2807,191],{step:{cube:true,pit:true,point:{name:'Ambrosia'}},done:near(2711,367,2)}],
  ['Garden',ambrosia,[2711,367],{step:{cube:true,contact:[87,'Zorn']},done:near(2807,191,2)}],
  ['Cube',retreat,[1783,2863],{step:{cube:true,search:true},done:at=>Math.abs(at.x-1767)<=3&&at.y>=2782&&at.y<=2794}],
  ['Cube prism',retreat,[1783,2863],{step:{cube:true,prism:true},done:near(1767,2785,4)}],
  ['Retreat exit',retreat,[1783,2863],{step:{cube:true,contact:[248]},done:near(1783,2863,2)}],
  ['Hook',den,[1511,1969],{id:'hook',step:{quarters:true},done:near(1474,2018,4)}],
  ['Den exit',den,[1511,1969],{id:'black-gate',step:{blackGate:true,point:{name:'Isle of the Avatar'}},done:near(1511,1969,1)}],
  ['Hall switch',guardian,[2588,2777],{step:{blackGate:true},done:near(2577,2776,5)}],
  ['Tapestry',guardian,[2588,2777],{step:{blackGate:true},raised:true,done:near(2599,2777,0)}],
  ['First portcullis closed',gate,[2615,2773],{id:'black-gate',step:{blackGate:true},allow:southPassage,firstClosed:true,
    check:[[2601,2736],[2603,2736],[2615,2773],[2660,2736],[2709,2759]],
    done:({x,y},t)=>x>=2662&&x<=2665&&y===2735&&t.waitForGate?.y===2734&&t.face===0}],
  ['Inner key',gate,[2615,2773],{id:'black-gate',step:{blackGate:true,innerKey:true},allow:southPassage,
    check:[[2603,2736],[2663,2736]],done:near(2711,2759,4)}],
  ['Chapel',chapel,[2887,2676],{step:{blackGate:true,clue:true},done:near(2881,2679,4)}],
  ['Altar',chapel,[2887,2647],{step:{blackGate:true,clue:true},done:near(2888,2647,6)}],
];
for(const [name,region,origin,goal] of cases)test('Cave starts · '+name,t=>{
  const world=installedCaves(t);if(!world)return;
  const base=world.region(...region);
  // Isolate direction selection from solving mechanisms. Doors are
  // passable here. The dedicated interaction suites simulate the locks,
  // the panel, opening leaves and the Deceit switch separately.
  for(const o of base.objects){
    if(o.shape===772)o.movable=true;
    if(goal.raised&&o.shape===876&&o.y===2776){o.shape=935;o.h=0;}
    if(goal.firstClosed&&o.shape===935&&o.x===2665&&o.y===2734)
      Object.assign(o,{shape:876,frame:4,h:5,solid:1});
    if(o.shape===845&&o.x===2697&&o.y===293)Object.assign(o,{shape:828,w:1,d:4});
    if(o.shape===788&&o.x===2707&&o.y===921)o.frame=2;
    if(o.shape===876&&o.y===915){o.shape=935;o.h=0;}
  }
  const starts=caveStarts(base,...origin,goal.allow);
  const guide=createCaveGuide(world.read,world.fs);
  assert.ok(starts.length>0);
  // Keep previously failing corners covered even when the seed changes.
  for(const [x,y] of goal.check??[])follow(base,{x,y},goal,guide);
  const failures=[];
  // An optional exhaustive check of just the first bend is much cheaper
  // than walking the remaining common corridors from every single tile.
  const bends=process.env.U7_CAVE_BENDS==='1';
  const stream=Array.from(name).reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619),seed);
  for(const start of bends?starts:sample(starts,stream)){
    try{follow(base,start,goal,guide,bends);}
    catch(e){failures.push(e.message);if(failures.length===5)break;}
  }
  assert.equal(failures.length,0,failures.join('\n'));
  t.diagnostic(bends?'First bend from all '+starts.length+' tiles':
    Math.min(count,starts.length)+' starts sampled from '+starts.length+' tiles, seed '+seed);
});

test('The Black Gate route continues from the false wall through three open gates to the left lever',t=>{
  const world=installedCaves(t);if(!world)return;
  const base=world.region(...gate),guide=createCaveGuide(world.read,world.fs);
  for(const [x,y] of [[2665,2734],[2665,2721],[2649,2702]]){
    const wall=base.objects.find(o=>o.x===x&&o.y===y&&(o.shape===876||o.shape===935));
    assert.ok(wall);
    Object.assign(wall,{shape:935,frame:0,h:0});
  }
  follow(base,{x:2603,y:2736},{id:'black-gate',step:{blackGate:true},
    done:(at,t)=>at.y<2702&&near(2644,2698,3)(at)&&t.focus?.x===2644&&t.focus.y===2698},guide);
});

test('The winch room route enters the western cell and finds the floor lever after taking the key',t=>{
  const world=installedCaves(t);if(!world)return;
  const base=world.region(...gate),guide=createCaveGuide(world.read,world.fs);
  const find=(shape,x,y)=>base.objects.find(o=>o.shape===shape&&o.x===x&&o.y===y&&o.z===0);
  Object.assign(find(876,2649,2702),{shape:935,frame:0,h:0});
  Object.assign(find(845,2601,2721),{shape:828,w:1,d:4});
  const body=find(400,2596,2726),lever=find(787,2602,2722);
  // Try both the center winch and the blind corner behind the turned panel.
  for(const [x,y] of [[2647,2696],[2602,2720]]){
    const search=follow(base,{x,y},{id:'black-gate',step:{blackGate:true},
      done:(at,t)=>at.y>2721&&gap(at,body)<=3&&t.focus?.id===body.id},guide);
    follow(base,search,{id:'black-gate',step:{blackGate:true,innerKey:true},
      done:(at,t)=>at.y>lever.y&&gap(at,lever)<=3&&t.focus?.id===lever.id},guide);
  }
});

test('The open shortcut leads to the body and lets the party return with the inner key',t=>{
  const world=installedCaves(t);if(!world)return;
  const base=world.region(...gate),guide=createCaveGuide(world.read,world.fs);
  const panel=base.objects.find(o=>o.shape===845&&o.x===2603&&o.y===2734);
  assert.ok(panel);
  Object.assign(panel,{shape:828,w:1,d:4});
  const quest={id:'black-gate',step:{blackGate:true}};
  follow(base,{x:2601,y:2736},{...quest,done:(at,t)=>near(2596,2726,4)(at)&&/body/i.test(t.pause)},guide);
  follow(base,{x:2597,y:2727},{...quest,step:{blackGate:true,innerKey:true},done:near(2711,2759,4)},guide);
});

// Start with no chart. Recreate the swung leaves, including the displaced
// north and west hinges. The walker has no key or door-opening callback.
for(const [name,hall,south,east] of [
  ['open return from the dining room','east','both','both'],
  ['west and north leaves open','west','west','north'],
  ['east and south leaves open','east','east','south'],
  ['closed hall doors','closed','both','both']
])test('Black Gate barracks · '+name,t=>{
  const world=installedCaves(t);if(!world)return;
  const base=world.region(2646,2852,60);
  for(const o of base.objects){
    if(!o.door||o.z!==0)continue;
    const pair=o.y===2810?hall:o.y===2847?south:o.x===2639?east:null;
    if(!pair)continue;
    const side={270:'east',432:'west',376:'south',433:'north'}[o.shape];
    if(pair!=='both'&&pair!==side)continue;
    o.frame=(o.frame&~3)+1;
    if(side==='west')o.x-=3;
    if(side==='north')o.y-=3;
    o.shape={270:376,432:433,376:270,433:432}[o.shape];
    [o.w,o.d]=[o.d,o.w];
  }
  const guide=createCaveGuide(world.read,world.fs);
  const goal={id:'black-gate',step:{blackGate:true,point:{name:'Shrine of the Codex'}},checkDoors:true,
    done:({x,y},turn)=>x>=2612&&x<=2619&&(hall==='closed'?
      y>2810&&y<=2815&&/\b(door|lock)/i.test(turn.pause??turn.message):
      y>=2808&&y<=2809&&turn.face===0)};
  for(const [x,y] of [[2646,2888],[2657,2841],[2618,2823]])follow(base,{x,y},goal,guide);
});
