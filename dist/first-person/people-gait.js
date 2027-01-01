const {PI,sin,cos,min,max,abs,hypot,atan2,acos,exp,sqrt}=Math;
const clamp=(a,b,n)=>max(a,min(n,b));
const ease=t=>t*t*(3-2*t);

// A diagonal step takes the same time as a straight one. On foot, Pass
// Time covers up to three walking steps per normal 200 ms step. Limit
// slow frames too, so the camera always shows an intermediate position.
export const strideRemaining=(foot,tile)=>max(abs(tile.x-foot.x),abs(tile.z-foot.z));
export function advanceTravel(foot,tile,dt){
  const remaining=strideRemaining(foot,tile);
  const distance=min(.5,15*dt);
  if(remaining<=distance)foot.copy(tile);
  else foot.lerp(tile,distance/remaining);
}

// Tile confirmations arrive on input samples, which can alternate between
// e.g. 94 and 118 ms at a steady run. Smooth that jitter, but respond quickly
// to a real change of pace. Keep a fraction of a confirmed step in reserve.
export function playerStride(cadence,interval,remaining,state={}) {
  // The short mouse arrow takes 400 ms per step. That interval is
  // intentional, even though it would normally indicate an idle pause.
  if(state.slowWalk)return {cadence:.4,duration:.42};
  // After a stop there's no recent interval to measure. Start at the
  // requested pace with one sample in reserve so the first step doesn't
  // finish before the engine confirms the next tile.
  if(interval>=.33){
    cadence=state.running?(state.sprintLimited?.2:.1):state.combat?4/15:.2;
    return {cadence,duration:cadence+.02};
  }
  if(interval>.05){
    const difference=interval-cadence;
    cadence+=difference*(abs(difference)>.05?.6:.14);
  }
  // A diagonal step covers one square on each axis in the same time.
  const distance=clamp(.5,2,remaining);
  const speed=1+.26*(distance-1.14);
  return {cadence,duration:clamp(.05,.30,cadence*distance/speed)};
}

// Sit_actor_action places the sprite one tile in front of the chair.
// A scripted turn (e.g. Lord British's reward) changes the sprite's
// facing while it is still seated. The chair defines the body's yaw.
const frontX=[0,1,0,-1],frontY=[-1,0,1,0];
export function findSeat(chairs,o,frame,previous) {
  if(!o.human||(frame&15)!==10)return;
  let seat,aligned,count=0;
  for(const c of chairs){
    const dir=c.frame%4;
    if(c.z!==o.z||c.x+frontX[dir]!==o.x||c.y+frontY[dir]!==o.y)continue;
    // Two chairs can face the same tile. Keep the occupied one across
    // turns and scenery refreshes, otherwise use facing to break the tie.
    if(c===previous||previous?.id!=null&&c.id===previous.id)return c;
    if(dir*2===o.facing)aligned=c;
    seat=c;
    count++;
  }
  return count===1?seat:aligned;
}

export const idleAngle=(o,seat)=>seat?(2-seat.frame%4)*PI/2:PI-o.facing*PI/4;

// Furling the sails hands the seated captain back to the on-foot view.
// Keep the same chair alignment as the crew, independent of camera yaw.
export function playerSeat(chairs,state){
  const o=state.hero;
  if(!o||state.ship||state.jump||state.recovery||state.wizardEye)return;
  const seat=findSeat(chairs,o,o.frame);
  if(seat)return {x:o.x+(seat.x-o.x)*.86,z:o.y+(seat.y-o.y)*.86,yaw:idleAngle(o,seat)};
}

// Exult reports a new tile every ~200 ms for a patrolling guard. Estimate
// cadence from confirmed steps, then cover the ground at a steady speed.
// Leave a little travel in reserve to bridge jitter in the snapshot times.
export function trackSteps(position) {
  let lastX=position.x,lastZ=position.z,lastTime=-Infinity,rate=3,cruise=3,speed=0;
  const move={position,travel:0,heading:0,warp:false};
  return (target,angle,time,dt,joining=false,party=false)=>{
    const dx=target.x-position.x,dz=target.z-position.z;
    const distance=hypot(dx,dz);
    // Followers can sprint a tile on both axes every 100 ms. Match
    // playerStride's tile cadence, but animate the full ground distance.
    const following=party&&!joining;
    const remaining=following?max(abs(dx),abs(dz)):distance;
    move.rise=target.y-position.y;
    move.travel=0;
    // Allow for Iolo's six scripted steps on joining and bound the
    // backlog of normal follower steps during fast travel.
    move.warp=distance>(joining||party?8:4)||abs(move.rise)>1.5;
    if(lastX!==target.x||lastZ!==target.z) {
      const interval=time-lastTime;
      const x=target.x-lastX,z=target.z-lastZ;
      // A large jump between reports is still a teleport.
      const jump=hypot(x,z);
      if(following&&jump>4)move.warp=true;
      const stride=following?max(abs(x),abs(z)):jump;
      if(interval>.04&&interval<.55) {
        rate+=.45*(min(10,stride/interval)-rate);
        // Correct for drift once per tile, not once per rendered frame.
        const reserve=min(.89,rate*rate/62+.07);
        cruise=max(1,rate+2.4*(remaining-stride-reserve));
      } else cruise=rate=3;
      lastX=target.x;lastZ=target.z;lastTime=time;
    }
    if(move.warp||distance<.0001) {
      position.copy(target);
      speed=0;
      if(move.warp)lastTime=-Infinity;
    } else if(dt>0) {
      move.heading=atan2(dx,dz);
      // Start facing the new direction before pushing off. On the final
      // approach brake into the last footfall rather than overshoot.
      const facing=.09+.91*clamp(0,1,.32+cos(move.heading-angle));
      const goal=min(joining?2.55:cruise,sqrt(62*remaining))*facing;
      speed+=clamp(-40*dt,30*dt,goal-speed);
      const fraction=min(1,speed*dt/remaining);
      move.travel=distance*fraction;
      position.lerp(target,fraction);
    }
    return move;
  };
}

// One stride is the distance between landings of the same foot. During
// support the ankle travels backwards by exactly the root displacement.
// During swing, match that velocity at both ends, rolling the toe off
// first and bringing the heel down before the next weight transfer.
function plant(leg,phase,stride,run,weight,length,captured,mix) {
  const span=(.382-.048*run)*length;
  const stance=min(.56,2*span/stride);
  const swing=clamp(0,1,(phase-.5*stance)/(1-stance));
  const arc=swing===1?0:sin(PI*swing);
  const roll=arc*(.21+.14*run+.58*cos(PI*swing));
  const lift=arc*arc*(.074+.18*run)*(1+.91*cos(PI*swing));
  // Match the ground speed at either end, then carry the foot through
  // in a single arc. Extra sprint distance goes into flight time, so
  // the ankle doesn't stick at full extension and whip past the knee.
  let z=stride*((phase>.5?1:0)-phase);
  if(swing>0&&swing<1){
    const speed=stride*(1-stance),edge=min(.17,.20*length/speed);
    const u=min(swing,1-swing),reach=stance*stride*.5;
    const extent=u<edge?reach+speed*u*(1-.5*u/edge):
      (reach+.5*speed*edge)*cos((u-edge)*PI/(1-2*edge));
    z=swing<.5?-extent:extent;
  }
  leg.z=z*weight;
  leg.y=(lift+abs(roll)*.14)*weight*length;
  leg.roll=roll*weight;
  leg.arc=arc*weight;
  leg.narrow=weight;
  if(captured&&leg.arc>0){
    // The recording has a different stride length. Borrow the flight
    // between contacts only. At either end both the correction and its
    // derivative vanish, preserving ground speed on the supporting foot.
    const blend=mix*ease(min(1,arc*1.6));
    leg.z+=.68*mix*arc*arc*(length*captured.z-leg.z);
    // Leave extra heel lift for the Avatar's faster sprint.
    leg.y+=(.72-.4*run)*blend*(length*captured.lift-leg.y);
    leg.roll+=.72*blend*(captured.roll-leg.roll);
  }
}

// The interpolated root follows a ramp. Each boot needs a different
// height on the actual treads, including when a heel is still over the
// previous step on the way down. Probe a rotated sole, not just its ankle.
function tread(leg,side,move,scale,boot) {
  const {position:p,yaw,surfaces}=move;
  const s=sin(yaw),c=cos(yaw);
  const lateral=(side*(.11+boot.narrow*(1-leg.narrow))+leg.side)*boot.width;
  const forward=(leg.forward+boot.center)*(boot.depth??scale);
  const x=p.x+forward*s+lateral*c,z=p.z+forward*c-lateral*s;
  const halfW=(abs(s)*boot.length+abs(c)*.105)*scale;
  const halfD=(abs(c)*boot.length+abs(s)*.105)*scale;
  const approach=.08+.35*leg.arc;
  let support=p.y<.75 ? 0 : -Infinity,clearance=support;
  for(const top of surfaces) {
    // Ignore the floor overhead and the ground below the flight.
    if(abs(top.y-p.y)>.75)continue;
    const gap=max(abs(top.x-x)-top.halfW-halfW,abs(top.z-z)-top.halfD-halfD);
    if(gap<=0)support=max(support,top.y);
    // Lift the toe before reaching the nosing. Reverse the same curve
    // going down so the heel clears it before the knee extends.
    if(gap<approach)clearance=max(clearance,top.y-.5*ease(max(0,gap)/approach));
  }
  if(support===-Infinity)support=p.y;
  leg.ground=(support-p.y)/scale;
  leg.y+=(max(support,clearance)-p.y)/scale;
}

// Solve the two-link chain from the desired ankle position. Legs point
// down in the bind pose and these figures face +Z.
function solve(leg,height,thigh,shin,z=leg.z) {
  const y=height-leg.y;
  const bend=acos(clamp(-1,1,(y*y+z*z-thigh*thigh-shin*shin)/(2*thigh*shin)));
  leg.thigh=-atan2(z,y)-atan2(shin*sin(bend),thigh+shin*cos(bend));
  leg.shin=bend;
  leg.foot=leg.roll-leg.thigh-bend;
}

// Native followers step onto two successive caltrop tiles during one
// running leap. Their displayed position trails each tile report, so
// finish the arc during the interpolation onto the landing tile.
function followerLeap(scale,thigh,shin) {
  const length=thigh+shin;
  const rise=.21,fall=.24;
  const air={legs:[{},{}]};
  let start,release,lead;
  return (pose,time,over)=>{
    if(start==null){
      if(!over)return pose;
      start=time;
      lead=pose.legs[1].z>pose.legs[0].z?1:0;
      // Even a stale report must finish within the native 900 ms window.
      release=time+.9-fall;
    }
    if(!over)release=min(release,max(time,start+rise));
    const elapsed=time-start;
    if(elapsed<0||time>=release+fall){
      if(!over||elapsed<0)start=undefined;
      return pose;
    }
    const u=elapsed<rise?elapsed/rise-1:max(0,time-release)/fall;
    const lift=1-u*u;
    if(lift<=0)return pose;
    const tuck=ease(lift),stride=1-tuck,height=.55*lift/scale;
    // Keep the walking pose untouched. It continues to plant and settle
    // underneath this layer, including when the party stops on landing.
    air.hop=tuck;
    air.sample=pose.sample;
    air.lead=lead;
    air.weight=pose.weight;
    air.speed=pose.speed;
    air.run=pose.run;
    air.shift=pose.shift*stride;
    air.swing=pose.swing*stride;
    air.pass=pose.pass*stride;
    air.twist=air.advance=0;
    air.dip=pose.dip*stride-height;
    for(let i=0;i<2;i++){
      const foot=pose.legs[i],leg=air.legs[i],front=i===lead;
      leg.ground=foot.ground;
      leg.narrow=foot.narrow;
      leg.side=0;
      leg.forward=leg.z=foot.z*stride+length*tuck*(front?.29:-.27);
      leg.y=foot.y*stride+height+length*tuck*(front?.33:.26);
      leg.roll=foot.roll*stride+tuck*(front?.06:.44);
      solve(leg,length-air.dip,thigh,shin);
    }
    return air;
  };
}

export function balanceLeap(pose,k,upper,fore){
  const reach=(k>0?1:0)===pose.lead;
  upper.rotation.z+=k*.57*pose.hop;
  upper.rotation.x+=(reach?.32:-.65)*pose.hop;
  fore.rotation.x-=(reach?.12:.32)*pose.hop;
}

export function gait(seed,scale,thigh,shin,boot={center:.055,length:.17,narrow:.038,width:scale}) {
  const length=thigh+shin;
  const legs=[-1,1].map(()=>({z:0,y:0,side:0,forward:0,lift:0,ground:0,arc:0,roll:0,narrow:0,thigh:0,shin:0,foot:0}));
  const pose={legs,phase:0,weight:0,speed:0,dip:0,shift:0,swing:0,pass:0,run:0,twist:0,advance:0};
  let phase=seed%2===0?0:.5,previous,settling=0,forward=1,side=0,balanced=false;
  function stridePose(time,walking,move,balance,capture){
    const dt=previous===undefined?0:clamp(0,.15,time-previous);
    previous=time;
    const travel=(move?.travel??(walking?1.55*dt:0))/(boot.depth??scale);
    const active=travel>0;
    if(!active&&!pose.weight&&!balance&&!balanced){
      pose.sample=capture?.(pose);
      return pose;
    }
    balanced=!!balance;
    if(active) {
      settling=0;
      // In combat the feet can retreat or sidestep while the chest
      // stays on target. Blend direction through reversals.
      const bearing=move?.bearing??0;
      const steer=pose.weight?1-exp(-dt*17):1;
      forward+=(cos(bearing)-forward)*steer;
      side+=(sin(bearing)-side)*steer;
      if(dt>0)pose.speed+=(travel/dt-pose.speed)*(1-exp(-dt*7));
      pose.weight+=(1-pose.weight)*(1-exp(-dt*22));
    } else if(pose.weight) {
      // Bring the airborne foot home before moving the supporting foot.
      // Both soles would slide if the whole gait simply faded to idle.
      if(!settling) {
        const support=legs[1].lift<legs[0].lift?legs[1]:legs[0];
        for(const leg of legs) {
          leg.lastZ=leg.z;leg.lastY=leg.lift;leg.lastRoll=leg.roll;
          leg.start=leg===support ? .13 : 0;
          leg.width=leg.narrow;
        }
      }
      settling=move?.warp ? .3 : settling+dt;
      pose.weight*=exp(-dt*10);
      for(const leg of legs) {
        const f=clamp(0,1,(settling-leg.start)/.15),blend=1-ease(f);
        leg.z=leg.lastZ*blend;
        leg.y=leg.lastY*blend+abs(leg.lastZ)*.17*sin(PI*f);
        leg.roll=leg.lastRoll*blend;
        leg.arc=0;
        leg.narrow=leg.width*blend;
      }
      if(settling>=.28) {
        pose.weight=pose.speed=0;
        phase=Math.round(phase*2)/2%1;
      }
    } else {
      for(const leg of legs)leg.y=leg.lift;
    }
    // Scale the stride to the wearer's leg length.
    const weight=pose.weight;
    const run=ease(clamp(0,1,(pose.speed-2.3)/7));
    // Allow a longer flight at speed. Even a diagonal sprint or a
    // quick start should read as individual steps at ordinary frame rates.
    let stride=max(1.18*length+(.53-.115*run)*pose.speed,dt>0?travel/(2.35*dt):0);
    if(active&&move?.surfaces) {
      // Approach the centre of each tread on alternating feet. Correct
      // the phase over several frames on entry to avoid snapping legs.
      const heading=move.yaw+(move.bearing||0);
      const dx=sin(heading),dz=cos(heading);
      if(max(abs(dx),abs(dz))>.96) {
        stride=2/(boot.depth??scale);
        const along=abs(dx)>abs(dz)?Math.sign(dx)*move.position.x:Math.sign(dz)*move.position.z;
        const delta=(along+.17*Math.sign(move.rise||0))/2-phase-travel/stride;
        phase+=clamp(-.24*move.travel,.24*move.travel,delta-Math.round(2*delta)/2);
      }
    }
    phase+=travel/stride;
    phase-=Math.floor(phase);
    pose.phase=phase;
    const cycle=phase*2*PI;
    const down=cos(2*cycle-.32);
    const bob=.055+.023*run+(.044*run-.031*(1-run))*down;
    const support=weight*cos(cycle);
    pose.pass=support*forward;
    pose.swing=-weight*sin(cycle)*forward;
    pose.run=run*weight;
    pose.shift=support*(.041-.018*run)+(balance?.shift||0);
    pose.advance=balance?.advance||0;
    pose.twist=(balance?.twist||0)-.105*pose.swing;
    pose.sample=capture?.(pose);
    const free=pose.sample&&!move?.surfaces?pose.sample:null;
    if(active){
      plant(legs[1],phase,stride,run,weight,length,free?.legs[1],free?.mix);
      plant(legs[0],(phase+.5)%1,stride,run,weight,length,free?.legs[0],free?.mix);
    }
    // Maintain a small amount of knee flexion at full extension.
    let height=length*(1-weight*bob)-(balance?.drop||0);
    if(free)height+=.55*free.mix*length*(weight*bob-max(0,free.dip));
    const stance=balance?.stance||0;
    const pivot=(boot.hip||0)*sin(pose.twist);
    for(let i=0;i<2;i++) {
      const leg=legs[i],k=i*2-1;
      // Step into guard one boot at a time. As a walk ends, each foot
      // returns to its own place in the stance on its last step.
      const ready=ease(clamp(0,1,i?stance/.58:(stance-.58)/.42));
      const split=ready*(1-leg.narrow);
      leg.forward=leg.z*forward+k*.146*split;
      // Widen the stance on a sidestep and limit the inward swing so
      // the moving boot clears the supporting ankle.
      const across=side ? .18*Math.tanh(leg.z/.18)*side : 0;
      leg.side=across+k*(.15*leg.narrow*abs(side)+.027*split);
      // Hold the ankle fixed while the pelvis moves over it. Keep this
      // separate from the stride so a lunge can't leak into the next step.
      const plant=balance?.feet?.[i];
      if(plant){
        const mix=balance.mix;
        leg.forward+=mix*(plant.forward-leg.forward);
        leg.side+=mix*k*plant.width;
      }
      leg.relative=leg.forward-pose.advance+k*pivot;
      // Toe-off and heel strike rotate opposite ends of the sole down.
      leg.y=max(leg.y,(boot.length+Math.sign(leg.roll)*boot.center)*abs(sin(leg.roll)));
      // Only stride lift carries into the next idle frame. Captured
      // boot height is an offset for this pose, even on repeated samples.
      leg.lift=leg.y;
      if(plant)leg.y+=balance.mix*plant.lift;
      leg.y+=.144*split*(1-ready);
      leg.ground=0;
      if(move?.surfaces)tread(leg,i*2-1,move,scale,boot);
      leg.reach=sqrt(max(0,length*length*(1-.014*weight)-leg.relative*leg.relative));
      // Ease into the reach limit. A hard clamp locks the knee for
      // several frames and then snaps it straight back into flexion.
      const limit=leg.y+leg.reach,soft=.042*length*weight;
      const blend=soft?max(0,1-abs(height-limit)/soft):0;
      height=min(height,limit)-.25*soft*blend*blend;
    }
    if(move?.surfaces) {
      // A half-tile riser nearly reaches a child's hip. Push off with
      // the trailing leg if both feet cannot reach at the same time.
      height=max(height,.855*length,max(legs[0].y,legs[1].y)+.13*length);
      for(const leg of legs)leg.y=max(leg.y,height-leg.reach);
    }
    for(const leg of legs)solve(leg,height,thigh,shin,leg.relative);
    pose.dip=length-height;
    return pose;
  }
  let leap;
  return (time,walking,move,actor,balance,capture)=>{
    const grounded=stridePose(time,walking,move,balance,capture);
    if(!actor?.party||move?.warp||actor.hp<=0){
      leap=undefined;
      return grounded;
    }
    if(actor.hop)leap??=followerLeap(scale,thigh,shin);
    return leap?leap(grounded,time,actor.hop):grounded;
  };
}
