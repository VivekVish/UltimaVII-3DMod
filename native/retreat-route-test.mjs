import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCaveMap} from '../dist/first-person/atlas-caves.js';
import {walkingRoute} from '../dist/first-person/footpath.js';
import {guideToContact} from '../dist/first-person/journal-quests.js';

const next=(x,y,step,extra={},id='generators')=>{
  const at={map:0,z:0,dungeon:true,x,y,...extra};
  guideToContact({id,steps:[step]},()=>-1,at,id);
  return step.caveTurn;
};
const search=()=>({cube:true,search:true});

test('The Sphere return jumps east and uses the same crossing from opposite sides',()=>{
  const jump=next(580,1207,search());
  assert.match(jump.pause,/Jump east/);
  assert.equal(jump.face,Math.PI/2);
  for(const [y,dy] of [[990,1],[1008,-1]]){
    const at={map:0,dungeon:true,x:647,y,z:0,revision:1,objects:[],hp:20};
    const chart=createCaveMap(),walker=walkingRoute(null,()=>0,undefined,chart);
    chart.survey({...at,radius:2,cells:Array(25).fill(1)});
    const turn=next(at.x,y,search(),{caveMap:chart});
    assert.ok(walker.explore(at,Math.PI/2,0,turn));
    const move=walker.update(at,undefined,.15);
    assert.deepEqual([move.dx,move.dy],[0,dy]);
    assert.ok(walker.crossed({...at,x:615,y:999}));
    assert.equal(chart.tile(615,999),0);
  }
  assert.equal(next(631,1039,search()).face,Math.PI);
});

test('The Retreat stops before the noise until the player approaches the Cube',()=>{
  for(const [x,target] of [[1752,1753],[1784,1781]]){
    const turn=next(x,2785,search());
    assert.deepEqual([turn.x,turn.y],[target,2794]);
  }
  const approach=next(1767,2794,search());
  assert.equal(approach.face,0);
  assert.match(approach.pause,/noise/);
  assert.match(next(1767,2794,{cube:true,protected:true}).pause,/protected/);
  const gem={shape:981,frame:1,id:7,x:1767,y:2784,z:0};
  assert.equal(next(1767,2786,{cube:true,prism:true},{objects:[gem]}).focus.id,gem.id);
  assert.equal(next(1783,2863,{cube:true,contact:[248]}).face,Math.PI);
});

test('Hook’s chest requires the inside of the room and the gaming room exit faces north',()=>{
  const chest={shape:522,id:4,x:1474,y:2018,z:0,locked:true};
  const room={objects:[chest],caveGuide:()=>({x:1468,y:2022})};
  const seek=()=>({quarters:true,picks:true});
  const west=next(1471,2018,seek(),room,'hook');
  assert.equal(west.y,2022);
  assert.equal(west.focus,undefined);
  const inside=next(1475,2020,seek(),room,'hook');
  assert.equal(inside.focus.id,chest.id);
  assert.match(inside.pause,/lockpick/);
  assert.equal(next(1511,1969,{blackGate:true,point:{}},room,'black-gate').face,0);
  for(const override of [{caveMarker:{name:'Cave marker'}},{vision:true},{ship:{}},{z:1}]){
    assert.equal(next(1475,2020,seek(),{...room,...override},'hook'),undefined);
    assert.equal(next(1767,2794,search(),override),undefined);
    assert.equal(next(647,990,search(),override),undefined);
  }
});
