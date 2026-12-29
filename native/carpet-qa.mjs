import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {carpetRoute} from '../dist/first-person/carpet-route.js';

export async function checkCarpet(game){
  // Replace Iolo's double-click in memory to visit the original carpet.
  // Boarding, flight and the landing probe all run in the shipped engine.
  const fs=game.FS,cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const move=[0x14,...push(1049),...push(624),0x1e,3,0,...push(-357),0x39,0x3e,0,2];
  const body=[0x48,0x13,0x22,0x05,move.length,0,...move,0x25];
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const use=find=>assert.equal(game._u7_fp_use(sceneSnapshot(game).objects.find(find).id),1);
  game.play();
  while(!world().ready||world().locked)await delay(20);
  use(o=>o.npc===1);
  while(world().x!==624||world().locked)await delay(20);
  use(o=>o.shape===840&&o.x===624&&o.y===1049);
  game.fpHurry=true;
  while(!world().ship?.carpet||world().locked)await delay(20);
  const home=world();

  // SDL reads Date.now. Advance it between engine polls so host load
  // cannot change the number of tiles covered in each interval.
  const clock=Date.now;
  let now=clock(),polls=0;
  Date.now=()=>now;
  Object.defineProperty(game,'fpHurry',{configurable:true,get(){polls++;return false;}});
  async function advance(ms,dx,dy=0){
    const before=polls;
    now+=ms;
    while(polls===before)await delay(5);
    const {x,y}=world();
    assert.deepEqual([x-home.x,y-home.y],[dx,dy]);
  }
  try{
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
  }finally{
    Date.now=clock;
    delete game.fpHurry;
  }
}
