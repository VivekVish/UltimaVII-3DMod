import {test} from 'node:test';
import assert from 'node:assert/strict';
import {vehicleHelm,hullCenter,shipMotion,onDeck} from '../dist/first-person/voyage.js';

const rad=Math.PI/180;
const sea=()=>({x:100,y:100,radius:52,cells:new Uint16Array(105*105).fill(0x8000),objects:[]});
function vessel(dir=0,x=100.5,z=100.5){
  const [w,d]=dir%2?[22,6]:[6,22];
  return {dir,w,d,x:x+(w-1)/2,y:z+(d-1)/2,z:0};
}
function advance(ship,{dx,dy,maneuver},steps=1){
  if(!steps)return ship;
  const {x,z}=hullCenter(ship);
  const facing=dx?(dx>0?1:3):(dy>0?2:0);
  return vessel(maneuver?ship.dir:facing,x+dx*steps,z+dy*steps);
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b);

test('Every compass degree gives a straight course and constant forward speed',()=>{
  const scene=sea(),helm=vehicleHelm();
  for(let degree=0;degree<360;degree++){
    let ship=vessel();
    const yaw=degree*rad,start=hullCenter(ship);
    let distance=0;
    // A slow frame can repeat a diagonal. Give shallow courses time
    // to absorb the extra sideways travel without reversing.
    for(const count of [0,1,1,2,1,3,...Array(30).fill(1)]){
      const step=helm.move({ship},yaw,1,0,scene),{x,z}=hullCenter(ship);
      near(helm.bearing,yaw);
      near(x+helm.offset.x,start.x+distance*Math.sin(yaw));
      near(z+helm.offset.z,start.z-distance*Math.cos(yaw));
      distance+=step.stride*count;
      ship=advance(ship,step,count);
    }
    const {x,z}=hullCenter(ship);
    assert.ok(Math.hypot(x-start.x-distance*Math.sin(yaw),z-start.z+distance*Math.cos(yaw))<.51);
    helm.reset();
  }
});

test('The rendered hull follows the exact line between confirmed tiles without predicting a step',()=>{
  const helm=vehicleHelm(),scene=sea(),ship=vessel(),start=hullCenter(ship);
  const motion=shipMotion(ship),yaw=Math.atan2(1,3);
  const step=helm.move({ship},yaw,1,0,scene);
  motion(ship,0,helm.offset,helm.bearing);
  const next=advance(ship,step);
  helm.move({ship:next},yaw,1,0,scene);
  for(const t of [.169,.25,.35,.5]){
    const pose=motion(next,t,helm.offset,helm.bearing);
    near(pose.x-start.x,(start.z-pose.z)/3);
    assert.ok(pose.z>=start.z-1&&pose.z<=start.z);
    if(t===.25)assert.ok(pose.z<start.z&&pose.z>start.z-1);
    if(t===.5)near(pose.z,start.z-1);
  }
});

test('The bow and crew turn smoothly through north and hold course on stop, strafe and reverse',()=>{
  let ship=vessel(),turns=0,previous=0;
  const helm=vehicleHelm(),motion=shipMotion(ship),scene=sea();
  for(let i=0;i<=380;i++){
    const step=helm.move({ship},(i%360)*rad,1,0,scene);
    const pose=motion(ship,i/60,helm.offset,helm.bearing);
    assert.ok(pose.bearing>=previous&&pose.bearing-previous<1.01*rad);
    previous=pose.bearing;
    const {x,z}=hullCenter(ship),angle=ship.dir*Math.PI/2;
    const seat=onDeck({x:x+7*Math.sin(angle),z:z-7*Math.cos(angle)},ship,pose);
    near(seat.x,pose.x+7*Math.sin(pose.bearing));
    near(seat.z,pose.z-7*Math.cos(pose.bearing));
    if(i%10===0){
      const next=advance(ship,step);
      if(next.dir!==ship.dir)turns++;
      ship=next;
    }
  }
  assert.equal(turns,4);
  let time=9;
  for(const [forward,right] of [[0,0],[0,1],[-1,0],[0,-1]]){
    const step=helm.move({ship},1.7,forward,right,scene);
    assert.ok(step.maneuver);
    assert.equal(step.stride,0);
    near(motion(ship,time++,helm.offset,helm.bearing).bearing,380*rad);
  }
  // The docking route releases the manual bearing to line up the plank.
  motion(ship,time++,undefined,null);
  near(motion(ship,time).bearing,2*Math.PI);
});

test('The helm checks both ends of the turn against land, bridge rails and moving traffic',()=>{
  const ship=vessel(),helm=vehicleHelm(),scene=sea();
  // Dry land under the stern at the pivot, but clear after one step east.
  scene.cells[52*105+42]=0;
  assert.ok(helm.move({ship},Math.PI/2,1,0,scene).maneuver);
  assert.equal(helm.bearing,null);
  const rail={x:112,y:100,w:1,d:1,h:1,solid:1,z:4,shape:212};
  const bridge={...sea(),objects:[rail]};
  assert.ok(helm.move({ship},Math.PI/2,1,0,bridge).maneuver);
  const traffic={...rail,actor:1,x:110,z:0};
  const water=sea();
  const turn=o=>helm.move({ship,objects:[o]},Math.PI/2,1,0,water);
  assert.ok(turn(traffic).maneuver);
  assert.equal(turn({...traffic,x:120}).maneuver,false);
  assert.equal(turn({...traffic,aboard:1}).maneuver,false);
  near(helm.bearing,Math.PI/2);
});
