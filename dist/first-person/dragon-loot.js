// In this hoard the map uses entire half-metre lifts to layer a jewel
// over a few loose coins. Resolve the visible positions and the reticle
// from one survey of the actual pieces. Nothing here creates loot.
const locations=new Map()
function position(shape,x,y,z,dx,dy,width,depth,height,yaw=0,lay=null){
  locations.set([shape,x,y,z].join('/'),{x:x+dx,z:y+dy,width,depth,height,yaw,lay})
}

// Both blades have large sprite footprints. Keep the guard clear of the
// jewels and the shield and leave an exposed patch for every coin stack.
position(835,2857,2747,1,-.15,-.13,.52,.36,.33,.56)
position(604,2854,2749,2,-1.04,-1.21,1.77,.96,.17,-1.93)
position(663,2854,2750,1,-.46,-.57,.8,.77,.34,.6)
position(547,2853,2752,1,-.49,-.49,1.34,.45,.17,2.19)
position(955,2851,2750,1,.32,.13,.26,.49,.12,.19)
position(760,2853,2751,0,-.27,-.13,.29,.27,.17)
position(640,2855,2751,0,-.25,.21,.31,.31,.12)
position(640,2854,2752,0,-.24,.17,.31,.31,.12)
position(760,2855,2752,1,.26,-.13,.31,.31,.18)
position(760,2857,2752,1,.08,-.29,.31,.31,.18)
// Fronts face up. The backs of the pauldrons and the calf plates
// support the empty suits, with the soles pointing along the floor.
position(666,2857,2753,1,-.39,-.44,1.29,1.18,.54,-.23,[.238,.48])
position(686,2854,2755,1,-.46,-.49,.71,.97,.34,.26,[.15,.43])
position(955,2852,2754,1,.024,-.39,.32,.47,.11,.42)
position(955,2855,2754,1,.39,-.04,.26,.49,.04,.14)
position(760,2853,2755,1,-.32,.16,.31,.31,.18)
position(340,2855,2756,1,.19,-.41,.29,.34,.5)
position(646,2853,2757,1,-.47,-.46,.76,.41,.18,-.05)
position(760,2853,2757,2,.32,-.17,.3,.3,.18)
position(955,2854,2757,1,-.24,.14,.25,.49,.11,.05)
position(760,2855,2757,1,.25,-.29,.29,.29,.17)
position(843,2855,2757,1,.19,.26,.54,.51,.21,-.35)
position(340,2853,2758,1,-.32,.16,.29,.34,.5)
position(587,2854,2758,1,-.42,-.19,.53,.54,.49,.31)
position(591,2856,2758,2,-.34,-.21,.87,.52,.16,2.1)

// The two gems framing the blade rest on the floor. A full half-metre
// hit box here masks the sword when approaching from the north.
position(760,2853,2747,0,0,0,.32,.32,.18)
position(760,2852,2748,0,0,0,.32,.32,.18)

export function dragonLoot(o){
  if(o.x<2850||o.x>2857||o.y<2745||o.y>2758||!o.movable||o.actor||o.aboard)return
  return locations.get([o.shape,o.x,o.y,o.z].join('/'))
}

// Native walk heights are multiples of 50 cm, even for a single coin.
// Record the small piles actually present when the scene is rebuilt.
// Leave a dropped crate, the walls and the native collision grid alone.
const looseHeight=new Map([[296,.04],[297,.04],[298,.04],[640,.04],[644,.035],
  [645,.12],[646,.105],[760,.075],[561,.04]])
const tileAt=(x,y)=>y*4096+x
export function hoardFooting(objects){
  let floor
  for(const o of objects){
    if(!o.movable||o.actor||o.aboard||!o.solid||o.h!==1||
      o.x<2850||o.x>2857||o.y<2745||o.y>2758)continue
    const p=dragonLoot(o),height=looseHeight.get(o.shape)??p?.height
    if(!height||(!p&&o.z))continue
    floor??=new Map()
    for(let x=o.x-o.w+1;x<=o.x;x++)for(let y=o.y-o.d+1;y<=o.y;y++){
      const key=tileAt(x,y),cell=floor.get(key)??{lifts:0,top:0}
      cell.lifts|=1<<(o.z+1)
      // Large sprites have empty margins. Only the visible armour
      // should lift a boot as the party passes over its native tile.
      if(!p||Math.abs(p.x-x)<p.width/2+.12&&Math.abs(p.z-y)<p.depth/2+.12)
        cell.top=Math.max(cell.top,height)
      floor.set(key,cell)
    }
  }
  if(!floor)return
  return o=>{
    if(o.z<1||o.z>3||o.aboard||o.wizardEye||o.ship)return
    const cell=floor.get(tileAt(o.x,o.y))
    if(cell?.lifts&(1<<o.z))return Math.min(o.z*.5,cell.top)
  }
}

export function restLoot(b,p){
  b.origin(p.x,0,p.z,p.yaw)
  if(!p.lay)return b
  const [height,center]=p.lay
  b.shade(0,0,0,p.width*1.24,p.depth*1.31)
  b.origin(p.x+Math.sin(p.yaw)*center,height,p.z+Math.cos(p.yaw)*center,p.yaw,-Math.PI/2)
  // The inventory model's upright contact shadow would stand on edge.
  return {...b,shade(){}}
}
