import {gateDirections} from './gate-route.js';

// The southern fork rejoins the chapel via the Juggernaut's platform.
// Only offer it once the party is already beyond the secret panel.
export const inSouth=({x,y,dungeon})=>dungeon&&(
  x>=2785&&x<=2798&&y>=2786&&y<=2835||
  x>=2752&&x<=2797&&y>=2836&&y<=2875||
  x>=2804&&x<=2827&&y>=2868&&y<=2875||
  x>=2784&&x<=2844&&y>=2876&&y<=2910);

// Reserve the well, the two ends of each sliding wall, and the hinges
// of the leaves that swing into the passage when the locks open.
const blocked=(x,y)=>x>=2773&&x<=2776&&y>=2854&&y<=2856||
  x===2777&&(y>=2836&&y<=2843||y>=2868&&y<=2875)&&!(y>=2838&&y<=2841||y>=2870&&y<=2873)||
  x>=2766&&x<=2769&&y===2857||(x===2836||x===2843)&&y>=2892&&y<=2895||
  x>=2811&&x<=2814&&y===2905;
const path=(x,y)=>({bounds:[2752,2783,2844,2910],goals:[[x,y]],blocked});
const back=path(2791,2783),junction=path(2791,2840),west=path(2789,2856);
const well=path(2776,2858),south=path(2775,2851);
const paired=[path(2838,2893),path(2841,2893)];
const guard=path(2823,2903),lock=path(2816,2903),platform=path(2809,2904);

export function southPassage(step,at){
  const {x,y,objects=[],actors=objects}=at;
  const find=(shape,u,v)=>objects.find(o=>o.shape===shape&&o.x===u&&o.y===v);
  const {near,stop,walk,guide,wait}=gateDirections(step,at);
  function approach(route,name,hint,object,height,dx=0,dy=0){
    const [[u,v]]=route.goals;
    if(x===u&&y===v){
      if(!object)return stop(hint);
      const a=object.x+dx,b=object.y+dy;
      return stop(hint,Math.atan2(a-x,y-b),{id:object.id,x:a,y:b,height});
    }
    guide(route,name);
  }
  const gate=find(876,2793,2798);
  if(y<2798&&gate){
    if(gate.frame<4)return wait(gate.x,gate.y,Math.PI);
    if(find(845,2793,2785))return stop('The gate opens from the locked cell to the north. Return through the north panel.',0);
    return approach(back,'passage back to the locked cell');
  }
  if(y<2830)return approach(junction,'passage south to the well');
  if(y<=2875&&x<=2797){
    const shut=find(876,2791,2876)&&find(876,2795,2876);
    const outside=x>=2778&&(x>=2788||y<2844||y>=2868);
    const wall=find(303,2777,2841)||find(303,2777,2873);
    if(shut?.frame<4)return wait(shut.x,shut.y,0);
    if((shut||!step.wellKey)&&outside&&wall){
      if(wall.frame<4)return wait(wall.x,wall.y,-Math.PI/2);
      return approach(west,'west wall switch','Press E to open the passages to the well.',
        find(788,2787,2856),.75,.65);
    }
    if(!step.wellKey)return approach(well,'key on the well','Press R to take the key from the rim of the well.',
      find(641,2776,2856),1.18);
    if(shut)return approach(south,'switch north of the well','Press E to open the gates to the south.',
      find(788,2775,2849),.75,0,.65);
  }
  if(y<2896){
    const a=find(432,2839,2895),b=find(270,2843,2895);
    if(a&&b)return approach(paired[1],'double doors','Press E to use the well key on the door.',b,1.35,-1.5);
    // From the far side of the bend the leaves may still be out of
    // sight. Stay on the north side until a clear lane is visible.
    if(x<2820||y<2880)return approach(paired[1],'double doors');
    if(x>=2836&&x<=2843&&y>=2892)return walk({x:a?2841:2838,y:2898,range:0},'Juggernaut’s hall');
    return approach(paired[a?1:0],'open doorway');
  }
  const door=find(376,2814,2905);
  if(x>2814&&door){
    if(!step.juggernautKey&&(door.locked||(door.frame&3)===2)){
      // NPC 259 keeps his number as liveNpc on the searchable body.
      const body=objects.find(o=>o.body&&o.liveNpc===259);
      if(body){
        const u=body.x-(body.w-1)/2,v=body.y-(body.d-1)/2;
        if(!near(body.x,body.y,3))return walk({x:body.x,y:body.y,range:2},'Juggernaut’s body');
        return stop('Press E to search the Juggernaut’s body. Take his key.',Math.atan2(u-x,y-v),
          {id:body.id,x:u,y:v,height:body.z*.5+.26});
      }
      const enemy=actors.find(o=>o.actor&&o.npc===259);
      const hint='Defeat the Juggernaut and search his body for the key.';
      if(enemy&&near(enemy.x,enemy.y,6))return stop(hint,Math.atan2(enemy.x-x,y-enemy.y));
      return approach(guard,'Juggernaut’s hall',hint);
    }
    return approach(lock,'west door','Press E to open the west door with the Juggernaut’s key.',door,1.35,0,-1.5);
  }
  if(near(2807,2904,2))return stop('Walk onto the platform to teleport to the chapel.',Math.atan2(2807-x,y-2904));
  return approach(platform,'teleporter to the chapel');
}
