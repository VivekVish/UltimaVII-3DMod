import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {machines} from './cinematics/rituals-fixtures.mjs';
import {generatorQuake} from '../dist/first-person/cinematics/rituals.js';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';

// Use Iolo to reach the real enclosed prism in a disposable game. The
// Tetrahedron's guard spawns after arrival, so a candle defeats him on use.
// Leave the prism, the return trip and the exterior shell scripts intact.
function prepare(fs,x,y,guarded){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const tile=(x,y)=>[0x14,...push(y),...push(x),0x1e,3,0];
  function onUse(id,commands){
    const body=[0x48,0x13,0x22,0x05,commands.length,0,...commands,0x25];
    fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),id&255,id>>8,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
  }
  const move=[...tile(x,y+1),...push(-357),0x39,0x3e,0,2];
  if(guarded){
    move.push(...push(336),0x39,0x24,0,1,...tile(x+1,y+1),0x39,0x26,0,1);
    onUse(336,[0x14,...push(40),...push(230),...push(-356),0x38,0x35,0,4,0x39,0x49,0,1]);
  }
  onUse(0x401,move);
}

export async function checkGenerator(game,id){
  const [flag,shape,x,y,drop,frame,insideX,insideY]=machines[id];
  prepare(game.FS,insideX,insideY,id==='tetra');
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const objects=()=>sceneSnapshot(game).objects;
  const use=o=>assert.equal(game._u7_fp_use(o.id),1);
  async function waitFor(condition,message){
    const deadline=Date.now()+15000;
    while(!condition()||world().locked){
      assert.ok(Date.now()<deadline,message);
      await delay(20);
    }
  }
  game.play();
  await waitFor(()=>world().ready,'Trinsic');
  use(objects().find(o=>o.npc===1));
  await waitFor(()=>world().x===insideX&&world().y===insideY+1,'inside '+id);
  if(id==='tetra'){
    const guarded=()=>objects().some(o=>o.shape===230&&o.actor);
    await waitFor(guarded,'Ethereal monster arrived');
    use(objects().find(o=>o.shape===336&&o.x===insideX+1&&o.y===insideY+1));
    await waitFor(()=>!guarded(),'Ethereal monster defeated');
  }
  const prism=objects().find(o=>o.shape===968&&o.frame===frame&&o.x===insideX&&o.y===insideY);
  assert.ok(prism);
  assert.equal(game._u7_fp_flag(flag),0);

  // As in the carpet test, advance SDL time between engine polls. The
  // quake enters the event queue one poll after the script starts.
  const clock=Date.now,quakes=[],times=[];
  let now=clock(),polls=0,state=world(),scene=objects();
  Date.now=()=>now;
  Object.defineProperty(game,'fpHurry',{configurable:true,get(){polls++;return false;}});
  game.fpQuake=ticks=>{
    quakes.push({ticks,now,recognized:generatorQuake(ticks,state,scene,game._u7_fp_flag)});
    return 1;
  };
  try{
    use(prism);
    const deadline=now+7000;
    while(now<deadline&&times.length<8){
      const before=polls;
      now+=50;
      while(polls===before)await delay(5);
      if(!game._u7_fp_flag(flag))continue;
      state=world();
      scene=objects();
      const parts=scene.filter(o=>o.shape>=shape-2&&o.shape<=shape+1);
      const shell=parts.find(o=>o.shape===shape&&o.x===x&&o.y===y);
      assert.ok(shell);
      assert.equal(parts.length,4);
      assert.ok(parts.every(o=>o.frame===shell.frame),'all four quadrants move together');
      if(shell.frame===times.length-1)continue;
      assert.equal(shell.frame,times.length,'frames advance in order');
      times.push(now);
    }
    assert.deepEqual(quakes.map(q=>q.ticks),[7]);
    assert.ok(quakes[0].recognized,'the 3D sound recognizes the live generator quake');
    assert.equal(times.length,8,'the shell reached frame 7');
    const elapsed=times.slice(1).map(t=>t-quakes[0].now);
    for(const [i,expected] of [200,800,1400,2000,2600,2800,3000].entries()){
      assert.ok(Math.abs(elapsed[i]-expected)<=100,'frame '+(i+1)+' at '+elapsed[i]+' ms');
    }
    assert.deepEqual([state.x,state.y,state.z],[x,drop+2,0]);
    const prize=scene.find(o=>o.id===prism.id);
    assert.deepEqual([prize.shape,prize.frame,prize.x,prize.y,prize.z],[981,frame,x,drop,0]);
  }finally{
    Date.now=clock;
    delete game.fpHurry;
  }
}
