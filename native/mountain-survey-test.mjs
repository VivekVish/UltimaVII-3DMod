import test from 'node:test';
import assert from 'node:assert/strict';
import {mountainSurvey} from '../dist/first-person/mountain-survey.js';

test('A mountain crossing both map seams keeps its footprint and uses cached world records',()=>{
  const tfa=new Uint8Array(1024*3);
  tfa[180*3]=1<<5;
  tfa[180*3+2]=7|(7<<3);
  tfa[197*3]=5<<5;
  tfa[197*3+2]=1|(3<<3);
  let chunks=0,tiles=0;
  function fixed(x,y,place){
    chunks++;
    if(x===0&&y===0)place(0,0,5,180|(7<<10));
  }
  function packed(x,y){
    tiles++;
    if(x===3071&&y===3071)return 197|(32<<10);
    return x&1?49:306; // Flat stone and trees never become peaks.
  }
  const mountains=mountainSurvey(null,{packed},tfa,fixed);
  const cap={name:'mountain',shape:180,frame:7,x:0,y:0,z:5,w:8,d:8,h:1};
  const outcrop={name:'mountain',shape:197,frame:32,x:-1,y:-1,z:0,w:4,d:2,h:5};
  assert.deepEqual(mountains(0,0,1),[outcrop,cap]);
  assert.deepEqual(mountains(3065,3065,0),[{...cap,x:3072,y:3072}]);
  assert.deepEqual(mountains(3064,3065,0),[]);
  assert.deepEqual(mountains(0,0,1),[outcrop,cap]);
  assert.equal(chunks,4);
  assert.equal(tiles,4*16*16);
});
