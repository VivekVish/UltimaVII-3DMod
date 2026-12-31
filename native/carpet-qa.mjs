import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {carpetRoute} from '../dist/first-person/carpet-route.js';
import {vehicleHelm,hullCenter,shipMotion} from '../dist/first-person/voyage.js';
import {terrainReader} from '../dist/first-person/surface-chart.js';
import {mountainSurvey} from '../dist/first-person/mountain-survey.js';

// Compare the distant survey with Exult at the foot of the Serpent's
// Spine, including the raised caps, the lower rocks and a cave entrance.
function checkMountains(game){
  const {x,y,radius,objects}=sceneSnapshot(game);
  const mountains=mountainSurvey(game.FS,terrainReader(game.FS));
  const live=objects.filter(o=>o.name==='mountain');
  assert.ok(live.some(o=>!o.z)&&live.some(o=>o.z&&o.w===8)&&live.some(o=>o.shape===931));
  const describe=o=>[o.x,o.y,o.z,o.shape,o.frame,o.w,o.d,o.h];
  // The live snapshot includes only anchors inside its square.
  const survey=mountains(x,y,radius).filter(o=>Math.abs(o.x-x)<=radius&&Math.abs(o.y-y)<=radius);
  assert.deepEqual(survey.map(describe).sort(),live.map(describe).sort());
}

async function checkCastleFlight(game,start,tick){
  let state=start;
  async function fly(x,y){
    while(state.x!==x||state.y!==y){
      const dx=Math.sign(x-state.x),dy=Math.sign(y-state.y);
      game._u7_fp_move(dx,dy,1,1);
      const next=await tick(105);
      assert.ok(next.ship?.carpet&&!next.ship.blocked);
      assert.deepEqual([next.x,next.y],[state.x+dx,state.y+dy]);
      state=next;
    }
  }
  const scene=()=>sceneSnapshot(game).objects;
  const routeTo=(x,y)=>carpetRoute(state,{x,y},game._u7_fp_landing,0).update(state,0,scene());
  const tower=()=>scene().filter(o=>o.shape===1014&&o.z===10&&o.x>=880&&o.x<=895&&o.y>=1120&&o.y<=1135)
    .map(o=>[o.id,o.x,o.y,!!o.aboard]).sort();
  const roof=tower();
  assert.equal(roof.length,16);
  await fly(879,1128);
  assert.equal(routeTo(935,1128).dx,1);
  await fly(891,1128);
  assert.deepEqual(tower(),roof);
  // A solid barrel on the same roof must still block a sideways step.
  assert.ok(scene().some(o=>o.shape===819&&o.x===891&&o.y===1130&&o.z===11));
  game._u7_fp_move(0,1,1,1);
  state=await tick(105);
  assert.ok(state.ship.blocked);
  assert.deepEqual([state.x,state.y],[891,1128]);
  await fly(910,1128);
  assert.deepEqual(tower(),roof);

  // Nothing below lift ten stops a landing here. All 72 tiles are
  // covered by the keep's upper floor at eleven.
  await fly(935,1148);
  assert.equal(state.ship.ground,'2'.repeat(72));
  assert.ok(!state.ship.landable);
  const site=game._u7_fp_landing(state.x,state.y);
  assert.ok(site>=0&&site!==state.x+4096*state.y);
  const turn=routeTo(935,1210);
  assert.equal(turn.maneuver,false);
  game._u7_fp_move(turn.dx,turn.dy,1,0);
  state=await tick(105);
  assert.equal(state.ship.dir,2);
  assert.ok(!state.ship.blocked);

  // Cross the gatehouse, including the sconces and the separate beam.
  await fly(936,1190);
  await fly(936,1232);
  await fly(936,1244);
  assert.ok(scene().some(o=>o.shape===277&&o.x===938&&o.y===1230&&o.z===10&&!o.aboard));
}

export async function checkCarpet(game,castle=false){
  // Replace Iolo's double-click in memory to visit the original carpet.
  // Boarding, flight and the landing probe all run in the shipped engine.
  const fs=game.FS,cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const create=(shape,x,y,z)=>[...push(shape),0x39,0x24,0,1,
    ...push(z),...push(y),...push(x),0x1e,3,0,0x39,0x26,0,1];
  const travel=(x,y)=>[0x14,...push(y),...push(x),0x1e,3,0,...push(-357),0x39,0x3e,0,2];
  const move=travel(624,1049);
  // Move the original barge to the clearing west of Castle Britannia
  // before boarding, so the test can start at the moat.
  if(castle)move.push(0x14,...push(1129),...push(868),0x1e,3,0,...push(-356),0x38,0x58,0,1,
    0x39,0x3e,0,2,...travel(862,1126),...create(819,891,1130,11));
  // Stationary dogs cover a seat, straddle the eastern edge and stand clear.
  else move.push(...create(496,628,1051,1),...create(496,631,1051,1),...create(496,624,1055,0));
  const body=[0x48,0x13,0x22,0x05,move.length,0,...move,0x25];
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const use=find=>assert.equal(game._u7_fp_use(sceneSnapshot(game).objects.find(find).id),1);
  game.play();
  while(!world().ready||world().locked)await delay(20);
  use(o=>o.npc===1);
  const dogs=()=>sceneSnapshot(game).objects.filter(o=>o.actor&&o.shape===496);
  const setupDeadline=Date.now()+10000;
  while(world().x!==(castle?862:624)||world().locked||!castle&&dogs().length<3){
    assert.ok(Date.now()<setupDeadline,'Carpet setup timed out');
    await delay(20);
  }
  const initialDogs=castle?[]:dogs().sort((a,b)=>a.x-b.x);
  if(!castle){
    assert.deepEqual(initialDogs.map(o=>[o.x,o.y,o.z]),[[624,1055,0],[628,1051,1],[631,1051,1]]);
    checkMountains(game);
  }

  // SDL reads Date.now. Advance it between engine polls so host load
  // cannot change boarding, flight or landing times.
  const clock=Date.now;
  let now=clock(),polls=0,home;
  Date.now=()=>now;
  Object.defineProperty(game,'fpHurry',{configurable:true,get(){polls++;return false;}});
  async function tick(ms){
    const before=polls;
    now+=ms;
    while(polls===before)await delay(5);
    return world();
  }
  async function advance(ms,dx,dy=0){
    const {x,y}=await tick(ms);
    assert.deepEqual([x-home.x,y-home.y],[dx,dy]);
  }
  async function changeHeight(start,landing){
    const motion=shipMotion(start.ship),deadline=now+1000;
    let y=motion(start.ship,now/1000).y;
    while(now<deadline){
      const state=await tick(20);
      if(!state.locked){
        assert.ok(!state.boarding);
        assert.equal(!!state.ship,!landing);
        assert.ok(Math.abs(y-(landing?0:24))<.15,'camera settled before control returned');
        return state;
      }
      assert.ok(state.ship?.carpet&&state.boarding);
      assert.equal(!!state.ship.descending,landing);
      const next=motion(state.ship,now/1000).y;
      assert.ok(landing?next<=y:next>=y);
      y=next;
    }
    assert.fail(landing?'Landing took over a second':'Takeoff took over a second');
  }
  try{
    const board=world();
    use(o=>o.shape===840&&o.x===board.x&&o.y===board.y);
    const deadline=now+1200;
    let seated;
    do{seated=await tick(20);}while(!seated.ship&&now<deadline);
    assert.ok(seated.ship?.carpet&&seated.boarding&&seated.ship.z===0);
    home=await changeHeight(seated,false);
    assert.equal(home.ship.z,10);
    if(castle)return await checkCastleFlight(game,home,tick);
    const grounded=dogs(),{x,y,w,d}=home.ship;
    for(const original of initialDogs){
      const dog=grounded.find(o=>o.id===original.id);
      assert.ok(dog&&!dog.aboard&&dog.z===0,'Dog stayed on the ground');
      assert.ok(dog.x<=x-w||dog.x-dog.w>=x||dog.y<=y-d||dog.y-dog.d>=y,
        'The entire dog must be clear of the landing area');
      if(!original.z)assert.deepEqual([dog.x,dog.y],[original.x,original.y]);
    }

    // Turn north once, then fly one tile east for every three north.
    // The rider's tile changes during the turn. Track the carpet's center.
    const helm=vehicleHelm(),start=hullCenter(home.ship);
    assert.equal(home.ship.dir,1);
    for(let n=1;n<=6;n++){
      const {dx,dy,maneuver}=helm.move(world(),Math.atan2(1,3),1,0);
      assert.equal(maneuver,n>1);
      game._u7_fp_move(dx,dy,0,Number(maneuver));
      const {ship}=await tick(105),{x,z}=hullCenter(ship);
      assert.equal(ship.dir,0);
      assert.deepEqual([x-start.x,z-start.z],[Math.round(n/3),-n]);
    }
    // Back up to just west of the clearing and turn east into it.
    for(let n=0;n<6;n++){
      const {dx,dy,maneuver}=helm.move(world(),Math.atan2(1,2),-1,0);
      game._u7_fp_move(dx,dy,0,Number(maneuver));
      assert.equal((await tick(105)).ship.dir,0);
    }
    game._u7_fp_move(1,0,0,0);
    await advance(105,0);
    game._u7_fp_move(0,0,0,0);
    await advance(105,0);
    assert.equal(world().ship.dir,home.ship.dir);

    // The first step is immediate. Each step schedules the next one.
    game._u7_fp_move(1,0,0,0);
    await advance(10,1);
    await advance(70,1);
    game._u7_fp_move(1,0,0,1);
    await advance(5,2); // 75 ms forward
    game._u7_fp_move(1,0,1,1);
    await advance(75,3); // same interval with a fixed heading
    await advance(50,4); // Shift
    game._u7_fp_move(-1,1,0,1);
    await advance(50,3,1);
    game._u7_fp_move(-1,-1,0,1);
    await advance(100,3,1);
    await advance(5,2); // 105 ms diagonally

    const route=carpetRoute(world(),home,game._u7_fp_landing,0);
    for(const distance of [2,1]){
      const state=world(),step=route.update(state,0,[]);
      assert.equal(step.approach,distance);
      assert.ok(step.slow&&step.maneuver);
      game._u7_fp_move(step.dx,step.dy,0,1,1+state.x+4096*state.y);
      if(distance===2)await advance(105,1);
      else{
        await advance(230,1);
        await advance(10,0);
      }
    }
    await advance(350,0); // A late frame must not overshoot the clearing.
    assert.match(route.update(world(),1,[]).message,/Clear ground/);
    game._u7_fp_move(0,0,0,0);
    const site=world();
    assert.ok(site.ship.landable);
    assert.equal(game._u7_fp_use(site.ship.sail),1);
    const landed=await changeHeight(site,true);
    assert.deepEqual([landed.x,landed.y,landed.z],[home.x,home.y,seated.z]);
  }finally{
    Date.now=clock;
    delete game.fpHurry;
  }
}
