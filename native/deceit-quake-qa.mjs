import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {friend} from './child-defense-qa.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';

export async function checkDeceitQuake(game){
  // Only change Iolo's double-click in this test profile. Start south of
  // the real quake trigger on the northbound leg of the generator route.
  const fs=game.FS,cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const move=[...friend(1),0x14,...push(965),...push(2761),0x1e,3,0,...push(-357),0x39,0x3e,0,2];
  const body=[0x48,0x13,0x22,0x05,move.length,0,...move,0x25];
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));

  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const quakes=[];
  game.fpQuake=ticks=>{quakes.push(ticks);return 1;};
  game.play();
  while(!world().ready||world().locked)await delay(20);
  assert.equal(game._u7_fp_use(sceneSnapshot(game).objects.find(o=>o.npc===1).id),1);
  while(world().y!==965||world().locked)await delay(20);

  // Issue each direction once. Resending it every poll would hide a
  // dropped key when the quake ends.
  async function walk(dx,dy,arrived){
    const deadline=Date.now()+10000;
    game._u7_fp_move(dx,dy,0,0);
    for(;;){
      await delay(20);
      const state=world();
      assert.ok(!state.locked,'The quake took control of the Avatar');
      if(arrived(state))return state;
      assert.ok(Date.now()<deadline,'Walking stopped at '+[state.x,state.y]);
    }
  }
  await walk(0,-1,s=>s.y<=951);
  assert.deepEqual(quakes,[30],'The three-second earthquake still plays');
  const end=await walk(-1,0,s=>s.x<=2752);
  game._u7_fp_move(0,0,0,0);
  const iolo=end.objects.find(o=>o.npc===1&&o.party);
  assert.ok(iolo&&Math.hypot(iolo.x-end.x,iolo.y-end.y)<5,'Iolo kept up around the corner');
}
