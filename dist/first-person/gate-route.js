// The journal supplies the next stop. Only the live walker moves the
// party, and an interaction always waits for the player at the target.
export const inside=({x,y},[l,t,r,b])=>x>=l&&x<=r&&y>=t&&y<=b;
export function gateDirections(step,at){
  const {x,y,objects=[]}=at;
  const find=(shape,u,v,z=0)=>objects.find(o=>o.shape===shape&&o.x===u&&o.y===v&&o.z===z);
  const near=(u,v,r)=>Math.max(Math.abs(x-u),Math.abs(y-v))<=r;
  function stop(pause,face,focus){
    step.localHint=pause;
    step.caveTurn={pause,face,focus};
  }
  function walk(turn,name){
    if(!turn)return stop('Check the passage to the '+name+' on the local map with J.');
    step.localHint=(at.walkingRoute?'Walking to the ':'Press P to reach the ')+name+'.';
    step.caveTurn=turn;
  }
  // One-lift objects can raise the party above the underlying floor.
  // Only the distance field uses ground level. Footing still uses at.z.
  const guide=(path,name)=>walk(at.caveGuide?.(at.z?{...at,z:0}:at,path),name);
  function wait(u,v,face=0){
    step.localHint='Wait for the metal wall to lower.';
    step.caveTurn={x,y,face,waitForGate:{x:u,y:v}};
  }
  return {find,near,stop,walk,guide,wait};
}
