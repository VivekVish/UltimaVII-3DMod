import {test} from 'node:test';
import assert from 'node:assert/strict';
import {walkingRoute} from '../dist/first-person/footpath.js';

const start={x:100,y:100,z:0,map:0,objects:[]};
function walk(rows,to){
  const footing=(x,y,z)=>{
    const lift=rows[y-start.y]?.[x-start.x]??-1;
    return lift<0||Math.abs(lift-z)<=1?lift:-1;
  };
  const walker=walkingRoute({cost:()=>10},footing);
  return walker.groundPath(start,to)?.map(({x,y,z})=>[x,y,z])??null;
}

test('Clicking beyond a wall or a shut door never starts a partial walk',()=>{
  for(const barrier of [-1,-2]){
    assert.equal(walk([[0,0,barrier,0]],{x:103,y:100,z:0}),null);
  }
});

test('A ground click routes around a blocked tile without cutting either corner',()=>{
  const path=walk([[0,-1,0],[0,0,0]],{x:102,y:100,z:0});
  assert.deepEqual(path,[[100,101,0],[101,101,0],[102,101,0],[102,100,0]]);
});

test('A stair click follows each lift and must finish on the selected floor',()=>{
  const stairs=[[0,1,2,3]];
  assert.deepEqual(walk(stairs,{x:103,y:100,z:3}),[[101,100,1],[102,100,2],[103,100,3]]);
  assert.equal(walk(stairs,{x:103,y:100,z:2}),null);
});

test('A clear tile under a bridge cannot stand in for the deck above it',()=>{
  const footing=(x,y,z)=>y===100&&x>=100&&x<=103&&(z===0||z===5)?z:-1;
  const walker=walkingRoute({cost:()=>10},footing);
  assert.equal(walker.groundPath(start,{x:103,y:100,z:5}),null);
});
