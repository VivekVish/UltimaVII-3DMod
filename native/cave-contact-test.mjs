import {test} from 'node:test';
import assert from 'node:assert/strict';
import {guideToContact} from '../dist/first-person/journal-quests.js';
import {createCaveGuide} from '../dist/first-person/cave-guide.js';
import {createCaveMap} from '../dist/first-person/atlas-caves.js';
import {installedCaves} from './cave-world.mjs';

function guide(id,step,x,y,locate=()=>-1,extra={}){
  const at={x,y,map:0,dungeon:true,z:0,...extra};
  guideToContact({id,steps:[step]},locate,at,id);
  return step;
}

test('Changing Destard chambers leads out first, even while the other speaker is loaded',()=>{
  const south=guide('cosmo',{seeking:253},823,2255,()=>651+1864*4096);
  assert.equal(south.point,undefined);
  assert.match(south.caveTurn.pause,/northern entrance/);
  assert.equal(south.caveTurn.face,Math.PI);
  const north=guide('cosmo',{seeking:254},695,1839,()=>839+2203*4096);
  assert.match(north.caveTurn.pause,/south/);
  assert.equal(north.caveTurn.face,Math.PI);
});

test('Lap-Lem can move on shift or leave the mine. A player pin still takes priority.',()=>{
  const seek=(x,y,extra)=>guide('vesper',{contact:[211,'Lap-Lem']},2040,952,()=>x+4096*y,extra);
  assert.equal(seek(2038,952).caveTurn.face,-Math.PI/2);
  assert.equal(seek(2042,952).caveTurn.face,Math.PI/2);
  assert.equal(seek(2149,1077).leaveMine,true);
  assert.equal(seek(2042,952,{caveMarker:{x:2045,y:952}}).caveTurn,undefined);
  const caveMap=createCaveMap();
  const cells=Array(81).fill(1);
  cells[41]=48;
  const scene={x:2040,y:952,map:0,z:0,dungeon:true,radius:4,cells,objects:[]};
  caveMap.survey(scene);
  caveMap.walk({...scene,x:2042,y:951});
  caveMap.walk(scene);
  assert.ok(seek(2042,952,{caveMap}).caveTurn.rejoin,'walk around the pillar before talking');
});

test('Vesper stops on the approach side of a magic lock and refocuses when the rock is picked up',()=>{
  const collect=(x,y,objects)=>guide('generators',{gatherStones:'mine'},x,y,undefined,{objects}).caveTurn;
  const door={door:true,x:2024,y:936,magicLock:true};
  assert.equal(collect(2026,935,[door]).face,-Math.PI/2);
  const deep={...door,x:1929,y:1069};
  assert.equal(collect(1928,1066,[deep]).face,Math.PI);
  const rock={shape:914,id:8,x:2013,y:935},barrel={shape:819,id:9,x:2006,y:935};
  assert.equal(collect(2014,935,[rock,barrel,door]).focus.id,8);
  assert.equal(collect(2009,935,[barrel,door]).focus.id,9);
});

test('Garok’s north approach stops at the live shutter and the water crossing',t=>{
  const world=installedCaves(t);if(!world)return;
  const caveGuide=createCaveGuide(world.read,world.fs);
  const next=(x,y,open=false)=>{
    const base=world.region(x,y,24),caveMap=createCaveMap();
    const objects=base.objects.filter(o=>!open||o.shape!==303||o.x!==876);
    caveMap.survey({...base,objects,map:0,dungeon:true,z:0});
    return guide('garok',{seeking:110},x,y,()=>734+899*4096,{objects,caveGuide,caveMap}).caveTurn;
  };
  assert.match(next(871,790).pause,/switch/);
  assert.ok(next(871,790,true).x>876);
  assert.match(next(919,852).pause,/Cross the water/);
  assert.ok(next(919,860).y>860);
});
