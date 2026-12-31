import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {Window} from 'happy-dom';
import {registerModules} from './modules.mjs';

registerModules(resolve(import.meta.dirname,'../dist'));
const ui=new Window();
Object.assign(globalThis,{window:ui,self:ui,document:ui.document});
globalThis.fetch=async url=>new Response(readFileSync(new URL(url.url??url)));
globalThis.createImageBitmap=async()=>({width:1,height:1});
after(()=>ui.happyDOM.close());
const T=await import('./three.mjs');
const {createPerson}=await import('../dist/first-person/people.js');
const {waterContact}=await import('../dist/first-person/workshop.js');

const point=new T.Vector3();
// Bounds include the metal straps on the outside and inside of the wood.
// Check the actual vertices of both tools throughout the move, including
// the lift back out and the frame where the water level drops.
function clearance(mesh,centre,rotated){
  const p=mesh.geometry.attributes.position;
  let lowest=Infinity;
  for(let i=0;i<p.count;i++){
    point.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).sub(centre);
    const side=Math.abs(rotated?point.x:point.z),end=Math.abs(rotated?point.z:point.x);
    if(side<.86&&end<1.915&&(side>.615||end>1.66))assert.ok(point.y>1,mesh.name+' through rim');
    assert.ok(point.y>.323,mesh.name+' through base');
    lowest=Math.min(lowest,point.y);
  }
  return lowest;
}

async function exercise(t,npc,level,dx,dz,rotated){
  const actor={npc,id:npc,shape:304,actor:1,human:1,schedule:13,frame:32,hp:17,
    x:40+dx,y:50+dz,z:2,tool:994,stock:2,facing:6};
  const model=createPerson(actor);
  t.after(()=>model.userData.dispose());
  const station={x:40,y:50,z:2,w:rotated?2:4,d:rotated?4:2,shape:719,frame:level};
  const centre=new T.Vector3(station.x-(station.w-1)*.5,1,station.y-(station.d-1)*.5);
  const at=waterContact(station,actor);
  model.position.set(actor.x,1,actor.y);
  model.rotation.y=Math.atan2(at.x-actor.x,at.z-actor.y);
  let low=Infinity,steam,last;
  for(let i=0;i<=54;i++){
    if(i===5)actor.frame=43;
    if(i===34){
      station.frame--;
      station.steamAt=p=>steam=p.clone().sub(centre);
    }else delete station.steamAt;
    if(i===41)actor.stock=1;
    // The displayed frame trails the actual interaction while settling
    // from the final step. The native cue still starts the lift in time.
    model.userData.animate(i/60,false,0,i<18?32:actor.frame,false,{actor,station,distance:1});
    model.updateMatrixWorld(true);
    const iron=model.getObjectByName('Workpiece'),tool=model.getObjectByName('Workshop 994');
    const glove=model.getObjectByName('Work glove'),cuff=model.getObjectByName('Leather cuff');
    const hand=glove.getWorldPosition(new T.Vector3());
    assert.ok(tool.getWorldPosition(point).distanceTo(hand)<.001);
    assert.ok(cuff.localToWorld(point.set(0,-1,0)).distanceTo(hand)<.001);
    const jaws=tool.localToWorld(new T.Vector3(.279+.38,0,0));
    assert.ok(iron.localToWorld(point.set(-.455,.034,0)).distanceTo(jaws)<.001);
    clearance(tool,centre,rotated);
    last=clearance(iron,centre,rotated);
    low=Math.min(low,last);
  }
  assert.ok(low<.22+.2*level-.045,'hot metal submerged');
  assert.ok(last>1,'lifted clear before releasing the tongs');
  assert.ok(steam&&Math.abs(steam.y-(.22+.2*level))<.001);
  assert.ok(Math.abs(steam.x)<station.w/2-.38&&Math.abs(steam.z)<station.d/2-.38);
}

test('Menion clears the diagonal corner before dipping the iron',async t=>{
  for(const level of [3,2,1])await exercise(t,192,level,1,1,true);
});
test('shorter reaches work at the side and on a rotated trough',async t=>{
  await exercise(t,87,1,1,0,true);
  await exercise(t,196,2,0,1,false);
});
