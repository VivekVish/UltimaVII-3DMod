// Shared DirectX portrait and full-figure checks. Call after registering the game modules.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {isAbsolute,join,relative,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import * as T from './three.mjs';
import {loadBinary} from './binaries.mjs';

const dist=resolve(import.meta.dirname,'../dist');

function localAssets(){
  const base=pathToFileURL(join(dist,'3d.html'));
  globalThis.fetch=window.fetch=async(input,{signal}={})=>{
    const path=fileURLToPath(new URL(input?.url??input,base));
    const part=relative(dist,path);
    assert.ok(!part.startsWith('..')&&!isAbsolute(part));
    return new Response(await readFile(path,{signal}));
  };
}

export async function studio(t,saveDir){
  const {setupDom}=await import('./dom.mjs');
  const {createCanvas,ImageData}=await import('@napi-rs/canvas');
  const {installRenderer}=await import('./renderer.mjs');
  const side=480;
  setupDom({dist,width:side,height:side,saveDir});
  localAssets();
  const player=loadBinary('player.node');
  const deviceName=player.init(side,side,1,readFileSync(new URL('world.hlsl',import.meta.url),'utf8'));
  const device=installRenderer(player,{deviceName,onFrame(){}});
  const canvas=document.createElement('canvas');
  canvas.id='world';
  canvas.width=canvas.height=side;
  const renderer=new T.WebGLRenderer({canvas,antialias:false});
  assert.ok(renderer.isDirectX12);
  t.after(async()=>{
    renderer.dispose();
    player.close();
    await window.happyDOM.close();
  });
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,12);
  const key=new T.DirectionalLight(0xfff0e4,2.1),edge=new T.DirectionalLight(0xbad6ff,2.6);
  key.position.set(-2,3,3);
  edge.position.set(2,2,-4);
  scene.add(new T.HemisphereLight(0xfffaff,0x918787,1.34),key,edge);
  scene.background=new T.Color(0x182a35);
  const output=createCanvas(side,side);
  return (model,name,portrait=false,fullHeight)=>{
    const eyes=model.userData.eyeHeight;
    const y=portrait?eyes:(fullHeight||2.16)/2;
    camera.zoom=portrait?2.9:fullHeight?1.88/fullHeight:.85;
    camera.position.set(.47,y+.13,5);
    camera.lookAt(0,y,0);
    camera.updateProjectionMatrix();
    scene.add(model);
    renderer.render(scene,camera);
    scene.remove(model);
    device.display();
    const rgba=player.present(1);
    assert.equal(rgba.length,side*side*4);
    // Only the model should differ from the solid background.
    let pixels=0;
    for(let i=0;i<rgba.length;i+=4){
      const delta=Math.abs(rgba[i]-rgba[0])+Math.abs(rgba[i+1]-rgba[1])+Math.abs(rgba[i+2]-rgba[2]);
      if(delta>20)pixels++;
    }
    assert.ok(pixels>800,name+' produced an empty frame');
    output.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba),side,side),0,0);
    writeFileSync(join(saveDir,name+'.png'),output.toBuffer('image/png'));
  };
}
