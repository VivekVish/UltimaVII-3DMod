import {stoneByStand} from './relics.js';
import {inVesperMine,leaveVesperMine,vesperEntrance} from './journal-vesper.js';

export const inPenumbraRoom=({x,y})=>x>=2720&&x<=2750&&y>=1377&&y<=1390;
const workshop={name:'Rudyom’s workshop',x:1624,y:1256};
const inWorkshop=({x,y})=>x>1616&&x<1647&&y<1263&&y>(x<1631?1231:1248);
const loose=o=>o.shape===914&&o.movable&&!o.invisible&&!o.hidden&&inWorkshop(o);

// 08c9 checks each pedestal in the world, at any lift. A partial
// snapshot cannot distinguish an empty stand from an unloaded one.
export function coveredPedestals(objects){
  const bases=objects.filter(o=>o.shape===718&&inPenumbraRoom(o));
  if(bases.length!==4)return null;
  return bases.filter(p=>stoneByStand(p,objects)).length;
}

// Remember what was actually left behind, even on visits before the
// quest. A missing scene during travel is not evidence of an empty room.
export function observeBlackrock(at,record){
  if(at?.map!==0||at.dungeon||at.ship||at.vision||at.wizardEye||!at.objects)return;
  if(inPenumbraRoom(at)){
    const placed=coveredPedestals(at.objects);
    if(placed!=null)record.placed=placed;
  }
  if(inWorkshop(at)&&at.objects.some(o=>o.shape===964&&o.x===1625&&o.y===1247))
    record.empty=!at.objects.some(loose);
}

// The blackrock in Cove is loose on the floor. Lord British's separate
// investigation of Rudyom and the mage's schedule have no bearing on it.
export function blackrockLead({empty,preferMine}={}){
  if(empty||preferMine)return {
    text:'Get the remaining blackrock from Vesper mine’s western storeroom. Bring Unlock Magic.',
    done:false,gatherStones:'mine',point:vesperEntrance,magicDoor:true
  };
  return {
    text:'Gather four pieces of blackrock. Press R to take them from the floor of Rudyom’s workshop in Cove. Vesper mine has more.',
    done:false,gatherStones:'cove',point:workshop
  };
}

// The passage to the renewable source continues beyond the named mine.
const deepMine=({dungeon,x,y})=>dungeon&&(
  x>=2000&&x<=2048&&y>972&&y<=1023||
  x>=1968&&x<2000&&y>=1008&&y<=1055||
  x>=1920&&x<1968&&y>=1040&&y<=1087||
  x>=1880&&x<1920&&y>=1072&&y<=1087);

function mineHint(step,{x,y,objects=[]}){
  delete step.point;
  if(y>972){
    step.magicDoor=y<1070;
    if(y>=1070)return 'Use the mining machine to the west with E. Take blackrock at the east end of the belt with R. Run it again if needed.';
    if(x<1940&&y>=1056)return 'Cast Unlock Magic on the south door with U. Open it with E and follow the passage west.';
    return 'Follow the tunnels south and west. The blackrock machine is behind the magical door at the southwest end.';
  }
  const door=objects.find(o=>o.door&&o.x===2024&&o.y===936);
  const inside=x<2024&&x>=2004&&y>=932&&y<=939;
  step.magicDoor=!inside&&(!door||!!door.magicLock);
  if(inside){
    if(objects.some(o=>o.shape===914&&o.x===2013&&o.y===935))
      return 'Take the loose blackrock with R. Open the barrel directly west of it with E, then press Space for three more.';
    return 'Open the northwest barrel with E and press Space. If it’s empty, try the mining machine deep in the southwest.';
  }
  if(x>=2024&&x<=2034&&y>=932&&y<=939)
    return door?.magicLock?'Face the west door. Press U to cast Unlock Magic, then E to open it.':
      'Go through the west door. Look for blackrock on the floor and in the barrel against the west wall.';
  if(x>=2131&&y<947)return 'From the entrance, turn west, then south to the long west passage.';
  if(x<=2060&&y<945)return 'Head west to the storeroom. Its door faces east.';
  return 'Follow the long passage west, then turn north just before the far end. Turn west again to reach the storeroom.';
}

export function blackrockArrival(step,at){
  if(at?.map!==0||at.ship||at.vision||at.wizardEye)return;
  const mine=inVesperMine(at)||deepMine(at);
  if(step.placeStones){
    if(mine)leaveVesperMine(step,at);
    else if(!at.dungeon&&inPenumbraRoom(at))delete step.point;
    return;
  }
  const {x,y,objects=[]}=at;
  const hint=text=>{step.localHint=text+(step.progress??'');};
  if(mine)return hint(mineHint(step,at));
  if(at.dungeon)return;
  if(step.gatherStones==='mine'&&Math.hypot(x-vesperEntrance.x,y-vesperEntrance.y)<8){
    hint('Walk north into Vesper mine. Look for the western storeroom.');
    return;
  }
  if(step.gatherStones!=='cove'||!inWorkshop(at))return;
  const distance=o=>Math.hypot(o.x-x,o.y-y);
  const rock=objects.filter(loose).sort((a,b)=>distance(a)-distance(b))[0];
  if(!rock)return;
  step.point={name:'Blackrock',x:rock.x,y:rock.y};
  step.approach={...step.point,range:2,focus:{id:rock.id,x:rock.x-.5,y:rock.y,height:rock.z*.5+.15}};
  if(x>=1631&&rock.x<1631)hint('Go west into the workroom. Press R to pick up blackrock from the floor.');
  else hint('Look on the floor '+(rock.y<1243?'north of the worktables':'by the south wall')+'. Press R to take the blackrock.');
}
