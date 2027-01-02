import {createSurvey,drawLocal} from './atlas-local.js';
import {vehiclePins} from './vehicle-pins.js';
import {vehicleLabel} from './vehicle-markers.js';
import {partyMarkers,playerPins} from './player-pins.js';
import {firePlace,castleGroundStop} from './fire-isle.js';
import {inDestard,inUnicornCave} from './journal-destard.js';
import {prepareChart} from './surface-chart.js';
export {terrainReader,chart} from './surface-chart.js';
import {drawCave,inDeceit} from './atlas-caves.js';
export {inDeceit};
import {inBeeCave} from './bee-cave.js';
import {inVesperMine} from './journal-vesper.js';
import {insideCube,inRetreatCave,inAmbrosia} from './cube.js';

// Locations are surface landmarks. All drawing coordinates are Exult tiles,
// north at the top. The world chart reads the installed surface terrain.
export const towns=[
  ['Britain',904,1377,245,194,-1],
  ['Castle Britannia',944,1169,90,77,-1],
  ['Cove',1566,1305,120,108,1],
  ['Yew',393,355,197,166,1],
  ['Emp Village',1038,556,68,74,-1],
  ['Minoc',1696,506,152,125,1],
  ['Vesper',2117,1152,155,123,1],
  ['Moonglow',2724,1634,155,280,-1],
  ['New Magincia',2145,2220,160,208,-1],
  ['Buccaneer’s Den',1618,1880,181,193,-1],
  ['Paws',891,1736,116,120,-1],
  ['Trinsic',1026,2186,113,127,-1],
  ['Skara Brae',299,1584,97,91,1],
  ['Jhelom',366,2537,182,135,1],
  ['Serpent’s Hold',1465,2759,103,101,-1],
  ['Terfin',2151,2842,210,127,1]
].map(([name,x,y,w,h,side])=>({name,x,y,w,h,side}));

const size=3072;
export const atSpirituality=({x,y,dungeon,map})=>map===0&&!dungeon&&x>=2912&&x<=2927&&y>=2400&&y<=2415;
// The northern edge shares a ridge with the neighbouring caves. Restrict
// the label to the sections reached from the south mouth at (631,1040).
export const inDespise=({x,y,map,dungeon})=>map===0&&!!dungeon&&(
  x>=512&&x<768&&y>=912&&y<1216&&(y>=1024||x<720)&&(y>=944||x>=576)||
  x>=560&&x<592&&y>=880&&y<912&&!inDespiseMirrors({x,y,map,dungeon}));
// The tower drops the party into a sealed gallery beside the main caves.
export const inDespiseMirrors=({x,y,map,dungeon})=>map===0&&!!dungeon&&x>=562&&x<=574&&y>=900&&y<=940;
// The enclosed meadow is open to the sky. Its only way out on foot
// leads north, back into the passage beyond the second magic gate.
export const deceitMeadow=({x,y,z,map,dungeon,ship})=>map===0&&!dungeon&&!ship&&z===0&&
  (x>=2644&&x<2720&&y>=948&&y<1024||x>=2694&&x<=2697&&y>=944&&y<948);
export const insideSphere=({x,y,z,map})=>map===0&&z===1&&x>=581&&x<=618&&y>=1253&&y<=1290;
export const inDenCaves=({x,y,map,dungeon})=>map===0&&!!dungeon&&x>=1424&&x<1552&&y>=1968&&y<2080;
// Several indoor halls have no dungeon ceiling in the source map. Don't
// lose the label or send the player back to the beach on those tiles.
export const guardianHall=({x,y,z,map})=>map===0&&!(z>4)&&x>=2576&&x<2634&&y>=2768&&y<2808;
export const gateChamber=({x,y,z,map})=>map===0&&!(z>4)&&x>=2584&&x<2616&&y>=2580&&y<2624;
// 0124 moves the party among copies of the same room, including the
// northern passage to a different throne. These are not surface towns.
export const throneRooms=({x,y,z,map,dungeon})=>map===0&&!(z>4)&&(
  x>=2592&&x<2640&&y>=2432&&y<2560||x>=2768&&x<2816&&y>=2496&&y<2544||
  x>=2704&&x<2752&&y>=2256&&y<2304||x>=2736&&x<2784&&y>=2176&&y<2256||
  dungeon&&(y>=2496&&y<2512&&(x>=2704&&x<2768||x>=2576&&x<2592)||
    x>=2688&&x<2768&&y>=2304&&y<2384));
export const inIsleDungeon=at=>guardianHall(at)||gateChamber(at)||throneRooms(at)||
  at.map===0&&!!at.dungeon&&(at.x>=2576&&at.x<2912&&at.y>=2560&&at.y<2848||
    at.x>=2624&&at.x<2688&&at.y>=2848&&at.y<2896||
    at.x>=2752&&at.x<2864&&at.y>=2848&&at.y<2928||
    at.x>=2688&&at.x<2720&&at.y>=2368&&at.y<2528||
    at.x>=2784&&at.x<2816&&at.y>=2544&&at.y<2560||
    at.x>=2880&&at.x<=2957&&at.y>=2192&&at.y<=2365||
    at.x>=2881&&at.x<=2926&&at.y>=2450&&at.y<2504||
    at.x>=2864&&at.x<2912&&at.y>=2504&&at.y<2560);
export const onAvatarIsle=({x,y,map,dungeon})=>map===0&&!dungeon&&
  x>=2496&&x<2896&&y>=2672&&y<2960;
export const atCodex=at=>onAvatarIsle(at)&&at.x>=2696&&at.x<=2743&&at.y>=2792&&at.y<=2847;
// Include Brion's east wing in town for the Orb and island directions.
// Only the location display should announce crossing into each building.
const observatory=(x,y)=>x>=2864&&x<=2911&&y>=1461&&y<=1505;
export function localPlace(at,town=placeAt(at)){
  if(at.ship)return town;
  const {x,y}=at;
  if(town==='Buccaneer’s Den'){
    if(x>=1440&&x<1472&&y>=1936&&y<1952)return 'Fellowship Hall';
    if(x>=1504&&x<1552&&y>=1952&&y<1984)return 'House of Games';
  }
  if(town!=='Moonglow')return town;
  if(observatory(x,y))return 'Observatory';
  if(x>=2671&&x<=2723&&y>=1536&&y<=1583)return 'Lycaeum';
  return town;
}
export function placeAt({x,y,z,dungeon,map,ship}) {
  const fire=firePlace({x,y,dungeon,map});
  if(fire)return fire;
  if(atSpirituality({x,y,dungeon,map}))return 'Shrine of Spirituality';
  if(dungeon&&insideSphere({x,y,z,map}))return 'Inside the Sphere';
  if(dungeon&&insideCube({x,y,z,map}))return 'Inside the Cube';
  if(inRetreatCave({x,y,dungeon,map}))return 'Retreat Cave';
  if(inAmbrosia({x,y,map}))return dungeon?'Ambrosia Caverns':'Ambrosia';
  if(inDespiseMirrors({x,y,dungeon,map}))return 'Despise · Mirror room';
  if(inDespise({x,y,dungeon,map}))return 'Dungeon Despise';
  if(inDeceit({x,y,dungeon,map}))return 'Dungeon Deceit';
  if(deceitMeadow({x,y,z,map,dungeon,ship}))return 'Deceit · Meadow';
  if(inDestard({x,y,dungeon,map}))return 'Dungeon Destard';
  if(inUnicornCave({x,y,dungeon,map}))return 'Destard · Unicorn cave';
  if(inDenCaves({x,y,dungeon,map}))return 'Buccaneer’s Den catacombs';
  if(guardianHall({x,y,z,map}))return 'Throne of the Guardian';
  if(inIsleDungeon({x,y,z,dungeon,map}))return 'Isle of the Avatar dungeon';
  if(inBeeCave({dungeon,map,x,y}))return 'Bee Cave';
  if(inVesperMine({dungeon,map,x,y}))return 'Vesper mine';
  if(dungeon)return 'Underground';
  if(map)return 'Britannia';
  if(atCodex({x,y,dungeon,map}))return 'Shrine of the Codex';
  if(onAvatarIsle({x,y,dungeon,map}))return 'Isle of the Avatar';
  if(x>=606&&x<=657&&y>=1040&&y<1072)return 'Serpent’s Spine';
  if(x>=1712&&x<=1832&&y>=2864&&y<=2992)return 'Meditation Retreat';
  if(x>=1792&&x<=1871&&y>=2496&&y<2592)return 'Spektran';
  // Keep the public arrival markers in town. The sage's buildings, the
  // alchemist's lab and the two landings are outside the town centres.
  if(x>=2096&&x<=2272&&y>=1856&&y<2012)return 'New Magincia';
  if(x>=144&&x<=191&&y>=1336&&y<=1403)return 'Dark Tower';
  if((x>=256&&x<=352&&y>=1440&&y<1493)||(x>=396&&x<=528&&y>=1600&&y<=1648))return 'Skara Brae';
  if(x>=880&&x<=991&&y>=1120&&y<=1225)return 'Castle Britannia';
  // Minoc's western streets include the Fellowship hall, tavern and
  // smithy. Keep the existing chart marker by the mill and mine road.
  if(x>=1424&&x<1600&&y>=320&&y<512)return 'Minoc';
  if(observatory(x,y))return 'Moonglow';
  const town=towns.find(t=>Math.abs(x-t.x)<=t.w&&Math.abs(y-t.y)<=t.h);
  if(town)return town.name;
  if(x>1920&&x<2410&&y>810&&y<1310)return 'Drylands';
  if(x>207&&x<775&&y>335&&y<1090)return 'Deep Forest';
  return 'Britannia';
}

// Cave pins survive returning to the surface and visiting another dungeon.
// Use the same local area for compass, preview and P. The isolated raised
// mazes have no lift in the saved marker, so classify both at lift one.
export function caveDestination(from,point,chart){
  if(!point||!from.dungeon||from.map)return;
  const area=p=>{
    const tile={map:0,dungeon:1,z:1,x:p.x,y:p.y};
    return inIsleDungeon(tile)?'Isle of the Avatar dungeon':placeAt(tile);
  };
  // A tunnel can carry on beyond its place label, as in the southern
  // galleries of Vesper. Only keep a pin across that boundary when
  // charted passages connect it without crossing a gate or cave mouth.
  const here=area(from);
  if(here!==area(point)||here==='Underground'&&Math.max(Math.abs(from.x-point.x),Math.abs(from.y-point.y))>256){
    if(!chart?.connects?.(from,point))return;
  }
  return point;
}

// Cave navigation uses the party's recorded footsteps. Surface guidance
// needs a sextant, even if a waypoint was saved in an earlier adventure.
export const canNavigate=at=>!at.map&&!!(at.dungeon||at.sextant);
export const sextantHint='Carry a sextant to see your position and follow routes.';

export function localCenter(at){
  if(canNavigate(at))return at;
  // Show a fixed neighbourhood sheet without giving away the Avatar's
  // tile by centering it in the viewport. Each sheet spans 96 tiles.
  const middle=v=>Math.floor(v/64)*64+32;
  return {x:middle(at.x),y:middle(at.y)};
}

export function route(from,to) {
  if(!to||!!from.dungeon!==!!to.dungeon||from.map)return null;
  const dx=to.x-from.x,dy=to.y-from.y;
  return {distance:Math.round(Math.hypot(dx,dy)),bearing:Math.atan2(dx,-dy),
    arrived:Math.max(Math.abs(dx),Math.abs(dy))<=2};
}

// Journal pins belong to a particular adventure. They temporarily overlay
// the player's ordinary waypoint without copying journal data to storage.
export function destinations(storage) {
  const key='u7.3d.destination';
  let manual,overlay,local=false;
  function point(p,keepLevel=false) {
    if(!p||![p.x,p.y].every(n=>Number.isInteger(n)&&n>=0&&n<size))return;
    const town=towns.find(t=>t.x===p.x&&t.y===p.y);
    const name=typeof p.name==='string'&&p.name.trim()||town?.name||'Waypoint';
    if(town?.name===name)return town;
    const dest={x:p.x,y:p.y,name};
    // Manual surface markers can have a chosen standing lift. The
    // engine's footing check accepts integer lifts from 0 through 31.
    if(keepLevel&&Number.isInteger(p.z)&&p.z>=0&&p.z<=31)dest.z=p.z;
    return dest;
  }
  if(storage)try{manual=point(JSON.parse(storage.getItem(key)),true);}catch{}
  return {
    get selected(){return local?undefined:overlay??manual;},
    get manual(){return manual;},
    // A local search suppresses the surface compass. A traveller can
    // still consult the world page to see their saved surface marker.
    get surface(){return overlay??manual;},
    pin(p,searchHere=false){
      overlay=point(p);
      if(castleGroundStop(overlay))overlay.z=0;
      local=searchHere&&!overlay;
    },
    mark(p){
      local=false;
      overlay=undefined;
      manual=point(p,true);
      if(!storage)return;
      try {
        if(!manual)storage.removeItem(key);
        else {
          const {x,y,z,name}=manual;
          storage.setItem(key,JSON.stringify({x,y,z,name}));
        }
      }catch{}
    }
  };
}

export function createAtlas(fs,inscriptions,onManualMark,walker,onFollow,noRoute,caves,carpet,carpetCrossing,planSailing,vehicles) {
  return atlasPages(fs,inscriptions,{onManualMark,walker,onFollow,noRoute,caves,carpet,carpetCrossing,planSailing,vehicles});
}
// Guests survey only the neighbourhood supplied by the host. Keep their
// markers in the room and leave the single-player destination untouched.
export function createGuestAtlas(fs,inscriptions,caves) {
  return atlasPages(fs,inscriptions,{caves,guest:true});
}
function atlasPages(fs,inscriptions,{onManualMark,walker,onFollow,noRoute,caves,carpet,carpetCrossing,planSailing,vehicles,guest}) {
  const $=id=>document.getElementById(id);
  const dialog=$('atlas'),map=$('chart'),canvas=$('geography'),cursor=$('you'),pin=$('pin');
  const surface=prepareChart(canvas,fs),read=surface.read;
  let storage;
  if(!guest)try{storage=window.localStorage;}catch{}
  const marks=destinations(storage),details=createSurvey(inscriptions,fs.readFile('/blackgate/static/tfa.dat'));
  const local=document.createElement('canvas'),toggle=document.createElement('button');
  const boards=document.createElement('div'),scale=document.createElement('span');
  const hint=dialog.querySelector('p'),intro=hint.textContent;
  local.id='streets';local.setAttribute('aria-label','Nearby buildings, streets and entrances');
  toggle.id='localMap';toggle.type='button';
  scale.className='atlas-scale';
  const poisonKey=document.createElement('span');
  poisonKey.className='atlas-poison';
  poisonKey.textContent='Poisonous ground';
  map.append(local,boards,scale,poisonKey);
  dialog.querySelector('.zoom').before(toggle);
  const trail=document.createElement('canvas');
  trail.id='roadMap';trail.setAttribute('aria-label','Walking route');
  map.insertBefore(trail,boards);
  const follow=$('followRoute'),description=$('roadInfo');
  const floor=document.createElement('select');
  floor.id='waypointFloor';
  floor.setAttribute('aria-label','Waypoint floor');
  floor.hidden=true;
  $('destination').after(floor);
  floor.onchange=()=>{
    const p=target(),z=Number(floor.value);
    if(!floor.hidden&&p&&p===marks.manual&&details.levels(p.x,p.y).includes(z))
      mark({...p,z});
  };
  let parked=[],fleet=[],aboard;
  function parkedCarpet(){
    const rug=fleet.find(v=>v.kind==='carpet');
    if(rug&&!rug.parked)return;
    const landing=carpet?.location;
    if(!rug||landing?.x===rug.x&&landing.y===rug.y)return landing;
  }
  function vehiclePoints(){
    const points=vehicles?.owned(fleet)??[];
    // A multiplayer location supersedes the last sighting in the deed
    // book. Keep waypoint names compatible with saved routes to ships.
    for(const v of fleet)if(v.parked){
      const name=vehicleLabel(v,fleet).replace(/^Ship · /,'');
      points.push({x:v.x,y:v.y,id:v.id,name,kind:v.kind,parked:true});
    }
    const landing=parkedCarpet();
    if(landing&&!points.some(p=>p.kind==='carpet'))points.push({...landing,kind:'carpet'});
    return points;
  }
  const transport=vehiclePins(map,point=>{
    if(point.kind==='carpet'&&!cursor.hidden&&parkedCarpet())returnToCarpet(true);
    else mark(point);
  });
  const retrieve=document.createElement('button');
  retrieve.type='button';
  retrieve.id='findCarpet';retrieve.textContent='Find flying carpet';
  $('clearPin').before(retrieve);
  let entrance;
  const exit=document.createElement('button');
  exit.type='button';exit.id='caveExit';exit.textContent='Mark nearest exit';
  $('clearPin').before(exit);
  exit.onclick=()=>{
    if(!entrance||!cavePage())return;
    const distance=Math.max(Math.abs(entrance.x-state.x),Math.abs(entrance.y-state.y));
    zoom=Math.max(12,Math.min(64,size*.85/(distance+1)));
    left=.5-(state.x+entrance.x)*.5/size*zoom;
    top=.5-(state.y+entrance.y)*.5/size*zoom;
    mark(entrance);
  };
  const target=()=>!state.sextant?marks.manual:underground()?marks.surface:carpet?.detour??marks.selected;
  function returnToCarpet(on){
    carpet.select(on);
    const point=target();
    if(point&&zoom>1){left=.5-point.x/size*zoom;top=.5-point.y/size*zoom;}
    layout();preview();
  }
  retrieve.onclick=()=>returnToCarpet(true);
  let state,zoom=1,left=0,top=0,drag=null,path,request=0;
  const underground=()=>!!(caves&&state.dungeon&&!state.map);
  const cavePage=()=>underground()&&zoom>8;
  const located=()=>cavePage()||!state.dungeon&&canNavigate(state);
  const project=p=>({x:left+p.x/size*zoom,y:top+p.y/size*zoom});
  const drawPlayers=playerPins(map),gate=document.createElement('button');
  gate.type='button';gate.id='openPlayerGate';gate.hidden=true;
  gate.innerHTML='Moongate <kbd>O</kbd>';
  gate.title='Travel to a player or an empty vehicle with the Orb of the Moons';
  const crew=document.createElement('button');
  crew.type='button';crew.id='openCrew';crew.hidden=true;
  crew.innerHTML='Crew <kbd>F6</kbd>';
  crew.title='View the crew and manage your vehicle';
  toggle.after(gate,crew);
  let players=[],playerKey='',fleetKey='',openOrb,openCrew,clothPlayers;
  function switchPanel(button,open){
    if(!dialog.open||button.hidden||!open)return;
    dialog.addEventListener('close',()=>open(),{once:true});
    dialog.close();
  }
  function selectedVehicle(){
    if(cavePage())return;
    const mark=target();
    return mark&&parked.find(p=>p.parked&&p.x===mark.x&&p.y===mark.y&&p.name===mark.name);
  }
  gate.onclick=()=>{
    const v=selectedVehicle();
    switchPanel(gate,v?()=>openOrb?.(undefined,v.id):openOrb);
  };
  crew.onclick=()=>switchPanel(crew,openCrew);
  function setPlayers(next,open,vehicles=[],viewer=0,manage){
    openOrb=open;
    openCrew=manage;
    const hide=!open||(!next.length&&!vehicles.some(v=>v.parked));
    if(gate.hidden!==hide)gate.hidden=hide;
    if(crew.hidden!==!manage)crew.hidden=!manage;
    const key=JSON.stringify([viewer,next.map(p=>[p.slot,p.name,p.x,p.y,p.z,p.map,p.dungeon]),
      vehicles.map(v=>[v.id,v.kind,v.quality,v.x,v.y,v.z,v.map,v.pilot,v.crew,v.parked])]);
    if(key===playerKey)return;
    playerKey=key;
    fleet=vehicles.filter(v=>v.parked||v.crew?.length);
    const active=JSON.stringify(fleet.map(v=>[v.id,v.kind,v.quality,v.parked?[v.x,v.y]:null]));
    const changed=active!==fleetKey;
    fleetKey=active;
    aboard=fleet.find(v=>v.crew?.some(p=>p.slot===viewer));
    players=partyMarkers(next,fleet,viewer,p=>p.map?'Map '+p.map:localPlace(p));
    if(dialog.open){
      if(changed){
        parked=state.map?[]:vehiclePoints();
        transport.refresh(parked);
        layout();
      }else{
        // The pilot can keep moving while a passenger reads the map.
        // Leave the chosen scale, course and pan position alone.
        if(aboard&&!cursor.hidden)placeCursor();
        drawPlayers(players,project,cavePage());
      }
    }
    clothPlayers?.(players,aboard,changed);
    if(dialog.open||clothPlayers)window.invalidateOverlay?.();
  }
  function drawPath(){
    trail.hidden=!path;
    if(!path)return;
    const width=map.clientWidth,scale=Math.min(2,window.devicePixelRatio||1);
    const resolution=Math.round(width*scale);
    if(trail.width!==resolution||trail.height!==resolution)trail.width=trail.height=resolution;
    const ctx=trail.getContext('2d');
    // The native canvas keeps its pixels and stroke state between pans.
    ctx.clearRect(0,0,resolution,resolution);
    ctx.save();
    ctx.scale(scale,scale);
    ctx.beginPath();
    for(const {x,y} of path)ctx.lineTo((left+x/size*zoom)*width,(top+y/size*zoom)*width);
    ctx.lineJoin='round';ctx.lineCap='round';
    ctx.strokeStyle='#381c10d9';ctx.lineWidth=zoom>8?5:3.8;ctx.stroke();
    ctx.strokeStyle='#ffedaf';ctx.lineWidth=zoom>8?2.85:2;ctx.stroke();
    ctx.setLineDash([3,8]);ctx.strokeStyle='#ae4b21';ctx.lineWidth=zoom>8?2.1:1.6;ctx.stroke();
    ctx.restore();
  }
  async function preview(){
    const id=++request,below=cavePage(),to=below?caveDestination(state,caves.waypoint,caves):target();
    path=null;drawPath();
    description.textContent='';
    follow.hidden=true;
    if(!located()){
      if(!state.dungeon&&!state.map)description.textContent=sextantHint;
      return;
    }
    if(below&&!to){
      description.textContent='Dotted trail · Your footsteps';
      return;
    }
    const info=route(state,to);
    if(!info||!walker)return;
    if(state.ship?.pilot>0||state.ship?.cart){
      description.textContent=state.ship.pilot>0?'The pilot sets the course. Press F6 to ask for control.':'Drive the cart with WASD.';
      return;
    }
    if(state.ship?.carpet){
      path=[state,to];drawPath();
      trail.setAttribute('aria-label','Flight path');
      description.textContent='Fly to clear ground nearby. Press E to land.';
      follow.firstChild.textContent='Fly to pin ';
      follow.disabled=!!state.combat||!!state.boarding;
      follow.hidden=false;
      return;
    }
    if(state.ship){
      if(!planSailing)return;
      description.textContent='Charting course…';
      const voyage=await planSailing(state,to).catch(()=>null);
      if(id!==request||!dialog.open)return;
      if(!voyage?.path){description.textContent=voyage?.message||'No sailing route found';return;}
      path=voyage.path;drawPath();
      trail.setAttribute('aria-label','Sailing route');
      description.textContent='Sail to open water near the pin. Press L to go ashore when a landing is in reach.';
      follow.firstChild.textContent='Sail to pin ';
      follow.disabled=!!state.combat||!!state.boarding;
      follow.hidden=false;
      return;
    }
    const crossing=carpet?.detour&&carpetCrossing?.();
    if(crossing){description.textContent=crossing;return;}
    trail.setAttribute('aria-label',below?'Route through explored passages':'Walking route');
    follow.firstChild.textContent=below?'Follow passage ':'Follow route ';
    if(walker.arrived(state,to)){description.textContent='Arrived';return;}
    description.textContent='Finding a route…';
    const line=await walker.plan(state,to).catch(()=>null);
    if(id!==request||!dialog.open)return;
    if(!line){description.textContent=noRoute?.(to)||'No walking route found';return;}
    path=line;
    drawPath();
    let length=0;
    for(let i=1;i<path.length;i++)length+=Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y);
    description.textContent='About '+Math.round(length)+' tiles on foot';
    follow.hidden=false;
    follow.disabled=!!state.combat;
  }
  follow.onclick=()=>{
    dialog.addEventListener('close',onFollow,{once:true});
    dialog.close();
  };
  const labels=towns.map(t=>{
    const button=document.createElement('button');
    button.textContent=t.name;button.className=t.side===1?'east':'west';
    // At world scale a town name can cover several streets. Keep keyboard
    // activation on the town and let Shift-click address the tile beneath it.
    button.onclick=e=>e.shiftKey&&e.detail?markAt(e):mark(t);
    map.append(button);
    return button;
  });
  function drawStreets(selected) {
    const span=size/zoom,cx=(.5-left)*span,cy=(.5-top)*span;
    const width=map.clientWidth,unit=width/span;
    const distance=span>120?25:span>55?10:5;
    scale.style.width=unit*distance+'px';
    scale.textContent=distance+' tiles';
    const below=cavePage();
    const {signs:names,poisonous}=below?
      drawCave(local,caves,{cx,cy,span,selected,entrance:exit.hidden?undefined:entrance}):
      drawLocal(local,read,details,{cx,cy,span});
    const occupied=[[width*.865,0,width,width*.14],[0,width-43,unit*distance+width*.05,width]];
    const seen=new Set(),nodes=[];
    const project=o=>[(o.x-cx)*unit+width/2,(o.y-cy)*unit+width/2];
    const markers=below?[state,selected]:[located()&&(aboard??state),selected,...parked];
    for(const o of markers)if(o) {
      const [x,y]=project(o);
      occupied.push([x-20,y-20,x+20,y+20]);
    }
    const fromCenter=o=>(o.x-cx)**2+(o.y-cy)**2;
    // Put businesses first. At a crossroads place the two street names
    // on different sides of the shared post; never cover the player.
    names.sort((a,b)=>Number(a.street)-Number(b.street)||fromCenter(a)-fromCenter(b));
    const ctx=local.getContext('2d');
    ctx.font='bold 13px Georgia';
    for(const o of names) {
      const [x,y]=project(o);
      if(x<6||y<6||x>width-6||y>width-6||o.street&&seen.has(o.name))continue;
      const w=ctx.measureText(o.name).width+(below?18:25);
      const gap=selected?.x===o.x&&selected?.y===o.y?21:below?17:9;
      const sides=[[gap,0],[-w-gap,0]],ends=[[-w/2,-gap-12],[-w/2,gap+12]];
      if(below)ends.reverse();
      const offsets=o.vertical?[...sides,...ends]:[...ends,...sides];
      const btn=document.createElement('button');
      btn.onclick=o.offscreen?exit.onclick:()=>mark(o.point??o);
      btn.title=o.offscreen?exit.textContent:below?'Mark exit':o.name;
      btn.className='board'+(below?' exit':o.street?' street':'');
      btn.style.left=x+'px';btn.style.top=y+'px';
      for(const [dx,dy] of offsets) {
        const l=x+dx,t=y+dy-12,r=l+w,b=t+24;
        if(l<3||t<3||r>width-3||b>width-3||
          occupied.some(([a,c,d,e])=>l<d&&r>a&&t<e&&b>c))continue;
        occupied.push([l,t,r,b]);seen.add(o.name);
        const label=document.createElement('span');
        label.style.left=dx+'px';label.style.top=(dy-11)+'px';
        label.textContent=o.name;btn.append(label);
        break;
      }
      nodes.push(btn);
    }
    boards.replaceChildren(...nodes);
    return poisonous;
  }
  function showFloors(selected){
    const levels=selected?.z!=null&&selected===marks.manual&&zoom>8&&!state.dungeon&&!state.map?
      details.levels(selected.x,selected.y):[];
    floor.hidden=!levels.includes(selected?.z);
    if(floor.hidden)return;
    const key=levels.join(',');
    if(floor.dataset.levels!==key){
      floor.dataset.levels=key;
      floor.replaceChildren(...levels.map((z,i)=>{
        const option=document.createElement('option');
        option.value=String(z);
        option.textContent=i?'Floor '+(i+1):'Ground floor';
        return option;
      }));
    }
    floor.value=String(selected.z);
  }
  function placeCursor(){
    const here=aboard??state;
    const p=project(here);
    cursor.style.left=p.x*100+'%';
    cursor.style.top=p.y*100+'%';
    $('currentPlace').textContent=localPlace(here);
  }
  function layout() {
    const below=cavePage(),selected=below?caveDestination(state,caves.waypoint,caves):target(),isLocal=zoom>8;
    const limit=v=>Math.max(1-zoom,Math.min(0,v));
    left=limit(left);top=limit(top);
    function position(el,x,y){
      el.style.left=(left+x/size*zoom)*100+'%';
      el.style.top=(top+y/size*zoom)*100+'%';
    }
    local.hidden=boards.hidden=scale.hidden=!isLocal;
    canvas.hidden=isLocal;
    exit.hidden=!below||!entrance||selected?.x===entrance.x&&selected.y===entrance.y;
    poisonKey.hidden=!isLocal||!drawStreets(selected);
    if(!isLocal){position(canvas,0,0);canvas.style.width=zoom*100+'%';}
    drawPath();
    labels.forEach((el,i)=>{
      el.hidden=isLocal;
      position(el,towns[i].x,towns[i].y);
      el.setAttribute('aria-pressed',String(towns[i]===selected));
    });
    const landing=located()&&!state.dungeon&&parkedCarpet();
    const returning=!!landing&&!!carpet.detour;
    retrieve.hidden=!landing||returning;
    if(landing)retrieve.title='Last landing · '+localPlace(landing);
    $('clearPin').textContent=returning?(marks.selected?'Resume route':'Stop tracking carpet'):'Clear marker';
    dialog.classList.toggle('local',isLocal);
    dialog.querySelector('form kbd').textContent=isLocal?'J':'M';
    toggle.textContent=isLocal?'World map':underground()?'Cave map':'Local map';
    dialog.querySelector('h2').textContent=below?'Underground':'Britannia';
    dialog.setAttribute('aria-label',below?'Cave map':isLocal?'Local map':'World atlas');
    local.setAttribute('aria-label',below?'Explored passages, exits and footsteps':'Nearby buildings, streets and entrances');
    hint.textContent=below&&guest?'Dots show your steps. Click an explored passage to mark it.':
      below&&insideCube(state)?'Blue bridges can vanish. Red marks fire grates. Dots show your steps. Click a path and press P to follow it.':
      below?'Exits are green, doors gold, gates blue and hazards red. Click a passage and press P to follow it.':
      isLocal?'Gold bars mark doorways. Choose a sign or click the map to set a waypoint.':intro;
    cursor.hidden=!located();
    if(!cursor.hidden)placeCursor();
    else $('currentPlace').textContent=state.dungeon?'Underground':'Unknown';
    pin.hidden=!selected;
    if(selected){
      const dx=left+selected.x/size*zoom-.5,dy=top+selected.y/size*zoom-.5;
      const ratio=Math.max(1,Math.abs(dx)/.465,Math.abs(dy)/.465);
      pin.classList.toggle('offscreen',ratio>1);
      pin.style.left=(.5+dx/ratio)*100+'%';pin.style.top=(.5+dy/ratio)*100+'%';
      pin.style.setProperty('--bearing',Math.atan2(dx,-dy)+'rad');
    }
    const info=located()&&route(state,selected);
    const empty=selectedVehicle()?' · Empty':'';
    $('destination').textContent=selected?selected.name+empty+(info?' · '+info.distance+' tiles':''):below?'No cave marker':'No waypoint';
    transport.layout(project,[cursor,pin,...labels],selected,below);
    drawPlayers(players,project,below);
    showFloors(selected);
    $('clearPin').disabled=!selected;
    $('closer').disabled=zoom>=maxZoom();$('farther').disabled=zoom<=minZoom();
    $('locate').disabled=!located();
  }
  function mark(t) {
    if(cavePage()){
      if(caves.mark(t?.x??null,t?.y)===false){
        description.textContent='Choose an explored passage.';
        return;
      }
      layout();preview();return;
    }
    if(state.sextant&&carpet?.detour&&!t){returnToCarpet(false);return;}
    markSurface(t);
    layout();preview();
  }
  function markSurface(t){
    carpet?.select(false);
    marks.mark(t);
    onManualMark?.();
  }
  function minZoom(){return cavePage()?12:1;}
  function maxZoom(){return (state.dungeon&&!cavePage())||state.map?8:128;}
  function magnify(factor,x=.5,y=.5){
    const next=Math.max(minZoom(),Math.min(maxZoom(),zoom*factor));
    left=x-(x-left)*next/zoom;top=y-(y-top)*next/zoom;
    zoom=next;layout();
  }
  function point(e){
    const r=map.getBoundingClientRect();
    return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];
  }
  $('clearPin').onclick=()=>mark(null);
  $('closer').onclick=()=>magnify(2);
  $('farther').onclick=()=>magnify(.5);
  function center(level,point=aboard??state) {
    zoom=level;left=.5-point.x/size*zoom;top=.5-point.y/size*zoom;layout();
  }
  function showPage(nearby){
    drag=null;
    if(nearby&&!toggle.disabled)center(underground()?64:32,localCenter(aboard?{...state,x:aboard.x,y:aboard.y}:state));
    else center(1);
    preview();
  }
  $('locate').onclick=()=>center(zoom>8?zoom:4);
  toggle.onclick=()=>showPage(zoom<=8);
  new ResizeObserver(()=>{if(dialog.open)layout();}).observe(map);
  map.onwheel=e=>{e.preventDefault();magnify(e.deltaY<0?1.35:1/1.35,...point(e));};
  map.onpointerdown=e=>{
    if(e.target.closest('button')||e.button!==0)return;
    map.setPointerCapture(e.pointerId);
    const [x,y]=point(e);
    drag={x,y,left,top,moved:false};
  };
  map.onpointermove=e=>{
    if(!drag)return;
    const [x,y]=point(e),dx=x-drag.x,dy=y-drag.y;
    if(Math.hypot(dx,dy)>.007)drag.moved=true;
    if(drag.moved){left=drag.left+dx;top=drag.top+dy;layout();}
  };
  map.onlostpointercapture=map.onpointercancel=()=>{drag=null;};
  function markAt(e){
    const [x,y]=point(e),tile=f=>Math.min(size-1,Math.max(0,Math.round(f*size/zoom)));
    const tx=tile(x-left),ty=tile(y-top);
    mark(zoom>8&&!state.dungeon&&!state.map?details.waypoint(tx,ty,located()?state.z:0):
      {name:'Waypoint',x:tx,y:ty});
  }
  map.onpointerup=e=>{
    if(!drag)return;
    if(!drag.moved)markAt(e);
    drag=null;
  };
  return {
    get destination(){return marks.selected;},
    setPlayers,
    watchPlayers(render){
      clothPlayers=render;
      render(players,aboard);
      return ()=>{clothPlayers=null;};
    },
    vehiclePoints,
    get manual(){return marks.manual;},
    showPage,
    plate:surface.plate,
    markSurface,
    pin(p,local){marks.pin(p,local);if(dialog.open){layout();preview();}},
    survey(s){details.survey(s);caves?.survey(s);},
    resetSurvey:details.reset,
    open(s,yaw,nearby) {
      surface.plate();
      state=s;zoom=1;left=top=0;
      parked=s.map?[]:vehiclePoints();
      transport.refresh(parked);
      entrance=underground()?caves.entrance(s):undefined;
      cursor.style.transform='translate(-50%,-50%) rotate('+yaw+'rad)';
      toggle.disabled=!!s.map||!!s.dungeon&&!underground();
      dialog.showModal();showPage(nearby);
    }
  };
}
