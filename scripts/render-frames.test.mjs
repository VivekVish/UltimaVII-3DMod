import test from 'node:test';
import assert from 'node:assert/strict';
import {renderFrames} from '../dist/first-person/render-frames.js';

function display(native=false){
  const callbacks=new Map();
  let id=0;
  const host={
    window:native?{nativeFrame:{}}:{},
    requestAnimationFrame(draw){callbacks.set(id,draw);return id++;},
    cancelAnimationFrame(id){callbacks.delete(id);}
  };
  const frames=renderFrames(host),times=[];
  function draw(now){times.push(now);frames.request(draw);}
  frames.request(draw);
  function tick(now){
    const current=[...callbacks.values()];
    callbacks.clear();
    for(const callback of current)callback(now);
  }
  return {frames,times,tick,callbacks};
}

test('WebGL averages 60 draws per second across fast and fractional display cadences',()=>{
  for(const hz of [75,85,90,120,144,165,240]){
    const {tick,times}=display();
    for(let i=0;i<hz*10;i++)tick(Math.round(i*10000/hz)/10);
    assert.equal(times.length,600,hz+' Hz');
    for(let i=0;i<times.length;i++){
      const lag=times[i]-i*1000/60;
      assert.ok(lag>=-.51&&lag<=1000/hz+.1,`${hz} Hz, draw ${i}, lag ${lag}`);
    }
  }
});

test('60 Hz and slower displays draw on every refresh with the real timestamps',()=>{
  for(const hz of [30,50,59.94,60]){
    const {tick,times}=display();
    const stamps=Array.from({length:1200},(_,i)=>Math.round(i*10000/hz)/10);
    stamps.forEach(tick);
    assert.deepEqual(times,stamps);
  }
});

test('a hidden window resumes immediately without drawing a backlog',()=>{
  const {tick,times}=display();
  [0,8,2000,2008,2016.7].forEach(tick);
  assert.deepEqual(times,[0,2000,2016.7]);
});

test('a preview coalesces requests and can cancel a deferred draw on close or seek',()=>{
  const {frames,callbacks,times,tick}=display();
  frames.request(()=>assert.fail('duplicate draw'));
  assert.equal(callbacks.size,1);
  tick(0);
  tick(7);
  frames.cancel();
  assert.equal(callbacks.size,0);
  tick(17);
  assert.deepEqual(times,[0]);
  frames.request(t=>times.push(t));
  tick(25);
  assert.deepEqual(times,[0,25]);
});

test('DirectX callbacks pass through without a second frame limit',()=>{
  const {tick,times}=display(true);
  const stamps=[0,15.9,32.2,48,64.9,83.3];
  stamps.forEach(tick);
  assert.deepEqual(times,stamps);
});
