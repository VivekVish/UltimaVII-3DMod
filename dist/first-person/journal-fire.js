import {firePlace,keeperTarget,shrineStops,truthLever,truthShutter,courageLever,courageWall,exchangeCrystal,exchangeKey,helmStand,castleMirror,castleMage,
  lovePortal as westGate,couragePortal as eastGate,lovePassage,couragePassage,portalStop,studyWall} from './fire-isle.js';
import {circle,coveredStone,fallenGolem} from './castambre.js';
import {forgeHint} from './forge-trial.js';
import {infinityScroll,scrollStop,optics,museumLens,chamber,darkCore} from './infinity.js';

// The shrines can be visited in any order. The first question or the
// discovery of a talisman is distinct from the actual boon in 0356.
const flags={
  commission:0x2fe,metMage:0x310,
  truthAsked:0x316,truth:0x318,loveAsked:0x31a,love:0x327,courageAsked:0x329,courage:0x341,
  metBollux:0x315,namedBollux:0x31d,book:0x323,page:0x325,adjharAlive:0x31b,bolluxDead:0x31c,
  heart:0x321,explained:0x322,
  challenge:0x311,concession:0x336,forge:0x312,mirror:0x313,
  declined:0x331,promised:0x332,recognized:0x333,
  westHelm:0x33d,eastHelm:0x33e,
  bound:0x32f,worked:0x337,advice:0x338,bond:0x330,released:0x2ef,
  askedScroll:0x30f,translated:0x30e,west:0x33f,east:0x33c,banished:0x30c,reward:0x30d
};
export const fireFlags=Object.values(flags);
const point=(name,x,y)=>({name,x,y});
// The crystal (02f8) looks at the gate from above. Keep the distant
// destination on the road outside it. The five positions in the hall
// are 06f9's actual return tiles beside the statues and portals.
const entry=point('Castle of Fire',2191,1559);
const [truth,love,courage]=shrineStops;
const study=point('Western study',2166,1516);
const eastRoom={...point('Eastern chamber',2216,1510),z:0};
const forge=point('Castle forge',2192,1530);
const core=point('Dark Core',2216,1518);
// Approach the double doors from Britain's streets. Aiming for the
// exhibits directly lands the carpet behind a windowless stone wall.
const museum=point('Museum of Britannia',895,1347);
const brothers=point('Golems’ clearing',2487,1739);

// All targets are public approaches. A trial can lead underground,
// back to the castle, or into an open courtyard within the mountains.
export function fireSteps(has,heard,holds,step,king,sailedAnkh){
  // Without the king's commission, the Truth keeper sets 0316 before
  // the reply. Only the affirmative answer sends us into the maze.
  if(!has(flags.commission)&&!has(flags.truth)&&!has(flags.loveAsked)&&!has(flags.love)&&!has(flags.book)&&
     !has(flags.courageAsked)&&!has(flags.courage)&&!has(flags.challenge)&&!has(flags.banished)&&
     !(has(flags.truthAsked)&&heard(287,'Prepare thyself.')))return [];
  const f={};
  for(const [key,id] of Object.entries(flags))f[key]=has(id);
  const steps=[];
  const task=(text,place,kind)=>{
    const objective=step(text,false,place);
    if(place?.z!=null)objective.point.z=place.z;
    return {...objective,fire:{kind,f}};
  };
  const loveKnown=f.loveAsked||f.metBollux||f.book||f.page||f.adjharAlive||f.bolluxDead;
  const visit=f.metMage||f.truthAsked||loveKnown||f.courageAsked||f.challenge||f.truth||f.love||f.courage||f.banished;
  if(f.commission)steps.push(visit?step('Find the Castle of Fire on the Isle of Fire.',true):
    task(sailedAnkh?'Sail to the Isle of Fire and find the castle.':
      'Seek the Isle of Fire. The Golden Ankh lies south of Vesper.',entry,'entry'));
  if(!f.banished){
    if(f.page&&!f.love){
      f.blood=holds(810,2);
      f.bucket=holds(810,0);
      f.pick=holds(624);
      f.stone=holds(203,10);
      f.scroll=holds(797,-1,45);
    }
    if(f.concession&&!f.courage){
      f.gem=holds(760,12);
      f.blade=holds(668,15);
      if(f.forge&&!f.blade&&!f.bond){
        f.hammer=holds(623);
        f.bucket=holds(810,0);
        f.water=holds(810,1);
      }
    }
    if(f.courageAsked&&!f.challenge&&!f.courage){
      f.hallKey=holds(641,-1,65);
      f.northKey=holds(641,-1,66);
      f.glass=holds(604);
      f.magicHelm=holds(383);
      f.greatHelm=holds(541);
      f.picks=holds(627);
    }
  }
  // Keep a trial in progress ahead of the statues the player has yet
  // to visit. A question declined at Truth doesn't lock in that route.
  if(f.truth)steps.push(step('Pass the test of Truth.',true));
  if(f.love)steps.push(step('Pass the test of Love.',true));
  if(f.courage)steps.push(step('Pass the test of Courage.',true));
  if(!f.banished){
    const pending=[];
    if(!f.truth)pending.push(task('Seek the keeper of Truth in the Castle of Fire.',truth,'truth'));
    if(!f.love){
      if(loveKnown)steps.push(task('Enter the blue portal south of the Shrine of Love.',westGate,'love'));
      else pending.push(task('Seek the keeper of Love in the Castle of Fire.',love,'love'));
    }
    if(!f.courage){
      const [text,where]=courageLead(f);
      const ongoing=f.courageAsked||f.challenge||f.concession;
      (ongoing?steps:pending).push(task(text,where,'courage'));
    }
    steps.push(...pending);
  }

  // 0356 gives the geas after Courage. Completing the three tests does
  // not complete the quest. 06f8 and 0417 have separate final outcomes.
  if(f.banished){
    steps.push(step('Banish the remains of Exodus.',true));
    steps.push(step('Return to Lord British.',f.reward,'Castle Britannia',king));
  }else if(f.courage){
    // A player may have brought the lenses before meeting Erethian.
    f.lenses=optics.map(l=>!!holds(726,l.frame));
    const count=f.lenses.filter(Boolean).length+Number(f.west)+Number(f.east);
    if(!f.translated&&count<2){
      const scroll=holds(797,1,50);
      steps.push(scroll?task('Ask Erethian about the Talisman of Infinity. Show him the scroll.',study,'scroll'):
        f.askedScroll?task('Find the Scroll of Infinity and bring it to Erethian.',study,'search'):
        task('Search the Castle of Fire for the scroll about the Talisman of Infinity.',entry,'search'));
    }else{
      // 009a only sets 030e when the actual scroll has been explained.
      // Arcadion (06f6) names the museum on a separate optional topic.
      if(f.translated)steps.push(step('Learn the meaning of the Scroll of Infinity.',true));
      const lenses=heard(292,'Museum of Britannia');
      // 06f8 looks for the shape beside each column, in either order.
      if(f.west&&f.east)steps.push(task('Place the three Talismans of Principle on the Dark Core.',core,'ritual'));
      else if(count>=2)steps.push(task('Place a lens between the Dark Core and each lit wall torch.',core,'ritual'));
      else if(lenses)steps.push(task(count?'Find the second lens in the Museum of Britannia.':
        'Seek the two lenses in the Museum of Britannia.',museum,'museum'));
      else steps.push(task('Ask Arcadion for help with the lenses and the Talismans of Principle.',null,'arcadion'));
    }
  }
  return steps;
}

// Only describe mechanisms in the room the party has reached. An open
// panel has a different shape, even when the lever is outside the scene.
function courageHall(f,{x,y,objects=[]}){
  if(y>=1538&&y<1551&&(Math.abs(x-2280)<7||Math.abs(x-2344)<7)){
    const stand=helmStand(objects.find(o=>o.shape===718&&Math.abs(x-o.x)<7&&o.y===1541),objects);
    if(stand&&!stand.filled){
      if(stand.occupied)return 'Take the helm with E. Look for a matching pedestal in the other hall.';
      if(stand.shape===541?f.greatHelm:f.magicHelm)return 'Face the empty pedestal and press E to place the '+stand.name+'.';
      return 'Look for the '+stand.name+' in the '+(stand.shape===541?'eastern':'western')+' hall.';
    }
  }
  if(y<1612&&x>=2260&&x<=2368&&f.northKey){
    if(f.westHelm&&f.eastHelm){
      if(y<=1516&&x>=2306)return 'Approach the center of the hall.';
      if(y<=1531&&x>=2306)return 'The hall lies to the north.';
      if(y<=1531&&x>=2283)return 'Continue east and follow the passage north.';
      if(y<=1531)return 'Follow the passage east through the raised gate.';
      if(x>=2274&&x<=2286&&y>=1538&&y<1573)
        return 'Both helms are in place. Go south to the junction, then turn west.';
      if(x>=2272&&x<=2287&&y>=1573&&y<=1580)
        return 'Follow the west passage, then turn north at the junction.';
      return 'Both helms are in place. Take the northern passage, then turn east.';
    }
    if(f.greatHelm&&!f.westHelm)return 'Carry the Great Helm back to the western hall.';
    if(f.magicHelm&&!f.eastHelm)return 'Carry the Magic Helm to the eastern hall.';
    if(!f.westHelm&&!f.eastHelm)return 'Explore the two halls beyond the north door.';
  }
  if(x>=2240&&x<2298&&y>=1612&&y<=1641){
    if(f.northKey&&y<1632)return 'Use E on the north door. The key works from your pack.';
    if(x<=2255&&y<=1633){
      if(objects.some(exchangeKey))return 'Take the key from the pedestal with E.';
      if(objects.some(exchangeCrystal)){
        if(y>=1627)return 'Approach the middle of the metal wall to enter the chamber.';
        return f.glass?'Stand beside the floor mark and press E to place the Glass Sword.':
          'The floor bears the shape of a sword. Search the eastern chamber.';
      }
    }
    if(x>=2255&&f.glass)return 'Take the Glass Sword to the chamber west of the junction.';
    if(x>=2278&&y<1632){
      const chest=objects.find(o=>o.container&&o.x===2289&&o.y===1619&&o.z===0);
      if(chest)return chest.locked?'Look closely at the lock on the chest by the north wall.':'Search the chest by the north wall with E.';
    }
    if(x>=2259&&x<=2269&&y>=1612&&y<=1628&&objects.some(o=>o.x===2265&&o.y===1612&&o.locked))
      return 'The north door is locked. Explore the rooms on either side.';
  }
  if(x>=2210&&x<=2223&&y>=1633&&y<=1665){
    const door=objects.find(o=>o.door&&o.x===2217&&o.y===1666&&o.z===0);
    if(y<1658)return 'Follow the hall south. Check your party’s health before entering the guard room.';
    if(door?.locked&&!door.matchingKey)return f.picks?'Face the lock and press U to try a lockpick.':'The door is locked. Bring lockpicks in your pack.';
    if(door)return door.shape===270?'Open the door with E.':'Turn east beyond the door.';
  }
  if(x>=2252&&x<=2289&&y>=1667&&y<=1693){
    const door=objects.find(o=>o.door&&o.x===2290&&o.y===1673&&o.z===0);
    if(door?.locked){
      if(door.matchingKey||f.hallKey)return 'Open the east door with E. The key works from your pack.';
      if(objects.some(o=>o.body&&o.x===2265&&o.y===1688))return 'Search the bodies in the southern alcove for the key to the east door.';
    }
  }
  const lever=objects.find(o=>courageLever(o)&&Math.hypot(o.x-x,o.y-y)<=7);
  if(lever){
    if(!(lever.frame&1))return 'Look down at the floor lever and pull it with E.';
    return 'The lever is set. Check the passage west of the fork for a moving wall.';
  }
  if(x<2272||x>2316||y<1652||y>1661)return;
  const walls=objects.filter(courageWall);
  if(walls.length!==2)return;
  const shut=walls.filter(o=>o.shape===828);
  if(!shut.length)return x<=2287&&y>=1658?'Step north around the end of the wall, then continue west.':
    'Both walls have turned. Keep to the north side of the western passage.';
  if(shut.length===1)return 'One wall still blocks the way. Search the '+(shut[0].quality===5?'western':'eastern')+' passage for a lever.';
  return 'Two walls bar the western passage. Search the side tunnels for levers.';
}

function courageLead(f){
  if(f.released)return ['Go north beyond the dragon’s door to seek the Talisman of Courage.',eastGate];
  if(f.bond)return ['Return through the portal of Courage and face Dracothraxus again.',eastGate];
  if(f.concession){
    // 06f6 is independent of the forge. The mirror is just outside the
    // return portal. A second offer can leave both 0331 and 0332 set.
    if(!f.bound){
      if(!f.gem)return ['Look for the blue gem in Dracothraxus’s nest.',eastGate];
      if(f.recognized)return ['Use the Ether Gem on the daemon’s mirror.',eastRoom];
      if(f.promised)return ['Speak to the daemon about release and show him the gem.',eastRoom];
      if(f.declined)return ['Return to the mirror to reconsider the daemon’s offer.',eastRoom];
      return [f.mirror?'Ask the daemon in the mirror about his job and whom he serves.':
        'Examine the mirror in the eastern chamber.',eastRoom];
    }
    // 0350 sets 032f after 02f8 clears the mirror conversation flags.
    // 009a can give the advice before the gem has been used. 0337
    // records hammering, even if the blade is still on the anvil.
    if(!f.worked&&!f.forge)return [f.metMage?'Ask Erethian about a powerful artifact.':
      'Ask the mage in the western study about a powerful artifact.',study];
    if(!f.worked)return ['Work on Erethian’s gift in the castle workshop.',forge];
    if(!f.blade)return ['Finish cooling the blade and take it from the castle forge.',forge];
    if(!f.advice)return ['Ask Erethian about the black sword.',study];
    return ['Hold the blade and gem, one in each hand. Ask Arcadion about the black sword and the bond.',null];
  }
  if(f.challenge)return ['Face Dracothraxus in the Test of Courage.',eastGate];
  return f.courageAsked?['Enter the portal south of the Shrine of Courage.',eastGate]:
    ['Seek the keeper of Courage in the Castle of Fire.',courage];
}

// 06f9 sends the party back from the blue gate by the entrance. The
// gate north of the nest is still sealed after the first victory.
// Follow the western route in either direction once it is explored.
function couragePassages({x,y},home){
  if(x>=2305&&x<=2319&&y>=1516&&y<1527)return home?
    'Follow the passage south, then turn west at the crossing.':'Continue north into the dragon’s hall.';
  if(y>=1527&&y<=1532&&x>=2260&&x<=2318){
    if(x>=2306)return home?'Turn west and go through the raised gate.':'Turn north into the dragon’s hall.';
    if(x>=2269)return home?'Head west through the gate, then take the passage south.':
      'Continue east through the passage, then turn north.';
    return home?'Take the long passage south, past the helm chambers.':'Turn east through the raised gate.';
  }
  if(x>=2259&&x<=2269&&y>=1533&&y<1652){
    if(y<1612)return home?'Continue south through the door you unlocked.':'Stay on the north passage until it turns east.';
    return home?'Follow the passage south, then turn east through the moving walls.':'Go north through the door you unlocked.';
  }
  if(x>=2261&&x<=2301&&y>=1652&&y<1668){
    if(x>=2291&&y>=1660)return home?'Go south, then turn west through the guard room door.':
      'Continue north to the junction, then turn west.';
    if(x>=2291)return home?'Take the south passage and turn west through the guard room door.':
      'Go west along the north side of the moving walls.';
    if(x<2269&&!home)return 'Turn north and follow the passage to the unlocked door.';
    return home?'Keep to the north side of the moving walls. Go east, then turn south.':
      'Keep west past the moving walls, then turn north.';
  }
  if(x>=2211&&x<=2300&&y>=1668&&y<=1676){
    if(x>=2291&&!home)return 'Turn north at the far side of the door, then take the west passage.';
    if(x>=2223)return home?'Cross the guard room to the west. Turn north through the first door.':
      'Cross the guard room to the east door.';
    if(!home)return 'Turn east and cross the guard room.';
  }
  if(x>=2210&&x<=2222&&y>=1633&&y<=1676)return home?
    'Walk north through the blue portal to return to the Castle of Fire.':'Follow the hall south into the guard room.';
}

// The book grants a loose page. A later conversation about the damaged
// text, not simply opening the book, reveals how to obtain a new heart.
// 0894, 0638, 0710, 062c, 0891, 0270, 0892.
const well=point('Island well',2462,1684),door=point('Cave entrance',2487,1700);
const tree=point('Tree of Life',2426,1565),groveExit=point('North passage',2423,1541);
const ritualRocks=circle.map(([x,y])=>point('Ritual stone',x,y));

// 06f9 links the open patch at the end of the east tunnel (2520,1736)
// to the platform chamber (2439,1491). The surface planner cannot cross
// either tunnel. The third field is a local direction for P, never an
// atlas pin. Leave the crossing itself to the player at each cave mouth.
function lovePassages({x,y,objects=[]},outbound,pick){
  const via=(text,x,y,range=1)=>[text,undefined,{x,y,range}];
  const pause=(text,face)=>[text,undefined,{pause:text,face}];
  const closed=(dx,dy)=>objects.some(o=>o.shape===270&&o.frame===16&&o.x===dx&&o.y===dy);
  if(y<1648){
    const door=Math.abs(y-1499)<=4&&closed(2441,1499);
    if(outbound){
      if(x<2428)return y>=1535?pause('Walk south into the grove.',Math.PI):
        via('Follow the passage south into the grove.',2423,1535,0);
      if(y<1525)return via(door&&y<1499?'Open the door with E.':'Head south to the crossing, then turn west.',2439,1527);
      return via('Take the west passage, then turn south into the grove.',2423,1527);
    }
    if(y<=1498)return pause('Step onto the platform against the north wall.',0);
    if(y<1524)return via(door&&y>1499?'Open the door with E.':'Follow the passage north to the platform.',2439,1495);
    if(y>1531)return via('Head north, then turn east at the junction.',2423,1527);
    if(x>2442)return via('Head west to the north passage.',2439,1527);
    if(x<2437)return via('Go east to the first north passage.',2439,1527);
    return via('Take the north passage to the platform.',2439,1495);
  }
  if(x<2432)return ['Follow the passage south and turn east to leave the cave.'];
  const picks=outbound&&!pick?objects.filter(o=>o.shape===624):[];
  const nearby=picks.find(o=>Math.hypot(o.x-x,o.y-y)<=5);
  if(nearby)return pause('Take the pick with R.',Math.atan2(nearby.x-x,y-nearby.y));
  // The rubble is in a loop around a solid block. From either side
  // rejoin the lower passage instead of aiming east through the rock.
  if(y<1684){
    if(x>=2492&&x<2500)return outbound?
      via('Go east around the rock, then turn south.',2503,1674):
      via('Go west around the rock, then turn south.',2487,1674);
    if(x<2492)return via(outbound?'Go south past the rubble, then turn east.':
      'Follow the passage south toward the door.',2487,1689);
    return via(outbound?'Go south to the junction, then turn east.':
      'Go south to the junction, then turn west.',2503,1689);
  }
  if(!outbound){
    if(x>=2513&&y>1691)return via('Follow the tunnel north, then turn west.',2520,1689);
    if(x>2491)return via('Keep to the south wall as you head west toward the door.',2487,1689);
    if(y>=1695)return pause('Walk south to the doorway into the clearing.',Math.PI);
    return via('Go south to the doorway to the clearing.',2487,1695,0);
  }
  if(x<2493&&y>=1692)return via('Go north to the first crossing, then turn east.',2487,1689);
  // The east pick may already be gone. Only direct the party to the
  // spare when it is still lying beside the far end of the tunnel.
  const spare=!pick&&x>=2514&&picks.some(o=>o.x===2518&&o.y===1734)&&
    !picks.some(o=>o.x>=2512&&o.y>=1684&&o.y<=1691);
  if(!pick&&!spare){
    if(x>=2514&&y>1691)return via('Look for a pick near the north bend of this tunnel.',2520,1689);
    if(x>=2514)return pause('Look for a pick by the east bend.');
    return via('Look for a pick at the east end of the passage.',2516,1689);
  }
  if(y<=1691&&x<2519)return via(x<2492?'Turn east here. Follow the south wall to the far bend.':
    'Follow the south wall east to the bend.',2520,1689);
  if(spare)return y<1727?via('Follow the tunnel south to the spare pick.',2520,1727,0):
    pause('Walk south onto the open ground. Look for the pick on your right.',Math.PI);
  if(y<1727)return via(y<=1691?'Turn south and follow the tunnel to the open ground.':
    'Follow the tunnel south to the open ground.',2520,1727,0);
  return pause('Walk south across the open ground.',Math.PI);
}

function loveRoute(f,at){
  const {x,y,objects=[]}=at;
  const distance=p=>Math.hypot(p.x-x,p.y-y);
  const near=(p,r)=>distance(p)<=r;
  const loose=(shape,frame)=>objects.some(o=>o.shape===shape&&o.frame===frame&&near(o,8));
  const grove=y<1648;
  const clearing=near(brothers,16);
  const uncovered=ritualRocks.filter(rock=>!coveredStone(rock,objects));
  const firstHeart=f.bolluxDead&&!f.adjharAlive;
  const harvest=f.scroll&&!firstHeart&&(!f.adjharAlive||f.bolluxDead&&f.explained)&&
    (f.heart||!f.blood&&uncovered.length>0);
  const tunnel=at.dungeon||grove&&y<1536||!grove&&(x>=2512&&y<1740||x>=2480&&y<1700);
  if(tunnel){
    const outbound=harvest&&(f.bucket||f.heart)&&(!grove||f.pick);
    return lovePassages(at,outbound,f.pick);
  }
  if(grove){
    if(f.explained&&loose(203,10))return ['Take the new heart with R.'];
    if(loose(810,2))return ['Take the filled bucket with R.'];
    const setDown=objects.some(o=>o.shape===810&&o.frame===0&&o.z===0&&Math.hypot(o.x-2425,o.y-1561)<=5);
    if(!harvest)return ['Leave through the north passage. Follow it back to the platform.',groveExit];
    if(!f.pick||!f.heart&&!f.bucket&&!setDown){
      if(f.heart)return ['Return through the north passage for a pick to cut a new heart.',groveExit];
      return [!f.bucket&&!setDown?'Return through the north passage for an empty bucket.':
        'Return through the north passage for a pick.',groveExit];
    }
    if(!near(tree,7))return ['Look for the tree growing from a rock among five stones.',tree];
    return [f.heart?'Face the Tree of Life and press E to cut a new heart.':
      setDown?'Face the tree and press E to use the pick.':'Face the tree and press E to set down the empty bucket.',tree];
  }
  if(!f.metBollux&&!f.book)return [objects.some(o=>o.shape===1015&&near(o,6))?
    'Face the standing stone figure and press E to talk.':'Explore the clearing in the south of the island.',
    point('Island clearing',2487,1739)];
  if(f.adjharAlive&&!f.bolluxDead)return ['Ask Adjhar about his job and the Talisman of Love.',brothers];
  if(f.adjharAlive&&!f.explained)return ['Bring the smudged book to Adjhar. Ask about the sacrifice.',brothers];
  const golem=f.namedBollux?'Bollux':'the golem';
  if(!f.book)return ['Ask '+golem+' how to help his brother.',brothers];
  if(!f.page)return ['Read the book '+golem+' gave you.'];
  if(!f.scroll)return ['Pick up the loose page from the book with R.'];
  if(f.bolluxDead&&loose(203,10))return [f.explained?'Take the new heart with R.':'Take the heart with R.'];
  if(loose(810,2))return ['Take the filled bucket with R.'];
  if(harvest){
    if(!f.bucket&&!f.heart)return [near(well,5)?'Take the empty bucket beside the well with R.':
      'Look for an empty bucket by the well.',well];
    if(near(door,4))return [objects.some(o=>o.shape===270&&o.x===2489&&o.y===1699)?
      'Press E to open the north door.':'Go north through the doorway.',door];
    return [f.pick?'Take the cave passage north of the clearing.':'Look for a pick in the cave north of the clearing.',door];
  }
  if(!clearing)return [f.blood?'Carry the blood back to the fallen golem.':'Return to the clearing.',brothers];
  if(f.bolluxDead){
    const body=objects.find(o=>fallenGolem(o)&&(o.frame&31)===(firstHeart?4:5));
    if(f.stone&&!body?.hasHeart)return ['Search '+(firstHeart?'Adjhar’s':'Bollux’s')+' body and choose Place heart.',brothers];
    if(body&&!body.hasHeart)return [firstHeart?'Look for the heart beside the fallen golem.':'Recover the new heart from the Tree of Life.'];
  }
  if(!uncovered.length||firstHeart)return ['Stand beside the stones and read the ritual scroll.',brothers];
  const closest=uncovered.reduce((a,b)=>distance(a)<=distance(b)?a:b);
  return ['Face the marked stone and press E to pour. '+(circle.length-uncovered.length)+' of 5 covered.',closest];
}

// Route each trial to its next interaction. The player still handles
// the locks, exchanges and portals, including the choice of a helm.
const truthHall={bounds:[2080,1596,2175,1695],goals:[[2118,1614]]};
const truthPrize={bounds:truthHall.bounds,goals:[[2119,1607]]};
const trial=(x,y)=>({bounds:[2208,1480,2383,1695],goals:[[x,y]],
  blocked:(u,v)=>v>=1684&&v<=1685&&(u>=2233&&u<=2236||u>=2259&&u<=2262)});
const guardDoor=trial(2216,1664),guardKey=trial(2266,1688),eastDoor=trial(2288,1671);
const westLever=trial(2280,1639),eastLever=trial(2341,1639);
const swordChest=trial(2288,1622),offering=trial(2248,1628),northDoor=trial(2264,1614);
const westStand=trial(2280,1544),eastStand=trial(2344,1544);
const dragonHall=trial(2312,1515),portal=trial(2216,1636);
const truthEntry={bounds:truthHall.bounds,goals:[[2167,1646]]};
const courageEntry=trial(2216,1646),courageReturn=trial(2216,1648);
function trialPassage(step,at,place,f){
  if(!at.dungeon||at.caveMarker||at.z!==0||!at.caveGuide)return;
  const {x,y,objects=[]}=at;
  function follow(route,text,face,range=2){
    const [u,v]=route.goals[0];
    const close=Math.max(Math.abs(x-u),Math.abs(y-v))<=range;
    if(!close)step.caveTurn=at.caveGuide(at,route);
    if(!step.caveTurn){
      if(close)step.localHint=text;
      step.caveTurn={pause:step.localHint,face:close?face:undefined};
    }
  }
  // The strip directly under the stained glass is outdoors for one
  // tile. Stop on this side instead of trying to walk across two maps.
  const home=f.concession&&!f.bond&&(f.gem||f.bound)&&!f.released;
  if(y<=1646&&y>=1633&&(place==='Test of Truth'&&x>=2160||place==='Test of Courage'&&x<=2223&&!home))
    return follow(x<2200?truthEntry:courageEntry,'Walk south beneath the window, then press P again.',Math.PI,0);
  if(place==='Test of Truth'&&!f.truth){
    if(y<=1611||y<=1616&&x>=2115&&x<=2122&&!objects.some(truthShutter))
      return follow(truthPrize,'Take the Talisman of Truth from its pedestal with R.',0);
    return follow(truthHall,'Look for the lever on the west wall. Press E to pull it.',-Math.PI/2,1);
  }
  if(place!=='Test of Courage'||f.courage)return;
  if(home)return y<=1646&&x<=2223?
    follow(portal,'Walk north through the blue portal to return to the Castle of Fire.',0):
    follow(courageReturn,'Walk north beneath the window, then press P again.',0,0);
  if(f.released||x>=2292&&x<=2331&&y<=1517||objects.some(o=>courageLever(o)&&!(o.frame&1)&&Math.hypot(o.x-x,o.y-y)<=4)){
    step.caveTurn={pause:step.localHint};
    return;
  }
  if(f.challenge||f.westHelm&&f.eastHelm)return follow(dragonHall,'Continue north into the dragon’s hall.',0);
  if(x<2224&&y<=1665&&objects.some(o=>o.door&&o.x===2217&&o.y===1666&&o.locked))
    return follow(guardDoor,step.localHint,Math.PI);
  if(y>=1666&&x<2290&&objects.some(o=>o.door&&o.x===2290&&o.y===1673&&o.locked)){
    if(!f.hallKey)return follow(guardKey,'Search the bodies in the southern alcove for the key to the east door.',Math.PI);
    return follow(eastDoor,'Open the east door with E.',Math.PI/2);
  }
  if(y>=1633&&(x>=2283||y>=1666)){
    const shut=objects.filter(o=>courageWall(o)&&o.shape===828);
    if(shut.length){
      const first=shut.some(o=>o.quality===5);
      return follow(first?westLever:eastLever,'Look down at the floor lever and pull it with E.');
    }
  }
  if(!f.northKey){
    // The sword leaves the pack before the key has been picked up.
    // Stay in the exchange room and face the new item, not the chest.
    const key=objects.find(exchangeKey);
    if(x>=2241&&x<=2254&&y>=1617&&y<=1626&&(key||f.glass)){
      const target=key??{x:2248,y:1623};
      step.caveTurn={pause:step.localHint,face:Math.atan2(target.x-x,y-target.y)};
      return;
    }
    return f.glass||key?follow(offering,'Approach the metal wall to enter the chamber.',0,1):
      follow(swordChest,'Look for the chest by the north wall.',0);
  }
  if(y>=1612&&objects.some(o=>o.door&&o.x===2265&&o.y===1612&&o.locked))
    return follow(northDoor,'Use E on the north door. The key works from your pack.',0);
  const west=f.greatHelm&&!f.westHelm||!f.magicHelm&&!f.westHelm&&x<2312;
  const stand=west?westStand:eastStand;
  if(y>=1550&&y<=1554&&Math.abs(x-stand.goals[0][0])<=4&&
    objects.some(o=>o.shape===876&&o.y===1550&&o.x===stand.goals[0][0]+1)){
    step.caveTurn={pause:'Approach the metal wall to enter the hall.',face:0};
    return;
  }
  follow(stand,courageHall(f,at)??'Inspect the pedestal in the hall to the north.',0);
}

export function fireArrival(quest,step,at){
  const {kind,f}=step.fire;
  const {x,y,objects=[]}=at;
  const local=text=>{
    delete step.point;
    step.localHint=text;
    if(at.dungeon&&kind!=='arcadion')trialPassage(step,at,firePlace(at),f);
  };
  const near=(p,r)=>Math.max(Math.abs(x-p.x),Math.abs(y-p.y))<=r;
  if(kind==='arcadion')return local('Ask Arcadion for help. Open the Black Sword in your inventory with I.');
  if(!step.point)return local(step.text);
  if(kind==='museum'){
    if(at.dungeon||at.ship||!near(museum,46))return;
    if(x<865||x>926||y<=1312||y>=1343){
      step.point={name:museum.name,x:895,y:1339,z:0};
      step.localHint='Enter the Royal Museum through the double doors on the south side.';
      return;
    }
    const displays=objects.map(museumLens).filter(l=>l&&!f.lenses[l.frame]);
    if(!displays.length){
      step.localHint='Look for the lenses Arcadion described in Britain’s Royal Museum.';
      return;
    }
    const lens=displays.sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
    step.point={name:lens.name,x:lens.x,y:lens.y,z:0};
    step.localHint=near(lens,6)?'Face the '+lens.name+' and press E or R to take it.':
      'Look for the '+lens.name+' in the '+(lens.frame?'east':'west')+' gallery of the Royal Museum.';
    return;
  }
  const place=firePlace(at);
  if(!at.dungeon&&!at.ship&&at.z===0&&y===1647&&(Math.abs(x-2167)<=7||Math.abs(x-2216)<=7))
    return local(x>2200&&f.concession&&!f.bond&&(f.gem||f.bound)?'Walk north to the portal.':'Walk south into the passage.');
  const portal=portalStop(step.point);
  if(kind==='courage'&&f.concession&&!portal&&!at.ship&&place==='Castle of Fire'&&at.z>4){
    step.point.z=0;
    step.localHint='Return downstairs to the ground floor.';
    return;
  }
  if(at.ship||at.z>4&&!portal){
    step.point=entry;
    return;
  }
  // Arriving by carpet at the landing sets no flag. Resolve the gate
  // while on foot here. Meeting Erethian or a keeper records the visit.
  const castle=place==='Castle of Fire'||!at.dungeon&&near(entry,10);
  if(kind==='entry'&&castle){
    step.done=true;
    step.text='Find the Castle of Fire on the Isle of Fire.';
    return fireArrival(quest,quest.steps.find(s=>!s.done),at);
  }
  // A player can take a different portal from the suggested one. The
  // trial they are actually in takes precedence over the surface marker.
  const islandCaves=at.dungeon&&x>=2400&&x<2528&&y>=1664&&y<1744;
  if(!f.love&&(place==='Test of Love'||islandCaves)){
    const [text,target,turn]=loveRoute(f,at);
    local(text);
    if(target)step.point=target;
    if(turn&&at.dungeon)step.caveTurn=turn;
    return;
  }
  if(!f.courage&&place==='Test of Courage'){
    const nearby=(shape,frame)=>objects.some(o=>o.shape===shape&&(frame==null||o.frame===frame)&&Math.hypot(o.x-x,o.y-y)<=6);
    if(nearby(955,9))return local('Take the Talisman of Courage from its pedestal with R or E.');
    if(f.released)return local(at.dungeon?'Go through the door north of the dragon and enter the portal.':
      'Seek the Talisman of Courage in the courtyard.');
    if(f.concession&&at.dungeon){
      const home=!f.bond&&(f.gem||f.bound);
      if(!home&&!f.bond&&nearby(760,12))return local('Pick up the gem with R.');
      if(f.bond&&(at.actors??objects).some(o=>o.shape===504&&Math.hypot(o.x-x,o.y-y)<=6))
        return local('Equip the Black Sword. Face Dracothraxus and press E outside combat to ask Arcadion about his powers.');
      if(near({x:2312,y:1500},15))return local(home?
        'Leave the dragon’s hall by the south passage. Turn west at the crossing.':
        f.bond?'Approach Dracothraxus with the Black Sword equipped.':'Look for the blue gem in the dragon’s nest.');
      const hint=couragePassages(at,home);
      if(hint)return local(hint);
      if(home)return local('Return through the blue portal by the entrance. J shows the passages you have explored.');
    }
    if(f.challenge&&!f.concession&&objects.some(o=>o.shape===504&&Math.hypot(o.x-x,o.y-y)<=14))
      return local('Face Dracothraxus in the hall.');
    if(!f.challenge&&at.dungeon){
      const hint=courageHall(f,at);
      if(hint)return local(hint);
    }
    return local(f.challenge?'Seek Dracothraxus. J shows the passages you have explored.':
      'Explore the Test of Courage. J shows the passages you have explored.');
  }
  if(!f.truth&&place==='Test of Truth'){
    // The barrier ignores direct use. Hint at the lever only from
    // the south, when both parts of the mechanism are in the room.
    if(y>1611&&y<=1616&&x>=2115&&x<=2122&&objects.some(truthShutter)&&objects.some(truthLever))
      return local('Look for the lever on the west wall. Press E to pull it.');
    if(objects.some(o=>o.shape===955&&o.frame===8&&Math.hypot(o.x-x,o.y-y)<=6))
      return local('Take the Talisman of Truth from its pedestal with R.');
    return local('Seek the Talisman of Truth. J shows the passages you have explored.');
  }
  if(!castle){
    step.point=entry;
    return;
  }
  if(kind==='search'){
    const scroll=objects.find(infinityScroll);
    if(scroll&&scroll.x===2166&&scroll.y===1510&&scroll.z===0)step.point={...scrollStop};
    else if(scroll)step.point={name:scrollStop.name,x:scroll.x,y:scroll.y,z:scroll.z};
    else step.point={...study};
    step.localHint=scroll&&near(scroll,6)?
      'Look down at the Scroll of Infinity. Press E to read it or R to take it.':
      'Search the western study for the scroll about the Talisman of Infinity.';
    return;
  }
  if((kind==='scroll'||kind==='courage'&&f.concession)&&step.point.name===study.name){
    const mage=(at.actors??objects).find(castleMage);
    if(mage&&mage.z<5){
      const name=f.metMage?'Erethian':'Mage';
      step.contact=['castleMage',name];
      step.point={name,x:mage.x,y:mage.y,z:mage.z};
      if(kind==='courage'&&near(mage,6))step.localHint='Speak to '+(f.metMage?name:'the mage')+
        ' nearby about '+(f.worked?'the black sword.':'a powerful artifact.');
      return;
    }
  }
  if(kind==='courage'&&f.concession&&!f.bound&&!f.gem&&objects.some(o=>o.shape===760&&o.frame===12&&near(o,6)))
    return local('Pick up the gem with R.');
  if(kind==='courage'&&f.concession&&!portal){
    if(y>=1496&&y<=1508&&x>2196&&x<=2208){
      step.localHint='Go east through the rubble in the broken wall.';
      return;
    }
    if(step.point.name===eastRoom.name&&near(eastRoom,5)){
      const mirror=objects.find(castleMirror);
      if(mirror?.frame===3){
        // 06f6 addresses the master first if he is near the mirror.
        const interrupted=(at.actors??objects).some(o=>castleMage(o)&&o.z<5&&
          Math.max(Math.abs(o.x-mirror.x),Math.abs(o.y-mirror.y))<=10);
        step.localHint=f.recognized?'With the Ether Gem on the Avatar, face the mirror. Press E to ready it, then E to use it.':
          interrupted?'Wait until the mage moves away, then use the mirror again.':
          f.mirror?step.text:'Face the mirror on the north wall and press E.';
        return;
      }
    }
    if(step.point.name===forge.name&&f.worked&&!f.blade&&near(forge,12)&&
       objects.some(o=>o.shape===668&&o.frame===15&&near(o,6))){
      step.localHint='Pick up the finished blade with R.';
      return;
    }
    if(step.point.name===forge.name&&near(forge,14)){
      const hint=forgeHint(f,at.actors??objects);
      if(hint){step.localHint=hint;return;}
    }
  }
  if(portal){
    // The two doors beside the north aisle are a single pair swung
    // open against solid walls. Approach from the outer chambers.
    const west=step.point.name===westGate.name;
    const inside=y>=1496&&y<=1508&&(west?x>=2175&&x<2187:x>2196&&x<=2208);
    if(inside){
      step.localHint='Walk through the portal on the north wall to enter the Test of '+(west?'Love.':'Courage.');
    }else if(west&&objects.some(studyWall)){
      step.point=lovePassage;
      step.localHint=near(lovePassage,4)?'Examine the east wall of the study with E.':
        'Look for a passage to the portal in the western study.';
    }else if(!west){
      if(x<2209||x>2223||y>1510)step.point=couragePassage;
      step.localHint='Follow the rubble through the broken wall in the eastern chamber.';
    }
    if(at.z>4)step.localHint='Return downstairs. The portal is on the ground floor.';
    return;
  }
  if(kind==='truth'&&y>1557)step.localHint='Go north through the castle to the three shrines.';
  // The return tiles are close to one another. Check the actual figure
  // before asking for E, or returning from Truth hides the Love pin.
  const keeper=keeperTarget(step.point);
  if(keeper){
    const side=keeper.dx===0?'northern':keeper.dx>0?'western':'eastern';
    if(near(keeper,5)||near(step.point,2)&&near(keeper,6))step.localHint='Face the '+side+' statue and press E to speak to the keeper of '+keeper.name+'.';
    return;
  }
  if(!near(step.point,5))return;
  step.localHint=step.text;
  if(kind!=='ritual')return;
  const {sides,fitted}=chamber(objects);
  const dark=objects.some(darkCore)&&sides.find(s=>!s.lit);
  const use='Face the Dark Core and press E to place ';
  if(dark)step.localHint='Light the '+dark.side+' wall torch to shine through the lens.';
  else if(f.west!==f.east)step.localHint=use+'the other lens on the '+(f.west?'east':'west')+' side.';
  else if(!f.west)step.localHint=use+'a lens between the torch and pedestal.';
  else if(fitted.length)step.localHint=fitted.length+' of 3 talismans in place on the Dark Core.'+
    (fitted.length<3?' Press E to place the next one.':'');
  else step.localHint=use+'the three Talismans of Principle one at a time.';
}
