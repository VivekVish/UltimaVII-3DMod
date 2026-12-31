import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {drawStoneMap,stonePlace,stoneLocation} from '../dist/first-person/stone-map.js';
import {carriedStones} from '../dist/first-person/virtue-stones.js';
import {markSpell,recallSpell} from '../dist/first-person/spells.js';

test('the picker includes unlocked bags and keeps separate stones of the same colour',()=>{
  const marked={id:1,shape:330,frame:4,destination:{x:0,y:42,z:0,map:0}};
  const blank={id:2,shape:330,frame:4};
  const items=[{shape:877},marked,{contents:[{contents:[blank]}]},
    {locked:true,contents:[{...marked,id:3}]}];
  assert.deepEqual(carriedStones(items,markSpell),[blank,marked]);
  assert.deepEqual(carriedStones(items,recallSpell),[marked]);
});

test('the stored destination determines the location and sextant reading',()=>{
  assert.equal(stonePlace(null),'Unmarked');
  assert.equal(stonePlace({x:2680,y:1162,z:0,map:0}),'Shrine of Honesty');
  assert.match(stoneLocation({x:937,y:1174,z:0,map:0}),/^Castle Britannia · 4° S\s+0° E$/);
  assert.match(stoneLocation({x:824,y:1443,z:0,map:0}),/^Britain · 30° S\s+10° W$/);
});

test('a late atlas render highlights only the latest stone without altering the atlas',async t=>{
  const saveDir=mkdtempSync(join(tmpdir(),'stone-map-'));
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir,width:1280,height:720});
  t.after(()=>{w.happyDOM.close();rmSync(saveDir,{recursive:true,force:true});});
  await w.titleArt;
  const plate=document.createElement('canvas'),preview=document.createElement('canvas');
  const atlas={plate:()=>plate},paper=plate.getContext('2d');
  paper.fillStyle='#204060';paper.fillRect(0,0,plate.width,plate.height);
  plate.setAttribute('aria-busy','true');
  let paints=0;
  w.invalidateOverlay=()=>paints++;
  const a={x:2040,y:480,map:0,z:0},b={x:1200,y:2160,map:0,z:0};
  drawStoneMap(preview,a,atlas);
  drawStoneMap(preview,b,atlas);
  assert.ok(preview.hasAttribute('aria-busy'));
  plate.removeAttribute('aria-busy');
  plate.dispatchEvent(new Event('charted'));
  assert.equal(paints,1);
  assert.ok(!preview.hasAttribute('aria-busy'));
  const pixel=({x,y})=>Array.from(preview.getContext('2d').getImageData(
    preview.width*x/3072,preview.height*y/3072,1,1).data);
  const sea=[32,64,96,255];
  assert.deepEqual(pixel(a),sea);
  assert.ok(pixel(b)[0]>240);
  drawStoneMap(preview,a,atlas);
  assert.ok(pixel(a)[0]>240);
  assert.deepEqual(pixel(b),sea);
  assert.deepEqual(Array.from(paper.getImageData(200,23,1,1).data),sea);
});
