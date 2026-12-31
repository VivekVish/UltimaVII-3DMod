// The Tetrahedron checks for an awake creature within 40 tiles. A wounded
// guard can still block the prism. Keep the journal and prompt in sync.
export function prismGuarded(core,actors){
  return actors.some(o=>o.actor&&o.shape===230&&!o.asleep&&
    Math.max(Math.abs(o.x-core.x),Math.abs(o.y-core.y))<=40);
}

// Game_object::activate dispatches a Black Gate object to the function
// numbered after its shape. Index the installed records once. Never run a
// script to find out what a click would do.
export function readObjectUses(bytes,flag,supplies){
  const shapes=new Set();
  const word=i=>bytes[i]|bytes[i+1]<<8;
  for(let p=0;p+6<=bytes.length;){
    const id=word(p),end=p+4+word(p+2);
    if(id>=0xfffe||end>bytes.length)break;
    if(id<1024)shapes.add(id);
    p=end;
  }

  // Rings only respond to equipment changes. The dragon, Hook and the
  // firepit return immediately on a click. Sliding barriers just flash
  // the blocked cursor.
  for(const id of [296,298,504,506,739,303,876,935,936])shapes.delete(id);

  return function canUse(o,state,{carried=false,nested=false}={}){
    if(o.usable===false)return false;
    // Exult opens a spellbook or tries a container lock itself.
    if(o.shape===761||o.container&&o.locked)return true;
    if(!shapes.has(o.shape))return false;
    // get_item_frame ignores the rotation bit. Shared shapes include
    // both working tools and decorations with no double-click branch.
    const frame=o.frame&31;
    switch(o.shape){
      case 583:return !carried&&frame===0; // unroll a bedroll on the ground
      case 658:return frame===1||frame===2; // wet or rolled dough
      case 668:return frame>=8&&frame<=15; // sword blank
      case 675:return [0,10,11,17,18,19,20].includes(frame);
      case 704:return !carried||nested; // powder keg held directly by an actor is inert
      case 747:return frame===0||frame===1; // empower the finished cage, then capture the Liche
      case 754:return frame===5&&!!flag(0x1af); // pour the formula after capture
      case 760: // Ordinary gems and the castle crystal always respond.
        if(frame<=11||frame===14)return true;
        return !!(flag(0x32f)&&!flag(0x330)||(frame===12||frame===13)&&flag(0x333));
      case 810:return frame!==6; // broken bucket
      case 822:return frame<=2;
      case 828:case 845:return o.quality===0;
      case 839:return frame===1&&!!flag(4); // restored hourglass
      case 842:return frame===4; // garlic
      case 848:return frame===3; // enchanted mirror
      case 854:return frame>=14&&frame<=16&&!flag(0x317);
      case 863:return [0,8,9,13,14].includes(frame); // flour sacks and rolling pins
      case 873:return !carried; // chair
      case 944:return frame!==0;
      case 968: // Each generator releases its prism once. Loose prisms use shape 981.
        if(frame===0)return !flag(4);
        if(frame===1)return !flag(5);
        return frame===2&&!flag(3)&&!prismGuarded(o,state.objects);

      // These scripts silently return without their tool or speaker.
      case 470:case 740:return supplies().some(i=>i.shape===810&&(i.frame&31)===0);
      case 719:case 741:return supplies().some(i=>i.shape===810&&(i.frame&31)<=1);
      // An unequipped hammer just flashes the blocked cursor. The pick
      // (624) gives a spoken hint when stowed and asks for a target when held.
      case 623:return state.outfit[3]===623;
      case 991:return state.outfit[3]===623&&state.objects.some(i=>i.shape===668&&
        i.x===o.x&&i.y===o.y&&i.z===o.z+1&&(i.frame&31)>=10&&(i.frame&31)<=12);
      case 503:case 723:case 728:case 742:{
        const npc=o.shape===503?44:o.shape===723?1:2;
        return state.objects.some(i=>i.actor&&i.npc===npc&&i.hp>0&&!i.asleep&&!i.incapacitated);
      }
      case 763:return state.hour>=15||state.hour<=3;
      case 770:return state.weather!==3;
      default:return true;
    }
  };
}
