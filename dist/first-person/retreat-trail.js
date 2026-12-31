import {inRetreatCave} from './cube.js';
import {inDenCaves} from './atlas.js';

const retreat={bounds:[1712,2736,1807,2895],goals:[[1767,2794]],
  blocked:(x,y)=>Math.max(Math.abs(x-1767),Math.abs(y-2781))<=10};
const retreatOut={...retreat,goals:[[1783,2863]]};
// The chest is just behind the west wall. Keep the high windows and
// the hinges out of the route so P approaches the handles instead.
const den={bounds:[1424,1968,1551,2079],goals:[[1475,2020]],
  blocked:(x,y)=>y===2016&&x>=1472||y===2031&&x>=1473&&(x<1479||x>1481)||
    (x===1472||x===1487)&&y>=2016&&(y<2021||y>2023)};
const denOut={...den,goals:[[1511,1969]]};

function point(step,at,route){
  const turn=Array.isArray(route)?{x:route[0],y:route[1],range:0}:at.caveGuide?.(at,route);
  if(!turn)return stop(step,'Check the passage ahead on the cave map with J.');
  const dx=turn.x-at.x,dy=turn.y-at.y;
  const direction=Math.abs(dx)>Math.abs(dy)?(dx>0?'east':'west'):(dy>0?'south':'north');
  step.caveTurn=turn;
  step.localHint='Follow the passage '+direction+'.';
}
function stop(step,pause,face,focus){
  step.caveTurn={pause,face,focus};
  step.localHint=pause;
}
const pinned=at=>at.caveMarker||at.ship||at.wizardEye||at.vision||at.z!==0;

export function retreatPassage(step,at){
  if(!inRetreatCave(at)||pinned(at))return;
  const out=step.leaveRetreat;
  if(!out&&!(step.cube&&(step.search||step.protected||step.prism)))return;
  const {x,y}=at;
  if(out&&y===2863&&x>=1782&&x<=1785)return stop(step,'Walk south through the cave mouth.',Math.PI);
  if(!out&&step.prism){
    const gem=at.objects?.find(o=>o.shape===981&&o.frame===1&&!o.actor);
    if(gem&&Math.max(Math.abs(x-gem.x),Math.abs(y-gem.y))<=3)
      return stop(step,'Take the cube-shaped prism from the ground with R.',undefined,
        {id:gem.id,x:gem.x,y:gem.y,height:gem.z*.5+.2});
    if(y>=2782&&y<=2794&&Math.abs(x-1767)<=4){
      if(!gem&&y<=2787)return stop(step,'Look for the cube-shaped prism on the ground.',0);
      return point(step,at,gem?[gem.x,gem.y]:[1767,2785]);
    }
  }
  if(!out&&!step.prism&&y>=2782&&y<=2794&&Math.abs(x-1767)<=3)
    return stop(step,step.protected?'The party is protected. Walk north to the Cube.':
      'Approach the Cube carefully. Stop when you hear the noise.',0);
  // Both ends of the north gallery lead back through the generator
  // chamber. Stay outside the ten-tile noise band on either side.
  if(y<2770||x>=1746&&y<=2795){
    if(y<2755)return point(step,at,x<1764||x>1771?[1767,2744]:[1767,2763]);
    const side=x<1767?1753:1781;
    if(y<=2770&&Math.abs(x-1767)<12)return point(step,at,[side,2764]);
    if(y<2792&&(x<1757||x>1777))return point(step,at,[side,2794]);
    if(y<2794||Math.abs(x-1767)>3)return point(step,at,[1767,2794]);
  }
  point(step,at,out?retreatOut:retreat);
}

export function denPassage(step,at){
  if(!inDenCaves(at)||pinned(at))return;
  const out=step.blackGate&&step.point;
  if(!out&&!step.quarters)return;
  const {x,y}=at;
  if(out&&x>=1510&&x<=1512&&y<=1969)return stop(step,'Go north through the gaming room door.',0);
  if(!out&&x>=1473&&x<=1477&&y>=2017&&y<=2021){
    const chest=at.objects?.find(o=>[522,800].includes(o.shape)&&o.x===1474&&o.y===2018);
    return stop(step,chest&&step.localHint||'Search Hook’s quarters for his chest.',0,
      chest&&{id:chest.id,x:1473.5,y:2017.5,height:.35});
  }
  point(step,at,out?denOut:den);
}
