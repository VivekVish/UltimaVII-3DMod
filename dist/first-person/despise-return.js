import {inDespise} from './atlas.js';

// Each disconnected passage has its own way out. Jump east from the
// hall, then approach the return crossing from the south. A party in
// the upper loop can enter the same crossing from the north.
const outward={
  bounds:[512,880,767,1215],
  goals:[[580,1207],[647,1008],[647,990],[631,1039]],
  blocked:(x,y)=>x>=581&&x<=582&&y>=1204&&y<=1211|| // caltrops
    x>=527&&x<=540&&y>=1177&&y<=1187|| // fire in the hall
    y===1164&&x>=628&&x<=635||y===1126&&x>=534&&x<=537
};
const landing={name:'Return crossing',x:615,y:999};

export function sphereReturn(step,at){
  if(!step.cube||!step.search||!inDespise(at)||at.z!==0||at.ship||at.caveMarker||
      at.wizardEye||at.vision)return;
  const {x,y}=at;
  if(x===580&&y>=1205&&y<=1210)
    step.caveTurn={pause:'Jump east over the caltrops. Hold Shift + W and tap Space, then press P.',face:Math.PI/2};
  else if(x===647&&(y===990||y===1008))
    step.caveTurn={x,y,face:y===990?Math.PI:0,crossing:landing};
  else if(y===1039&&x>=630&&x<=633)
    step.caveTurn={pause:'Walk south out of Dungeon Despise.',face:Math.PI};
  else step.caveTurn=at.caveGuide?.(at,outward)??{pause:'Check the way out of Despise on the cave map with J.'};
  step.localHint=step.caveTurn.pause??(step.caveTurn.crossing?
    'The route continues on the other side of the crossing.':'Follow the passage out of Dungeon Despise.');
}
