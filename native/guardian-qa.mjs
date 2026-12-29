import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';

export async function checkGuardian(game,audio){
  // Isolate the original speech track in the mixer. Iolo's double-click
  // moves us one step south of the voice trigger on the road out of Trinsic.
  const fs=game.FS,cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  let config=fs.readFile(cfg,{encoding:'utf8'})
    .replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>')
    .replace('<midi><enabled>yes','<midi><enabled>no')
    .replace('<effects><enabled>yes','<effects><enabled>no');
  if(!audio)config=config.replace(/<audio>\s*<enabled>yes/,'<audio><enabled>no');
  fs.writeFile(cfg,config);
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const move=[0x14,...push(2059),...push(1015),0x1e,3,0,...push(-357),0x39,0x3e,0,2];
  const body=[0x48,0x13,0x22,0x05,move.length,0,...move,0x25];
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  game.play();
  while(!world().ready||world().locked)await delay(20);
  assert.equal(game._u7_fp_use(sceneSnapshot(game).objects.find(o=>o.npc===1).id),1);
  while(world().y!==2059||world().locked)await delay(20);

  const captions=[],journal=[];
  let modal=false,heard=false;
  game.fpGuardian=(text,ms)=>captions.push({text,ms});
  game.fpStatement=(face,name,text)=>journal.push({face,text});
  game.fpConversationEnded=()=>journal.push('end');
  game.fpWaiting=active=>{if(active)modal=true;};
  game.fpLine=()=>{modal=true;};
  const deadline=Date.now()+5000;
  game._u7_fp_move(0,-1,0,0);
  do{
    await delay(20);
    assert.ok(!modal&&!world().locked,'Guardian speech should never take control');
    assert.ok(Date.now()<deadline,'A single move command should carry the Avatar past the trigger');
    if(audio&&captions.length)heard||=game.SDL2.audio.currentOutputBuffer?.getChannelData(0).some(v=>Math.abs(v)>.001);
  }while(world().y>2054);
  game._u7_fp_move(0,0,0,0);
  assert.equal(captions.length,1);
  const [{text,ms}]=captions;
  assert.ok(text.trim());
  assert.deepEqual(journal,[{face:277,text},'end']);
  if(audio){
    assert.ok(ms>3000&&ms<5000,'Expected the duration of speech track 29');
    assert.ok(heard,'The speech track should reach the mixer');
  }else assert.equal(ms,0);
}
