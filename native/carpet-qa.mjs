import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {carpetHelm,carpetRoute} from '../dist/first-person/carpet-route.js';
import {hullCenter,shipMotion} from '../dist/first-person/voyage.js';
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

export async function checkCarpet(game){
  // Replace Iolo's double-click in memory to visit the original carpet.
  // Boarding, flight and the landing probe all run in the shipped engine.
  const fs=game.FS,cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  // Create real, stationary dogs. One covers a seat, one straddles the
  // eastern edge with its anchor off the carpet, and one is clear of it.
  const createDog=(x,y,z)=>[...push(496),0x39,0x24,0,1,
    ...push(z),...push(y),...push(x),0x1e,3,0,0x39,0x26,0,1];
  const move=[0x14,...push(1049),...push(624),0x1e,3,0,...push(-357),0x39,0x3e,0,2,
    ...createDog(628,1051,1),...createDog(631,1051,1),...createDog(624,1055,0)];
  const body=[0x48,0x13,0x22,0x05,move.length,0,...move,0x25];
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const use=find=>assert.equal(game._u7_fp_use(sceneSnapshot(game).objects.find(find).id),1);
  game.play();
  while(!world().ready||world().locked)await delay(20);
  use(o=>o.npc===1);
  const dogs=()=>sceneSnapshot(game).objects.filter(o=>o.actor&&o.shape===496);
  const setupDeadline=Date.now()+10000;
  while(world().x!==624||world().locked||dogs().length<3){
    assert.ok(Date.now()<setupDeadline,'Dogs did not appear at the carpet');
    await delay(20);
  }
  const initialDogs=dogs().sort((a,b)=>a.x-b.x);
  assert.deepEqual(initialDogs.map(o=>[o.x,o.y,o.z]),[[624,1055,0],[628,1051,1],[631,1051,1]]);
  checkMountains(game);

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
    use(o=>o.shape===840&&o.x===624&&o.y===1049);
    const deadline=now+1200;
    let seated;
    do{seated=await tick(20);}while(!seated.ship&&now<deadline);
    assert.ok(seated.ship?.carpet&&seated.boarding&&seated.ship.z===0);
    home=await changeHeight(seated,false);
    assert.equal(home.ship.z,10);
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
    const helm=carpetHelm(),start=hullCenter(home.ship);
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
