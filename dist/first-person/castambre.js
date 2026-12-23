// Only these five terrain objects are part of the circle. The surrounding
// gravel and the other rocks in the game use the same shape.
export const circle=[[2488,1730,0],[2481,1735,2],[2495,1735,10],[2484,1742,8],[2491,1742,1]];
export const ritualStone=o=>o?.shape===331&&!o.actor&&o.z===0&&
  circle.some(([x,y,f])=>x===o.x&&y===o.y&&f===o.frame);
export const lifeTree=o=>o?.shape===932&&!o.actor&&o.x===2425&&o.y===1561&&o.z===4&&
  (o.frame===2||o.frame===3);
export const lifeBase=o=>o.shape===342&&!o.actor&&o.x===2426&&o.y===1561&&o.z===0&&o.frame===3;
export const fallenGolem=o=>o.shape===414&&[4,5].includes(o.frame&31);
export const stoneHeart=o=>o.shape===203&&o.frame===10;
export const coveredStone=(stone,objects)=>objects.some(o=>o.shape===912&&
  Math.abs(stone.x-o.x)<=2&&Math.abs(stone.y-o.y)<=2);

// Never turn a scroll into a quest flag or conjure a tool. Each step uses
// one existing carried item and the engine rechecks it when the action runs.
export function ritualAction(o,objects,items,cutHeart,actors=[]){
  if(ritualStone(o)){
    if(coveredStone(o,objects))return {label:'Ritual stone · Covered'};
    const item=items.find(i=>i.shape===810&&i.frame===2);
    if(!item)return {label:'Ritual stone'};
    // 032A walks the Avatar one tile south of the stone. A companion
    // standing there can silently prevent the pour. They might also
    // step away, so leave the action available.
    const blocked=actors.some(a=>a.actor&&a.party&&a.x===o.x&&a.y===o.y+1&&a.z===o.z);
    return {label:'Pour blood on stone',verb:'use',item,
      hint:blocked?'Companion in the way · Try the other side':undefined};
  }
  if(!lifeTree(o))return;
  const bucket=objects.find(i=>i.shape===810&&i.z===0&&Math.hypot(i.x-o.x,i.y-o.y)<=5);
  if(!cutHeart){
    if(bucket?.frame===2)return {label:'Tree of Life · Take the filled bucket with R'};
    if(!bucket||bucket.frame!==0){
      const item=items.find(i=>i.shape===810&&i.frame===0);
      return item?{label:'Set bucket by the tree',verb:'place',item}:{label:'Tree of Life · Empty bucket needed'};
    }
  }
  const pick=items.find(i=>i.shape===624&&i.slot===3)??items.find(i=>i.shape===624);
  if(!pick)return {label:'Tree of Life · Pick needed'};
  if(pick.slot!==3)return {label:'Equip pick',verb:'equip',item:pick};
  return {label:'Use pick · Tree of Life',verb:'use',item:pick};
}

// The sacrifice leaves a loose heart at lift two over Adjhar. His prone
// mesh is lower than that sprite lift. Seat it between the two pectoral
// plates until either object moves, without changing the pickup tile.
export function heartRest(o,objects){
  if(!stoneHeart(o)||o.actor||o.x!==2489||o.y!==1737||o.z!==2)return;
  if(objects?.some(a=>a.body&&a.shape===414&&a.frame===4&&!a.hasHeart&&
      a.x===2490&&a.y===1738&&a.z===0))
    return {x:2489.2,y:.503,z:1736.2};
}
