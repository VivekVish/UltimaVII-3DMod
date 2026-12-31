import {stoneByStand} from './relics.js';
import {inMineTunnels,leaveVesperMine,mineRoute,vesperEntrance} from './journal-vesper.js';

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

const storeroom=mineRoute(2013,935);
const barrel=mineRoute(2009,935);
const machine=mineRoute(1890,1082);
const deepMine=({x,y})=>x<=2048&&y>972;
const looseStone=o=>o.shape===914&&o.x===2013&&o.y===935&&!o.hidden&&!o.invisible;

function mineTurn(at,hint){
  const {x,y,objects=[]}=at;
  const deep=deepMine(at);
  const near=(a,b,r)=>Math.max(Math.abs(a-x),Math.abs(b-y))<=r;
  const locked=objects.find(o=>o.door&&o.magicLock&&(deep?o.x===1929&&o.y===1069:o.x===2024&&o.y===936));
  if(locked&&(deep?y<1069&&near(1928,1069,4):x>2024&&near(2024,935,4)))
    return {pause:hint,face:deep?Math.PI:-Math.PI/2};
  if(deep&&near(1890,1082,3))return {pause:hint,face:Math.atan2(1887-x,y-1081)};
  if(!deep&&x<2024&&y>=932&&y<=939){
    const rock=objects.find(looseStone);
    const target=rock??objects.find(o=>o.shape===819&&o.x===2006&&o.y===935);
    if(target&&near(target.x,target.y,3))return {pause:hint,
      focus:{x:target.x-(rock ? .5 : 0),y:target.y,id:target.id,height:rock ? .15 : .5}};
    if(!rock)return at.caveGuide?.(at,barrel)??{pause:hint,face:-Math.PI/2};
  }
  return at.caveGuide?.(at,deep?machine:storeroom)??{pause:hint};
}

function mineHint(step,{x,y,objects=[]}){
  delete step.point;
  if(deepMine({x,y})){
    step.magicDoor=y<1070;
    if(y>=1070)return 'Use the mining machine to the west with E. Take blackrock at the east end of the belt with R. Run it again if needed.';
    if(x<1940&&y>=1056){
      const door=objects.find(o=>o.door&&o.x===1929&&o.y===1069);
      if(door&&!door.magicLock){
        step.magicDoor=false;
        return 'Go through the south door, then follow the passage west to the mining machine.';
      }
      return 'Cast Unlock Magic on the south door with U. Open it with E and follow the passage west.';
    }
    return 'Follow the tunnels south and west. The blackrock machine is behind the magical door at the southwest end.';
  }
  const door=objects.find(o=>o.door&&o.x===2024&&o.y===936);
  const inside=x<2024&&x>=2004&&y>=932&&y<=939;
  step.magicDoor=!inside&&(!door||!!door.magicLock);
  if(inside){
    if(objects.some(looseStone))
      return 'Take the loose blackrock with R. Open the barrel directly west of it with E, then press Space for three more.';
    return 'Open the northwest barrel with E and press Space. If it’s empty, try the mining machine deep in the southwest.';
  }
  if(x>=2024&&x<=2034&&y>=932&&y<=939)
    return door?.magicLock?'Face the west door. Press U to cast Unlock Magic, then E to open it.':
      'Go through the west door. Look for blackrock on the floor and in the barrel against the west wall.';
  if(x>=2131&&y<947)return y<918?'Return south to the entrance hall, then take the west passage.':
    'From the entrance, turn west, then south to the long west passage.';
  if(x<=2060&&y<932)return 'Return south from the lead machine to reach the storeroom passage.';
  if(x<=2060&&y<945)return 'Head west to the storeroom. Its door faces east.';
  if(x<2052)return 'Take the north passage to the east, then turn west to the storeroom.';
  return 'Follow the long passage west, then turn north just before the far end. Turn west again to reach the storeroom.';
}

export function blackrockArrival(step,at){
  if(at?.map!==0||at.ship||at.vision||at.wizardEye)return;
  const mine=inMineTunnels(at);
  if(step.placeStones){
    if(mine)leaveVesperMine(step,at);
    else if(!at.dungeon&&inPenumbraRoom(at))delete step.point;
    return;
  }
  const {x,y,objects=[]}=at;
  const hint=text=>{step.localHint=text+(step.progress??'');};
  if(mine){
    hint(mineHint(step,at));
    if(!at.caveMarker&&at.z===0)step.caveTurn=mineTurn(at,step.localHint);
    return;
  }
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
