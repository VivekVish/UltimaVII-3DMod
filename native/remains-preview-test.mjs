// Exercise the actual fitted assets, DOM canvases and placement materials
// without opening a graphics device. The stub marks which mesh was drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setImmediate} from 'node:timers/promises';
import {registerModules} from './modules.mjs';
import {setupDom} from './dom.mjs';

const dist=resolve(import.meta.dirname,'../dist');
registerModules(dist);
const T=await import('./three.mjs');
const {createPlacement}=await import('../dist/first-person/placement.js');

test('fitted remains refresh cached copies, the open turntable and the current placement tint',async t=>{
  const saveDir=mkdtempSync(join(tmpdir(),'remains-preview-'));
  const w=setupDom({dist,saveDir,width:1280,height:720});
  t.after(async()=>{await w.happyDOM.close();rmdirSync(saveDir);});
  await w.titleArt;
  globalThis.fetch=async url=>new Response(readFileSync(new URL(url.url??url)));
  const {thumbnail,inspectModel}=await import('../dist/first-person/inventory-art.js');
  const draws=[];
  let released=0;
  globalThis[Symbol.for('u7.dx12')]=canvas=>({
    domElement:canvas,shadowMap:{},
    setSize(width,height){canvas.width=width;canvas.height=height;},
    render(scene,camera){
      const fitted=!!scene.getObjectByName('Monster skull');
      if(!fitted)scene.traverse(o=>{
        if(o.userData.monsterId)o.children[0].geometry.addEventListener('dispose',()=>released++);
      });
      draws.push({zoom:camera.zoom,rotation:scene.children.at(-1).quaternion.clone(),fitted});
      const ctx=canvas.getContext('2d');
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.fillRect(fitted?1:0,0,1,1);
    }
  });
  const body={id:21,shape:762,frame:8,body:true,w:2,d:2,h:1};
  const icon=thumbnail(body),copy=thumbnail(body);
  document.body.append(icon,copy);
  let refreshes=0;
  w.invalidateOverlay=()=>refreshes++;
  const canvas=document.createElement('canvas');
  const inspect=inspectModel(body,canvas),closed=inspectModel(body,document.createElement('canvas'));
  inspect.draw(.4,-.23,1.3);
  closed.dispose();
  const scene=new T.Scene(),placement=createPlacement(scene,body,()=>1);
  const ray=new T.Ray(new T.Vector3(2,3,4),new T.Vector3(0,-1,0));
  placement.update(ray,{x:1,y:2},[]);
  const [mark,figure]=scene.children[0].children;
  assert.deepEqual(draws.map(d=>d.fitted),[false,false]);
  assert.ok(await figure.userData.monsterReady);
  await setImmediate();
  const mesh=figure.getObjectByName('Monster skull');
  assert.equal(mesh.material.opacity,.63);
  assert.ok(mesh.material.emissive.equals(mark.material.color.clone().multiplyScalar(.17)));
  let disposed=0;
  mesh.material.addEventListener('dispose',()=>disposed++);
  placement.dispose();
  assert.equal(disposed,1);
  assert.equal(mesh.material.opacity,1);
  assert.ok(refreshes>0);
  for(const image of [icon,copy,thumbnail(body),canvas]){
    const pixels=image.getContext('2d').getImageData(0,0,2,1).data;
    assert.equal(pixels[3],0,'old silhouette cleared');
    assert.equal(pixels[7],255,'new silhouette painted');
  }
  assert.equal(draws.length,4,'only one cached icon and one open inspector repainted');
  assert.ok(draws.slice(2).some(d=>d.zoom===draws[1].zoom&&d.rotation.equals(draws[1].rotation)));
  assert.equal(released,1,'thumbnail rig released after the final paint');
  inspect.dispose();
  assert.equal(released,2,'turntable rig released on close');
});
