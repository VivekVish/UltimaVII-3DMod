import {surveyAt} from './cave-world.mjs';
import {createCaveMap,caveTerrain} from '../dist/first-person/atlas-caves.js';
import {walkingRoute} from '../dist/first-person/footpath.js';
import {guideToContact} from '../dist/first-person/journal-quests.js';

export const gap=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
export function follow(base,start,goal,caveGuide,firstBend=false){
  const map=createCaveMap();
  let at={...start,map:0,z:0,dungeon:true,revision:1,hp:30,caveMap:map,caveGuide,etherealRing:true,...goal.state};
  const footing=(x,y)=>{
    const tile=caveTerrain(map,x,y);
    return goal.checkDoors&&tile==='door'?-2:tile?0:-1;
  };
  const walker=walkingRoute(null,footing,undefined,map);
  let scene,turn;
  function fail(why){throw Error([start.x,start.y]+' -> '+[at.x,at.y]+' '+why+' '+JSON.stringify(turn));}
  for(let i=0;i<1200;i++){
    if(!scene||gap(at,scene)>=8){
      scene=surveyAt(base,at);
      at.objects=scene.objects;
      map.survey(scene);
      walker.survey(at.objects);
    }
    map.walk(at);
    if(!walker.running){
      const id=goal.id??(goal.step?.blackGate?'black-gate':'generators'),step={...goal.step};
      guideToContact({id,steps:[step]},goal.locate??(()=>-1),at,id);
      turn=step.caveTurn;
      if(!turn)fail('missing guidance');
      if(turn.pause||turn.waitForGate){
        if(!goal.done(at,turn))fail('unexpected stop');
        return {x:at.x,y:at.y};
      }
      const yaw=(start.x+start.y*3)%8*Math.PI/4;
      if(!walker.explore(at,yaw,i*.15,turn))fail('stalled');
    }
    const next=walker.update(at,undefined,(i+1)*.15);
    if(next.replan){
      if(firstBend){
        if(!gap(at,start))fail('no progress');
        return;
      }
      continue;
    }
    if(next.door&&goal.checkDoors&&goal.done(at,next))return;
    if(next.message)fail(next.message);
    const {dx,dy}=next;
    if(turn.crossing){
      if(goal.northLoop&&turn.crossing.x===647&&at.y===958){
        at={...at,x:647,y:967};
        walker.stop();
        continue;
      }
      if(!goal.done(at,turn)||caveTerrain(map,at.x+dx,at.y+dy)!=='threshold')fail('wrong crossing');
      return;
    }
    const safe=(x,y)=>footing(x,y)===0&&caveTerrain(map,x,y)!=='threshold';
    if(Math.max(Math.abs(dx),Math.abs(dy))!==1||!safe(at.x+dx,at.y+dy)||
       dx&&dy&&(!safe(at.x+dx,at.y)||!safe(at.x,at.y+dy)))fail('unsafe step');
    at={...at,x:at.x+dx,y:at.y+dy};
  }
  fail('loop');
}

// Some indoor rooms have no dungeon ceiling. Exercise the surface
// walker's short-range plan on the same installed scenery.
export async function followSurface(base,start,goal){
  let at={...start,map:0,z:0,dungeon:false,revision:1,hp:30,...goal.state};
  const scene=surveyAt(base,at,52);
  at.objects=scene.objects;
  const solids=at.objects.filter(o=>o.solid&&!o.actor&&!o.movable&&o.z<4&&o.h);
  const footing=(x,y)=>{
    const floor=scene.cells[(y-scene.y+52)*105+x-scene.x+52];
    if(floor===48||floor&32768)return -1;
    let z=0;
    for(const o of solids)if(x<=o.x&&y<=o.y&&o.x-x<o.w&&o.y-y<o.d){
      if(o.z+o.h>2)return -1;
      z=Math.max(z,o.z+o.h);
    }
    return z;
  };
  const walker=walkingRoute({cost:()=>1},footing);
  walker.survey(at.objects);
  const step={blackGate:true,...goal.step};
  guideToContact({id:'black-gate',steps:[step]},()=>-1,at,'black-gate');
  const turn=step.approach??step.point;
  if(!turn)throw Error('Missing surface approach at '+[at.x,at.y]);
  await walker.plan(at,turn);
  if(!walker.begin(at,turn,0,true))throw Error('Cannot reach '+JSON.stringify(turn));
  for(let i=1;i<=150;i++){
    const next=walker.update(at,turn,i*.15,true);
    if(next.message){
      if(!walker.arrived(at,turn)||!goal.done(at,turn))throw Error('Unexpected stop at '+[at.x,at.y]+' '+next.message);
      return {x:at.x,y:at.y,z:at.z};
    }
    const x=at.x+next.dx,y=at.y+next.dy,z=footing(x,y);
    if(!(z>=0))throw Error('Blocked surface step at '+[x,y]);
    at={...at,x,y,z};
  }
  throw Error('Surface walk loop');
}
