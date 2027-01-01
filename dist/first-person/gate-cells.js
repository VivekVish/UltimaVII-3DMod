// The blood trail ends at the prison's one-way shortcut. The lever
// that opens it is inside the western cell. Approach from the east
// until the stone panel has actually turned on its hinge.
const corridor=[2592,2735,2712,2775];
const prison={bounds:corridor,goals:[[2663,2735]]};
const eastDoor={bounds:corridor,goals:[[2711,2759]]};
const shortcut={bounds:corridor,goals:[[2601,2735]]};
const gallery=[2596,2703,2667,2721];
const cell=[2594,2722,2605,2734];
const passage=[2656,2722,2671,2734];
const winches=[2641,2690,2653,2702];
const rooms=[corridor,cell,passage,gallery,winches];
const inside=({x,y},[l,t,r,b])=>x>=l&&x<=r&&y>=t&&y<=b;
export const inPrison=at=>!at.ship&&rooms.some(room=>inside(at,room));

const controls={bounds:gallery,goals:[[2648,2703]]};
// The opened panel swings north into the gallery and still blocks
// four tiles along the east edge of the entrance.
const westCell={bounds:gallery,goals:[[2599,2720]],blocked:(x,y)=>x===2601&&y>=2718};

export function prisonPassage(step,at){
  const {x,y,objects=[]}=at;
  const find=(shape,u,v,z=0)=>objects.find(o=>o.shape===shape&&o.x===u&&o.y===v&&o.z===z);
  const near=(u,v,r)=>Math.max(Math.abs(x-u),Math.abs(y-v))<=r;
  const stop=(pause,face,focus)=>{
    step.localHint=pause;
    step.caveTurn={pause,face,focus};
  };
  function walk(turn,hint){
    if(!turn)return stop('Check the passage ahead on the local map with J.');
    step.caveTurn=turn;
    step.localHint=hint;
  }
  const go=(u,v,hint)=>walk({x:u,y:v,range:0},hint);
  const guide=(route,hint)=>walk(at.caveGuide?.(at.z?{...at,z:0}:at,route),hint);
  function lever(u,v,z,name,hint){
    const handle=find(787,u,v,z);
    if(!near(u,v,2)||y<=v)return go(u,v+2,(at.walkingRoute?'Walking to the ':'Press P to face the ')+name+'.');
    stop(hint,Math.atan2(u-x,y-v),handle&&{id:handle.id,x:u,y:v,height:z*.5+.32});
  }
  // Approach the pressure plates from the south. A moving gate still
  // blocks the walker until Exult replaces it with a lowered grate.
  function gate(u,v){
    if(find(935,u,v))return go(u-2,v-2,'Follow the open passage north.');
    if(y>v+1||x<u-3||x>u)return go(u-2,v+1,'Approach the metal gate to the north.');
    walk({x,y,face:0,waitForGate:{x:u,y:v}},'Wait here while the metal gate lowers.');
  }
  const exitOpen=find(828,2603,2734);
  if(inside(at,cell)){
    if(!step.innerKey){
      if(!near(2596,2726,3))return go(2597,2727,'Search the body in the western cell.');
      const body=find(400,2596,2726);
      return stop('Press E to search the body and take the key.',Math.atan2(2596-x,y-2726),
        body&&{id:body.id,x:2595,y:2725,height:.28});
    }
    if(!exitOpen)return lever(2602,2722,0,'floor lever beside the barrel','Press E on the floor lever to open the south wall.');
    return go(2601,2736,at.walkingRoute?'Leaving through the south wall.':'Press P to take the shortcut to the east door.');
  }
  if(y>=2735){
    if(step.innerKey){
      if(x>=2710&&y>=2758&&y<=2761){
        const door=objects.find(o=>o.door&&o.x===2713&&o.y===2761&&o.z===0);
        if(door?.shape===270)return go(2716,2759,'Follow the open doorway east to the switches.');
        return stop(door?.locked?'Press E to use the key on the east door.':
          door?.shape===376?'Open the east door with E.':'Continue east through the doorway.',Math.PI/2,
          door?.shape===376?{id:door.id,x:2713,y:2759.5,height:1.35}:undefined);
      }
      return guide(eastDoor,'Follow the corridor to the locked door in the east.');
    }
    if(exitOpen){
      if(near(2601,2735,2))return go(2601,2732,'Go north through the open shortcut.');
      return guide(shortcut,'Follow the passage to the open shortcut into the western cell.');
    }
    if(x>=2662&&x<=2665&&y<=2737)return gate(2665,2734);
    return guide(prison,near(2601,2736,3)&&!at.walkingRoute?
      'This wall opens from inside the cell. Press P to reach the prison controls.':
      at.walkingRoute?'Following the corridor to the prison gates in the east.':'Press P to follow the corridor to the prison controls.');
  }
  if(inside(at,passage))return gate(2665,2721);
  const open=find(828,2601,2721);
  if(inside(at,winches)){
    if(open)return go(2648,2705,at.walkingRoute?'Walking to the western cell.':'The western cell is open. Press P to reach the body.');
    // The outer levers cycle in opposite directions. Use the selector
    // flags, not the brief animation, to choose the next single pull.
    if(find(949,2644,2691)?.engaged)
      return lever(2647,2694,2,'center lever','The left winch is lit. Press E on the center lever to open the western cell.');
    if(find(949,2652,2691)?.engaged)
      return lever(2650,2698,2,'right lever','Press E on the right lever to select the left winch.');
    return lever(2644,2698,2,'left lever','Press E on the left lever to select the left winch.');
  }
  if(open){
    if(near(2599,2720,2))return go(2599,2723,'Enter the western cell to the south.');
    return guide(westCell,'Follow the gallery west to the open cell.');
  }
  if(x>=2646&&x<=2649&&y<=2705)return gate(2649,2702);
  guide(controls,'Follow the gallery to the winch room in the north.');
}
