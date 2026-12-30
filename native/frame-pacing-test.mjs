import test from 'node:test';
import assert from 'node:assert/strict';
import {createFramePacer} from './frame-pacing.mjs';

function clock(lateness=0){
  let time=0;
  const waits=[];
  const now=()=>time;
  const advance=ms=>{time+=ms;};
  const player={async waitFrame(us){
    waits.push(us);
    advance(us/1000+lateness);
  }};
  return {now,advance,waits,next:createFramePacer(player,now)};
}

test('fast displays share a 60 FPS budget across rendering, VSync and timer jitter',async()=>{
  for(const hz of [85,120,144,240]){
    const {advance,now,next}=clock(.3);
    for(let i=0;i<600;i++){
      advance(1000/hz);
      await next();
      const error=now()-(i+1)*1000/60;
      assert.ok(error>=0&&error<.302,`${hz} Hz, frame ${i}, drift ${error} ms`);
    }
  }
});

test('slow frames yield to the event loop without adding a delay or accumulating debt',async()=>{
  const {advance,waits,next}=clock();
  let yielded=false;
  setImmediate(()=>{yielded=true;});
  for(const elapsed of [1000/60,1000/30,2000]){
    advance(elapsed);
    await next();
  }
  assert.ok(yielded);
  assert.deepEqual(waits,[]);
  advance(5);
  await next();
  assert.deepEqual(waits,[11667]);
});

test('a long pause during the wait resets the next frame deadline',async()=>{
  const {waits,next}=clock(1000);
  await next();
  await next();
  assert.deepEqual(waits,[16667,16667]);
});
