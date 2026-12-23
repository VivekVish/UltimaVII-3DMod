// A surface pin just south of the cave mouth, on the approach to 06d9.
export const destard={name:'Dungeon Destard',x:695,y:1846};
export const unicornEntrance={name:'Southern entrance to Destard',x:823,y:2262};
export const inUnicornCave=({x,y,map,dungeon})=>map===0&&!!dungeon&&
  x>=800&&x<864&&y>=2176&&y<2257;

// Follow the chambers connected to the northern entrance. The passage
// from the southern entrance runs alongside them, behind a rock wall.
export const inDestard=({x,y,map,dungeon})=>map===0&&!!dungeon&&(
  x>=640&&x<752&&y>=1792&&y<1888||
  x>=736&&x<848&&y>=1888&&y<1920||
  x>=752&&x<848&&y>=1920&&y<1968||
  x>=768&&x<832&&y>=1968&&y<2064||
  x>=736&&x<768&&y>=1984&&y<2032||
  x>=768&&x<864&&y>=2064&&y<2112&&(x>=784||y<2080||y>=2096)||
  x>=752&&x<864&&y>=2112&&y<2144||
  x>=800&&x<848&&y>=2144&&y<2176&&(x>=816||y<2160));

// 06c5 sets 0097 anywhere in a 64-tile square around (767,1941).
// It enables Batlin’s report before the party can even see the chest.
// Give both directions inside that area. Neither the visit nor possession
// of a medallion proves the party searched this particular chest.
function passages({x,y,z,objects=[]},home){
  if(y>=1828&&y<1842&&x>=670&&x<722){
    if(x>=692&&x<=699)return home?'Take the narrow south passage out of Destard.':
      'Take the east passage at the junction. Look for a Fellowship staff.';
    return home?(x<692?'Go east to the narrow south exit.':'Go west to the narrow south exit.'):
      'Head east along the passage, then turn south at the far end.';
  }
  if(x>=722&&x<736&&y>=1825&&y<1860){
    if(!home)return 'Follow the passage south until it turns east.';
    return y<1837?'Go west to the narrow south exit.':'Follow the bend north, then west toward the exit.';
  }
  if(x>=722&&x<750&&y>=1860&&y<1872)return home?
    'Follow the passage west, then north.':'Take the east bend into the long south passage.';
  if(x>=736&&x<752&&y>=1872&&y<1909)return home?
    'Continue north until the passage turns west.':'Continue south to the east bend.';
  if(x>=740&&x<764&&y>=1909&&y<1916)return x<756?
    'Go east to look for the staff. The north passage leads back out.':
    'Take the south passage to look for the staff. Go west to return.';
  if(x>=756&&x<764&&y>=1916&&y<1940)
    return 'Keep south to the chamber. The exit is back north, then west.';
  if(x>=756&&x<=783&&y>=1940&&y<=1954&&z===0){
    const visible=(shape,x,y)=>objects.some(o=>o.shape===shape&&o.x===x&&o.y===y&&o.z===0&&!o.hidden&&!o.invisible);
    const chest=visible(800,770,1942);
    if(chest&&Math.hypot(x-770,y-1942)<=5)
      return 'Search the chest with E. To leave, head west and take the north passage.';
    if(chest&&visible(885,773,1945)&&x>=766)
      return 'Look just northwest of the Fellowship staff for the chest.';
    if(x<766)return 'Look east for the chest. The north passage leads back out.';
  }
  return home?'Return to Batlin. Mark the exit on the cave map (J) and press P to follow the trail.':
    'Look for the chest marked by a Fellowship staff. J shows explored passages.';
}

export function destardArrival(step,at){
  if(inDestard(at)){
    delete step.point;
    step.localHint=passages(at,step.destard==='report');
    return true;
  }
  if(step.destard==='seek'&&!at.dungeon&&!at.ship&&at.z<=1&&
      Math.abs(at.x-destard.x)<=4&&at.y>=1840&&at.y<=1851)
    step.localHint='Walk north through the cave mouth, then turn east at the junction.';
  // On the surface the report follows Batlin’s current schedule.
  return false;
}
