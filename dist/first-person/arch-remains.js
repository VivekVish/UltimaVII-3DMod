// Black Gate bodies.txt, indexed by the *pair* of body shape and frame.
// Actor::die preserves bit 5 when reflecting a body. The same frame on
// another sheet can denote a person, including a named story character.
// Keep this table worker-safe. Each entry gives live shape and shadow size.
const small={
  // bodies.txt assigns 414/4 to stone golems. 0894's sacrifice
  // sequence also creates the separate 414/5 form for Bollux.
  414:{4:[1015,2.63],5:[1015,2.63]},
  778:{1:[476,2.87],2:[375,2.91],3:[381,3.89],7:[504,3.72],9:[727,2.87],11:[500,2.74],12:[502,2.13]},
  762:{
    5:[532,2.44],7:[517,.42],10:[521,.43],11:[523,.65],14:[970,2],18:[530,.94],
    19:[865,1.92],20:[753,2.44],21:[537,2.09],26:[706,1.39]
  },
  892:{
    15:[494,.42],16:[716,.48],17:[811,.8],18:[495,1.02],
    20:[498,.91],24:[496,1.73],27:[510,1.36]
  }
}
export const animalRemains=o=>small[o.shape]?.[o.frame&31]
export const dragonRemains=o=>!!o.body&&animalRemains(o)?.[0]===504
export const dragonYaw=o=>o.frame&32?1.15:.42

// Local contact patches follow the curled tail, hind legs, rib cage,
// outstretched forelegs and head. The native 5×7 rectangle also covers
// several empty floor tiles where the player could drop another item.
const patches=[
  [-.1,-1.77,.87,1.08,.27],[.83,-1.18,1.03,.98,.28],
  [-.15,-.58,1.56,1.55,.51],[-.16,.46,1.37,1.24,.51],
  [-.93,1.24,.83,.93,.32],[.83,1.33,1.03,1.32,.51],[-.33,1.67,1.03,1.28,.51]
]
export function dragonPatches(o){
  const yaw=dragonYaw(o),c=Math.cos(yaw),s=Math.sin(yaw)
  return patches.map(([x,z,w,d,h])=>({x:x*c+z*s,z:z*c-x*s,w:w*c+d*s,d:d*c+w*s,h}))
}

// The Spektran pedestal is 2x2. Neither the standing harpie nor her
// larger body sheet shares the cap's south-east corner on this tile.
export const harpiePlinth=o=>o.shape===762&&(o.frame&31)===20&&
  o.x===1834&&o.y===2543&&o.z===2

// At the shrine a flying harpie can leave a body at flight height, or
// stacked on the child. Fit the folded wings on the clear part of the
// original footprint. Keep the native lift, search ID and contents intact.
export function shrineHarpieRest(o,objects){
  if(!o.body||o.shape!==762||(o.frame&31)!==5||o.aboard||o.z<1||o.z>3||
    Math.abs(o.x-840)>16||Math.abs(o.y-2552)>16)return
  const pedestal=objects.find(p=>p.shape===718&&p.x===840&&p.y===2552&&p.z===0)
  if(!pedestal)return
  const turned=o.frame&32,w=turned?1.94:2.96,d=turned?2.96:1.94
  const stacked=o.x===pedestal.x&&o.y===pedestal.y&&o.z>=pedestal.h
  if(!stacked&&o.z!==1)return
  const x=o.x-(o.w-1)*.5-(stacked&&turned?1:0)
  const y=o.y-(o.d-1)*.5-(stacked&&!turned?1:0)
  // A carpet, another body or other solid support can genuinely carry it.
  if(objects.some(p=>p.solid&&!p.actor&&p.z===0&&p.h>0&&
    x+w/2>p.x-p.w+.5&&x-w/2<p.x+.5&&y+d/2>p.y-p.d+.5&&y-d/2<p.y+.5))return
  return {x,y,w,d}
}

// Bleeding creates a separate mark at the actor's original tile. A 3x4
// corpse can be aligned to any of that tile's four corners (Actor::die).
// Only shrink real blood marks at those corners on the same floor.
export function animalMarks(objects){
  const marks=new Map()
  for(const o of objects){
    if(!o.body)continue
    const size=animalRemains(o)?.[1]
    if(!size||size>1.4)continue
    for(const x of [o.x,o.x-o.w+1])for(const y of [o.y,o.y-o.d+1])
      marks.set((o.z*4096+y)*4096+x,o)
  }
  return marks
}
export function animalStain(b,o,marks) {
  if((o.frame&31)>3)return false
  const body=marks.get((o.z*4096+o.y)*4096+o.x)
  if(!body)return false
  const size=animalRemains(body)[1]*.47
  const side=body.frame&32?-1:1
  b.origin(body.x-(body.w-1)*.5,body.z*.5,body.y-(body.d-1)*.5)
  b.puddle('polished',0x54130e,side*size*.09,.012,size*.12,size,size*.71,1,0,-Math.PI/2,side*.8)
  b.puddle('polished',0x65160d,-side*size*.39,.013,size*.36,size*.18,size*.12,1,0,-Math.PI/2)
  return true
}
