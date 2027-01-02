import {alagnerNotebook,wispWhistle} from './relics.js';

// 0474 and 0465 both ask for quality 3 in any frame. Signing changes
// flag 012b, not the identity or frame of the paper.
export const silverleafContract=item=>item?.shape===797&&item.quality===3;
const items={
  286:{name:'Honor flag',noun:'honor flag',match:item=>item.shape===286},
  636:{name:'Serpentine dagger',noun:'serpentine dagger',match:item=>item.shape===636},
  blueBet:{name:'Blue betting marker',noun:'blue betting markers',match:item=>item.shape===921&&(item.frame&31)===0},
  redBet:{name:'Red betting marker',noun:'red betting markers',match:item=>item.shape===921&&(item.frame&31)===1},
  797:{name:'Silverleaf contract',match:silverleafContract},
  ankh:{name:'Deed to the Golden Ankh',match:item=>item.shape===797&&item.quality===44},
  plans:{name:'Owen’s ship plans',noun:'ship plans',match:item=>item.shape===797&&item.quality===11},
  folded:{name:'Folded note',noun:'folded note',match:item=>item.shape===797&&item.quality===10},
  815:{name:'Red-flecked stone chips',noun:'red-flecked stone chips',match:item=>item.shape===815&&(item.frame&31)===4},
  730:{name:'Riky',noun:'swaddled child',match:item=>item.shape===730&&(item.frame&31)===2},
  955:{name:'Lap-Lem’s amulet',noun:'red stone amulet',match:item=>item.shape===955&&(item.frame&31)===3},
  locket:{name:'Gold locket',noun:'gold locket',match:item=>item.shape===955&&(item.frame&31)===2},
  749:{name:'Rankin’s vial',noun:'vial of liqueur',match:item=>item.shape===749&&(item.frame&31)===30},
  693:{name:'Wisp whistle',match:wispWhistle},
  839:{name:'Enchanted hourglass',match:item=>item.shape===839&&item.frame===1},
  642:{name:'Alagner’s notebook',match:alagnerNotebook},
  772:{name:'Honey',match:item=>item.shape===772}
};

// Resolve the holder when opening the journal or targeting a quiet Wisp.
// The Avatar can hand papers to a companion or nest them inside bags.
export function findQuestItem(shape,snapshot){
  const {match}=items[shape],avatar=snapshot(0);
  const find=contents=>{
    for(const item of contents??[]){
      if(match(item))return item;
      if(item.contents){
        const found=find(item.contents);
        if(found)return found;
      }
    }
  };
  for(const member of [{id:0},...(avatar?.party??[]).filter(p=>p.id)]){
    const pack=member.id?snapshot(member.id):avatar;
    const item=find(pack?.items);
    if(item)return {item,owner:member.id,name:pack.name||member.name||'Avatar'};
  }
  const item=find(avatar?.shared);
  if(item)return {item,owner:0,name:'Quest items'};
}

export function lostForestItem(shape,spot){
  const {name,noun=name}=items[shape];
  return {text:'Recover the '+noun+'.',done:false,recover:shape,spot};
}

export function recoverForestItem(step,at){
  const {spot}=step,{match,name,noun=name}=items[step.recover];
  const surface=!at.dungeon&&!at.map;
  const loose=at.objects?.find(o=>!o.actor&&o.movable&&!o.hidden&&!o.invisible&&match(o)&&
    Math.abs(o.z-at.z)<=3&&Math.hypot(o.x-at.x,o.y-at.y)<=6);
  if(loose){
    if(surface)step.point={name,x:loose.x,y:loose.y};
    step.localHint=surface?'Press P to face the '+noun+', then R to take it.':
      'Aim at the '+noun+' and press R to take it.';
  }else if(spot){
    const near=at.map===spot.map&&!!at.dungeon===!!spot.dungeon&&Math.hypot(at.x-spot.x,at.y-spot.y)<=6;
    if(!spot.map&&!spot.dungeon)step.point={name,x:spot.x,y:spot.y};
    step.localHint=near?spot.stored?'Search the container where you left the '+noun+'.':
      'Search nearby for the '+noun+'. Check the floor and other levels.':
      spot.dungeon?'You left the '+noun+' underground. Check the cave map in J.':
      'Return to the last place you left the '+noun+'.';
  }else{
    step.localHint=step.text+' Check where you last put it down.';
  }
}

export function forestFocus(dest,objects){
  if(!dest)return;
  if(dest.name==='Sarpling’s chest'){
    const box=objects.find(o=>o.x===dest.x&&o.y===dest.y&&o.shape===800&&!o.hidden&&!o.invisible);
    if(box)return {x:box.x-(box.w-1)*.5,y:box.y-(box.d-1)*.5,height:box.z*.5+.4};
  }
  if(dest.name==='Riky’s cradle'){
    const crib=objects.find(o=>o.x===dest.x&&o.y===dest.y&&o.shape===992&&!o.hidden&&!o.invisible);
    if(crib)return {x:crib.x,y:crib.y-1,height:(crib.z+crib.h)*.5};
  }
  const item=Object.values(items).find(entry=>entry.name===dest.name);
  const loose=item&&objects.find(o=>o.x===dest.x&&o.y===dest.y&&o.movable&&!o.hidden&&!o.invisible&&item.match(o));
  if(loose)return {x:loose.x-(loose.w-1)*.5,y:loose.y-(loose.d-1)*.5,height:loose.z*.5+.09};
}
