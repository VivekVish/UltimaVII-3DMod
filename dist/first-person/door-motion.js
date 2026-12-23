// Black Gate functions 081B–081E. Opening swaps the shape with its
// perpendicular partner. The low two bits normally describe its state.
const other={225:392,392:225,246:250,250:246,270:376,376:270,432:433,433:432};
const farEnd=new Set([225,392,270,376]);
const {PI,cos,sin,abs,hypot,min,max}=Math;
export const hinged=o=>!!(o.door&&other[o.shape]&&!o.aboard&&
  Math.max(o.w,o.d)===4&&Math.min(o.w,o.d)===1);
// A few doors were installed backwards. At the Blue Boar, 270/1 fills
// the gap in the south wall and 376/0 clears it. For a fixed pin, the
// open and closed footprints share the SE tile. Find the pair of jambs
// spanning one of those axes, ignoring people and loose objects. Keep
// the native state for locks, moving pins and ambiguous surroundings.
export function doorOpen(o,objects){
  const state=o.frame&3;
  if(!objects||state>1||!farEnd.has(o.shape)||!hinged(o))return state===1;
  let horizontal=0,vertical=0;
  for(const s of objects){
    if(!s.solid||s.door||s.actor||s.movable||s.aboard||s.z!==o.z||s.h<o.h)continue;
    const dx=s.x-o.x,dy=s.y-o.y;
    if(dy>=0&&dy<s.d){
      if(dx>=-4&&dx<s.w-4)horizontal|=1;
      if(dx>=1&&dx<s.w+1)horizontal|=2;
    }
    if(dx>=0&&dx<s.w){
      if(dy>=-4&&dy<s.d-4)vertical|=1;
      if(dy>=1&&dy<s.d+1)vertical|=2;
    }
  }
  if((horizontal===3)===(vertical===3))return state===1;
  return o.w>o.d?vertical===3:horizontal===3;
}
// The barrel of the hinge is .071 from the edge of a four-unit mesh.
// Leave room for the fixed jamb inside the end tile and a narrow seam
// where paired handles meet, without displacing either native footprint.
const pin=2-.071;
export const leafScale=3.483/(2+pin);
const radius=pin*leafScale;

// Reconstruct the fixed opening even when arriving to find the leaf
// already open. The coordinates in the save are the SE tile of the
// current solid footprint. The hinge is half a tile in from the end.
export function doorFrame(o,objects){
  const open=doorOpen(o,objects),end=farEnd.has(o.shape);
  const vertical=(o.d>o.w)!==open;
  const shape=open?other[o.shape]:o.shape;
  const x=o.x+(open&&!end&&!vertical?3:0);
  const y=o.y+(open&&!end&&vertical?3:0);
  const style=o.frame&28;
  const frame={...o,x,y,shape,frame:o.frame-((o.frame&3)===1?1:0),w:vertical?1:4,d:vertical?4:1,liveLeaf:true};
  const standard=shape===270||shape===376;
  const iron=standard?style===4||style===12:style===8;
  const special=o.z===0&&y===2935&&x===1769&&shape===270&&style===4?'grille':
    o.z===0&&y===2911&&(x===1783&&shape===432&&style===4||
      x===1787&&shape===270&&style===16)?'retreat':
    standard&&style===16&&x>=2063&&x<=2083&&y>=2799&&y<=2819?'terfin':'';
  frame.customDoor=!!special;
  frame.hingeSide=end?1:-1;
  frame.ironDoor=iron;
  return {
    frame,open,special,material:iron?'iron':'wood',
    key:[o.id,shape,x,y,o.z,style,o.frame&32].join('/'),
    pivotX:x-(!end&&!vertical?3:0),pivotZ:y-(!end&&vertical?3:0),
    closed:(end?PI:0)-(vertical?PI/2:0),
    sweep:(end?-1:1)*(vertical?-1:1)*PI/2
  };
}

// A single phase runs in either direction. Reversals start from exactly
// the displayed angle. The native target owns the final pose and collision.
export function leafPose(door,phase){
  const t=phase*phase*(3-2*phase);
  const yaw=door.closed+door.sweep*t;
  return {yaw,x:door.pivotX+radius*cos(yaw),z:door.pivotZ-radius*sin(yaw)};
}

// The player can stand anywhere inside the swept arc. Don't render a
// plank across the near plane when a companion opens a door towards us.
function clipsLens(door,phase,camera){
  const y=camera.y-door.frame.z*.5;
  if(y<-.03||y>door.frame.h*.5+.03)return false;
  const {x,z,yaw}=leafPose(door,phase);
  const dx=camera.x-x,dz=camera.z-z;
  return abs(dx*cos(yaw)-dz*sin(yaw))<2*leafScale+.08&&abs(dx*sin(yaw)+dz*cos(yaw))<.265;
}

export function doorMotion(onSwing=()=>{}){
  let live=new Map();
  const duration=.48;
  function changed(objects){
    for(const o of objects)if(o.door){
      const prior=live.get(o.id)?.object;
      if(prior&&(prior.shape!==o.shape||prior.frame!==o.frame||prior.x!==o.x||
        prior.y!==o.y||prior.z!==o.z))return true;
    }
    return false;
  }
  function survey(objects,immediate=false){
    const next=new Map();
    for(const o of objects)if(hinged(o)){
      const door=doorFrame(o,objects),old=immediate?null:live.get(o.id);
      const reuse=old?.key===door.key;
      const phase=reuse?old.phase:Number(door.open);
      const requested=reuse&&(old.open!==door.open||old.requested);
      next.set(o.id,{...door,object:o,phase,requested,pose:leafPose(door,phase)});
    }
    live=next;
    return live;
  }
  function advance(dt,camera,yaw=0,instant=false){
    let moved=false;
    for(const d of live.values()){
      const end=Number(d.open);
      if(d.phase===end){d.requested=false;continue;}
      moved=true;
      if(d.requested){
        const dx=d.pivotX-camera.x,dz=d.pivotZ-camera.z;
        const distance=hypot(dx,dz,d.frame.z*.5+1.12-camera.y);
        if(distance<10)onSwing({id:d.object.id,opening:d.open,material:d.material,distance,duration,
          pan:(cos(yaw)*dx+sin(yaw)*dz)/max(.1,distance)});
        d.requested=false;
      }
      const step=amount=>end?min(1,d.phase+amount):max(0,d.phase-amount);
      d.phase=instant?end:step(dt/duration);
      while(d.phase!==end&&clipsLens(d,d.phase,camera))d.phase=step(.025);
      d.pose=leafPose(d,d.phase);
    }
    return moved;
  }
  return {changed,survey,advance,get live(){return live;}};
}
