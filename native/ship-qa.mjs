import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {hullCenter,vehicleHelm} from '../dist/first-person/voyage.js';
import {planDock} from '../dist/first-person/docking.js';

export async function checkShip(game,passenger=false){
  // Replace only Iolo’s double-click in memory. Give the Avatar the deed
  // to the Golden Ankh and start on deck at the pier south of Vesper.
  const fs=game.FS,cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const setup=[
    0x14,0x13,...push(44),...push(797),0x13,0x39,0x2c,0,5,
    0x13,...push(1306),...push(2188),0x1e,3,0,...push(-357),0x39,0x3e,0,2
  ];
  const body=[0x48,0x13,0x22,0x05,setup.length,0,...setup,0x25];
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const use=find=>assert.equal(game._u7_fp_use(sceneSnapshot(game).objects.find(find).id),1);
  game.play();
  while(!world().ready||world().locked)await delay(20);
  use(o=>o.npc===1);
  while(world().x!==2188||world().locked)await delay(20);
  assert.ok(game._u7_fp_party_has(797,-1,44));
  if(passenger){
    game._u7_fp_coop(1);
    game._u7_fp_guest(1,1,-1,0,0,0);
    while(world().players.length<2)await delay(20);
  }

  // Advance SDL's clock once per poll, enough for a diagonal at speed.
  const clock=Date.now;
  let now=clock(),polls=0;
  Date.now=()=>now;
  Object.defineProperty(game,'fpHurry',{configurable:true,get(){polls++;return false;}});
  async function tick(ms=120){
    const before=polls;
    now+=ms;
    while(polls===before)await delay(5);
    return world();
  }
  try{
    use(o=>o.shape===251&&o.quality===44);
    for(let n=0;n<30&&!world().ship;n++)await tick(200);
    assert.equal(world().ship?.dir,2);
    if(passenger){
      game._u7_fp_guest(1,1,-1,0,3,0);
      for(let n=0;n<10&&!world().players[1]?.aboard;n++)await tick();
    }
    const survey=()=>{
      const scene=sceneSnapshot(game);
      scene.cells=game.fpGround;
      return scene;
    };
    const helm=vehicleHelm();
    function sail(yaw,run=1,ms){
      const {dx,dy,maneuver,stride}=helm.move(world(),yaw,1,0,survey());
      game._u7_fp_move(dx,dy,run,Number(maneuver),0,stride);
      return tick(ms);
    }

    // The pier blocks the stern. Slide east instead of turning through
    // it and check that the docking planner can still bring us back.
    const pier=world().ship,away=await sail(Math.PI/2);
    assert.equal(helm.bearing,null);
    assert.equal(away.ship.dir,2);
    assert.equal(away.ship.x,pier.x+1);
    const {path}=planDock(away,survey(),game._u7_fp_footing);
    assert.deepEqual(path.map(p=>[p.dx,p.dy]),[[-1,0]]);

    // Clear the pier and turn east. Now head one tile east for every
    // three north. The pilot moves on the turn, so measure at the pivot.
    game._u7_fp_move(0,1,1,0);
    for(let n=0;n<28;n++)assert.ok(!(await tick()).ship.blocked);
    const {ship}=await sail(Math.PI/2),start=hullCenter(ship);
    assert.equal(ship.dir,1);
    const course=Math.atan2(1,3);
    for(let n=1;n<=9;n++){
      // 160 ms times sqrt(10)/3, even on a diagonal correction. An
      // ordinary sideways maneuver would take 336 ms on that step.
      const {ship}=await sail(course,0,n===1?120:1),{x,z}=hullCenter(ship);
      assert.equal(helm.bearing,course);
      assert.equal(ship.dir,0);
      assert.deepEqual([x-start.x,z-start.z],[Math.round(n/3),-n]);
      assert.deepEqual(hullCenter((await tick(168)).ship),{x,z});
    }
    game._u7_fp_move(0,0,0,0);
    if(passenger){
      const [host,guest]=world().players;
      assert.ok(host.aboard&&guest?.aboard);
      assert.notEqual(guest.id,host.id);
      assert.equal(host.vehicle,world().ship.id);
      assert.equal(guest.vehicle,host.vehicle);
      assert.notDeepEqual([guest.x,guest.y,guest.z],[host.x,host.y,host.z],'separate deck positions');
      const passenger=JSON.parse(game.ccall('u7_fp_guest_state','string',['number','number'],[1,0]));
      assert.equal(passenger.hero.id,guest.id);
      assert.equal(passenger.ship.pilot,0);
      assert.ok(game._u7_fp_travel_to(0,1,guest.id)<0);
    }
    assert.equal(game._u7_fp_use(world().ship.sail),1);
    assert.ok(!(await tick()).ship);
    if(passenger){
      for(let n=0;n<10&&world().players.length<2;n++)await tick();
      assert.equal(world().players.length,2);
      assert.ok(world().players.every(p=>!p.aboard));
    }
    const sails=sceneSnapshot(game).objects.filter(o=>o.shape===251&&o.quality===44);
    assert.equal(sails.length,2);
    assert.ok(sails.every(o=>o.frame&4));
  }finally{Date.now=clock;}
}
