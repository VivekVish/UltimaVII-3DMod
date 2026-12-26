// The conjuration creates these specific objects. Smiths in town use
// the same shapes for their daily routines and must keep their controls.
const anchors=new Map([
  [739,[2186,1528,0]],[431,[2189,1527,0]],[991,[2189,1521,0]],
  [741,[2196,1521,0]],[470,[2199,1528,0]],[740,[2200,1527,2]],
  [623,[2184,1528,2]],[810,[2199,1528,2]]
]);
const piece=o=>o.shape===668&&o.frame>=8&&o.frame<=15;
const at=(o,x,y,z)=>o.x===x&&o.y===y&&o.z===z;
const onFire=o=>at(o,2186,1527,2), onStand=o=>at(o,2189,1521,1), onWater=o=>at(o,2196,1521,2);
const working=o=>piece(o)&&(onFire(o)||onStand(o)||onWater(o));
const hot=o=>o.frame>=10&&o.frame<=12;
const tier=o=>o.frame<13?o.frame-7:0;
export function castleStation(o){
  if(!o||o.actor)return false;
  const tile=anchors.get(o.shape);
  return tile?at(o,...tile):working(o);
}

// Read the current short survey for every moving part. 029C may have
// returned the piece to the pack since the last scenery rebuild.
export function forgeAction(hover,objects,items,worked){
  if(!castleStation(hover))return;
  const station=shape=>objects.find(o=>o.shape===shape&&castleStation(o));
  const item=shape=>items.find(i=>i.shape===shape);
  const blank=objects.find(working)??items.find(piece);
  const hammer=items.find(i=>i.shape===623&&i.slot===3)??item(623);
  const trough=station(741);
  const level=trough?trough.frame-4:0;
  const water=items.some(i=>i.shape===810&&i.frame===1);
  const carry=items.some(i=>i.shape===810&&i.frame===0);
  const use=(on,label,hint)=>on&&{verb:'activate',on,label,hint};
  const ready=verb=>({verb,item:hammer,label:verb==='equip'?'Ready hammer':'Stow hammer',
    hint:verb==='equip'?'Replaces your left-hand item':'Free your hand to move the piece'});
  // 029C delegates directly to 026F while the hammer is readied.
  // This applies even if the player aimed at the destination instead.
  const transfer=(on,label,hint)=>on&&(
    onStand(blank)&&hammer?.slot===3&&hot(blank)?ready('unequip'):
    {verb:'use',item:blank,on,label,hint});
  const take=(on,name)=>({verb:'take',on,label:'Take '+name});
  if(hover.shape===810||hover.shape===623)return take(hover,hover.shape===810?'bucket':'hammer');
  if(hover.shape===470||hover.shape===740){
    if(water)return {label:'Bucket full',hint:'Water trough · North'};
    if(!carry)return {label:'Well',hint:'Bring an empty bucket'};
    return use(hover,'Fill bucket at well',level+' / 3 in trough');
  }
  if(blank&&onWater(blank)&&blank.frame===15&&(hover.shape===741||hover.shape===668))
    return take(blank,'finished blade');
  if(hover.shape===741){
    if(level<3&&water)return use(hover,'Pour water into trough',level+' / 3 full');
    if(!worked||level<3||!blank||blank.frame>=13)
      return {label:'Water trough · '+level+' / 3',hint:level<3?'Well · South':undefined};
  }
  if(!blank||blank.frame===15)return;
  const heat='Heat · '+tier(blank)+' / 5';
  const complete=worked&&level===3;
  const handle=hover.shape===668;
  const fire=station(739),air=station(431),stand=station(991);
  if(hover.shape===431||onFire(blank)&&(handle||hover.shape===739)){
    if(!onFire(blank))return transfer(fire,'Place blank on firepit');
    if(blank.frame!==12)return use(air,'Work bellows',heat+' · Hold E');
    return transfer(complete?trough:stand,complete?'Move to water trough':'Move to anvil',heat);
  }
  if(hover.shape===741)return transfer(trough,'Move to water trough',heat);
  if(onStand(blank)&&(handle||hover.shape===991)){
    if(!worked&&hot(blank)){
      if(!hammer)return {label:'Anvil',hint:'Take the hammer by the firepit'};
      if(hammer.slot!==3)return ready('equip');
      return use(blank,'Work at anvil',heat);
    }
    if(complete&&blank.frame<13)return transfer(trough,'Move to water trough',heat);
    return transfer(fire,'Return to firepit',heat);
  }
  if(hover.shape===739)return transfer(fire,'Place blank on firepit');
  if(hover.shape===991&&hot(blank)&&!worked)return transfer(stand,'Move to anvil',heat);
}

export function forgeHint(f,objects){
  const trough=objects.find(o=>o.shape===741&&castleStation(o));
  if(!trough)return;
  const blank=objects.find(working);
  if(blank?.frame===15)return 'Pick up the finished blade with R.';
  if(!f.hammer&&!f.worked)return 'Take the hammer on the west side of the workshop.';
  if(trough.frame<7){
    const level=trough.frame-4;
    if(f.water)return 'Pour the water into the northeast trough with E. '+level+' of 3 filled.';
    if(!f.bucket)return 'Take the bucket beside the well in the southeast corner.';
    return 'Face the well and press E to draw water. '+level+' of 3 filled.';
  }
  if(!blank)return 'Face the firepit on the west side of the workshop and press E.';
  if(onFire(blank)&&blank.frame!==12)return 'Hold E at the bellows. Watch the heat indicator.';
  if(f.worked&&blank.frame<13)return 'Use the prompt to move the finished piece to the water trough.';
  if(onStand(blank)&&hot(blank))return 'Face the anvil and press E. Watch for the Avatar’s reaction.';
  if(onFire(blank))return 'Press E at the bellows to move to the anvil.';
  return 'Press E at the anvil to return to the firepit.';
}

// Two consecutive stage directions put eight seconds of narration
// between the gem's offer and the mage's warning. Keep them in the
// captions, with Arcadion's last sentence on the otherwise silent page.
export function swordExchange(face,line,statement,previous){
  if(face===286&&statement.includes('before thou bindest Arcadion'))
    return {line,captionOnly:'before'};
  if(face!==291)return;
  const offer=statement.match(/(stabilizing force\.) (In truth,[^"”]+["”]) (.+)$/);
  if(!offer)return;
  const [,end,last,aside]=offer;
  // Only shift that sentence when the original page break follows it.
  if(line.endsWith(end+' '+last))line=line.slice(0,-last.length-1);
  else if(line===aside&&previous?.endsWith(end))line=last+' '+aside;
  return {line,captionOnly:'after'};
}

// The checks in 0846 accept either order. Each press still uses the
// standard, reversible equipment transfer. Only the conversation can
// make the decision and exchange the two items for the reward.
export function bondAction(selected,rows){
  const gem=rows.find(r=>r.item.shape===760&&r.item.frame===13)?.item;
  const blade=rows.find(r=>r.item.shape===668&&r.item.frame===15)?.item;
  if(!gem||!blade||selected!==gem&&selected!==blade)return;
  if(gem.slot===8&&blade.slot===3||gem.slot===3&&blade.slot===8)
    return {verb:'use',item:gem,label:'Speak to Arcadion',hint:'Both items are ready. Ask about the black sword.'};
  if(blade.slot!==3)return {verb:'equip',item:blade,label:'Equip blade',hint:'Left hand · Replaces the item held there.'};
  return {verb:'equip',item:gem,label:'Equip gem',hint:'Right hand · Replaces the item held there.'};
}
