import {savedVehicles} from './vehicle-markers.js';

// The clear lane on Vesper’s southern pier, west of the extended plank.
export const goldenAnkh={x:2181,y:1306,name:'Golden Ankh'};

// 08b5:00ae records Lord British's offer even if the deed fell to the
// floor. The sailing script (00fb) checks quality 44 anywhere in the party.
// Travel to the Isle of Fire is independent. The party can fly there.
export function ankhQuest(has,talks,add,step,pack,partyHas,nearby){
  if(!has(0x2fe))return;
  const steps=[step('Lord British lent you the Golden Ankh for the voyage to the Isle of Fire.',true)];
  if(pack?.sailedAnkh){
    steps.push(step('Took command of the Golden Ankh.',true));
  }else if(pack&&!partyHas(pack,797,-1,44)){
    const loose=nearby.find(o=>o.shape===797&&o.quality===44&&!o.actor&&!o.hidden&&!o.invisible);
    const fell=talks.find(t=>t.lines.some(l=>l.face===23&&!l.reply&&l.text.includes('deed to the ship, but it slips')));
    const meeting=fell?.map===0&&!fell.dungeon?{x:fell.x,y:fell.y,name:'Meeting with Lord British'}:'Castle Britannia';
    steps.push(loose?step('Make room and pick up the deed with R.',false,
      {name:'Deed to the Golden Ankh',x:loose.x,y:loose.y}):
      fell?step('Look for the fallen deed where Lord British gave it to you.',false,meeting):
      step('Recover the deed to the Golden Ankh before boarding.',false));
  }else{
    steps.push({...step('Take the deed to the pier south of Vesper. Cross the gangplank and press E at the mast to set sail.',
      false,goldenAnkh),carry:'ankh'});
  }
  add('golden-ankh','The Golden Ankh','Vesper',steps);
}

// Once on deck, point at the mast instead of sending the player ashore.
export function ankhArrival(step,at){
  if(at?.map!==0||at.dungeon||at.ship||at.vision||at.wizardEye||at.z>2||
      Math.abs(at.x-2186)>7||Math.abs(at.y-1306)>10)return;
  const mast=at.objects?.find(o=>o.shape===199&&o.x===2190&&o.y===1306);
  if(!mast)return;
  if(at.x>=2186){
    step.point={name:'Golden Ankh',x:mast.x,y:mast.y};
    step.localHint='Face the mast and press E to set sail.';
  }else if(Math.abs(at.y-1306)<=2)step.localHint='Cross the gangplank to the east. Press E at the mast to set sail.';
}

// The initial anchor is the southeast corner of the 6 by 22 hull.
// Wait for the native seating script to hand control to the player.
export function boardingAnkh(at){
  const ship=at?.ship;
  return !!ship&&!ship.carpet&&!at.boarding&&!at.map&&ship.w===6&&ship.d===22&&
    ship.x===2192&&ship.y===1316;
}

// Older saves have no boarding history. The Ankh starts furled,
// facing south at Vesper. Use the saved position, before live travel.
export function sailedBefore(fs,vehicles=savedVehicles(fs)){
  const ankh=vehicles.get(44);
  return !!ankh&&(ankh.frame!==4||ankh.x!==2189||ankh.y!==1305);
}
