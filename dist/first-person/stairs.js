// Share the walkable geometry with the scenery builder. Coordinates in
// Exult are on the south-east tile, with two lifts per world unit.
export const isStair=({name,shape:s})=>name?.trim().toLowerCase()==='stairs'||
  s>=385&&s<=387||s>=426&&s<=430||s===973||s===974;
const decks=new Set([189,193,367,368,369,370,441,829,1014,1016,680,700,870,150,781]);
export const isDeck=o=>decks.has(o.shape);
export const stairLip=.02;

// Some stairwells start one tile under the upper floor. Four lifts of
// headroom suffice at the tread center, but the head and camera rise
// before clearing the edge. Keep the floor top and a .12 thick slab.
export function stairwellRecess(objects) {
  const steps=objects.filter(o=>o.h===1&&isStair(o));
  return floor=>floor.h===1&&isDeck(floor)&&steps.some(step=>
    floor.z===step.z+step.h+4&&floor.x-step.x<floor.w&&step.x-floor.x<step.w&&
    floor.y-step.y<floor.d&&step.y-floor.y<step.d)?.38:0;
}

const key=(x,z)=>z*4096+x;
export function stairSurfaces(objects) {
  const nearby=new Map();
  // Allow a full stride to reach level ground after the last riser,
  // including the adjoining floor when the landing turns a corner.
  for(const o of objects)if(isStair(o)) {
    for(let x=o.x-o.w-1;x<=o.x+2;x++)for(let z=o.y-o.d-1;z<=o.y+2;z++)
      nearby.set(key(x,z),[]);
  }
  if(nearby.size)for(const o of objects) {
    const stair=isStair(o);
    if(!stair&&!isDeck(o))continue;
    const lip=stair?stairLip:0;
    const top={x:o.x-(o.w-1)/2,z:o.y-(o.d-1)/2,y:(o.z+o.h)/2,
      halfW:o.w/2+(o.w<o.d?lip:0),halfD:o.d/2+(o.d<=o.w?lip:0)};
    for(let x=o.x-o.w;x<=o.x+1;x++)for(let z=o.y-o.d;z<=o.y+1;z++)
      nearby.get(key(x,z))?.push(top);
  }
  return p=>{
    const tops=nearby.get(key(Math.round(p.x),Math.round(p.z)));
    // Avoid changing the stride when passing by a staircase on level
    // ground, or when walking directly above it on another floor.
    if(tops?.some(t=>Math.abs(t.y-p.y)>.0001&&Math.abs(t.y-p.y)<=.75))return tops;
  };
}
