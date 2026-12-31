import {localPlace,towns} from './atlas.js';
import {sextantReading} from './cloth-map.js';

// The shrine pedestals are just outside the atlas's town centres. Look at
// the saved coordinates, since any stone can be rebound to any of them.
const shrines=[
  ['Honesty',2680,1160],['Compassion',1448,1384],['Valor',488,2696],
  ['Justice',728,120],['Sacrifice',2328,968],['Honor',840,2552]
];

export function stonePlace(at){
  if(!at)return 'Unmarked';
  if(at.map)return 'Map '+at.map;
  const shrine=!at.dungeon&&shrines.find(([,x,y])=>Math.max(Math.abs(at.x-x),Math.abs(at.y-y))<=8);
  return shrine?'Shrine of '+shrine[0]:localPlace(at);
}

export function stoneLocation(at){
  if(!at)return stonePlace(at);
  return stonePlace(at)+' · '+(at.map?[at.x,at.y].join(', '):sextantReading(at));
}

const size=1024,project=tile=>tile*size/3072;
function townsOnMap(g,at){
  g.font='bold 30px Georgia, serif';
  g.textBaseline='middle';
  g.lineJoin='round';
  for(const town of towns){
    const x=project(town.x),y=project(town.y),side=town.side;
    const width=g.measureText(town.name).width;
    // Leave the destination marker clear, including its halo.
    const cx=x+side*(width/2+14);
    if(at&&Math.abs(project(at.y)-y)<76&&Math.abs(project(at.x)-cx)<width/2+75)continue;
    g.textAlign='center';
    g.strokeStyle='#ffedbb';g.lineWidth=5;
    g.fillStyle='#261f16';
    g.strokeText(town.name,cx,y);g.fillText(town.name,cx,y);
    g.beginPath();g.arc(x,y,6,0,Math.PI*2);
    g.lineWidth=4;g.stroke();g.fill();
  }
}

function highlight(g,at){
  const x=project(at.x),y=project(at.y);
  const halo=g.createRadialGradient(x,y,12,x,y,79);
  halo.addColorStop(0,'#ffef98');halo.addColorStop(1,'#ffdf7000');
  g.fillStyle=halo;g.fillRect(x-80,y-80,160,160);
  g.beginPath();g.arc(x,y,37,0,Math.PI*2);
  g.moveTo(x-58,y);g.lineTo(x-31,y);
  g.moveTo(x+58,y);g.lineTo(x+31,y);
  g.moveTo(x,y-58);g.lineTo(x,y-31);
  g.moveTo(x,y+58);g.lineTo(x,y+31);
  g.strokeStyle='#40160c';g.lineWidth=11;g.stroke();
  g.strokeStyle='#fff0bb';g.lineWidth=4;g.stroke();
  g.beginPath();g.arc(x,y,16,0,Math.PI*2);
  g.fillStyle='#bf2819';g.fill();
  g.strokeStyle='#40160c';g.lineWidth=5;g.stroke();
  g.beginPath();g.arc(x,y,6,0,Math.PI*2);g.fillStyle='#fff9d6';g.fill();
}

// The existing atlas owns the chart worker. Preview a copy without opening
// the atlas, moving the player's waypoint or exposing their current position.
const pending=new WeakMap();
export function drawStoneMap(canvas,at,atlas){
  const plate=atlas.plate();
  const previous=pending.get(canvas);
  if(previous)previous();
  canvas.width=canvas.height=size;
  canvas.setAttribute('aria-label',at?'Recall destination · '+stoneLocation(at):'Unmarked stone');
  const g=canvas.getContext('2d');
  function paint(){
    pending.delete(canvas);
    g.drawImage(plate,0,0,size,size);
    townsOnMap(g,at);
    if(at)highlight(g,at);
    canvas.removeAttribute('aria-busy');
    canvas.ownerDocument.defaultView.invalidateOverlay?.();
  }
  if(plate.hasAttribute('aria-busy')){
    canvas.setAttribute('aria-busy','true');
    g.fillStyle='#284745';g.fillRect(0,0,size,size);
    g.fillStyle='#fce4ae';g.font='40px Georgia, serif';g.textAlign='center';
    g.fillText('Unfolding the map…',size/2,size/2);
    pending.set(canvas,()=>plate.removeEventListener('charted',paint));
    plate.addEventListener('charted',paint,{once:true});
  }else paint();
}
