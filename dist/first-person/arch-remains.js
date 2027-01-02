// Black Gate bodies.txt, indexed by the *pair* of body shape and frame.
// Actor::die preserves bit 5 when reflecting a body. The same frame on
// another sheet can denote a person, including a named story character.
// Each entry gives the live shape, contact shadow span and species for
// unnamed bodies. Keep this module usable by the geometry worker.
const creatures={
  414:{
    1:[473,2.35,'gargoyle'],2:[274,2.22,'gargoyle'],3:[883,2.22,'gargoyle'],
    // 0894's sacrifice sequence also creates the 414/5 form for Bollux.
    4:[1015,2.63],5:[1015,2.63],6:[477,1.4,'fox'],7:[382,1.15,'faerie'],
    10:[478,.45,'mouse'],11:[479,1.4,'emp'],14:[480,2.35,'gargoyle']
  },
  778:{
    1:[476,2.87,'horse'],2:[375,2.91,'unicorn'],3:[381,3.89,'hydra'],
    4:[380,2.9,'cyclops'],5:[533,2.83,'troll'],6:[501,2.9,'cyclops'],
    7:[504,3.72,'dragon'],8:[505,3.7,'drake'],9:[727,2.87,'horse'],
    10:[533,2.83,'troll'],11:[500,2.74,'cow'],12:[502,2.13,'deer']
  },
  762:{
    // 762/2 is the gazer sprite, also assigned to the Ferryman. The
    // lich and black shadow both use the skeletal robed figure at 762/8.
    1:[883,2.22,'gargoyle'],2:[511,1.75,'gazer'],4:[513,1.2,'gremlin'],
    5:[532,2.44,'harpy'],6:[514,1.98,'headless'],7:[517,.42,'insect'],
    8:[354,2.13,'lich'],9:[661,1.42,'mongbat'],10:[521,.43,'mouse'],
    11:[523,.65,'rat'],12:[524,2.4,'reaper'],13:[525,3.4,'sea serpent'],
    14:[970,2,'sheep'],16:[528,2.11,'skeleton'],17:[529,1.87,'slime'],
    18:[530,.94,'snake'],19:[865,1.92,'spider'],20:[753,2.44,'stone harpy'],
    21:[537,2.09,'wolf'],26:[706,1.39,'scorpion']
  },
  892:{
    4:[475,2.22,'gargoyle'],12:[491,1.37,'acid slug'],13:[492,2.72,'alligator'],
    15:[494,.42,'bee'],16:[716,.48,'bird'],17:[811,.8,'rabbit'],18:[495,1.02,'cat'],
    20:[498,.91,'chicken'],21:[499,1.61,'corpser'],
    // Preplaced deer and fish use different art from newly killed ones.
    23:[502,2.13,'deer'],24:[496,1.73,'dog'],25:[784,1.4,'emp'],
    26:[509,.69,'fish'],27:[510,1.36,'fox'],29:[226,2.35,'gargoyle']
  }
}
export const animalRemains=o=>creatures[o.shape]?.[o.frame&31]
// The original human body sheets also cover unnumbered actors and bodies
// placed by scripts. Shared frames can tell us the cut of the clothing,
// but only the saved NPC can distinguish two people wearing it.
const humans={
  400:[,721,989,445,446,318,448,449,450,319,452,455,454,451,456,457,
    458,459,460,461,462,463,464,720,467,468,469,265,304,864,471,472],
  414:{13:466,16:482,17:485,18:465,19:487,20:488,21:489,22:490,23:617,27:229,28:228},
  762:{22:154,23:247,25:401},
  892:{1:882,2:881,5:884,7:806,8:946,10:394,11:447,19:506}
}
export const humanRemains=o=>humans[o.shape]?.[o.frame&31]
// Choose once from persistent information. Numbered people keep their pose
// when moved. For anonymous remains use the saved tile and unreflected art,
// as the live actor and container handles are reassigned on every restore.
export function fallVariant(o){
  const npc=o.liveNpc??o.npc
  // Mix neighbouring identity bits so numbered groups don't all land
  // on their backs. Keep this independent of transient actor handles.
  if(npc>0)return (npc^(npc>>1))%6
  const x=o.x??o.fallenActor??o.id??0,y=o.y??0
  const shape=o.liveShape??humanRemains(o)??animalRemains(o)?.[0]??o.shape??0
  return Math.abs(Math.floor(x)+3*Math.floor(y)+shape)%6
}
// These creatures can take a final pose on their own animation rig.
export const articulatedRemains=shape=>[226,274,354,380,382,473,475,479,480,501,513,514,519,528,532,533,753,784,805,861,883,952,1015].includes(shape)
// The engine can leave the new body on an empty frame during the fall.
export const blankBody=o=>o.body&&(o.shape===400||creatures[o.shape])&&
  ((o.frame&31)===0||o.shape===762&&(o.frame&31)===3)
export const creatureYaw=o=>-.56+(o.frame&32?Math.PI/2:0)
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

// Bleeding creates a separate mark at the actor's original tile. Use it
// when known and retain the corner lookup for old and preplaced bodies.
export function animalMarks(objects){
  const marks=new Map()
  for(const o of objects){
    if(!o.body)continue
    const size=animalRemains(o)?.[1]
    if(!size||size>1.4)continue
    if(o.fallPose){
      marks.set((o.z*4096+o.fallPose.ty)*4096+o.fallPose.tx,o)
      continue
    }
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
  b.origin(body.fallPose?.x??body.x-(body.w-1)*.5,body.z*.5,body.fallPose?.y??body.y-(body.d-1)*.5)
  b.puddle('polished',0x54130e,side*size*.09,.012,size*.12,size,size*.71,1,0,-Math.PI/2,side*.8)
  b.puddle('polished',0x65160d,-side*size*.39,.013,size*.36,size*.18,size*.12,1,0,-Math.PI/2)
  return true
}
