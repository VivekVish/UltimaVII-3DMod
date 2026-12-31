import {caveHazard,caveTerrain} from './atlas-caves.js';

// P follows one bend at a time on surveyed floor. Work backwards so
// someone rounding a corner (or resuming after combat) picks up the
// outgoing passage. The regular walker still checks each step.
const via=(x,y,localHint,range=1)=>({localHint,caveTurn:{x,y,range}});
const stop=(face,localHint)=>({localHint,caveTurn:{face,pause:localHint}});
const northApproach=(x,y)=>x>=612&&x<620&&y>=916&&y<=958;
// Only these quest directions authorize a step into a hidden trigger.
// A pin on the same tile is still an ordinary walking destination.
const first={name:'First crossing',x:647,y:967};
const second={name:'Second crossing',x:695,y:1031};
const back={name:'Return crossing',x:615,y:999};
const crossingHint=target=>target.name+' · The route continues on the other side.';
const through=(x,y,face,crossing)=>({localHint:crossingHint(crossing),caveTurn:{x,y,face,crossing}});

// Neither working mirror leads to the Sphere. Leave that choice to the player.
export function mirrorPassage({x,y,caveMarker,canUseOrb}){
  if(caveMarker)return {localHint:'Clear your marker in J to follow the way out of the mirror room.'};
  // The recess behind the broken mirror has no safe automatic first step.
  if(x===563&&(y===934||y===935))return stop(0,'Walk north out from behind the broken mirror, then press P.');
  if(y<=905)return via(x<570?566:573,906,'Go around the table and head south.',0);
  if(canUseOrb){
    if(x>=567&&x<=570&&y>=925&&y<=927){
      const turn=stop(0,'No passage to the Sphere here. Press O, then P to aim for Britain and E to open the gate.');
      turn.caveTurn.orb='Britain';
      return turn;
    }
    return via(569,926,'Move to clear ground for the Orb. Keep east of the broken mirror.');
  }
  if(x===567&&y===930)return stop(-Math.PI/2,
    'Step west into the mirror to reach the forest tower. Watch for a ghost. The lever is upstairs.');
  return via(567,930,'Approach the second mirror from the north. Avoid the broken third mirror.',0);
}

function corridor(x,y,bends){
  for(let i=bends.length-1;i>0;i--){
    const [a,b]=bends[i-1],[u,v]=bends[i];
    if(x<Math.min(a,u)-4||x>Math.max(a,u)+4||y<Math.min(b,v)-4||y>Math.max(b,v)+4)continue;
    const direction=a===u?(v>b?'south':'north'):(u>a?'east':'west');
    return via(u,v,'Follow the passage '+direction+' toward the Sphere.',i===bends.length-1?0:1);
  }
}

// The first landing and the upper loop both lead east. Turn before
// the western return crossing and the sleep trap at the south end.
const upper=[[631,935],[647,935],[647,967],[679,967],[679,983],[695,983],[695,1006]];
// Turn west just short of the magical doors. The south passage doubles
// back around the hall before reaching the caltrops.
const descent=[
  [696,1031],[696,1064],[728,1064],[728,1112],[712,1112],[712,1127],
  [696,1127],[696,1144],[680,1144],[680,1175],[648,1175],[648,1192],
  [664,1192],[664,1207],[583,1207]
];
// South of the first magic door the passage winds back towards the
// tower. Retrace it to the west turn, even if every door is now open.
const fromTower=[
  [696,1183],[696,1160],[712,1160],[712,1143],[728,1143]
];
// Skirt the fire on the east. There is a clear strip between the
// poison and sleep fields in the last north passage.
const hall=[[580,1207],[536,1207],[536,1191],[544,1191],[544,1174],[536,1174],[536,1127]];

export function spherePassage({x,y,z,ship,caveMarker},enchanted,prism=false){
  if(z!==0||ship||caveMarker)return;
  // The key door is at the end of a blind side passage. Come back
  // south and enter the first crossing from the west, well north of
  // the fireball pillar. Don't cut over the poison trigger at 583,967.
  if(x>=580&&x<=587&&y<964)
    return via(586,965,'Skip the locked door. Go south to the first junction, then east.');
  if(x>=572&&x<=606&&y>=964&&y<=971){
    if(x===606)return through(x,y,Math.PI/2,first);
    return via(606,967,'Go east toward the hidden crossing. Stay north of the fire pillar.',0);
  }
  // West of the north shot, the blast spans the entire narrow lane.
  // Take the parallel passage and come back above the impact site.
  if(x>=580&&x<582&&y>=988&&y<996)
    return via(580,996,'Go south along the west wall, then turn west.',0);
  if(x>=573&&x<582&&y>=996&&y<=999)
    return via(569,996,'Stay north of the flames and turn west.');
  if(x>=565&&x<573&&y>=986&&y<=996)
    return via(569,983,'Go north, then turn east above the fire.');
  if(x>=565&&x<580&&y>=980&&y<=985)
    return via(581,981,'Keep north of the fire and head east.');
  // Take the north branch before the eastern blast. Companions can
  // otherwise cut across the impact site while following the Avatar.
  if(x>=580&&x<=587&&y>=972&&y<=999)
    return via(x<582?580:586,969,'Head north away from the fire pillar, then turn east.');
  if(x>=588&&x<=593&&y>=996&&y<999)
    return via(586,996,'Head west along the north wall, then turn north before the pillar.');
  if(x>=588&&x<=611&&y>=980&&y<=987)
    return via(616,984,'Head east away from the fire, then turn north.');
  if(x>=582&&x<=611&&y>=996&&y<=1003)
    return via(616,y<999?996:1002,'Keep clear of the flames. Follow the east passage, then turn north.');
  if(x>=582&&x<=587&&y>=1004&&y<=1019)
    return via(586,1002,'Keep to the east wall and turn east before the pillar.');
  if(x>=628&&x<=635&&y>=1015&&y<=1040)
    return via(632,1013,'Keep right of the fire, then turn west.');
  if(x>=621&&x<=635&&y>=1012&&y<=1019)
    return via(616,1013,'Pass north of the fire and turn north at the bend.');
  if(x>=612&&x<=620&&y>=976&&y<=1019){
    if(y===976)return through(x,y,0,first);
    return via(616,976,'Follow the north passage to the hidden crossing.',0);
  }
  if(northApproach(x,y)){
    if(y===958)return through(x,y,Math.PI,first);
    return via(616,958,'Follow the south passage to the hidden crossing.',0);
  }
  if(x>=624&&x<643&&y>=964&&y<=971)
    return via(647,967,'Head east away from the first crossing.');
  if(x>=644&&x<=651&&y>=972&&y<=990)
    return via(647,967,'Go north to the east passage.');
  if(x>=656&&x<=675&&y>=996&&y<=1003)
    return via(680,999,'Go east, then take the north passage.');
  if(x>=676&&x<=683&&y>=988&&y<=1003)
    return via(679,983,'Go north to the east passage, then turn south.');
  if(x>=687&&x<=703&&y===1006)return through(x,y,Math.PI,second);
  // P can resume anywhere in the wide junction, including either side
  // of the southbound passage. Line up before turning towards the doors.
  if(x>=692&&x<=700&&y>=1100&&y<=1114)
    return via(696,1095,'Return north to the junction, then go east.');
  if(x>=692&&x<=747&&y>=1092&&y<=1099&&(x<724||x>731))
    return via(727,1095,'Take the south passage, then turn west before the doors.');
  if(x>=718&&x<=732&&y>=1108&&y<=1115)
    return via(712,1112,'Turn west for the Sphere. The doors to the south lead to the mirrors.');
  if(x>=724&&x<=732&&y>=1116&&y<=1147)
    return via(727,1111,'Go back north through the doorway, then turn west for the Sphere.');
  if(x>=716&&x<=721&&y>=1146&&y<=1147)
    return via(714,1143,'Go around the west end of the door to rejoin the passage.');
  if(x===583&&y>=1205&&y<=1210)return stop(-Math.PI/2,'Jump west over the caltrops. Hold Shift + W and tap Space, then press P.');
  if(x>=534&&x<=537&&y===1127)return stop(0,prism?'Look for the spherical prism where the Sphere stood.':enchanted?
    'Walk north through the red moongate. The hourglass works from your pack.':
    'Walk north through the red moongate to investigate the Sphere.');
  if(x<=580)return y>=1127?corridor(x,y,hall):undefined;
  return corridor(x,y,upper)??corridor(x,y,descent)??corridor(x,y,fromTower);
}

// A start off the trail must not turn a quest into a walk in the
// camera direction. Rejoin on connected, surveyed floor. The chart
// also visits boundary walls when it searches for exits.
const junctions={bounds:[512,880,767,1215],goals:[
  [586,960],[569,983],[586,996],[616,984],[616,1013],[632,1013],
  [616,951],[647,935],[679,983],[695,1006],[696,1064],[728,1064],
  [727,1095],[712,1143],[648,1175],[583,1207],[536,1131],[536,1191]
],blocked:(x,y)=>x>=580&&x<=583&&y>=1204&&y<=1211||
  y===1164&&x>=628&&x<=635||y===1126&&x>=534&&x<=537};
export function rejoinSphere(chart,at,enchanted){
  const bend=chart.connected(at,(x,y)=>{
    const tile=caveTerrain(chart,x,y);
    if((tile==='trail'||tile==='floor')&&spherePassage({x,y,z:0},enchanted))return {x,y,range:0};
  })??at.caveGuide?.(at,junctions);
  const localHint=bend?'Rejoin the passage to the Sphere.':'No connected passage to the Sphere here. Check the cave map with J.';
  return {localHint,caveTurn:bend??{pause:localHint}};
}

// The crossings are one-way. Use the saved footprints on BOTH
// sides of the jump, including notebooks made before route guidance.
// Only the last square on the near side is a walking destination.
export function despiseLeg(chart,at,returning=false){
  if(!chart||at.z!==0||at.map!==0||!at.dungeon||at.wizardEye||at.vision||at.ship)return;
  const walked=(x,y)=>caveTerrain(chart,x,y)==='trail';
  const stops=new Map();
  function add(x,y,name,turn,instruction,crossing){
    stops.set(x+y*4096,{x,y,dungeon:true,name,turn,instruction,crossing});
  }
  function crossing(target,x,y,turn){
    if(walked(x,y)&&walked(target.x,target.y))
      add(x,y,target.name,turn,crossingHint(target),target);
  }
  if(returning){
    for(let x=639;x<=655;x++)crossing(back,x,1008,0);
  }else{
    // The north approach (616,958) connects back to its own landing
    // around the upper loop. Only use it locally via spherePassage.
    if(northApproach(at.x,at.y))return;
    for(let x=607;x<=623;x++)crossing(first,x,976,0);
    for(let y=964;y<=971;y++)crossing(first,606,y,Math.PI/2);
    for(let x=687;x<=703;x++)crossing(second,x,1006,Math.PI);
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
