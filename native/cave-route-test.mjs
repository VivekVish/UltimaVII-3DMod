import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCaveMap,caveTerrain} from '../dist/first-person/atlas-caves.js';
import {walkingRoute} from '../dist/first-person/footpath.js';
import {caveDestination,placeAt} from '../dist/first-person/atlas.js';
import {orbRoute} from '../dist/first-person/orb.js';
import {honeyArrival} from '../dist/first-person/bee-cave.js';
import {hermitArrival} from '../dist/first-person/journal-yew.js';
import {destardArrival} from '../dist/first-person/journal-destard.js';
import {guideToContact} from '../dist/first-person/journal-quests.js';
import {despiseLeg} from '../dist/first-person/despise-trail.js';
import {fireArrival} from '../dist/first-person/journal-fire.js';
import {sistersTrail} from '../dist/first-person/journal-sisters.js';

// Chart the next stretch only as the party walks into view of it.
function cave(x,y,floor,objects=[],blocked=()=>false){
  const map=createCaveMap();
  const footing=(i,j)=>floor(i,j)&&!blocked(i,j)?0:-1;
  const walker=walkingRoute(null,footing,undefined,map);
  let state={x,y,z:0,map:0,dungeon:true,hp:20,revision:1,objects},scene,time=0;
  function survey(){
    if(!scene||Math.max(Math.abs(state.x-scene.x),Math.abs(state.y-scene.y))>=8){
      const cells=[];
      for(let j=-20;j<=20;j++)for(let i=-20;i<=20;i++)cells.push(floor(state.x+i,state.y+j)?1:48);
      scene={...state,radius:20,cells};
      map.survey(scene);
      walker.survey(objects);
    }
    map.walk(state);
  }
  survey();
  function move(x,y){
    state={...state,x,y};
    survey();
  }
  function follow(yaw,quest){
    for(let i=0;i<500;i++){
      let turn;
      if(!walker.running){
        turn=quest?.(state);
        if(turn?.pause)return turn;
        assert.ok(walker.explore(state,yaw,time,turn),'start at '+[state.x,state.y]);
      }
      const step=walker.update(state,caveDestination(state,map.waypoint,map),time+=.15);
      if(step.replan)continue;
      if(step.message)return step;
      const {dx,dy}=step;
      assert.equal(Math.max(Math.abs(dx),Math.abs(dy)),1);
      if(turn?.crossing){
        assert.equal(caveTerrain(map,state.x+dx,state.y+dy),'threshold');
        return step; // The engine supplies the next position, across the dungeon.
      }
      function check(x,y){
        assert.ok(['floor','trail'].includes(caveTerrain(map,x,y)),'charted floor at '+[x,y]);
        assert.equal(footing(x,y),0,'live footing at '+[x,y]);
      }
      if(dx&&dy){check(state.x+dx,state.y);check(state.x,state.y+dy);}
      check(state.x+dx,state.y+dy);
      move(state.x+dx,state.y+dy);
    }
    assert.fail('Route did not finish');
  }
  return {follow,move,map,walker,get at(){return state;},get time(){return time;}};
}

test('Unmarked P rounds consecutive left and right bends on newly charted floor',()=>{
  for(const width of [1,3,5,8,11]){
    const r=Math.floor(width/2),within=(n,c)=>n>=c-r&&n<c-r+width;
    const floor=(x,y)=>within(x,400)&&y>=540-r&&y<=559||
      within(y,540)&&x>=380-r&&x<400-r+width||within(x,380)&&y>=517&&y<540-r+width;
    for(const yaw of [0,-Math.PI/6,Math.PI/6]){
      const run=cave(400,559,floor);
      run.follow(yaw);
      assert.equal(run.at.y,517,'width '+width+' heading '+yaw);
      assert.ok(within(run.at.x,380));
    }
  }
});

test('A closed circuit stops when the party comes back to the same bend',()=>{
  const loop=cave(400,540,(x,y)=>
    (x===380||x===400)&&y>=520&&y<=540||(y===520||y===540)&&x>=380&&x<=400);
  loop.follow(0);
  assert.deepEqual([loop.at.x,loop.at.y],[400,520]);
  assert.ok(loop.time>80*.15);
});

test('A hairpin around a thin divider works on both new and previously explored floor',()=>{
  for(const gap of [1,2]){
    const end=400-gap-1;
    const floor=(x,y)=>y>=520&&y<=545&&(x===400||x===end||y===520&&x>=end&&x<=400);
    const first=cave(400,545,floor);
    first.follow(0);
    assert.deepEqual([first.at.x,first.at.y],[end,545]);
    first.follow(0);
    assert.deepEqual([first.at.x,first.at.y],[400,545]);
  }
});

test('A shallow recess opposite a through passage does not make a fork',()=>{
  for(const side of [-1,1]){
    const run=cave(400,540,(x,y)=>x===400&&y>=520&&y<=540||
      y===520&&(x-400)*side>=-4&&(x-400)*side<=20);
    run.follow(0);
    assert.deepEqual([run.at.x,run.at.y],[400+side*20,520]);
  }
});

test('Unequal branches only need a choice when there is no direction to follow',async()=>{
  const floor=(x,y)=>x===400&&y>=520||y===520&&x>=393&&x<=411;
  const run=cave(400,540,floor);
  const stop=run.follow(0);
  assert.equal(stop.fork,true);
  assert.match(stop.message,/Choose a passage/);
  for(const x of [393,411]){
    assert.ok(run.map.mark(x,520));
    const path=await run.walker.plan(run.at,run.map.waypoint);
    assert.equal(path.at(-1).x,x);
    assert.equal(path[1].x,400+Math.sign(x-400));
  }
  run.map.mark(null);
  const turn=run.follow(0,at=>at.x===411?{pause:'east'}:{x:411,y:520,range:0});
  assert.equal(turn.pause,'east');
});

test('Unmarked P pauses at forks, obstructions and fields but passes nearby enemies',()=>{
  const floor=(x,y)=>x===400&&y>=520||y===520;
  const fork=cave(400,540,floor);
  assert.match(fork.follow(0).message,/Choose a passage/);
  assert.deepEqual([fork.at.x,fork.at.y],[400,520]);
  const blocked=cave(400,540,floor,[],(x,y)=>y===530);
  assert.match(blocked.follow(0).message,/Path blocked/);
  assert.equal(blocked.at.y,531);
  const field=cave(400,540,floor,[{x:400,y:530,z:0,w:1,d:1,h:1,shape:895}]);
  field.follow(0);
  assert.equal(field.at.y,531);
  const danger=cave(400,540,floor,[{x:401,y:520,z:0,hostile:true,hp:5,schedule:0,incomingMs:100}]);
  assert.match(danger.follow(0).message,/Choose a passage/);
  assert.equal(danger.at.y,520);
});

// Simplified corridors with two competing branches at the entrance,
// blind side passages, a rock in the lane and a second honey chamber.
const lanes=[
  [390,532,393,559],[372,532,411,539],[404,484,411,535],[372,516,379,536],
  [324,516,395,523],[324,500,331,523],[308,500,331,507],[308,484,315,507],
  [196,484,315,491],[292,468,299,507],[196,452,203,491],[164,452,235,459],[164,456,187,475]
];
const hive=(x,y)=>lanes.some(([l,t,r,b])=>x>=l&&x<=r&&y>=t&&y<=b);
const seek=at=>{
  const step={honey:'search'};
  honeyArrival(step,at);
  return step.caveTurn;
};
const honey={x:228,y:453,z:0,shape:772,id:7,movable:true};
test('Tracked honey route takes the west turns, aims at loose honey and can retrace the trail',async()=>{
  const run=cave(392,557,hive,[honey],(x,y)=>x===307&&y===488||x===376&&y===536);
  assert.equal(run.follow(Math.PI,seek).focus.id,honey.id);
  assert.ok(run.map.mark(392,557));
  const marker=run.map.waypoint;
  assert.ok(await run.walker.plan(run.at,marker));
  assert.ok(run.walker.begin(run.at,marker,run.time));
  assert.match(run.follow(0).message,/Arrived/);
  assert.deepEqual([run.at.x,run.at.y],[392,557]);
});

test('Resume from a blind spur and reach the other chamber when the first is empty',()=>{
  const run=cave(296,506,hive,[{...honey,x:170,y:467}]);
  assert.equal(run.follow(0,seek).focus.x,170);
});

test('The hermit quest takes the eastern branch and stops by Papa',()=>{
  const run=cave(392,557,hive,[{npc:241,x:407,y:505,z:0}],(x,y)=>x===407&&y===505);
  const end=run.follow(-Math.PI/2,at=>{
    const step={hermits:true};
    hermitArrival(step,at);
    return step.caveTurn;
  });
  assert.match(end.pause,/Papa/);
  assert.ok(Math.hypot(run.at.x-407,run.at.y-505)<8);
});

test('The Vesper mine label can end before the trail, but a gate still separates markers',async()=>{
  const floor=(x,y)=>x===2039&&y>=963&&y<=985;
  const run=cave(2039,963,floor);
  run.follow(Math.PI);
  assert.ok(run.map.mark(2039,963));
  const pin=run.map.waypoint;
  assert.equal(caveDestination(run.at,pin,run.map),pin);
  assert.ok(await run.walker.plan(run.at,pin));
  assert.ok(run.walker.begin(run.at,pin,run.time));
  assert.match(run.follow(0).message,/Arrived/);
  const gate={shape:776,x:2039,y:975,z:0,w:1,d:1,h:1};
  const split=cave(2039,977,floor,[gate]);
  assert.ok(split.map.mark(2039,967));
  assert.equal(caveDestination(split.at,split.map.waypoint,split.map),undefined);
});

test('Deceit routes retain their temporary marker on refresh and stop inside the meadow arch',async()=>{
  for(const witness of [15,48,107]){
    const camp=witness!==107,x=camp?2616:2695,y=camp?1096:943;
    const arch={shape:959,x:x+2,y:y+1,z:5,w:4,d:1,h:1};
    const run=cave(x,y,(a,b)=>a===x&&b>=y-24&&b<=y+4,camp?[]:[arch]);
    run.follow(0);
    function quest(at){
      const step={witness};
      sistersTrail(run.map,{...at,caveMarker:run.map.waypoint},step);
      return step.leg;
    }
    const leg=quest(run.at);
    assert.ok(leg?.instruction&&Number.isFinite(leg.turn));
    if(!camp)assert.equal(leg.y,943);
    run.map.followLeg(leg);
    assert.equal(quest({...run.at,y:leg.y-1}),leg);
    assert.ok(await run.walker.plan(run.at,leg));
    assert.ok(run.walker.begin(run.at,leg,run.time));
    assert.equal(run.follow(0).message,leg.instruction);
    assert.ok(run.map.mark(x,y-8));
    assert.equal(quest({...run.at,y:y-20}),undefined);
  }
});

function sphere(at,enchanted=false){
  const step={point:{name:'Serpent’s Spine'},enchanted};
  guideToContact({id:'generators',steps:[step]},()=>-1,at,'generators');
  return step.caveTurn;
}

const gallery=(x,y)=>x>=562&&x<=574&&y>=900&&y<=940&&
  !(x>=567&&x<=572&&y>=902&&y<=905);

test('The isolated Despise gallery offers the Britain gate and leaves the crossing manual',()=>{
  const run=cave(567,927,gallery);
  const at={...run.at,canUseOrb:true};
  assert.equal(placeAt(at),'Despise · Mirror room');
  assert.equal(caveDestination(at,{x:585,y:912,dungeon:true},run.map),undefined);
  assert.equal(sphere({...at,caveMarker:{x:570,y:927}}),undefined);
  assert.equal(sphere({...at,vision:true}),undefined);
  assert.equal(sphere({...at,dungeon:false}),undefined);
  assert.match(sphere({...at,x:563,y:935}).pause,/behind the broken mirror/);
  for(const enchanted of [false,true]){
    const turn=sphere(at,enchanted);
    assert.equal(turn.face,0);
    assert.match(turn.pause,/Britain/);
    assert.equal(orbRoute(placeAt(at),turn.orb).index,0);
  }
  for(const [x,y] of [[566,925],[566,928],[565,934],[570,940],[566,900],[574,900]]){
    const walk=cave(x,y,gallery);
    const stop=walk.follow(Math.PI,s=>sphere({...s,canUseOrb:true}));
    assert.equal(stop.orb,'Britain');
    assert.ok(walk.at.x>=567&&walk.at.y<=927);
  }
});

test('Without the Orb, P stops one step east of the tower mirror and avoids the broken mirror',async()=>{
  const run=cave(565,940,gallery);
  const stop=run.follow(Math.PI,sphere);
  assert.deepEqual([run.at.x,run.at.y,stop.face],[567,930,-Math.PI/2]);
  assert.match(stop.pause,/tower/);
  assert.equal(stop.orb,undefined);
  for(const y of [930,938])for(let j=y-1;j<=y+1;j++)for(let x=564;x<=566;x++)
    assert.equal(caveTerrain(run.map,x,j),'threshold');
  for(let y=933;y<=935;y++)for(let x=563;x<=565;x++)
    assert.equal(caveTerrain(run.map,x,y),undefined);
  assert.ok(run.map.mark(565,940));
  const path=await run.walker.plan(run.at,run.map.waypoint);
  assert.ok(path?.length);
  assert.ok(path.every(({x,y})=>['floor','trail'].includes(caveTerrain(run.map,x,y))));
  for(const [y,edge] of [[930,567],[934,566],[938,567]]){
    const plain=cave(571,y,(i,j)=>i>=562&&i<=573&&j===y);
    plain.follow(-Math.PI/2);
    assert.equal(plain.at.x,edge);
  }
});

test('The first Sphere search turns away from the key door and reaches the west edge of the crossing',()=>{
  const floor=(x,y)=>x>=580&&x<=587&&y>=911&&y<=999||x>=572&&x<=619&&y>=964&&y<=971;
  const door={id:7,door:true,locked:true,shape:270,frame:14,x:585,y:911,z:0,w:4,d:1,h:5};
  const run=cave(582,916,floor,[door]);
  const step=run.follow(0,sphere);
  assert.deepEqual([run.at.x,run.at.y,step.dx],[606,967,1]);
  assert.ok(run.walker.crossed({...run.at,x:647,y:967}));
  assert.notEqual(caveTerrain(run.map,583,967,true),'trail','avoid the poison trigger');
  assert.equal(despiseLeg(run.map,run.at),undefined);
  run.map.survey({...run.at,x:647,y:967,radius:0,cells:[1]});
  assert.equal(despiseLeg(run.map,run.at).turn,Math.PI/2);
  assert.equal(sphere({...run.at,caveMarker:{x:583,y:940}}),undefined);
  assert.equal(sphere({...run.at,vision:true}),undefined);
});

test('The Sphere route takes both teleporters and continues on foot to the caltrops',()=>{
  const run=cave(631,1038,(x,y)=>x>=628&&x<=635&&y>=1012&&y<=1040||
    x>=614&&x<=635&&y>=1012&&y<=1019||x>=612&&x<=619&&y>=970&&y<=1019||
    x>=580&&x<=619&&y>=996&&y<=1003||x>=620&&x<=683&&y>=964&&y<=971||
    x>=676&&x<=683&&y>=964&&y<=1003||x>=676&&x<=699&&y>=980&&y<=987||
    x>=692&&x<=699&&y>=980&&y<=1019||y>=1027&&y<=1211&&x>=580&&x<=731,
    [{shape:756,x:582,y:1211,z:0,w:2,d:8,h:1}]);
  const first=run.follow(Math.PI,sphere);
  assert.deepEqual([run.at.x,run.at.y,first.dx,first.dy],[616,976,0,-1]);
  assert.equal(run.map.tile(582,999),0);
  run.move(647,967);
  assert.ok(run.walker.crossed(run.at));
  const second=run.follow(-Math.PI/2,sphere);
  assert.deepEqual([run.at.x,run.at.y,second.dx,second.dy],[695,1006,0,1]);
  run.move(695,1031);
  assert.ok(run.walker.crossed(run.at));
  assert.match(run.follow(0,sphere).pause,/Jump west/);
  assert.deepEqual([run.at.x,run.at.y],[583,1207]);
});

test('Despise crossings interrupt both passage walking and saved map connections',async()=>{
  for(const [x,y,r] of [[615,967,8],[647,999,8],[695,1015,8],[711,1031,4]]){
    const run=cave(x,y+r+2,(i,j)=>i===x&&Math.abs(j-y)<=r+2);
    run.follow(0);
    assert.equal(run.at.y,y+r+1,'stop short even before the first crossing');
    run.move(x,y-r-1);
    const other={x,y:y+r+1};
    assert.ok(run.map.mark(other.x,other.y));
    run.map.load(run.map.save());
    assert.equal(run.map.connects(run.at,other),false);
    assert.equal(await run.walker.plan(run.at,run.map.waypoint),null);
  }
});

test('Only guided crossings continue from the expected landing, including on a saved return trail',async()=>{
  for(const [x,y,dy,lx,ly,returning] of [
    [616,976,-1,647,967,false],[695,1006,1,695,1031,false],[647,1008,-1,615,999,true]
  ]){
    const run=cave(lx,ly,()=>true);
    const {map,walker,move}=run;
    move(x,y);
    move(x,y-dy);
    map.load(map.save());
    const leg=despiseLeg(map,run.at,returning);
    assert.deepEqual([leg.x,leg.y],[x,y]);
    // An ordinary map pin at exactly the same approach still stops.
    assert.ok(map.mark(x,y));
    for(const guided of [false,true]){
      if(guided){map.mark(null);map.followLeg(leg);}
      assert.ok(await walker.plan(run.at,map.waypoint));
      assert.ok(walker.begin(run.at,map.waypoint,0));
      assert.equal(walker.update(run.at,map.waypoint,.1).dy,dy);
      move(x,y);
      const arrived=walker.update(run.at,map.waypoint,.2);
      if(!guided){
        assert.match(arrived.message,/Arrived/);
        move(x,y-dy);
        continue;
      }
      assert.ok(arrived.replan);
      map.retrace(null);
      assert.ok(walker.explore(run.at,0,.2,leg));
      assert.equal(walker.update(run.at,map.waypoint,.3).dy,dy);
      move(lx,ly);
      assert.ok(walker.crossed(run.at));
      assert.deepEqual(walker.update(run.at,map.waypoint,.4),{replan:true,crossed:true});
      assert.equal(walker.running,false);
    }
  }
});

test('A blocked, cancelled or unexpected crossing never resumes the route',()=>{
  let blocked=true;
  const run=cave(616,958,()=>true,[],()=>blocked);
  const {at,walker}=run,turn=sphere(at),landing={...at,x:647,y:967};
  assert.ok(walker.explore(at,0,0,turn));
  assert.equal(walker.update(at,null,.1).dy,0);
  assert.equal(walker.crossed(landing),false);
  assert.match(walker.update(at,null,2).message,/blocked/);
  blocked=false;
  for(const change of [{x:648},{z:1},{revision:2},{dungeon:false},{vision:true},{x:616,y:959}]){
    assert.ok(walker.explore(at,0,0,turn));
    assert.equal(walker.update(at,null,.1).dy,1);
    const other={...landing,...change};
    assert.equal(walker.crossed(other),false);
    assert.match(walker.update(other,null,.2).message,/paused/);
  }
  assert.ok(walker.explore(at,0,0,turn));
  assert.equal(walker.update(at,null,.1).dy,1);
  walker.stop();
  assert.equal(walker.crossed(landing),false);
  assert.equal(walker.update(landing,null,.2),undefined);
});

test('The Sphere trail advances after teleporting even with both sides and the north loop charted',()=>{
  const floor=(x,y)=>x>=612&&x<=619&&y>=948&&y<=989||x>=612&&x<=683&&y>=964&&y<=971||
    x>=612&&x<=635&&y>=948&&y<=955||x>=628&&x<=635&&y>=932&&y<=955||
    x>=628&&x<=651&&y>=932&&y<=939||x>=644&&x<=651&&y>=935&&y<=971||
    x>=676&&x<=683&&y>=964&&y<=987||x>=676&&x<=699&&y>=980&&y<=987||
    x>=692&&x<=699&&y>=980&&y<=1064;
  const run=cave(616,976,floor);
  const {map,move}=run;
  const landing={x:647,y:967};
  move(647,967);
  move(636,967); // Looking west fills in the seemingly continuous floor.
  assert.equal(sphere(run.at,true).x,647,'turn back east toward the landing');
  move(647,967);
  assert.equal(despiseLeg(map,run.at),undefined);
  assert.equal(map.connects(run.at,{x:616,y:976}),false);
  for(const [x,y] of [[647,953],[647,935],[631,935],[631,951],[616,951],[616,958]])move(x,y);
  assert.ok(map.connects(run.at,landing),'the long way around really does connect');
  assert.equal(sphere(run.at,true).face,Math.PI);
  move(647,967);
  map.load(map.save());
  assert.equal(despiseLeg(map,run.at),undefined,'never retrace to the north side from its own landing');
  const step=run.follow(-Math.PI/2,at=>sphere(at,true));
  assert.deepEqual([run.at.x,run.at.y,step.dy],[695,1006,1]);
  move(695,1031);
  assert.ok(run.walker.crossed(run.at));
  assert.equal(despiseLeg(map,run.at),undefined);
  assert.equal(sphere(run.at,true).y,1064);
  const onward=despiseLeg(map,{...run.at,...landing});
  assert.deepEqual([onward.x,onward.y],[695,1006]);
  assert.match(onward.instruction,/second crossing/i);
  assert.equal(despiseLeg(map,{...run.at,x:616,y:958}),undefined,'keep the north approach local');
});

test('On either side of the firing pillar the party can rejoin the route above the blast',()=>{
  const floor=(x,y)=>x>=580&&x<=587&&y>=964&&y<=998||x>=580&&x<=607&&y>=964&&y<=971||
    x>=566&&x<=571&&y>=980&&y<=998||x>=566&&x<=587&&y>=980&&y<=987||
    x>=566&&x<=619&&y>=996&&y<=1003;
  for(const x of [581,585]){
    const run=cave(x,996,floor);
    assert.equal(run.follow(Math.PI,sphere).dx,1);
    assert.deepEqual([run.at.x,run.at.y],[606,967]);
    for(let y=996;y<=1003;y++)assert.notEqual(caveTerrain(run.map,592,y,true),'trail',
      'turn north before the party reaches the east impact site');
  }
});

test('Despise routes exclude every fireball lane even before a projectile appears',async()=>{
  for(const [dx,dy] of [[1,0],[0,-1],[-1,0],[0,1]]){
    const x=582+12*dx,y=999+12*dy;
    const run=cave(x+3*dy,y-3*dx,()=>true);
    assert.ok(run.map.mark(x-3*dy,y+3*dx));
    const path=await run.walker.plan(run.at,run.map.waypoint);
    const along=p=>(p.x-582)*dx+(p.y-999)*dy;
    const across=p=>Math.abs((p.x-x)*dy-(p.y-y)*dx);
    assert.ok(path.some(p=>along(p)>16),'go around the explosion at the end of the shot');
    assert.ok(path.every(p=>along(p)>16||across(p)>2));
  }
  const lane=cave(592,999,(x,y)=>x>=585&&x<=619&&y>=996&&y<=1003||
    x>=612&&x<=619&&y>=975&&y<=1003);
  assert.equal(lane.follow(-Math.PI/2,sphere).dy,-1,'can step out of the line of fire');
  const corridor=cave(601,999,(x,y)=>x>=585&&x<=601&&y===999);
  corridor.follow(-Math.PI/2);
  assert.equal(corridor.at.x,599,'unmarked P stops short of the last exposed tile');
});

test('The Sphere route turns west even with the entire mirror branch open and recovers from the tower',()=>{
  const floor=(x,y)=>
    x>=692&&x<=747&&y>=1092&&y<=1099||x>=724&&x<=731&&y>=1064&&y<=1147||
    x>=708&&x<=730&&y>=1109&&y<=1115||x>=708&&x<=715&&y>=1110&&y<=1129||
    x>=690&&x<=715&&y>=1124&&y<=1130||x>=708&&x<=730&&y>=1142&&y<=1147||
    x>=708&&x<=715&&y>=1144&&y<=1163||x>=692&&x<=715&&y>=1156&&y<=1163||
    x>=692&&x<=699&&y>=1158&&y<=1183;
  for(const [x,y] of [[727,1080],[723,1099],[733,1098],[727,1115],[727,1117],[720,1146],[708,1150],[696,1183]]){
    const run=cave(x,y,floor);
    const stop=run.follow(Math.PI,at=>at.x<=699&&at.y<1131?{pause:'west'}:sphere(at));
    assert.equal(stop.pause,'west','rejoin from '+[x,y]);
    assert.ok(run.at.y>=1124);
    if(y<1116)for(let i=724;i<=731;i++)
      assert.notEqual(run.map.tile(i,1116),8,'stay north of the open doorway');
  }
});

test('P rejoins the Sphere route on connected floor and stops at a disconnected branch',()=>{
  const spur=cave(736,1105,(x,y)=>y===1105&&x>=728&&x<=740);
  const at={...spur.at,caveMap:spur.map};
  assert.deepEqual(sphere(at),{x:732,y:1105,range:0});
  assert.equal(sphere({...at,caveMarker:{x:740,y:1105}}),undefined);
  const isolated=cave(736,1105,(x,y)=>y===1105&&x>=733&&x<=740);
  assert.match(sphere({...isolated.at,caveMap:isolated.map}).pause,/cave map/);
});

test('Tower guidance returns downstairs and surface P avoids the hidden mirror only on its own floor',async()=>{
  const at={x:674,y:1214,z:6,dungeon:false,map:0};
  const step={point:{name:'Serpent’s Spine'}};
  guideToContact({id:'generators',steps:[step]},()=>-1,at,'generators');
  assert.deepEqual([step.approach.x,step.approach.y,step.approach.z],[696,1181,0]);
  for(const z of [0,6]){
    const walker=walkingRoute({cost:()=>10},()=>z);
    const path=await walker.plan({...at,z},{x:674,y:1209,z,range:0,name:'Marker'});
    assert.equal(path.at(-1).y,1209);
    assert.equal(path.some(p=>Math.abs(p.x-674)<=1&&Math.abs(p.y-1212)<=1),z===0);
  }
});

test('After the Sphere repels the party, P points to the Orb instead of exploring the gallery',()=>{
  const at={x:533,y:1130,z:0,dungeon:true,map:0,canUseOrb:true};
  const step={shrine:true};
  guideToContact({id:'generators',steps:[step]},()=>-1,at,'generators');
  assert.equal(step.caveTurn.face,-Math.PI/4);
  assert.match(step.caveTurn.pause,/Time Lord/);
});

test('The Sphere route turns before the magic lock, stops for the jump and skirts the fire to reach the gate',()=>{
  const south=cave(695,1031,(x,y)=>y>=1027&&y<=1211&&x>=580&&x<=731,[
    {door:true,magicLock:true,shape:270,frame:15,x:729,y:1116,z:0,w:4,d:1,h:5},
    {shape:756,x:582,y:1211,z:0,w:2,d:8,h:1}]);
  assert.match(south.follow(0,sphere).pause,/Jump west/);
  assert.deepEqual([south.at.x,south.at.y],[583,1207]);
  const hall=cave(580,1207,(x,y)=>x>=532&&x<=580&&y>=1126&&y<=1211,[
    {shape:895,x:539,y:1187,z:0,w:8,d:11,h:1},
    {shape:776,x:537,y:1126,z:0,w:4,d:1,h:1}]);
  assert.match(hall.follow(Math.PI,sphere).pause,/red moongate/);
  assert.deepEqual([hall.at.x,hall.at.y],[536,1127]);
  assert.match(sphere(hall.at,true).pause,/hourglass/);
  assert.equal(sphere({...hall.at,y:1124},true),undefined);
});

test('Destard and Love round an occupied turn without relaxing the final approach',()=>{
  const destard=cave(695,1833,(x,y)=>x>=695&&x<=731&&Math.abs(y-1833)<=2||
    Math.abs(x-728)<=2&&y>=1833&&y<=1867,[],(x,y)=>x===728&&y===1833);
  const end=destard.follow(0,at=>{
    if(at.y>1850)return {pause:'south'};
    const step={destard:'seek'};
    destardArrival(step,at);
    return step.caveTurn;
  });
  assert.equal(end.pause,'south');
  const love=cave(2424,1524,(x,y)=>x>=2421&&x<=2442&&y>=1524&&y<=1531||
    x>=2436&&x<=2442&&y>=1494&&y<=1524,[],(x,y)=>x===2439&&y===1527);
  const platform=love.follow(0,at=>{
    const step={fire:{kind:'love',f:{}},point:{x:2182,y:1502}};
    fireArrival({},step,at);
    return step.caveTurn;
  });
  assert.match(platform.pause,/platform/);
  const exit={destard:'report'};
  destardArrival(exit,{...destard.at,x:695,y:1838});
  assert.equal(exit.caveTurn.range,0);
});

test('A quest return faces south without changing a saved marker or revealing an unvisited passage',async()=>{
  const arch={shape:931,x:2810,y:192,z:5,w:4,d:1,h:1};
  const {map,at,walker}=cave(2806,190,(x,y)=>x>=2806&&x<=2809&&y<=192,[arch]);
  assert.ok(map.mark(2808,189));
  const saved=map.save();
  map.retrace(at);
  const archPin=map.waypoint;
  assert.deepEqual([archPin.x,archPin.y,archPin.turn],[2807,192,Math.PI]);
  assert.ok(await walker.plan(at,archPin));
  assert.ok(walker.begin(at,archPin,0));
  const step=walker.update(at,archPin,.15);
  const end=walker.update({...at,x:at.x+step.dx,y:at.y+step.dy},archPin,.3);
  assert.equal(end.turn,Math.PI);
  map.retrace(null);
  assert.deepEqual(map.save(),saved);
  assert.equal(map.waypoint.name,'Cave marker');
});

test('Trial guidance stops at the surface strip and stays with the key after the sword exchange',()=>{
  function trial(x,y,objects=[],f={}){
    const step={fire:{kind:'courage',f},point:{name:'Portal of Courage'}};
    const at={x,y,z:0,dungeon:true,map:0,objects,caveGuide:()=>assert.fail('Already at the interaction')};
    fireArrival({},step,at);
    return step.caveTurn;
  }
  for(const x of [2167,2216])assert.equal(trial(x,1646).face,Math.PI);
  assert.equal(trial(2216,1648,[],{concession:true,gem:true}).face,0);
  const key={x:2248,y:1619,z:2,shape:641,frame:30};
  const here=trial(2248,1623,[key]);
  assert.match(here.pause,/key from the pedestal/);
  assert.equal(here.face,0);
});

test('The Black Gate route respects the missing plank and the current state of the east door',()=>{
  function turn(x,y,objects){
    const step={blackGate:true,innerKey:true};
    guideToContact({id:'black-gate',steps:[step]},()=>-1,{x,y,z:0,dungeon:true,map:0,objects},'black-gate');
    return step.caveTurn;
  }
  assert.match(turn(2597,2777,[]).pause,/water/);
  const door={door:true,shape:376,z:0,x:2713,y:2761,locked:true};
  assert.match(turn(2711,2759,[door]).pause,/key/);
  assert.match(turn(2711,2759,[{...door,locked:false}]).pause,/Open/);
  assert.match(turn(2711,2759,[]).pause,/Continue east/);
});

test('The Guardian hall leads to the bloody tapestry, the hidden switch, then the open gate',()=>{
  function hint(x,y,dungeon,shape){
    const step={blackGate:true,point:{name:'Isle of the Avatar'}};
    const objects=[{x:2619,y:2776,z:0,shape},{x:2600,y:2781,z:0,shape:293},
      {x:2601,y:2780,z:0,shape:912},{x:2577,y:2776,z:1,shape:788,id:8}];
    guideToContact({id:'black-gate',steps:[step]},()=>-1,{x,y,z:0,dungeon,map:0,objects},'black-gate');
    return step;
  }
  const first=hint(2617,2807,false,876);
  assert.deepEqual(first.point,{name:'Tapestry by the bloodstains',x:2602,y:2779});
  assert.equal(first.approach.turn,-Math.PI/2);
  assert.match(hint(2602,2779,false,876).localHint,/west through the tapestry/);
  assert.equal(hint(2580,2777,true,876).caveTurn.focus.id,8);
  const back=hint(2601,2777,false,935);
  assert.deepEqual(back.point,{name:'Open gates',x:2617,y:2777});
  assert.equal(back.approach.turn,0);
});

test('The prison gate holds the route on its plate until the matching grate is down',()=>{
  const gate={shape:876,x:2665,y:2721,z:0,frame:2,w:4,d:1,h:3,solid:true};
  const {at,walker}=cave(2663,2722,()=>true,[gate]);
  const step={blackGate:true};
  guideToContact({id:'black-gate',steps:[step]},()=>-1,at,'black-gate');
  const start=time=>assert.ok(walker.explore(at,0,time,step.caveTurn));
  start(0);
  walker.survey([{...gate,frame:0},{...gate,y:2734,shape:935}]);
  const hold=walker.update(at,undefined,2);
  assert.deepEqual([hold.dx,hold.dy,hold.sliding],[0,0,true]);
  walker.survey([{...gate,shape:935}]);
  assert.ok(walker.update(at,undefined,3).replan);
  assert.equal(walker.running,false);
  walker.survey([gate]);
  start(4);
  assert.match(walker.update(at,undefined,10).message,/still closed/);
  assert.equal(walker.running,false);
  start(11);
  assert.match(walker.update(at,{dungeon:true},12).message,/changed/);
});

test('The lit winch determines which lever P faces for the western cell',()=>{
  for(const [lit,x,y] of [[2648,2644,2698],[2652,2650,2698],[2644,2647,2694]]){
    const objects=[{shape:949,x:lit,y:2691,z:0,engaged:1},{shape:787,x,y,z:2,id:23}];
    const step={blackGate:true};
    guideToContact({id:'black-gate',steps:[step]},()=>-1,{x,y:y+2,z:0,map:0,dungeon:true,objects},'black-gate');
    assert.equal(step.caveTurn.focus.id,23);
    assert.equal(step.caveTurn.face,0);
    assert.match(step.caveTurn.pause,/Press E/);
  }
});

test('The sealed cell points to the body before the key and the inside lever after it',()=>{
  const objects=[
    {shape:845,frame:4,quality:2,z:0,x:2603,y:2734},
    {shape:400,frame:14,z:0,x:2596,y:2726},
    {shape:787,frame:2,quality:2,z:0,x:2602,y:2722}
  ];
  function action(x,y,innerKey){
    const step={blackGate:true,innerKey};
    guideToContact({id:'black-gate',steps:[step]},()=>-1,{x,y,z:0,dungeon:true,map:0,objects},'black-gate');
    return step.caveTurn;
  }
  assert.match(action(2597,2727,false).pause,/body/i);
  assert.match(action(2602,2723,true).pause,/lever/i);
});

test('The southern dining room belongs to the dungeon only underground and a cave marker takes priority',()=>{
  const room={x:2646,y:2888,z:0,map:0,dungeon:true,objects:[]};
  for(const [x,y] of [[2624,2848],[2646,2888],[2687,2895]])
    assert.equal(placeAt({...room,x,y}),'Isle of the Avatar dungeon');
  assert.equal(placeAt({...room,dungeon:false}),'Isle of the Avatar');
  for(const [x,y] of [[2623,2888],[2688,2888],[2646,2896]])
    assert.equal(placeAt({...room,x,y}),'Underground');
  const step={blackGate:true,point:{name:'Shrine of the Codex'}};
  const caveMarker={name:'Cave marker',x:2648,y:2888,dungeon:true};
  guideToContact({id:'black-gate',steps:[step]},()=>-1,
    {...room,caveMarker,caveGuide:()=>assert.fail('A manual marker already has priority')},'black-gate');
  assert.equal(step.point,undefined);
  assert.equal(step.caveTurn,undefined);
});
