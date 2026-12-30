import {drawCave} from './atlas-caves.js';
import {caveDestination} from './atlas.js';

// Coordinates are percentages of the chart, north up. A distant pin
// rides just within the rim and never suggests a path through a wall.
const span=37;
export function cavePin(state,point,map){
  const to=caveDestination(state,point,map);
  if(!to)return;
  const x=to.x-state.x,y=to.y-state.y,d=Math.hypot(x,y);
  if(!d)return;
  const scale=Math.min(100/span,43/d);
  return {x:50+x*scale,y:50+y*scale,distant:d*100/span>43};
}

export function createCaveDial(element,map){
  const canvas=element.querySelector('canvas'),pin=element.querySelector('.cave-pin');
  const needle=element.querySelector('.cave-needle');
  let x,y,revision,marker,heading;
  // The full atlas and this chart read the same notebook. Turning the
  // camera only rotates the needle, without drawing the chart again.
  window.addEventListener('resize',()=>{revision=undefined;});
  return (s,yaw,enabled)=>{
    if(!enabled||!s.dungeon||s.map||s.wizardEye||s.vision||s.ship||!map.tile(s.x,s.y)){
      if(!element.hidden)element.hidden=true;
      return;
    }
    if(element.hidden){element.hidden=false;revision=undefined;}
    const moved=x!==s.x||y!==s.y;
    if(moved||revision!==map.revision||marker!==map.waypoint){
      marker=map.waypoint;
      const point=cavePin(s,marker,map);
      pin.hidden=!point;
      if(point){
        pin.style.left=point.x+'%';pin.style.top=point.y+'%';
        pin.classList.toggle('distant',point.distant);
      }
    }
    if(moved||revision!==map.revision){
      x=s.x;y=s.y;revision=map.revision;
      drawCave(canvas,map,{cx:x,cy:y,span,snap:true});
    }
    if(yaw!==heading){
      heading=yaw;
      needle.style.transform='rotate('+yaw+'rad)';
    }
  };
}
