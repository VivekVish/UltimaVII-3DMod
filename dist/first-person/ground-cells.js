// The native scene can stop at the edge of a superchunk. Fill holes in
// the visible ground with the original terrain layer, without synthesising
// any objects, handles or collision. Loaded cells always have precedence.
const water=new Set([2,7,8,13,19,20,26,30,64,65,113,114,115,116,117]);
export function groundCells(state,read){
  const {x,y,cells,radius:r}=state,side=r*2+1,terrain=[];
  const staticMap=state.map===0&&!state.dungeon&&read;
  for(let i=0;i<cells.length;i++){
    const value=cells[i],tx=x-r+i%side,ty=y-r+Math.floor(i/side);
    if(value!==65535)terrain.push({x:tx,y:ty,shape:value&32767,water:value>>>15});
    else if(staticMap){
      const shape=read((tx+3072)%3072,(ty+3072)%3072);
      if(Number.isInteger(shape)&&shape>=0&&shape<1024)
        terrain.push({x:tx,y:ty,shape,water:+water.has(shape)});
    }
  }
  return terrain;
}

// Limit the dry climate to the great sand basin around Vesper. Individual
// tiles must also have the right substrate, leaving ordinary beaches intact.
export function drylands(x,y){
  const edge=Math.min(x-1900,2550-x,y-555,1310-y);
  const t=Math.min(1,Math.max(0,edge/84));
  return t*t*(3-2*t);
}
