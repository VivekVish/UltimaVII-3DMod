import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {readPackage} from './engine-package.mjs';
import {locationData} from './cinematic-world.mjs';
import {createCaveMap,caveTerrain,deceitExposure} from '../dist/first-person/atlas-caves.js';
import {caveDestination,deceitMeadow} from '../dist/first-person/atlas.js';
import {walkingRoute} from '../dist/first-person/footpath.js';
import {quests,guideToContact} from '../dist/first-person/journal-quests.js';
import {sistersTrail} from '../dist/first-person/journal-sisters.js';

// Use the installed corridors and original scenery. Simulate opening a
// door or throwing the switch, never change the installation or a save.
let region;
function dungeon(t){
  if(region)return region;
  const dir=resolve(import.meta.dirname,'../dist/engine-3d');
  let data;
  try{data=readPackage(dir,process.env.U7_TEST_GAME_DIR);}
  catch(e){
    if(!e.message.startsWith('Black Gate installation required'))throw e;
    t.skip(e.message);
    return;
  }
  const loader=readFileSync(resolve(dir,'exult.js'),'utf8');
  const {files}=JSON.parse(loader.match(/loadPackage\((\{"files":.*?\})\);/)[1]);
  const source=locationData({readFile(name){
    const {start,end}=files.find(f=>f.filename===name);
    return new Uint8Array(data.subarray(start,end));
  }});
  region=source.region(2700,984,156);
  return region;
}

const near=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
function run(base,x,y,opened=false){
  const map=createCaveMap(),objects=base.objects.map(o=>({...o})),visited=[],gates=[];
  // These three energy fields appear on approach to the north turn.
  for(const [x,y] of [[2743,951],[2747,948],[2747,954]])
    objects.push({x,y,z:0,shape:768,w:3,d:3,h:4,solid:true});
  const doors=objects.filter(o=>o.door);
  for(const o of doors){
    o.magicLock=(o.frame&3)===3;
    o.locked=o.magicLock||(o.frame&3)===2;
    if(opened&&o.magicLock&&o.shape===432){o.locked=o.magicLock=false;o.frame-=3;}
  }
  const handle=objects.find(o=>o.x===2707&&o.y===921&&o.shape===788);
  function unlock(){
    handle.frame=2;
    for(const o of objects)if(o.shape===876&&o.y===915){o.shape=935;o.h=0;}
  }
  if(opened)unlock();
  let at={x,y,z:0,dungeon:true,map:0,hp:30,revision:1,etherealRing:true,caveMap:map};
  const cover=(o,x,y)=>o.x>=x&&o.y>=y&&o.x-x<o.w&&o.y-y<o.d;
  const footing=(x,y)=>{
    const tile=caveTerrain(map,x,y);
    if(!tile||tile==='threshold')return -1;
    const leaf=doors.find(o=>cover(o,x,y));
    return leaf?leaf.locked||(leaf.frame&3)===1?-1:-2:0;
  };
  let swung,scene,time=0;
  const walker=walkingRoute(null,footing,undefined,undefined,map,id=>{
    swung=doors.find(o=>o.id===id);
    assert.ok(swung&&!swung.locked);
    return true;
  });
  function survey(force=false){
    if(force||!scene||near(scene,at)>=8){
      at.objects=objects.filter(o=>near(at,o)<=52);
      // Centre the notebook on the Avatar, not the test region.
      const radius=20,side=2*base.radius+1,cells=[];
      for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++)
        cells.push(base.cells[(at.y+j-base.y+base.radius)*side+at.x+i-base.x+base.radius]);
      scene={...at,radius,cells};
      map.survey(scene);
      walker.survey(at.objects);
    }
    map.walk(at);
    at.caveMarker=caveDestination(at,map.waypoint,map);
  }
  survey();
  function stepFor(goal){
    const step=goal==='generator'?{tetrahedron:true}:goal==='exit'?{etherRestored:true}:
      {witness:goal==='meadow'?107:15};
    const id=step.witness?'sisters':'generators';
    guideToContact({id,steps:[step]},()=>-1,at,id);
    if(step.witness)sistersTrail(map,at,step);
    return step;
  }
  async function follow(goal){
    let turn;
    for(let i=0;i<1100;i++){
      const context=()=>goal+' at '+[at.x,at.y]+' aiming at '+JSON.stringify(turn);
      if(!walker.running){
        const step=stepFor(goal);
        if(step.leaveDeceit&&!at.caveMarker)map.retrace(at);
        if(step.leg)map.followLeg(step.leg);
        at.caveMarker=caveDestination(at,map.waypoint,map);
        if(at.caveMarker){
          assert.ok(await walker.plan(at,at.caveMarker),context());
          assert.ok(walker.begin(at,at.caveMarker,time),context());
        }else{
          turn=step.caveTurn;
          assert.ok(turn,context());
          if(turn.pause)return turn;
          assert.ok(walker.explore(at,Math.PI,time,turn),context());
        }
      }
      const next=walker.update(at,at.caveMarker,time+=.15);
      if(next.replan)continue;
      if(next.opening){
        const horizontal=swung.w===4,start=swung.shape===432||swung.shape===433;
        if(start){if(horizontal)swung.x-=3;else swung.y-=3;}
        Object.assign(swung,{w:swung.d,d:swung.w,frame:swung.frame+1,
          shape:({432:433,433:432,270:376,376:270})[swung.shape]});
        survey(true);
        continue;
      }
      if(next.message){
        if(next.message.includes('Magically locked')){
          const gate=doors.find(o=>o.magicLock&&o.shape===432&&near(o,at)<=5);
          assert.ok(gate,context());
          gates.push(gate.y);
          gate.magicLock=gate.locked=false;
          gate.frame-=3;
          survey(true);
          continue;
        }
        if(at.caveMarker){
          map.retrace(null);
          survey();
          return next;
        }
        assert.fail(context()+' '+next.message);
      }
      const {dx,dy}=next;
      assert.equal(Math.max(Math.abs(dx),Math.abs(dy)),1,context());
      if(dx&&dy){
        assert.equal(footing(at.x+dx,at.y),0,context());
        assert.equal(footing(at.x,at.y+dy),0,context());
      }
      assert.equal(footing(at.x+dx,at.y+dy),0,context());
      at={...at,x:at.x+dx,y:at.y+dy};
      visited.push([at.x,at.y]);
      survey();
    }
    assert.fail('Loop at '+[at.x,at.y]+' toward '+JSON.stringify(turn));
  }
  return {map,gates,visited,follow,get at(){return at;},useSwitch(){unlock();survey(true);}};
}

test('A first visit reaches the switch and the Tetrahedron, then retraces the whole dungeon',async t=>{
  const base=dungeon(t);if(!base)return;
  const walk=run(base,2711,1103);
  const stop=await walk.follow('generator');
  assert.match(stop.pause,/switch/);
  assert.ok(stop.focus.id);
  assert.deepEqual(walk.gates,[1068,940]);
  walk.useSwitch();
  assert.match((await walk.follow('generator')).pause,/Tetrahedron/);
  assert.deepEqual(walk.gates,[1068,940,894]);
  assert.deepEqual([walk.at.x,walk.at.y],[2743,890]);
  assert.deepEqual(walk.visited.filter(([x,y])=>deceitExposure(x,y)),[]);
  assert.match((await walk.follow('exit')).message,/Cave mouth/);
  assert.equal(walk.at.y,1103);
  assert.deepEqual(walk.visited.filter(([x,y])=>deceitExposure(x,y)),[]);
});

test('Sisters and meadow work in both directions. The quest exit ignores the closer meadow',async t=>{
  const base=dungeon(t);if(!base)return;
  const walk=run(base,2711,1103);
  assert.match((await walk.follow('camp')).pause,/Eiko/);
  assert.match((await walk.follow('meadow')).pause,/south into the meadow/);
  assert.equal(walk.at.y,943);
  assert.equal(walk.map.entrance(walk.at).y,944);
  assert.equal(walk.map.entrance(walk.at,true).y,1104);
  assert.match((await walk.follow('camp')).message,/Eiko/);
  assert.match((await walk.follow('meadow')).message,/south into the meadow/);
  assert.match((await walk.follow('exit')).message,/Cave mouth/);
  assert.equal(walk.at.y,1103);
});

test('An incomplete chart can lead out through the loop, gallery and main arch',async t=>{
  const base=dungeon(t);if(!base)return;
  const walk=run(base,2743,887,true);
  const end=await walk.follow('exit');
  assert.match(end.pause??end.message,/south|Cave mouth/);
  assert.equal(walk.at.y,1103);
});

test('Missing the switch leads back around the loop, even out of sight of both mechanisms',async t=>{
  const base=dungeon(t);if(!base)return;
  for(const [x,y] of [[2727,917],[2744,951],[2762,982]]){
    const walk=run(base,x,y);
    assert.match((await walk.follow('generator')).pause,/switch/);
    assert.deepEqual(walk.visited.filter(([x,y])=>deceitExposure(x,y)),[]);
    walk.useSwitch();
    assert.match((await walk.follow('generator')).pause,/Tetrahedron/);
  }
});

test('Resume after detours, including the side rooms and the far side of the generator',async t=>{
  const base=dungeon(t);if(!base)return;
  for(const [x,y] of [[2647,969],[2677,885],[2713,885],[2720,1017],[2714,1010],[2789,1031],
      [2777,999],[2788,983],[2744,952],[2732,887],[2763,858],[2723,854]]){
    const walk=run(base,x,y,true);
    assert.match((await walk.follow('generator')).pause,/Tetrahedron/);
    assert.deepEqual([walk.at.x,walk.at.y],[2743,890]);
    assert.deepEqual(walk.visited.filter(([x,y])=>deceitExposure(x,y)),[],String([x,y]));
  }
});

const here={x:2743,y:887,z:0,map:0,dungeon:true};
function guide(step,at,id='generators'){
  guideToContact({id,steps:[step]},()=>-1,at,id);
  return step;
}

test('The two surface approaches face north, including the four open tiles under the meadow arch',()=>{
  for(let y=944;y<948;y++)for(let x=2693;x<=2698;x++){
    const at={...here,x,y,dungeon:false};
    const inside=x>=2694&&x<=2697;
    assert.equal(deceitMeadow(at),inside);
    if(!inside)continue;
    const gate=guide({tetrahedron:true},at).approach;
    assert.deepEqual([gate.x,gate.y,gate.range,gate.turn],[2695,944,0,0]);
    const camp=guide({witness:48},at,'sisters').approach;
    assert.deepEqual(camp,gate);
  }
  const at={...here,x:2711,y:1105,dungeon:false,etherealRing:true};
  const gate=guide({tetrahedron:true,point:{name:'Dungeon Deceit'}},at).approach;
  assert.deepEqual([gate.x,gate.y,gate.range,gate.turn],[2711,1104,0,0]);
});

test('Keep the ring check manual. Focus the loose prize before guiding any onward quest out',()=>{
  const at={...here,y:890};
  assert.match(guide({tetrahedron:true},at).caveTurn.pause,/Equip/);
  assert.match(guide({tetrahedron:true},{...at,etherealRing:true}).caveTurn.pause,/Walk up/);
  const crossed=guide({tetrahedron:true,discovered:true},{...here,y:881,etherealRing:true,
    objects:[{shape:244,x:2743,y:879}]});
  assert.match(crossed.caveTurn.pause,/Step away/);
  const gem={id:4,shape:981,frame:2,x:2743,y:885,z:0};
  for(const extra of [[],[0x1d2,0x211]])for(const taken of [false,true]){
    const flags=new Set([0x1d3,0x1e1,0,3,...extra]);
    const objects=taken?[]:[gem],has=(s,f)=>taken&&s===981&&f===2;
    const quest=quests(flags,false,[],{has},objects).find(q=>q.id==='generators');
    guideToContact(quest,()=>-1,{...here,objects},'generators');
    const step=quest.steps.find(s=>!s.done);
    if(!taken){
      assert.equal(step.caveTurn.focus.id,gem.id);
      assert.equal(step.leaveDeceit,undefined);
    }else{
      assert.equal(step.leaveDeceit,true);
      assert.equal(step.point.name,extra.length?'House of Items':'Serpent’s Spine');
    }
  }
});

test('The sisters can send the Avatar to restore the ether, and Amanda gets her own return prompt',()=>{
  const at={...here,x:2616,y:1097,actors:[{npc:48,x:2615,y:1096}]};
  const sisters=flags=>quests(new Set([0x2db,0x2dc,0x2dd,...flags])).find(q=>q.id==='sisters').steps.find(s=>!s.done);
  assert.match(guide(sisters([]),at,'sisters').caveTurn.pause,/Time Lord/);
  const out=guide(sisters([]),{...at,etherealRing:true},'sisters');
  assert.equal(out.caveTurn.y,1079);
  const back=guide(sisters([3]),at,'sisters');
  assert.match(back.caveTurn.pause,/Amanda/);
  assert.equal(back.caveTurn.face,-Math.PI/4);
});

test('Respect manual pins, remote views and the separate floor inside the Tetrahedron',()=>{
  for(const override of [{vision:true},{wizardEye:true},{ship:{}},{map:1},{z:1},
    {caveMarker:{name:'Cave marker',x:2711,y:1096}},{x:2664,y:840}]){
    const at={...here,x:2711,y:1100,...override};
    assert.equal(guide({tetrahedron:true},at).caveTurn,undefined);
  }
  const map=createCaveMap();
  map.survey({...here,x:2707,y:921,radius:0,cells:[1],objects:[{shape:788,frame:3,x:2707,y:921,z:1}]});
  assert.ok(map.deceitClosed);
  map.load(map.save());
  assert.equal(map.deceitClosed,undefined);
});
