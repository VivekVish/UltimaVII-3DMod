import {caveTerrain} from './atlas-caves.js';
import {inAmbrosia,inRetreatCave} from './cube.js';
import {inDenCaves} from './atlas.js';

// These stretches of the Time Lord's mission have no overland route.
// Only suggest a ride if we actually parked nearby on this shore. Never
// point through the crater wall, across a cave or back to a distant island.
export function carpetTrip(at,step,parked){
  const to=step?.point;
  if(!(step?.cube||step?.denVoyage||step?.blackGate)||!to||!parked||at.map!==0||at.ship||at.dungeon||at.vision||at.wizardEye||
      at.z>2||at.combat||Math.hypot(at.x-parked.x,at.y-parked.y)>128||
      Math.hypot(at.x-to.x,at.y-to.y)<384)return false;
  if(step.blackGate){
    const den=p=>p.x>=1408&&p.x<1728&&p.y>=1792&&p.y<2048;
    return den(at)&&den(parked);
  }
  if(step.denVoyage){
    const retreat=p=>p.x>=1712&&p.x<=1832&&p.y>=2864&&p.y<=2992;
    return retreat(at)&&retreat(parked);
  }
  if(inAmbrosia(at))return at.y<=280&&inAmbrosia({...parked,map:0})&&parked.y<=280;
  return to.name==='Ambrosia'||to.name==='Fellowship island'||
    step.contact?.[0]===248&&at.x>=1712&&at.x<=1832&&at.y>=2864&&at.y<=2992;
}

// The back door of the gaming room is a hinge, not a cave mouth.
// Only return to it when this party has actually crossed its threshold.
// The journal keeps independent, player-selected pins on other maps.
export function denExit(chart,at,step){
  if(!step?.blackGate||!step.point||!inDenCaves(at)||at.ship||at.vision||at.wizardEye)return;
  if(at.caveMarker&&!at.caveMarker.instruction){
    step.localHint='Clear your marker in J to retrace your steps to the House of Games.';
    return;
  }
  const crossed=(x,y)=>x>=1510&&x<=1512&&y===1969&&caveTerrain(chart,x,y)==='trail'&&
    [1510,1511,1512].some(u=>caveTerrain(chart,u,1968)==='trail');
  const leg=at.caveMarker??chart.connected(at,(x,y)=>crossed(x,y)&&
    {x,y,dungeon:true,name:'House of Games',turn:0,instruction:'Go north through the gaming room door.'});
  if(!leg)return;
  step.leg=leg;
  step.localHint=at.y<=1970&&Math.abs(at.x-leg.x)<3?leg.instruction:
    at.walkingRoute?'Following your trail to the gaming room.':'Press P to retrace your steps to the House of Games.';
}

// Stop on the approach the party actually walked, outside the band
// that runs the noise script. A revealed floor tile is not a footprint.
export function retreatLeg(chart,at,step){
  if(!step?.protected||!inRetreatCave(at)||at.z!==0||at.ship||at.vision||at.wizardEye||
      at.caveMarker&&!at.caveMarker.instruction)return;
  if(at.caveMarker)return at.caveMarker;
  if(at.y<2794&&Math.abs(at.x-1767)<=11)return;
  return chart.connected(at,(x,y)=>y===2794&&Math.abs(x-1767)<=3&&caveTerrain(chart,x,y)==='trail'&&
    {x,y,dungeon:true,name:'Cube approach',turn:0,instruction:'The party is protected. Walk north to the Cube.'});
}
