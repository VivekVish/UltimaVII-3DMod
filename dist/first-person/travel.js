// During Pass Time a long frame can swing the shoulder camera through a
// large arc. Limit each turn, including the last correction at the pin.
export function travelTurn(delta,dt,{fast=false,arriving=false}={}){
  const angle=Math.atan2(Math.sin(delta),Math.cos(delta));
  const limit=fast||arriving?Math.min(.05,dt*2.4):dt*2.4;
  const step=arriving?angle:angle*(1-Math.exp(-dt*4));
  return Math.max(-limit,Math.min(limit,step));
}

// Exult accepts eight directions. Carry forward the fraction of a tile
// left over from the last confirmed step so a long walk holds its bearing.
// Never retry an old correction after a collision, turn or map transition.
export function travelHeading(maxSteps=1) {
  let previous=null,carryX=0,carryY=0;
  function steer(state,yaw){
    if(!state){previous=null;carryX=carryY=0;return;}
    const east=Math.sin(yaw),south=-Math.cos(yaw);
    const length=Math.max(Math.abs(east),Math.abs(south));
    // Distance along the course for one step on the dominant axis.
    steer.stride=1/length;
    const dx=east/length,dy=south/length;
    if(!previous||state.map!==previous.map||Math.cos(yaw-previous.yaw)<.975){
      carryX=carryY=0;
    } else if(previous.x!==state.x||previous.y!==state.y){
      // A fast vehicle can repeat a command between frames. Count only
      // confirmed steps in that direction, never a warp or a detour.
      const x=state.x-previous.x,y=state.y-previous.y;
      const steps=Math.max(Math.abs(x),Math.abs(y));
      if(steps<=maxSteps&&x===steps*previous.moveX&&y===steps*previous.moveY){
        carryX+=steps*(previous.dx-previous.moveX);
        carryY+=steps*(previous.dy-previous.moveY);
      }else carryX=carryY=0;
    }
    // Pay off any extra error over successive steps without reversing.
    const axis=(v,error)=>Math.abs(v)===1?v:Math.round(v+Math.max(-.5,Math.min(.5,error)));
    const moveX=axis(dx,carryX),moveY=axis(dy,carryY);
    previous={x:state.x,y:state.y,map:state.map,yaw,dx,dy,moveX,moveY};
    return [moveX,moveY];
  }
  // This is the unrounded part of the last confirmed move, never the
  // next requested tile. The renderer can show the continuous course.
  steer.fraction=()=>({x:carryX,z:carryY});
  return steer;
}
