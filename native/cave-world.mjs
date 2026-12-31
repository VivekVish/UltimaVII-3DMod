import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {readPackage} from './engine-package.mjs';
import {locationData} from './cinematic-world.mjs';
import {mountainCaps} from '../dist/first-person/mountain-survey.js';
import {createCaveMap,caveTerrain} from '../dist/first-person/atlas-caves.js';

// Read the original scenery once per test process, independently of any
// save. A damaged installation still fails the usual package checks.
let source;
export function installedCaves(t){
  if(source)return source;
  const dir=resolve(import.meta.dirname,'../dist/engine-3d');
  let data;
  try{data=readPackage(dir,process.env.U7_TEST_GAME_DIR);}
  catch(e){
    if(!e.message.startsWith('Black Gate installation required'))throw e;
    t.skip(e.message);
    return;
  }
  const loader=readFileSync(resolve(dir,'exult.js'),'utf8');
  const {files}=JSON.parse(loader.match(/loadPackage\((\{"files":.*?\})\);/)[1]);
  const fs={readFile(name){
    const {start,end}=files.find(f=>f.filename===name);
    return new Uint8Array(data.subarray(start,end));
  }};
  source={...locationData(fs),fs};
  return source;
}

// Chart from the Avatar's position with only the nearby object list.
// Never wrap a partial survey onto the next row at a region boundary.
export function surveyAt(base,at,radius=20){
  const side=2*base.radius+1,width=2*radius+1,cells=new Uint16Array(width*width);
  const left=at.x-base.x+base.radius-radius,top=at.y-base.y+base.radius-radius;
  cells.fill(65535);
  const start=Math.max(0,-left),end=Math.min(width,side-left);
  for(let j=0;j<width&&end>start;j++){
    if(top+j<0||top+j>=side)continue;
    const offset=(top+j)*side+left;
    cells.set(base.cells.subarray(offset+start,offset+end),j*width+start);
  }
  const objects=base.objects.filter(o=>Math.abs(at.x-o.x)<=52&&Math.abs(at.y-o.y)<=52);
  return {...at,radius,cells,objects};
}

// Flood a single cave at ground level on a separate scratch chart. Exult
// uses the mountain cap footprints to distinguish caves from open ground.
// Doors may link rooms, but don't start inside a leaf or on a transition.
export function caveStarts(base,x,y,allow=()=>true){
  const roof=new Set(),key=(x,y)=>y*4096+x;
  for(const o of base.objects)if(o.z&&mountainCaps.has(o.shape))
    for(let i=0;i<o.w;i++)for(let j=0;j<o.d;j++)roof.add(key(o.x-i,o.y-j));
  const map=createCaveMap(),state={map:0,z:0,dungeon:true};
  map.survey({...base,...state});
  map.walk({...state,x,y});
  const queue=[{x,y}],starts=[];
  const inside=roof.delete(key(x,y));
  for(const p of queue){
    const floor=caveTerrain(map,p.x,p.y);
    if(!floor||floor==='threshold'||!allow(p.x,p.y))continue;
    if(floor!=='door'&&(inside||p!==queue[0]))starts.push(p);
    for(const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]]){
      const x=p.x+dx,y=p.y+dy;
      if(!roof.delete(key(x,y)))continue;
      if(!map.tile(x,y))map.walk({...state,...p});
      queue.push({x,y});
    }
  }
  return starts;
}
