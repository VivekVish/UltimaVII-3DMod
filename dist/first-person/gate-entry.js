// The west entrance has a short stretch of dungeon roof between the
// island and the uncovered throne room. Use the appropriate walker
// on each side of the two boundaries.
const west=-Math.PI/2;
export function entryApproach(at,step){
  const {x,y,z,objects=[]}=at;
  if(at.map||at.ship||at.wizardEye||at.vision||at.caveMarker||z>2)return;
  if(at.dungeon){
    if(x<2632||x>2639||y<2788||y>2795)return;
    delete step.point;
    const north=objects.find(o=>o.door&&o.z===0&&o.x===2634&&o.y===2791&&o.shape===433);
    const south=objects.find(o=>o.door&&o.z===0&&o.x===2634&&o.y===2795&&o.shape===376);
    const closed=x>=2634&&north&&south;
    const lane=closed||!north?2790:2793;
    const target=closed?2636:2632;
    if(closed&&x===target&&y===lane){
      step.localHint='Press E to open the west door with the key.';
      step.caveTurn={pause:step.localHint,face:west,focus:{id:north.id,x:2634,y:2790,height:1.4}};
    }else if(x===2632){
      step.localHint='Walk west into the throne room, then press P.';
      step.caveTurn={pause:step.localHint,face:west};
    }else{
      step.localHint=at.walkingRoute?'Following the passage west.':
        closed?'Press P to face the west door.':'Press P to follow the open passage west.';
      step.caveTurn={x:target,y:lane,range:0};
    }
    return;
  }
  if(x<2640||x>2743||y<2776||y>2860||y>=2832&&(x<2702||x>2737))return;
  // Successive nearby approaches keep the footpath on the island,
  // around the shrine and the dense patch of trees below the entrance.
  const toward=(name,x,y)=>({name,x,y,z:0,range:0});
  if(y>=2832){
    const westClosed=objects.some(o=>o.door&&o.shape===432&&o.z===0&&o.x===2719&&o.y===2832);
    return toward('Shrine courtyard',westClosed?2721:2718,2830);
  }
  if(x>2729)return toward('Shrine courtyard',2718,2825);
  if(x>2692)return toward('West side of the shrine',2692,y<2808?2788:2823);
  if(x>2660)return toward('Western grove',2660,y<2808?2788:2812);
  const hint='Walk west into the mountain, then press P to approach the door.';
  return {...toward('Western entrance',2640,2791),turn:west,hint,instruction:hint};
}
