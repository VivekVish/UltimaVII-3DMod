import {travelHeading} from './travel.js';
import {sailingClearance} from './ship-clearance.js';

// A barge is anchored at its southeast corner. That corner changes with
// orientation, even when the center hasn't moved a single tile.
const {PI,sin,cos,atan2,hypot,min,abs}=Math;
const quarter=PI/2;
export const hullCenter=ship=>({x:ship.x-(ship.w-1)/2,z:ship.y-(ship.d-1)/2});

// W and cruise follow the camera. Backing up and strafing leave the bow
// alone. Count confirmed steps at the pivot, since the pilot's seat moves
// several tiles when Exult rotates the deck.
export function vehicleHelm(){
  const steer=travelHeading(4);
  let survey,clear;
  const helm={
    reset(){
      steer(null);
      helm.offset=helm.bearing=undefined;
      survey=clear=undefined;
    },
    move(state,yaw,forward,right,scene){
      if(!forward&&!right){
        helm.reset();
        return {dx:0,dy:0,maneuver:true,stride:0};
      }
      const {ship,map,objects}=state,{x,z}=hullCenter(ship);
      const course=yaw+atan2(right,forward);
      const [dx,dy]=steer({x,y:z,map},course);
      helm.bearing=forward>0?course:undefined;
      helm.offset=steer.fraction();
      // Exult faces east or west on every diagonal. Only turn when the
      // step would improve alignment. Overlap the sectors near 45° so
      // small mouse movements don't flip the deck back and forth.
      const facing=dx?(dx>0?1:3):(dy>0?2:0);
      const aligned=dir=>cos(course-dir*quarter)>=cos(50*PI/180);
      let maneuver=forward<=0||aligned(ship.dir)||!aligned(facing);
      if(!ship.carpet&&!ship.cart){
        // A fixed-heading maneuver is slower than ordinary forward sailing.
        if(forward>0&&facing===ship.dir)maneuver=false;
        if(scene!==survey){
          survey=scene;
          clear=scene?.cells&&sailingClearance(ship,scene);
        }
        // As on a charted voyage, swing the bow only in open water.
        // Check the current pivot and the next step, including bridge rails.
        const {w,d}=ship,span=Math.max(w,d),r=(span-1)/2;
        if(!clear?.(x+r,z+r,span,span,objects)||!clear(x+r+dx,z+r+dy,span,span,objects)){
          helm.bearing=null;
          helm.offset=undefined;
          // A native quarter turn happens before the step and can cross
          // dry land. Slide out first if the new footprint doesn't fit.
          if((facing-ship.dir)%2&&!clear?.(x+(d-1)/2,z+(w-1)/2,d,w,objects))maneuver=true;
        }
      }
      const stride=!ship.carpet&&helm.bearing!=null?steer.stride:0;
      return {dx,dy,maneuver,stride};
    }
  };
  return helm;
}

// The model pivot and passenger coordinates are already in native lifts.
// Keep this conversion independent of the extra clearance in the 3D sky.
export const altitude=ship=>ship.carpet?ship.z*.5:0;

// The full ten-lift flight passes over scenery that has a much taller
// silhouette in 3D. The tallest crags crest around 21 units. Ease into
// the added headroom on ascent and give it back gently before touchdown.
function flightHeight(ship) {
  const height=altitude(ship),t=min(1,height/5);
  return height+19*t*t*(3-2*t);
}

// Flight can advance a whole tile between two frames. Starting a new
// linear tween on each step freezes the camera on every such frame.
// Integrate three exponential smoothing stages together so position,
// speed and acceleration stay continuous without predicting a move.
function flightAxis(value) {
  let first=value,second=value;
  return (target,t,decay)=>{
    if(!decay)return first=second=value=target;
    const a=first-target,b=second-target;
    first=target+a*decay;
    second=target+(b+t*a)*decay;
    value=target+(value-target+t*(b+t*a*.5))*decay;
    return value;
  };
}

export function shipMotion(initial) {
  let from=hullCenter(initial),to=from,heading=initial.dir;
  let start=-Infinity,duration=.16,turned=-Infinity,turnTime=.45;
  let angle=0,arc=0;
  const pose={...to,y:flightHeight(initial),rotation:0,offset:0,wake:0};
  const flight=initial.carpet&&{x:flightAxis(to.x),z:flightAxis(to.z),y:flightAxis(pose.y)};
  let previous=-Infinity,course;
  return (ship,time,offset,bearing)=>{
    const target=hullCenter(ship);
    // The residual belongs to confirmed travel. Draw the continuous
    // course between the engine's occasional one-tile corrections.
    if(offset){
      target.x+=offset.x;
      target.z+=offset.z;
    }
    const distance=hypot(target.x-to.x,target.z-to.z);
    const dt=time-previous;
    const x=pose.x,z=pose.z;
    // Keep the bow steady while stopped, backing up or looking around.
    // Tight water, docking and carpet descent return to the native tiles.
    if(ship.descending||bearing===null)course=undefined;
    else if(Number.isFinite(bearing))course=bearing;
    bearing=course;
    if(flight){
      // Keep camera, passengers and carpet on one pose, including the
      // scripted lift changes. Snap on restore or across a world seam.
      // About two fast helm steps of smoothing at cruising speed.
      const t=dt*18,decay=dt>=0&&dt<.4&&distance<=4?Math.exp(-t):0;
      pose.x=flight.x(target.x,t,decay);
      pose.z=flight.z(target.z,t,decay);
      // Settle vertically within the last 200 ms of the lift script,
      // before the view switches back to the Avatar on touchdown.
      pose.y=flight.y(flightHeight(ship),t*2,decay*decay);
      to=target;
    }else{
      // Sample the previous step before starting the next. During fast
      // travel the native helm can advance on every rendered frame.
      const t=min(1,(time-start)/duration);
      pose.x=from.x+(to.x-from.x)*t;
      pose.z=from.z+(to.z-from.z)*t;
      if(distance) {
        // Discard interpolation across a world seam or a restored save.
        const interval=time-start;
        duration=interval>0&&interval<.36?duration*.5+interval*.5:.16;
        if(distance>4){pose.x=target.x;pose.z=target.z;}
        from={x:pose.x,z:pose.z};
        to=target;
        start=time;
      }
    }
    const guided=Number.isFinite(bearing);
    if(guided){
      // Follow the exact course through tile corrections and native
      // quarter turns. Ease back to the landing footprint on descent.
      const delta=initial.dir*quarter-bearing-pose.rotation;
      pose.rotation+=atan2(sin(delta),cos(delta))*(1-Math.exp(-dt*9));
      heading=null;
    }else{
      if(ship.dir!==heading) {
        heading=ship.dir;
        angle=pose.rotation;
        const delta=(initial.dir-heading)*quarter-angle;
        arc=atan2(sin(delta),cos(delta));
        turnTime=.25+.15*abs(arc);
        turned=time;
      }
      const k=min(1,(time-turned)/turnTime);
      pose.rotation=angle+arc*k*k*(3-2*k);
    }
    // Passengers are already rotated to their final tiles in the engine.
    // Match the rendered bow even between the four native headings.
    pose.offset=pose.rotation-(initial.dir-ship.dir)*quarter;
    pose.bearing=initial.dir*quarter-pose.rotation;
    if(dt>0&&dt<.4) {
      const speed=((pose.x-x)*sin(pose.bearing)-(pose.z-z)*cos(pose.bearing))/dt;
      const power=speed>0&&(speed<30||guided&&distance<=4)?min(1,speed/7):0;
      pose.wake+=(power-pose.wake)*(1-Math.exp(-dt*(power>pose.wake?5:1.9)));
    } else pose.wake=0;
    previous=time;
    return pose;
  };
}

export function onDeck(position,ship,pose) {
  const center=hullCenter(ship);
  const dx=position.x-center.x,dz=position.z-center.z;
  const c=cos(pose.offset),s=sin(pose.offset);
  position.x=pose.x+dx*c+dz*s;
  position.z=pose.z+dz*c-dx*s;
  if(ship.carpet)position.y+=pose.y-altitude(ship);
  return position;
}

// U7IREG49 has no mast or sail. The Ferryman is a solid usecode object,
// not an NPC or a player-controlled ship. Use his real tile as the datum
// for this ferry at either landing and on the twelve scripted steps.
export function mistyFerry(objects){
  const guide=objects.find(o=>o.shape===155&&!o.actor);
  if(!guide)return;
  const parts=new Set(),{x,y,z}=guide;
  let panels=0;
  for(const o of objects){
    if(o.actor||o.x<x-8||o.x>x+7||o.y<y-2||o.y>y+5)continue;
    if(o.shape===402&&o.z===z-1)panels++;
    else if(o.z!==z||!(o===guide||o.shape===292||o.shape===378||o.shape===420))continue;
    parts.add(o);
  }
  if(panels)return {guide,parts};
}

// The crossing reverses without turning the deck. Interpolate only
// confirmed displacement, including a trip summoned by the shore horn.
export function ferryMotion(guide){
  let from=guide.x,started=-Infinity,period=.2,last=-Infinity;
  const pose={at:guide.x,x:guide.x-.5,z:guide.y+1.5,wake:0,bearing:-quarter};
  return (current,time)=>{
    if(current&&current.x!==pose.at){
      const delta=current.x-pose.at,elapsed=time-started;
      // Usecode can wait considerably longer than one animation tick
      // between the four-tile steps. Carry the measured cadence forward.
      period=elapsed>.08&&elapsed<1?elapsed:.2;
      from=abs(delta)>8?current.x:pose.x+.5;
      pose.at=current.x;
      pose.bearing=Math.sign(delta)*quarter;
      started=time;
    }
    const fraction=min(1,(time-started)/period);
    pose.x=from+(pose.at-from)*fraction-.5;
    const dt=time-last,goal=fraction<1 ? .88 : 0;
    pose.wake+=(goal-pose.wake)*(dt<.5?1-Math.exp(-dt*4):1);
    last=time;
    return pose;
  };
}

// Sit_schedule places each passenger one tile in front of the seat.
// The rows face each other. Keep both rows attached on four-tile jumps.
export function ferrySeat(o,pose){
  if(!pose||!o?.party||o.z!==1||(o.frame&15)!==10)return 0;
  const x=o.x-pose.at;
  if(x!==-6&&x!==-3&&x!==2&&x!==5)return 0;
  return o.y===pose.z+.5 ? .86 : o.y===pose.z-.5 ? -.86 : 0;
}

export function crossingLabel(state){
  const hero=state.hero;
  if(!hero||hero.z!==1||(hero.frame&15)!==10||hero.y<1623||hero.y>1624)return '';
  const guide=state.objects.find(o=>o.shape===155&&!o.actor&&o.y===1622);
  if(!guide||!ferrySeat(hero,{at:guide.x,z:guide.y+1.5}))return '';
  if(guide.x===456)return 'Skara Brae · Shore to the west';
  if(guide.x===504)return 'Mainland · Shore to the east';
  return 'Crossing the Misty Channel';
}

// Both halves of a furled sail use the game's original deed and crew
// checks. Clicking the lower mast should work just as well as looking up.
export function nearbySail(mast,objects) {
  const x=mast.x-(mast.w-1)/2,y=mast.y-(mast.d-1)/2;
  return objects.find(o=>o.shape===251&&o.z===mast.z+4&&o.w===mast.w&&o.d===mast.d&&
    abs(o.x-(o.w-1)/2-x)===1&&abs(o.y-(o.d-1)/2-y)===1);
}

export function shipAction(o) {
  if(o.shape===840)return 'Use flying carpet';
  if(o.shape===251)return o.frame&4?'Set sail':'Furl sails';
  if(o.shape===781)return 'Lower gangplank';
  if(o.shape===150)return 'Raise gangplank';
}
