import {caveTerrain,inDeceit} from './atlas-caves.js';

export const deceit={x:2711,y:1111,name:'Dungeon Deceit'};

// The north wall is visible from the east bend and from just inside
// the west doors. Speak once per visit, even when crossing back on foot.
export function watchArrowGallery(canSpeak){
  let heardOn=null;
  return at=>{
    if(at.wizardEye||at.vision)return;
    if(!inDeceit(at)){heardOn=null;return;}
    if(heardOn===at.revision||at.z!==0||at.x<2637||at.x>2731||at.y<1028||at.y>1035||!canSpeak())return;
    for(const p of at.companions){
      if(!p.id||!p.near||p.hp<=0||p.asleep||p.paralyzed||p.charmed)continue;
      // The party panel has object handles. Recordings use NPC numbers.
      const actor=at.objects.find(o=>o.actor&&o.party&&o.id===p.id);
      if(!actor||![1,2,3,4,5,7,8,9,10].includes(actor.npc))continue;
      heardOn=at.revision;
      return {npc:actor.npc,shape:actor.shape,speaker:p.name,file:'deceit/'+actor.npc+'.mp3',captionMs:4600,
        line:'I think if we walk along those pressure plates, we should be safe.'};
    }
  };
}

// Once inside the narrow approach, the regional landmark is behind us.
export function deceitApproach(step,at){
  if(at.map===0&&at.z===0&&!at.ship&&!at.dungeon&&at.y>=1104&&at.y<=1118&&Math.abs(at.x-2711)<=6){
    step.point={...deceit,y:1104};
    step.approach={...step.point,z:0,range:0,turn:0};
    step.localHint='Walk north through the cave mouth into Dungeon Deceit.';
  }
}

// These are directions at junctions, not tiles to add to the notebook.
// The walker only advances over surveyed floor and checks each live step.
const entry=[[2711,1103],[2711,1079],[2743,1079],[2743,1064],[2727,1064],[2727,1031],
  [2721,1028],[2647,1028],[2631,1031]];
const camp=[[2631,1031],[2631,1079],[2616,1079],[2616,1097]];
const north=[[2631,1031],[2631,999],[2616,999],[2616,967],[2631,967],[2631,951],[2663,951],[2663,935]];
const meadow=[[2663,935],[2695,935],[2695,943]];
const lever=[[2663,935],[2663,919],[2705,919]];
// Stay on the east edge of the caltrops, then take the walk-through
// wall instead of the locked storeroom. The passage doubles back above it.
const loop=[[2705,919],[2715,919],[2715,935],[2727,935],[2727,983],[2761,983],
  [2761,951],[2744,951],[2744,919],[2727,919]];
// The east wall is outside the confusion trap. Turn in before the hinge.
const chamber=[[2727,919],[2731,898],[2727,890],[2743,890]];
const reverse=path=>path.slice().reverse();
// Look for the outgoing corridor first at each junction. The player can
// resume on any branch, including on the far side of a fight or a door.
const routes={
  generator:[chamber,loop,lever,reverse(meadow),north,reverse(camp),entry],
  switch:[lever,reverse(loop),reverse(meadow),north,reverse(camp),entry],
  meadow:[meadow,reverse(lever),reverse(loop),reverse(chamber),north,reverse(camp),entry],
  camp:[camp,entry,reverse(north),reverse(meadow),reverse(lever),reverse(loop),reverse(chamber)],
  exit:[reverse(entry),reverse(camp),reverse(north),reverse(meadow),reverse(lever),reverse(loop),reverse(chamber)]
};
// Blind branches can be the first things visible after loading an older
// adventure. Lead back to their junctions, even with a blank notebook.
const spurs=[
  [[2616,1114],[2616,1097]],
  [[2647,967],[2647,983],[2631,983],[2631,999]],
  [[2663,903],[2663,919]],
  [[2792,983],[2761,983]],
  [[2711,1015],[2743,1015],[2743,999],[2727,999],[2727,983]],
  [[2791,1031],[2775,1031],[2775,1047],[2759,1047],[2759,1064],[2743,1064]],
  [[2775,999],[2759,999],[2759,983]],
  [[2809,999],[2791,999],[2791,1015],[2759,1015],[2759,1031],[2743,1031],[2743,1064]],
  [[2744,968],[2727,968]]
];

function nextBend(x,y,route){
  for(const path of route)for(let i=path.length-1;i>0;i--){
    const [a,b]=path[i-1],[u,v]=path[i];
    // Two stretches hug a wall to avoid traps. Allow a restart on
    // the opposite edge of their full eight-tile widths as well.
    const west=a===2761&&u===2761?2756:Math.min(a,u)-4;
    const south=b===1028&&v===1028?1035:Math.max(b,v)+4;
    if(x<west||x>Math.max(a,u)+4||y<Math.min(b,v)-4||y>south)continue;
    return {x:u,y:v,range:1};
  }
}

const pause=(localHint,face,focus)=>({localHint,caveTurn:{pause:localHint,face,focus}});
const near=(x,y,u,v,r)=>Math.max(Math.abs(x-u),Math.abs(y-v))<=r;

export function deceitPassage(at,goal){
  const {x,y,objects=[],caveMap}=at;
  if(!inDeceit(at)||at.z!==0||at.ship||at.caveMarker||at.wizardEye||at.vision)return;
  if(goal==='exit'&&y===1103&&x>=2710&&x<=2713)return pause('Walk south out of Dungeon Deceit.',Math.PI);
  if(goal==='meadow'&&y===943&&x>=2694&&x<=2697)return pause('Walk south into the meadow.',Math.PI);
  if(goal==='camp'&&near(x,y,2616,1097,4))return pause('Speak to the sisters in their camp.',Math.PI);
  if(goal==='prism'){
    // The party lands two tiles south of the loose prize. A prism
    // dropped elsewhere takes priority once its tile is connected.
    const gem=objects.find(o=>o.shape===981&&o.frame===2&&!o.actor);
    if(gem&&near(x,y,gem.x,gem.y,3))
      return pause('Take the tetrahedral prism from the ground with R.',undefined,
        {id:gem.id,x:gem.x,y:gem.y,height:gem.z*.5+.2});
    if(gem&&caveMap?.connects(at,gem)&&caveTerrain(caveMap,gem.x,gem.y))
      return {localHint:'Approach the tetrahedral prism.',caveTurn:{x:gem.x,y:gem.y,range:2,rejoin:true}};
    if(near(x,y,2743,887,4))return pause('Look for the tetrahedral prism on the ground.',0);
  }
  if(goal==='generator'||goal==='prism'){
    // The last two steps are the native ring check. Stop before the
    // generator's defences, even if the party has visited it before.
    if(goal==='generator'&&(x===2743&&y===890||y>=880&&near(x,y,2743,879,10)))
      return pause(at.etherealRing?'Walk up to the Tetrahedron with the ring on. Your companions will wait outside.':
        'Equip the enchanted Ethereal Ring on the Avatar before approaching the Tetrahedron.',Math.atan2(2743-x,y-879));
    // The switch behind the first illusion opens the metal wall at
    // the far end of the loop. Check the live switch on either approach.
    const handle=objects.find(o=>o.shape===788&&o.x===2707&&o.y===921&&o.z===1);
    if((handle?handle.frame===3:caveMap?.deceitClosed)&&!(x>=2722&&y<=915)){
      goal='switch';
      if(near(x,y,2705,919,1))return pause('Use the switch behind the illusion with E, then press P.',
        Math.PI/2,handle&&{id:handle.id,x:2706.53,y:921,height:.9});
    }
  }
  const route=routes[goal==='prism'?'generator':goal];
  let turn=nextBend(x,y,route);
  // Keep a wide berth around the generator when approaching from the
  // sides of its chamber. Rejoin from the south, outside its range.
  if(x>=2722&&x<=2765&&y>=850&&y<=893){
    if(y<890){
      const east=x>=2744;
      const side=x<=2732||x>=2754;
      turn={x:east?2758:2729,y:side||y>=880?890:858,range:0};
    }else if(x>2747)turn={x:2743,y:890,range:0};
    else if(x===2722)turn={x:2727,y:890,range:1};
  }
  // The hoard has only one opening through the west wall.
  if(!turn&&x>=2674&&x<=2717&&y>=882&&y<=909)
    turn={x:y<901?2678:2663,y:903,range:1};
  if(!turn&&x>=2668&&x<=2673&&y>=900&&y<=909)turn={x:2663,y:903,range:1};
  turn??=nextBend(x,y,spurs);
  if(turn?.x===2743&&turn.y===1064&&y<1059&&objects.some(o=>o.shape===876&&o.z===0&&o.y===1059))
    return pause('The metal wall is shut. Its switch is in the passage beyond the east doors.',Math.PI);
  if(!turn&&caveMap){
    // A side chamber may be closer to the next passage through a wall.
    // Rejoin only if a stretch of the route is actually connected.
    turn=caveMap.connected(at,(u,v)=>{
      const tile=caveTerrain(caveMap,u,v);
      if((tile==='trail'||tile==='floor')&&(nextBend(u,v,route)||nextBend(u,v,spurs)))
        return {x:u,y:v,range:0,rejoin:true};
    });
  }
  if(!turn)return pause('No connected passage here. Check the cave map with J.');
  if(turn.y===943||turn.y===1103||turn.x===2743&&turn.y===890)turn.range=0;
  const dx=turn.x-x,dy=turn.y-y;
  const direction=Math.abs(dx)>Math.abs(dy)?(dx>0?'east':'west'):(dy>0?'south':'north');
  let localHint='Follow the passage '+direction+'.';
  if(y>=1028&&y<=1035&&turn.y===1028)localHint='Keep to the north wall of the arrow gallery.';
  else if(turn.x===2715&&turn.y===919||x>=2708&&x<=2715&&y<932)
    localHint='Keep to the east of the caltrops.';
  else if(goal==='switch'&&turn.x===2705)localHint='Look for the switch behind the illusion.';
  return {localHint,caveTurn:turn};
}
