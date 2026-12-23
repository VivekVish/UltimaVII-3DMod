import {caveHazard,caveTerrain} from './atlas-caves.js';

// The three passages are one-way. Use the saved footprints on BOTH
// sides of the jump, including notebooks made before route guidance.
// Only the last square on the near side is a walking destination.
export function despiseLeg(chart,at,returning=false){
  if(!chart||at.z!==0||at.map!==0||!at.dungeon||at.wizardEye||at.vision||at.ship)return;
  const walked=(x,y)=>caveTerrain(chart,x,y)==='trail';
  const stops=new Map();
  function add(x,y,name,turn,instruction){
    stops.set(x+y*4096,{x,y,dungeon:true,name,turn,instruction});
  }
  function crossing(left,y,targetX,targetY,south){
    if(!walked(targetX,targetY))return;
    for(let x=left;x<=left+16;x++)if(walked(x,y))
      add(x,y,'Hidden crossing',south?Math.PI:0,
        'Walk '+(south?'south':'north')+' through the crossing, then press P.');
  }
  if(returning){
    crossing(639,1008,615,999,false);
    // First return from the Sphere. Retrace the trail to the last
    // known landing. Beyond it the west branch must be explored.
    if(!stops.size&&(at.y>1036||at.x>701||at.x>=695&&at.y>=1031)&&walked(695,1031))
      add(695,1031,'Last crossing',-Math.PI/2,'The crossing was one-way. Explore the passage west.');
  }else{
    crossing(607,976,647,967,false);
    crossing(687,1006,695,1031,true);
    for(let x=534;x<=537;x++)if(walked(x,1127)&&caveTerrain(chart,x,1126)==='threshold')
      add(x,1127,'Sphere gate',0,'Walk north through the red moongate. The hourglass works from your pack.');
  }
  // Only jump from a previously visited edge to a known landing.
  for(let y=1205;y<=1210;y++){
    if(!walked(580,y)||!walked(583,y)||!caveHazard(chart,581,y)||!caveHazard(chart,582,y))continue;
    add(returning?580:583,y,'Caltrops',returning?Math.PI/2:-Math.PI/2,
      'Running jump · Hold Shift + W and tap Space, then press P.');
  }
  if(stops.size){
    const leg=chart.connected(at,(x,y)=>stops.get(x+y*4096));
    if(leg)return leg;
  }
  if(returning){
    const exit=chart.entrance(at);
    if(exit)return {...exit,turn:Math.PI,instruction:'Walk south out of Dungeon Despise.'};
  }
}

export function trailHint(leg,at){
  const d=Math.abs(at.x-leg.x)+Math.abs(at.y-leg.y);
  if(leg.name==='Sphere gate'&&d<=8)return leg.instruction;
  if(!d||leg.name==='Cave mouth'&&d===1)return leg.instruction;
  if(at.walkingRoute)return 'Following your trail · '+leg.name;
  return 'P · Follow your trail to the '+(leg.name==='Sphere gate'?leg.name:leg.name.toLowerCase())+'.';
}
