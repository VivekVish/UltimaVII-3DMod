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

export const fellowshipChest=o=>o.shape===800&&o.x===770&&o.y===1942&&o.z===0;

// The eastern galleries double back on both sides of the chest. Use
// corridor distance to rejoin the main path after a fight or a detour.
const junctions={bounds:[640,1792,863,2175],goals:[[665,1833],[760,1943],[760,1928],[767,1943]],
  // The large debris pile and the caltrops are separate from the masonry.
  blocked:(x,y)=>x>=804&&x<=808&&y>=1925&&y<=1929||x>=820&&x<=827&&y>=1952&&y<=1961};
export const destardRejoin=at=>at.caveGuide?.(at,junctions);

// Give P just the next bend. The cave walker still has to find floor
// around the rocks and the party as each stretch comes into view.
// An occupied bend can be rounded from the next tile. Keep the final
// positions at the cave mouth and chest exact.
const via=(localHint,x,y,range=1)=>({localHint,caveTurn:{x,y,range}});
const stop=(localHint,aim)=>({localHint,caveTurn:{pause:localHint,...aim}});
function passages({x,y,z,objects=[],destardSearched},report){
  // The blind northern branch doubles back on itself. Its two south
  // passages are separated by a wall all the way up to the top bend.
  if(x>=676&&x<720&&(y<1820||x<692&&y<1828)){
    if(x>=708&&y>=1804)return via('Go north, then west around the rock wall.',712,1800);
    if(x>=700)return via('Follow the passage west, then turn south.',696,1800);
    if(y<1813)return via('Go south to the west passage.',696,1815);
    if(x>=685)return via('Follow the passage west, then turn south.',680,1815);
    return via('Go south to the main passage, then turn east.',680,1833);
  }
  // 06c5 enables Batlin’s report as early as y=1909. Finish the
  // approach unless the chest was opened or the party headed back north.
  const home=report&&(destardSearched||y<1908);
  if(x>=660&&x<669&&y>=1836&&y<1856)
    return via('Go north to the east passage.',665,1833);
  if(y>=1826&&y<1842&&x>=660&&x<722){
    if(home){
      if(x<692||x>699)return via(x<692?'Go east to the narrow south exit.':'Go west to the narrow south exit.',695,1833);
      if(y>=1839)return stop('Walk south through the cave mouth.',{face:Math.PI});
      return via('Take the narrow south passage out of Destard.',695,1839,0);
    }
    if(y>=1836&&x>=692&&x<=699)return via('Go north to the junction, then turn east.',695,1833);
    return via('Head east along the passage, then turn south at the far end.',728,1833);
  }
  if(x>=722&&x<736&&y>=1825&&y<1860){
    if(!home)return via('Follow the passage south until it turns east.',728,1867);
    return y<1837?via('Go west to the narrow south exit.',695,1833):
      via('Follow the bend north, then west toward the exit.',728,1833);
  }
  // Debris fills the northern half of the east bend, including (744,1864).
  if(x>=722&&x<752&&y>=1858&&y<1872){
    if(home)return x>731?via('Follow the passage west, then north.',728,1867):
      via('Go north to the west passage.',728,1833);
    if(x<738||y<1865)return via('Take the east bend into the long south passage.',744,1867);
    return via('Continue south to the east bend.',744,1912);
  }
  if(x>=736&&x<752&&y>=1872&&y<1908)return home?
    via('Continue north until the passage turns west.',744,1867):via('Continue south to the east bend.',744,1912);
  if(x>=740&&x<764&&y>=1908&&y<1916){
    if(home)return x>747?via('Go west, then north toward the exit.',744,1912):
      via('Continue north until the passage turns west.',744,1867);
    if(x<756)return via('Go east to look for the staff. The north passage leads back out.',760,1912);
    return via('Take the south passage to look for the staff. Go west to return.',760,1943);
  }
  if(x>=756&&x<764&&y>=1916&&y<1940)return home?
    via('Follow the passage north, then west.',760,1912):
    via('Keep south to the chamber. The exit is back north, then west.',760,1943);
  if(x>=756&&x<=783&&y>=1940&&y<=1954&&z===0){
    if(home)return x>=764?via('Press P to return west to the north passage.',760,1943):
      via('Head north, then west toward the exit.',760,1912);
    const visible=o=>!o.hidden&&!o.invisible&&o.z===0;
    const chest=objects.find(o=>fellowshipChest(o)&&visible(o));
    if(chest&&Math.hypot(x-chest.x,y-chest.y)<=5)
      return stop('Search the chest with E. Press P afterward to go west, then north.',
        {focus:{x:chest.x,y:chest.y,id:chest.id,height:.4}});
    if(x===767&&y===1943)return stop('Look for the chest marked by a Fellowship staff.',{face:Math.PI/2});
    if(chest&&objects.some(o=>visible(o)&&o.shape===885&&o.x===773&&o.y===1945)&&x>=766)
      return via('Look just northwest of the Fellowship staff for the chest.',767,1943,0);
    if(x<766)return via('Look east for the chest. The north passage leads back out.',767,1943,0);
  }
  return {localHint:report?'Return to Batlin. Mark the exit on the cave map (J) and press P to follow the trail.':
    'Look for the chest marked by a Fellowship staff. J shows explored passages.'};
}

export function destardArrival(step,at){
  if(inDestard(at)){
    delete step.point;
    Object.assign(step,passages(at,step.destard==='report'));
    if(!step.caveTurn){
      step.caveTurn=destardRejoin(at);
      if(step.caveTurn)step.localHint='Rejoin the passage between the Fellowship chest and the north entrance.';
    }
    return true;
  }
  if(step.destard==='seek'&&!at.dungeon&&!at.ship&&at.z<=1&&
      Math.abs(at.x-destard.x)<=4&&at.y>=1840&&at.y<=1851)
    step.localHint='Walk north through the cave mouth, then turn east at the junction.';
  // On the surface the report follows Batlin’s current schedule.
  return false;
}
