import {test} from 'node:test';
import assert from 'node:assert/strict';
import {carpetRoute} from '../dist/first-person/carpet-route.js';
import {vehicleHelm,hullCenter,onDeck,shipMotion} from '../dist/first-person/voyage.js';

const rad=Math.PI/180;
const rug=()=>({carpet:true,dir:0,w:6,d:12,x:100,y:100,z:10});

test('Waypoint flight clears castle fixtures but respects other obstacles and buildings elsewhere',()=>{
  const east=(x,y,prop)=>{
    const ship={...rug(),id:1,dir:1,w:12,d:6,x,y};
    const state={x,y,ship};
    const route=carpetRoute(state,{x:x+70,y},()=>-1,0);
    return route.update(state,0,[{solid:1,x:x+1,y,z:10,w:1,d:1,h:1,...prop}]).dx;
  };
  const wall={building:1,shape:871,z:6,h:5};
  assert.equal(east(922,1140,wall),1);
  assert.notEqual(east(2716,2823,wall),1);
  assert.equal(east(932,1230,{shape:277,x:938,w:6}),1);
  for(const shape of [435,481])assert.equal(east(939,1200,{shape,z:9,h:2}),1);
  assert.notEqual(east(939,1200,{shape:819,movable:1}),1);
});

test('Manual flight holds arbitrary courses across repeated reads and slow frames',()=>{
  for(const degrees of [2,20,44,67,111,146,207,269,303,345]){
    for(const [forward,right] of [[1,0],[1,-1],[0,1],[-1,0],[-1,1]]){
      const helm=vehicleHelm(),ship=rug(),yaw=degrees*rad;
      const course=yaw+Math.atan2(right,forward);
      const east=Math.sin(course),south=-Math.cos(course);
      const length=Math.max(Math.abs(east),Math.abs(south));
      let steps=0;
      for(let i=0;i<120;i++){
        const {dx,dy,maneuver}=helm.move({ship},yaw,forward,right);
        assert.equal(Math.max(Math.abs(dx),Math.abs(dy)),1);
        assert.equal(helm.bearing,forward>0?course:undefined);
        if(forward<=0)assert.ok(maneuver);
        assert.ok(Math.abs(ship.x+helm.offset.x-100-steps*east/length)<1e-8);
        assert.ok(Math.abs(ship.y+helm.offset.z-100-steps*south/length)<1e-8);
        const count=[0,1,1,2,1,3][i%6];
        ship.x+=dx*count;
        ship.y+=dy*count;
        steps+=count;
      }
      assert.ok(Math.abs(ship.x-100-steps*east/length)<3);
      assert.ok(Math.abs(ship.y-100-steps*south/length)<3);
    }
  }
});

test('Steering across a diagonal keeps a stable footprint and stops without drifting',()=>{
  const helm=vehicleHelm(),ship=rug();
  for(const degrees of [42,46,44,48]){
    const {dx,dy,maneuver}=helm.move({ship},degrees*rad,1,0);
    assert.ok(maneuver);
    ship.x+=dx;
    ship.y+=dy;
  }
  const {dx,dy}=helm.move({ship},48*rad,0,0);
  assert.equal(dx,0);
  assert.equal(dy,0);
  assert.equal(helm.offset,undefined);
  assert.equal(helm.move({ship},60*rad,1,0).maneuver,false);
});

test('Carpet and rider keep their bearing through a native turn and hover, then align for landing',()=>{
  const ship=rug(),motion=shipMotion(ship),course=53*rad;
  const {x,z}=hullCenter(ship);
  const before=onDeck({x,y:5,z:z-2},ship,motion(ship,0,null,course));
  const turned={...ship,dir:1,w:12,d:6,x:ship.x+3,y:ship.y-3};
  const hover=motion(turned,1);
  const after=onDeck({x:x+2,y:5,z},turned,hover);
  assert.ok(Math.abs(hover.bearing-course)<1e-8);
  assert.ok(Math.hypot(after.x-before.x,after.z-before.z)<1e-8);
  turned.descending=true;
  motion(turned,1.1);
  assert.ok(Math.abs(motion(turned,1.6).bearing-Math.PI/2)<1e-8);
});
