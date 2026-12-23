import {roofs} from './arch-roofs.js';
import {sphereVault} from './arch-sphere.js';
import {isDeck,isStair,stairLip} from './stairs.js';

const {cos,sin,min,max,hypot}=Math;
const clamp=(x,lo,hi)=>max(lo,min(x,hi));

// A single eight-tile mountain tile can span both a raised island
// and the low rim of its vault. A box at the lowest corner would put
// that rim directly over the Avatar. Split the collision proxy only
// on the sloping part within reach of the arm. Each smaller box still
// uses its own lowest corner, so the lens cannot escape over the lip.
function vaultBlocks(blocks,x0,x1,z0,z1,bottom,top){
  const a=sphereVault(x0,z0),b=sphereVault(x0,z1),c=sphereVault(x1,z0),d=sphereVault(x1,z1);
  const low=min(a,b,c,d),x=(x0+x1)/2,z=(z0+z1)/2;
  if(low<6&&max(x1-x0,z1-z0)>2.5&&max(a,b,c,d,sphereVault(x,z))>low+.25){
    vaultBlocks(blocks,x0,x,z0,z,bottom,top);
    vaultBlocks(blocks,x,x1,z0,z,bottom,top);
    vaultBlocks(blocks,x0,x,z,z1,bottom,top);
    vaultBlocks(blocks,x,x1,z,z1,bottom,top);
  }else blocks.push({x0,x1,y0:bottom+low,y1:top+low,z0,z1,roof:true});
}

// Convert only when the scene changes. Exult anchors at the south-east
// tile of each footprint, and two vertical lifts make one world unit.
function obstacles(objects,targets) {
  const blocks=[];
  for(const o of objects) {
    if(o.actor||o.aboard||o.invisible||o.shape===168)continue;
    const roof=o.roof||roofs.has(o.shape);
    const stair=isStair(o),floor=isDeck(o)||o.name==='floor';
    const door=o.door||[208,211,694,271,272,484].includes(o.shape);
    const tree=/\btree\b/i.test(o.name);
    if(!door&&!tree&&!floor&&!stair&&!roof) {
      // Tiny inventory items have chunky collision sprites, often bigger
      // than the model. Sliding past a key or a torch shouldn't move us.
      if(!o.solid||o.h<1||o.movable&&o.h<=1&&!o.container||
        o.sign||[282,821,336,338].includes(o.shape))continue;
    }
    const cx=o.x-(o.w-1)*.5,cz=o.y-(o.d-1)*.5;
    let rx=o.w*.5,rz=o.d*.5;
    let bottom=o.z*.5,top=bottom+max(.05,o.h*.5);
    if(roof&&o.z>=4){
      // Each roof module is only a single lift in the map. The pitched
      // mesh extends over the eaves and has rafters below its underside.
      rx+=.46;rz+=.46;bottom-=.22;top+=6.3;
      // Generator chambers lift the cavern mesh above the map's thin
      // mountain tiles. Lintels stay at their native clearance.
      if(o.name==='mountain'&&o.z===5&&o.h===1&&o.shape!==931&&o.shape!==959){
        vaultBlocks(blocks,cx-rx,cx+rx,cz-rz,cz+rz,bottom,top);
        continue;
      }
    }else if(door) {
      // A swinging door uses its current orientation and tile span.
      // Only its thin leaf should block the free side of the doorway.
      if(o.d>o.w)rx=.16;else rz=.16;
    }else if(stair){
      if(o.d>o.w)rx+=stairLip;else rz+=stairLip;
    }else if(tree){
      rx=rz=.56;top=max(top,bottom+4);
    }else if(o.shape===713||o.shape===889||o.shape===526){
      rx=rz=.24;
    }
    blocks.push({x0:cx-rx,x1:cx+rx,y0:bottom,y1:top,z0:cz-rz,z1:cz+rz,roof});
  }
  // The gate's arch and piers are individual boxes under a high slab.
  // Signs and paintings are displaced from their host wall in the 3D view.
  for(const {o,box} of targets) {
    if(o.shape!=null&&!o.sign&&o.shape!==282&&o.shape!==821)continue;
    const {min:a,max:b}=box;
    blocks.push({x0:a.x,x1:b.x,y0:a.y,y1:b.y,z0:a.z,z1:b.z});
  }
  return blocks;
}

// Intersect a segment with the expanded slabs of a box. Sweeping from
// the eye every frame catches thin leaves even during large mouse turns.
// Parallel segments need an explicit outside check on each axis.
function contact(b,p,dx,dy,dz,pad) {
  let enter=0,exit=1;
  const ax=b.x0-pad-p.x,bx=b.x1+pad-p.x;
  if(dx===0){if(ax>0||bx<0)return 1;}
  else {
    enter=max(enter,(dx>0?ax:bx)/dx);
    exit=min(exit,(dx>0?bx:ax)/dx);
    if(enter>exit)return 1;
  }
  const az=b.z0-pad-p.z,bz=b.z1+pad-p.z;
  if(dz===0){if(az>0||bz<0)return 1;}
  else {
    enter=max(enter,(dz>0?az:bz)/dz);
    exit=min(exit,(dz>0?bz:az)/dz);
    if(enter>exit)return 1;
  }
  const ay=b.y0-pad-p.y,by=b.y1+pad-p.y;
  if(dy===0){if(ay>0||by<0)return 1;}
  else {
    enter=max(enter,(dy>0?ay:by)/dy);
    exit=min(exit,(dy>0?by:ay)/dy);
  }
  return enter<=exit?enter:1;
}

// The observatory's star field sits inside the rock. A long arm can
// leave it horizontally even when it stays below the vault. Find the
// positive exit of the boom from the ellipsoid in arch-sphere.js,
// shrinking it by enough to keep the whole near plane in the room.
function liningContact(p,dx,dy,dz,pad){
  const x=(p.x-599.5)/23.5,y=(p.y-.14)/13.6,z=(p.z-1271.5)/23.5;
  const u=dx/23.5,v=dy/13.6,w=dz/23.5;
  const c=x*x+y*y+z*z-(1-pad/13.6)**2;
  if(c>=0)return 1;
  const a=u*u+v*v+w*w,b=x*u+y*v+z*w;
  if(a+2*b+c<=0)return 1;
  return (Math.sqrt(b*b-a*c)-b)/a;
}

// Intersect a ray parallel to the Avatar's heading, displaced to the
// right by the current arm. This is only for the final turn at a door
// or contact. Manual aim and regular movement keep their own direction.
export function arrivalBearing(bearing,range,right){
  return range>0?bearing-Math.asin(clamp(right/range,-.85,.85)):bearing;
}

// On returning from a solo scene, usecode can put a follower on the
// Avatar's exact tile. Keep the lens outside their head and shoulders
// until they step away, including during remote conversations.
export function coversLens(camera,other,height,wasHidden=false){
  const y=camera.y-other.y;
  if(y<-.08||y>height+.34)return false;
  const radius=wasHidden?.56:.45;
  return (camera.x-other.x)**2+(camera.z-other.z)**2<radius*radius;
}

// A scripted arrival can share a tile with a shopkeeper or a guard.
// Only companions yield the whole over-the-shoulder sightline. Passing
// close to an opponent should never erase them from the fight.
export function cameraCutaway(camera,foot,yaw,chasing,other,height,actor,wasHidden){
  if(actor.party)return coversLens(camera,other,height,wasHidden)||
    !!chasing&&blocksShoulder(camera,foot,yaw,other,height,wasHidden);
  if(!actor.human||actor.hostile||!coversLens(camera,other,height))return false;
  return Math.hypot(camera.x-other.x,camera.z-other.z)<(wasHidden?.40:.30);
}

// Test the segment to the Avatar's torso, not the offset reticle. A party
// member ahead of the Avatar must remain visible, including in combat.
export function blocksShoulder(camera,foot,yaw,other,height,wasHidden=false){
  const x=foot.x-camera.x,z=foot.z-camera.z,length=x*x+z*z;
  if(length<.16)return false;
  const behind=(foot.x-other.x)*sin(yaw)-(foot.z-other.z)*cos(yaw);
  if(behind<(wasHidden?.08:.2))return false;
  const dx=other.x-camera.x,dz=other.z-camera.z;
  const t=clamp((x*dx+z*dz)/length,0,1);
  const y=camera.y+(foot.y+1.17-camera.y)*t-other.y;
  if(y<-.08||y>height+.2)return false;
  // A little hysteresis keeps a swaying shoulder at the edge from flashing.
  const radius=.45+.25*t+(wasHidden?.12:0);
  return (dx-x*t)**2+(dz-z*t)**2<radius*radius;
}

export function createChase() {
  let blocks=[],lining=false,distance=Infinity,visible=true,lowering=0;
  function reset() {
    distance=Infinity;visible=true;lowering=0;
  }
  function rebuild(stationary,targets=[]) {
    blocks=obstacles(stationary,targets);
    lining=stationary.some(o=>o.shape===364&&o.x===602&&o.y===1290);
  }
  function pose(eye,yaw,pitch,dt=1/60,fov=65,aspect=16/9,nearFocus=false,combat=false,lockedRange=0) {
    // Match the visible height of the Avatar as the vertical FOV changes.
    // Offset in camera space so looking up/down keeps the shoulder on the
    // same side. The caller retains the original yaw and pitch.
    const half=Math.tan(fov*Math.PI/360);
    const arm=clamp(2.52/half,3.25,5.35);
    // In a fight keep the raised arm clear of the reticle. Ease the
    // lateral offset back towards the normal shoulder for a very close
    // lock, where the opponent cannot fill the whole displaced sightline.
    const shoulder=lockedRange?clamp(lockedRange*.38+.19,.89,1.16):1.16;
    const right=combat?min(shoulder,arm*half*aspect*.45):min(.81,arm*half*aspect*.32),up=.18;
    const back=arm*cos(pitch)+up*sin(pitch);
    const dx=right*cos(yaw)-back*sin(yaw);
    const dz=right*sin(yaw)+back*cos(yaw);
    const lift=up*cos(pitch)-arm*sin(pitch);
    // Reserve the entire near plane, including its wide-screen corners.
    const pad=max(.16,.045*hypot(1,half,half*aspect)+.06);
    const ease=1-Math.exp(-max(0,dt)*8);
    let headroom=Infinity;
    for(const b of blocks)if(b.roof&&b.y0>eye.y&&
      eye.x>=b.x0&&eye.x<=b.x1&&eye.z>=b.z0&&eye.z<=b.z1)
      headroom=min(headroom,b.y0-pad-eye.y);
    // A melee lock can pitch sharply down. Let the arm pass under a
    // low ceiling instead of collapsing onto the backpack. The wall
    // sweep below still applies to the whole displaced segment.
    lowering=clamp(max(lift-headroom+.01,lowering*(1-ease)),0,combat?arm:.65);
    const dy=lift-min(lowering,max(0,lift));
    const full=hypot(dx,dy,dz);
    let fraction=dy<0?clamp((eye.y-.29)/-dy,0,1):1;
    // When the party is already against a door, the full shoulder
    // offset can put the door frame between the camera and the leaf.
    if(nearFocus)fraction=min(fraction,.5);
    if(lining)fraction=min(fraction,liningContact(eye,dx,dy,dz,pad));
    for(const b of blocks)fraction=min(fraction,contact(b,eye,dx,dy,dz,pad));
    const allowed=fraction*full;
    // Retract immediately, ease only on release. Never interpolate the
    // world position from an old frame through the corner of a building.
    // Looking steeply up can put the camera at the player's ankles,
    // even when its distance to the eye still seems comfortable.
    const minimum=max(combat?2.15:1.16,dy<0?full/hypot(dx,dz):0);
    // Two thresholds avoid flickering in and out along a close wall.
    visible=allowed>=minimum+(visible?0:.31);
    if(!visible){
      distance=1.16;
      return {x:eye.x,y:eye.y,z:eye.z,distance:0,visible:false};
    }
    distance=allowed<distance?allowed:max(minimum,distance+(allowed-distance)*ease);
    const t=distance/full;
    const result={x:eye.x+dx*t,y:eye.y+dy*t,z:eye.z+dz*t,distance,visible:true};
    if(combat&&lift>dy) {
      // Rotate only the lens to compensate for losing height. Preserve
      // the point on the original ray at the opponent's depth. In free
      // aim use the depth at which the ray passes through chest height.
      const depth=lockedRange||clamp(.92/max(.001,-sin(pitch)),1,10);
      const length=arm*t+depth;
      result.pitch=Math.atan2(length*sin(pitch)+(lift-dy)*t,length*cos(pitch));
    }
    return result;
  }
  return {rebuild,pose,reset};
}
