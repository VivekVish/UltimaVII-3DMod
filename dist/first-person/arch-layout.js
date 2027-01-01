// Exult objects are anchored to their south-east corner tile. Keep the
// original footprints, openings, floor levels and live door transforms.
import { construction } from './arch-geometry.js'
import {ritualStandIn} from './infinity.js'
import { furnish, coreSconce } from './arch-props.js'
import {bakingHearth} from './arch-bakery.js'
import {turnedDown} from './arch-bed.js'
import {treatmentRoom} from './arch-clinic.js'
import {animalRemains,humanRemains,animalMarks,animalStain,harpiePlinth,shrineHarpieRest,dragonRemains,dragonPatches,creatureYaw,blankBody} from './arch-remains.js'
import {destardRemains} from './relics.js'
import { stablePlacement, stableMark } from './stable-layout.js'
import { hangingSign, gatehouse, gable, ivy, stall, meetingHall } from './arch-details.js'
import { roofs, roofPlans, townRoof, fallenRoof, chimneySection } from './arch-roofs.js'
import { facade, windowCasement, shopSign, shutters, rampart, crossbeam, post } from './arch-frontage.js'
import { townProp, showcasePlacements } from './arch-town.js'
import {curtain} from './curtain.js'
import { ladderTiles, ladder, nest } from './arch-nest.js'
import {empHouses} from './arch-emp.js'
import {street} from './arch-street.js'
import {isStair,isDeck,stairLip,stairwellRecess} from './stairs.js'
import {isShipPart,shipPart} from './arch-ships.js'
import {mistyFerry} from './voyage.js'
import {buildCarpets} from './arch-carpet.js'
import {glassPartition,ironShutter} from './arch-gates.js'
import {textileMachine} from './arch-textiles.js'
import {gateHangings} from './arch-tapestries.js'
import {studyInterior} from './arch-study.js'
import {terfinProp,royalRoof} from './arch-terfin.js'
import {retreatProp} from './arch-retreat.js'
import {retreatRoofTile,retreatHall} from './arch-retreat-hall.js'
import {orreryProp} from './arch-orrery.js'
import {lycaeumLibrary} from './arch-lycaeum-library.js'
import {observatoryColumn,observatoryPortal,observatoryRoof} from './arch-observatory.js'
import {lycaeumProp} from './arch-lycaeum.js'
import {spektranProp,courtInterior} from './arch-spektran.js'
import {deceitHall,generatorWall,falseWall,floorScatter} from './arch-deceit.js'
import {spinePass} from './arch-spine.js'
import {retreatPass} from './arch-retreat-cave.js'
import {ambrosiaPass,ambrosiaGarden} from './arch-ambrosia-ruins.js'
import {ambrosiaGate,carvedPanel} from './arch-ambrosia-gates.js'
import {readingRoom} from './arch-reading-room.js'
import {impactBasin} from './arch-ambrosia-crater.js'
import {arrowGallery} from './arch-volley.js'
import {minocSmithy} from './arch-minoc-smithy.js'
import {denHouse} from './arch-den-house.js'
import {denFellowship} from './arch-den-fellowship.js'
import {codexProp} from './arch-codex.js'
import {guardianHallProp} from './arch-guardian-hall.js'
import {truthProp} from './arch-truth.js'
import {courageProp,giantBones} from './arch-courage.js'
import {mirrorProp} from './arch-mirror.js'
import {westernStudyProp} from './arch-western-study.js'
import {museumProp} from './arch-museum.js'
import {fellowshipProp} from './arch-fellowship.js'
import {prisonProp,prisonPaving} from './arch-prison.js'
import {abbeyProp,abbeyRoof} from './arch-abbey.js'
import {gardenTrellis} from './arch-abbey-vines.js'
import {lodgeDetail,lodgeDoor} from './arch-woodcutter.js'
import {sageHouse,sagePortal} from './arch-sage-house.js'
import {alagnerHome} from './arch-alagner-home.js'
import {storeRoom} from './arch-storeroom.js'
import {penumbraHall,penumbraPortal} from './arch-penumbra.js'
import {royalStore} from './arch-royal-store.js'
import {skaraHouse,skaraRoof,skaraEntrance} from './arch-skara-houses.js'
import {darkTower} from './arch-dark-tower.js'
import {fireGate} from './arch-fire-gate.js'
import {castambreProp} from './arch-castambre.js'
import {ritualProp} from './arch-castambre-items.js'
import {vaultJewelry} from './arch-offerings.js'
import {shrineProp} from './arch-shrine.js'
import {principleProp} from './arch-principles.js'
import {sphereProp} from './arch-sphere.js'
import {cubeProp} from './arch-cube.js'
import {blackGateProp} from './arch-black-gate.js'
import {abyssProp} from './arch-abyss.js'
import {chasmProp} from './arch-chasm.js'
import {tetraProp} from './arch-tetrahedron.js'
import {storedWorkshopProp,workshopVictim,workshopMark,workshopBucket,bloodPail} from './arch-workshop.js'

const half = Math.PI / 2
const oak = 0x865533, dark = 0x53372b, ash = 0x644534, iron = 0x373338
const rock = 0xb8aa94, trim = 0xc4b89e, gold = 0xdba756
const sides = [-1, 1]
const timber = new Set([345, 349, 355, 371, 497])
const windows = new Set([438, 732, 508, 512, 373, 832, 833, 841, 996, 1005, 1007, 1019])
const woodRoofs = new Set([170,171,172,173,174,175,176,891,956])
const trinsic = (x,y) => x>=960 && x<=1106 && y>=2070 && y<=2310
const walls = new Set([151,152,205,206,216,217,218,219,220,221,253,254,255,266,273,303,308,
  344,345,346,347,348,349,350,351,355,356,357,358,359,362,365,366,371,374,393,425,497,828,
  845,869,871,876,879,899,904,909,910,939,940,943,953,967,972,980,1006])

// A painting occupies the same full tile as its wall in the game data.
// Place both the frame and the pick box on the room side. Between two
// rooms, the original tile is drawn on the south or east face.
export function paintingPlacement(o,objects) {
  if (o.shape!==282 && o.shape!==821) return
  const vertical=o.d>o.w, cx=o.x-(o.w-1)/2, cz=o.y-(o.d-1)/2
  const x=Math.round(cx), y=Math.round(cz)
  const at=(m,i,j)=>i<=m.x && j<=m.y && i>m.x-m.w && j>m.y-m.d
  if (!objects.some(m=>walls.has(m.shape) && at(m,x,y) && o.z>=m.z && o.z<m.z+m.h)) return
  const covered=side=>objects.some(m=>roofs.has(m.shape) && m.z>o.z &&
    at(m,vertical?x+side:x,vertical?y:y+side))
  const offset=!covered(1) && covered(-1) ? -.558 : .558
  const width=Math.max(o.w,o.d)*.898
  return {cx:vertical?cx+offset:cx,cz:vertical?cz:cz+offset,
    w:vertical?.212:width,d:vertical?width:.212}
}

function lantern(b, x, y, z, lit = true) {
  const {box, cone, panel} = b
  box(lit ? 'flame' : 'polished',lit ? 0xffce70 : 0x908366,x,y,z,.23,.34,.23)
  cone('forged',iron,x,y+.27,z,.54,.2,.54,0,0,Math.PI/8)
  b.ball('brass',gold,x,y+.373,z,.087,.087,.087)
  for (const s of sides) {
    box('forged',iron,x,y+s*.18,z,.34,.05,.34)
    box('brass',gold,x,y+s*.156,z,.295,.016,.295)
    for (const t of sides) {
      box('forged',iron,x+s*.12,y,z+t*.12,.027,.36,.027)
      box('iron',iron,x,y,z+t*.12,.015,.288,.013,s*.81)
      box('iron',iron,x+t*.12,y,z,.013,.288,.015,0,s*.81)
    }
    if (lit) panel('aura',0xffffff,x,y,z+s*.15,1.8,1.8,1,0,0,s>0?0:Math.PI)
  }
}

function lightPost(b, lit) {
  b.shade(0,0,0,1.6,1.6)
  b.tower('plaster',trim,0,.227,0,.46,.454,.46)
  b.tower('stone',rock,0,.079,0,.61,.158,.61)
  b.tower('forged',iron,0,.46,0,.49,.091,.49)
  b.cylinder('forged',iron,0,1.36,0,.14,2.65,.14)
  if (!b.near) {
    b.box(lit?'flame':'iron',lit?0xffce70:0x908366,0,2.85,0,.245,.361,.245)
    b.cone('forged',iron,0,3.12,0,.54,.2,.54)
    return
  }
  b.cone('forged',iron,0,.69,0,.38,.45,.38)
  for (const h of [.48,.676,2.38,2.57]) {
    b.cylinder('forged',iron,0,h,0,.25,.11,.25)
    b.ring('brass',gold,0,h,0,.288,.288,.18,0,half)
  }
  b.box('forged',iron,0,2.56,0,1.13,.057,.057)
  for (const side of sides) {
    b.box('forged',iron,side*.27,2.34,0,.62,.045,.046,side*.71)
    b.ring('forged',iron,side*.198,2.432,0,.226,.22,.143)
    b.ball('brass',gold,side*.57,2.56,0,.095,.095,.095)
  }
  lantern(b,0,2.85,0,lit)
}

function wall(b, span, height, wood, pillar, boarded=false) {
  const {box,shade} = b
  const width = pillar ? 1.005 : .79
  shade(0,0,0,span+2,2.9)
  if (wood && pillar) {
    box('wood',dark,0,(height+.21)/2,0,.98,height-.21,.98)
    box('stone',rock,0,.21,0,1.05,.42,1.05)
    for (const level of [.46,height-.25]) {
      box('iron',iron,0,level,0,1.015,.087,1.015)
      if (b.near) for (const s of sides) for (const t of sides) {
        box('iron',0xa5875f,s*.3,level,t*.514,.04,.04,.026)
      }
    }
    return
  }
  if (wood) {
    // The rails run to both ends of the bay. Stop the boards where
    // each rail begins so exposed end grain has a single visible finish.
    const sill=.39+.075,plate=height-.15-.075
    box('boards',0xc9a073,0,(sill+plate)/2,0,span,plate-sill,width)
    box('boards',0xc9a073,0,height-.0375,0,span,.075,width)
    box('stone',rock,0,.315/2,0,span,.315,.95)
    for (const level of [.39,height-.15]) box('wood',dark,0,level,0,span,.15,.96)
    if (boarded) return
    if (span > 3) {
      // Broad, light-catching grille in each long plank bay.
      for (const s of sides) {
        box('wood',dark,0,1.53,s*.422,2.35,.96,.1)
        box('glass',0xf6c38a,0,1.53,s*.485,2.09,.7,.04)
        for (const i of [-1,0,1]) box('wood',ash,i*.52,1.53,s*.53,.065,.73,.09)
        for (const i of sides) box('wood',oak,0,1.53+i*.42,s*.48,2.4,.11,.27)
      }
    } else {
      for (const s of sides) box('wood',ash,0,1.38,s*.42,2.48,.16,.12,.77)
    }
    return
  }
  // Fit the courses between plinth and cap. Running the body through
  // the cap gives both finishes exactly the same depth from above.
  const base=.26,cap=height-.17
  box('stone',pillar ? 0xaba08c : rock,0,(base+cap)/2,0,span,cap-base,width)
  box('stone',0x867965,0,.13,0,span,.26,width+.12)
  box('plaster',trim,0,height-.085,0,span,.17,width+.13)
  if (pillar) {
    for (let y=.45;y<height-.2;y+=.65) box('stone',trim,0,y,0,1.045,.32,1.045)
  }
}

function glass(b, w, h) {
  // Bury the glass edges in the frame, away from its outer faces.
  b.box('glass',0xffedc7,0,h/2,0,w-.98,h-.2,.22)
  for (const s of sides) {
    b.box('stone',trim,s*(w/2-.23),(h+.035)/2,0,.46,h-.035,.84)
    b.box('wood',dark,s*(w/2-.49),h/2,0,.11,h-.2,.59)
  }
  b.box('wood',ash,0,.105,0,w-.92,.07,.62)
  b.box('wood',ash,0,h-.07,0,w-.92,.14,.62)
  for (let x = .94-w/2; x<=w/2-.9; x+=.52) b.box('wood',dark,x,h*.5,0,.075,h-.2,.31)
  b.box('wood',ash,0,h*.57,0,w-.8,.078,.33)
  b.box('stone',trim,0,.035,0,w,.07,1.07)
}

function fortress(b, w, h, d, parapet) {
  const {box} = b
  if (parapet) {
    box('masonry',rock,0,.24,0,w,.48,.81)
    box('plaster',trim,0,.55,0,w,.14,.92)
    const blocks = Math.ceil(w/2)
    for (let i=0; i<blocks; i++) {
      const x = (i+.5)*w/blocks-w/2
      box('masonry',rock,x,.89,0,.85,.66,.81)
      box('plaster',trim,x,1.26,0,.94,.1,.89)
    }
    return
  }
  b.shade(0,0,0,w+3,d+3)
  box('masonry',0xa09f9c,0,(h-.09)/2,0,w,h-.09,d)
  for (const y of [.2,h-.32]) box('stone',rock,0,y,0,w+.1,.29,d+.1)
  box('plaster',trim,0,h-.09,0,w+.22,.18,d+.22)
}


// The entrance remains part of the building. Both open and closed
// leaves meet the post at a swivel in the centre of the hinge tile.
function jamb(b,o,w,h){
  const side=o.hingeSide,x=(w*.5-.21)*side
  const finish=o.ironDoor?'forged':'wood'
  const tint=o.ironDoor?0x615c58:0x614130
  b.box(finish,tint,x,h*.5,0,.433,h,.426)
  b.box(finish,tint,0,h-.049,0,w+.003,.113,.457)
  b.block('forged',iron,x,.091,0,.468,.181,.455)
  b.block('forged',iron,x,h-.11,0,.459,.166,.488)
  b.shade(x,0,0,1.69,1.36)
  if(!b.near)return
  for(const s of sides){
    b.block(finish,tint,x,h*.5,s*.224,.322,h-.32,.042)
    b.block('forged',iron,0,h-.108,s*.229,w,.031,.023)
  }
  const offset=h>3?.356:o.ironDoor&&(o.frame&28)!==4?.38:(o.frame&28)===4&&o.ironDoor?.253:.244
  for(const t of sides){
    const y=h*(.5+t*offset)
    b.box('forged',iron,x,y,0,.458,.176,.52)
    for(const s of sides){
      b.tower('brass',0x9b7b54,x+.072*s,y,.265,.047,.024,.047,0,half)
      b.tower('brass',0x9b7b54,x+.072*s,y,-.265,.047,.024,.047,0,half)
      b.block('forged',iron,side*1.597,y+s*.237,0,.278,.075,.145)
    }
    b.cylinder('forged',iron,side*1.5,y,0,.088,.512,.088)
  }
}

function door(b, w, h) {
  b.box('boards',0xa98661,0,h/2,0,w-.2,h-.02,.19)
  for (const s of sides) {
    b.box('wood',ash,s*(w/2-.1),h/2,0,.16,h,.26)
    for (const t of sides) {
      b.box('forged',iron,0,h*(.5+t*.33),s*.134,w-.03,.125,.07)
      for (let u=.23-w/2;u<w/2;u+=.48) b.box('iron',0x958264,u,h*(.5+t*.33),s*.177,.045,.045,.03)
    }
    b.ring('brass',gold,-w*.34,h*.43,s*.19,.23,.26,.26)
    b.box('iron',iron,-w*.34,h*.47,s*.14,.15,.14,.1)
  }
  b.shade(0,0,0,w+1,1)
}

function fence(b, w, h) {
  if (w <= 1) {
    b.box('wood',oak,0,h*.55,0,.27,h*1.1,.27)
    b.box('iron',iron,0,h*.98,0,.28,.07,.28)
    b.box('wood',dark,0,h*1.1,0,.33,.07,.33)
  } else {
    for (const y of [.33,.82]) b.box('wood',0x99673f,0,h*y,0,w+.85,.15,.15)
  }
  b.shade(0,0,0,w+1.5,1.2)
}

function stairs(b, w, h) {
  const stone = 0xb0a38e
  b.box('stone',stone,0,(h-.11)/2,0,w,h-.11,.995)
  b.box('plaster',trim,0,h-.055,0,w,.11,1+2*stairLip)
}

// Pitched roof with its ridge along local X, gable faces at either end.
function roof(b, w, d, rise, color, wood, loft = false, vaulted = false, recessed = false) {
  const run = d/2+.4, slope = Math.atan2(rise,run), length = Math.hypot(run,rise)
  const {box,triangle} = b
  if (loft) {
    box('wood',ash,w/2-1.31,.11,0,2.71,.22,d+.09)
    for (const z of [-3.6,-2.2,-.8,.8,2.2,3.6]) box('wood',dark,w/2-1.31,-.013,z,2.8,.162,.155)
  } else if (!vaulted&&!recessed) box('wood',ash,0,.11,0,w+.09,.22,d+.09)
  box('wood',dark,0,rise+.23,0,w+.95,.17,.24)
  for (const s of sides) {
    box('shake',color,0,rise*.5+.19,s*run*.5,w+.87,.19,length+.07,0,slope,s>0 ? 0 : Math.PI)
    box('wood',ash,0,.13,s*(run-.02),w+.88,.23,.22)
    triangle(wood?'boards':'plaster',wood?0xcba16c:0xe1cba0,s*w/2,.14,0,run*2,rise+.03,1,0,0,s*half)
    if (vaulted) {
      triangle('wood',ash,s*w/2,.14,0,run*2,rise+.03,1,0,0,-s*half)
      box('wood',dark,s*(w/2-.3),.1,0,.62,.32,d)
      box('wood',dark,0,.1,s*(d/2-.19),w,.34,.63)
      const last=Math.floor((w/2-1)/3.75)*3.75
      for (let x=-last;x<=last;x+=3.75) {
        box('wood',dark,x,.25,s*d*.25,.19,.25,d*.51)
        box('wood',dark,x,rise*.5-.01,s*run*.5,.21,.25,length+.08,0,slope*s)
        box('wood',ash,x,rise*.294,s*run*.46,.18,rise*.514,.17)
        box('wood',dark,x,rise*.47,s*run*.24,.14,.2,run*.59,0,s*.65)
        if (s>0) box('wood',ash,x,rise*.5,0,.21,rise,.18)
      }
    }
    box('wood',dark,s*(w/2+.018),rise*.5+.11,0,.14,rise,.19)
    for (const t of sides) {
      box('wood',ash,s*(w/2+.41),rise*.5+.19,t*run*.5,.14,.24,length+.38,0,slope*t)
      box('wood',dark,s*(w/2+.03),rise*.286+.14,t*run*.41,.1,rise*.57,.17)
      box('wood',ash,s*(w/2+.09),.19,t*run*.5,.22,.18,run)
    }
  }
  if (!loft) return
  const x = w/2
  box('wood',dark,x+.13,.92,0,.12,1.66,2.54)
  box('glass',0xf9cd84,x+.21,.94,0,.06,1.42,2.31)
  for (let i=-2;i<=2;i++) box('wood',dark,x+.27,.94,i*.385,.09,1.42,.093)
  box('wood',dark,x+.28,.91,0,.1,.11,2.4)
  box('wood',ash,x+.31,.23,0,.5,.11,2.69)
  box('wood',ash,x+.28,2.37,0,1.64,.16,.16)
  gable(b)
}

function stableRoof(b) {
  // Trinsic's 7-by-7 wood-roof modules form one continuous stable. Use
  // the full footprint even as its far eave passes outside the view radius.
  b.origin(1069.5,2.5,2193.5)
  roof(b,28,28,5.7,0xb0907a,true,false,true)
  for (const s of sides) {
    for (const z of [-1.5,2.5,6.5]) {
      // Upper rails and knees rise directly from each existing stall post.
      b.box('wood',ash,s*7.5,-.75,z,.22,1.72,.22)
      b.box('wood',dark,s*8.05,-.14,z,1.63,.18,.17,.73*s)
      b.box('wood',ash,s*10.2,.03,z,5.56,.22,.21)
      b.box('iron',iron,s*7.5,-.64,z,.24,.09,.24)
      if (b.near) stall(b,s,z)
    }
  }
  b.origin(1069.5,2.5,2204.5,-half)
  roof(b,8,8,3.2,0xb19379,true,true)
  b.origin(1069.5,0,2207)
  for (const side of sides) ivy(b,side*3.39,2.77,1.95,.91,526+side)
  // Plank threshold occupies the gap between the road and stable floor.
  b.block('boards',0xad936e,0,.012,0,4,.039,1.5)
  for (const z of [-.67,.67]) b.block('forged',iron,0,.034,z,4,.021,.078)
  for(const x of [-11.4,-7.1,-3.78,4.76,8.29,12.3]) ivy(b,x,2.53,.56,1.85,x*438)
  for (const s of sides) {
    b.box('wood',ash,s*2.54,1.24,.62,.42,2.48,.27)
    b.box('wood',dark,s*2.12,2.15,.61,1.32,.17,.22,s*.66)
    b.box('stone',rock,s*2.54,.23,.63,.62,.46,.54)
    b.box('iron',iron,s*2.54,2.18,.91,.07,.09,.6)
    lantern(b,s*2.54,1.82,1.15)
  }
  b.box('wood',dark,0,2.47,.69,7.7,.19,.44)
}

function buildRoofs(b, tiles, chimneys, objects, lights, map) {
  let stable = false, hall = false
  let retreat = null
  const modules = []
  for (const o of tiles) {
    if (!map && skaraRoof(b,o)) continue
    if (!map) observatoryRoof(b,o,lights)
    if (!map && retreatRoofTile(o)) {
      retreat = o
      continue
    }
    if (o.z===5 && o.x>=1059 && o.x<=1083 && o.y>=2183 && o.y<=2207 && woodRoofs.has(o.shape)) {
      stable = true
      continue
    }
    if (o.z===5 && [156,908,966].includes(o.shape) && o.x<=1039 && o.y>=2195 && o.y<=2239 &&
        (o.x>=1031 || (o.x>=1011 && o.y>=2211 && o.y<=2223))) {
      hall = true
      continue
    }
    modules.push(o)
  }
  if (stable) stableRoof(b)
  if (hall) {
    // Retain the hall's east-west axis even if only the eastern edge of its
    // roof is in the streamed snapshot. Lower wings flank the meeting room.
    b.origin(1023.5,2.5,2215.5)
    roof(b,32,16,5.8,0x98492f,false)
    for (const y of [2199.5,2231.5]) {
      b.origin(1033.5,2.5,y,-half)
      roof(b,16,12,3.76,0xa65739,false)
    }
    meetingHall(b)
  }
  const ceilings=objects.filter(o=>isDeck(o)||roofs.has(o.shape))
  // Only a second rise onto an adjoining deck needs the eave cut back.
  const raisedSteps=objects.filter(s=>s.h===1&&isStair(s)&&ceilings.some(f=>{
    if(!isDeck(f)||f.z+f.h!==s.z+2)return false
    const dx=Math.max(s.x-f.x-s.w,f.x-s.x-f.w),dy=Math.max(s.y-f.y-s.d,f.y-s.y-f.d)
    return s.w===1?dx===0&&dy<0:dy===0&&dx<0
  }))
  const partitions=objects.filter(o=>walls.has(o.shape)||windows.has(o.shape)||o.door)
  if (retreat) retreatHall(b,retreat,lights,chimneys,roof,partitions.filter(o=>o.z+o.h===5))
  for (const plan of roofPlans(modules)) {
    if (!map && abbeyRoof(b,plan)) continue
    if (royalRoof(b,plan,roof,lantern,lights)) continue
    const {x,y,z,nx,ny}=plan
    const overlaps=o=>o.x>=x-3&&o.x-o.w+1<=x+4*nx-4&&o.y>=y-3&&o.y-o.d+1<=y+4*ny-4
    const stacked=ceilings.some(o=>(isDeck(o)?o.z+o.h>=z:o.z>z)&&overlaps(o))
    const headers=stacked?null:partitions.filter(o=>o.z+o.h===z&&overlaps(o))
    townRoof(b,plan,roof,trinsic(x,y),chimneys,headers,raisedSteps)
  }
  return stable
}

// Contact shadows under the limbs are independent of the moving sun.
// They share the existing radial shadow batch with the rest of the barn.
function stableContact(b,o,placement) {
  b.origin(placement.x,placement.level??o.z*.5,placement.z)
  const patch=(x,z,w,d,turn=0)=>b.panel('shadow',0xffffff,x,.013,z,w,d,1,0,-half,turn)
  if(o.shape===867) {
    patch(.03,-.09,1.16,1.86)
    patch(0,-.31,.92,1.14)
    patch(.027,-.82,.56,.58)
    for(const s of sides) {
      patch(s*.71,-.626,.45,1.22,-s*.825)
      patch(s*.548,.68,.54,1.31,s*.73)
      patch(s*.96,1.06,.58,.29)
      patch(s*1.024,-.976,.44,.25)
    }
  } else {
    patch(.19,-.48,2.28,1.28)
    patch(.084,.29,.42,.92)
    patch(.797,.3,.48,.96,-.58)
    patch(.02,.763,.25,.23)
  }
}

// A lily pad sprite covers seven tiles in each direction but has no
// height. Leave the water exposed and keep it out of the pick list.
export const lilyPads=o=>o.shape===611&&!o.actor&&!o.h

export const intactMirror=o=>(o.shape===268||o.shape===848)&&(o.frame===0||o.frame===1)&&!o.actor

export function planArchitecture(objects, state) {
  const b = construction(state), tiles = [], figures = [], stains = [], chimneys = [], lights = [], mills = [], signs = [], crops = []
  const animated=[]
  const carpets = buildCarpets(b,objects)
  const displays = showcasePlacements(objects)
  const hangings = gateHangings(b,objects,walls)
  const recess = stairwellRecess(objects)
  const ferry = mistyFerry(objects)
  // Roof cover distinguishes actual dwellings from thousands of independent
  // dungeon walls using identical shapes. It also supplies the local palette.
  const cover = new Map(), mounts = new Map(), access = ladderTiles(objects)
  const houses = empHouses(b,objects,state,access,lights)
  const daylight = [], mirrors = [], shuttered = new Set()
  function entrance(o) {
    if (o.customDoor || trinsic(o.x,o.y)) return
    if (!state?.map&&observatoryPortal(b,o,lights)) return
    if (!state?.map&&penumbraPortal(b,o,lights)) return
    if (!state?.map && (sagePortal(b,o,lights,signs)||lodgeDoor(b,o,lantern,lights)||skaraEntrance(b,o,lantern,lights))) return
    street(b,o,cover,true,lantern,lights)
  }
  // Put soft bounce light on the room side of each glazed bay. Use the
  // roof footprint to avoid putting a second glow out on the street.
  function skylight(o,level) {
    if (shuttered.has(o.y*4096+o.x)) return
    const vertical=o.d>o.w
    for (const s of sides) {
      // The -90 degree yaw points local +Z west. Probe roof cover on
      // the same side as the normal and the inset light below.
      const x=o.x-Math.floor(o.w/2)+(vertical?-s:0)
      const z=o.y-Math.floor(o.d/2)+(vertical?0:s)
      if (cover.has(z*4096+x)) daylight.push([...b.point(0,level,1.16*s),vertical?-s:0,vertical?0:s])
    }
  }
  // The bed frame and its strip of turnable bedding are separate
  // interactive objects. Render one bed without altering either target.
  const bedding = new Map()
  const marks=animalMarks(objects)
  const bedKey = (o,lift) => [o.x,o.y,lift,o.shape,o.w,o.d].join('/')
  for (const o of objects) {
    if (o.shape===290 || o.shape===291) shuttered.add(o.y*4096+o.x)
    if (o.shape===696 || o.shape===1011) bedding.set(bedKey(o,o.z),o)
    if (walls.has(o.shape)) for (let i=0;i<o.w;i++) for(let j=0;j<o.d;j++) {
      mounts.set((o.y-j)*4096+o.x-i,o)
    }
    if (!roofs.has(o.shape) || o.z<4) continue
    tiles.push(o)
    for (let i=0;i<o.w;i++) for (let j=0;j<o.d;j++) {
      cover.set((o.y-j)*4096+o.x-i,o.shape)
    }
  }
  for (const o of objects) {
    const {shape:s, frame:f, x, y, z} = o
    if (storedWorkshopProp(o)) continue
    if (falseWall(o)) continue
    // The banishment script substitutes a temporary Avatar sprite for
    // the player at the camera position during its overhead sequence.
    if (ritualStandIn(o)) continue
    if(s===879&&!z&&!o.actor&&!state?.map)ambrosiaGate(b,lights,o)
    if(s===184&&x===2719&&y===383&&!z&&!f&&!o.actor&&!state?.map)impactBasin(b,objects,lights)
    if(s===1014&&x===2683&&y===1567&&z===5&&!o.actor&&!state?.map)readingRoom(b,lights)
    if(x>=1504&&x<=1551&&y>=1952&&y<=1983&&!o.actor&&!state?.map&&denHouse(b,o,lights))continue
    if(x>=2696&&x<=2743&&y>=2792&&y<=2849&&!o.actor&&!state?.map&&codexProp(b,o,lights,objects))continue
    if(x>=2576&&x<=2634&&y>=2768&&y<=2807&&!o.actor&&!state?.map&&guardianHallProp(b,o,lights,objects))continue
    if(x>=1440&&x<=1459&&y>=464&&y<=479&&!o.actor&&!state?.map&&minocSmithy(b,o,lights,chimneys,lantern))continue
    if (s===198&&!state?.map) {
      spinePass(b,o,lights)
      retreatPass(b,o,lights)
      ambrosiaPass(b,o)
    }
    if (o.actor || s<150 || s===275 || s===200 || s===607 || s===961 || s===198 || s===440) continue
    if (lilyPads(o)) continue
    if (carpets?.has(o)||hangings?.has(o)||houses?.has(o)) continue
    if(!state?.map&&x>=255&&x<=260&&y>=403&&y<=413)
      treatmentRoom(b,o,bedding.get(bedKey(o,1)))
    const name = (o.name || '').trim().toLowerCase()
    const w = Math.max(o.w,o.d), d = Math.min(o.w,o.d), h = o.h*.5
    const plinth=harpiePlinth(o)
    const cx = plinth?1831.5:x-(o.w-1)*.5, cz = plinth?2541.5:y-(o.d-1)*.5
    if (s===418) {
      // The spine runs along local Z, unlike the usual long axis of a prop.
      b.origin(cx,z*.5,cz,o.w>o.d?half:0)
      giantBones(b,f&31)
      continue
    }
    if (s===423 || s===302) {
      b.origin(cx,z*.5,cz)
      crops.push([s,f,cx,z*.5,cz,b.near])
      const spread=s===302?.95:1.51
      b.shade(0,0,0,spread,spread)
      continue
    }
    if (s===696 || s===1011) {
      if (bedding.get(bedKey(o,z-1))?.frame===0) continue
      const coverlet=f===0&&bedding.get(bedKey(o,z+o.h))
      if (coverlet) {
        b.origin(cx,z*.5,cz,o.d>o.w?-half:0)
        const support=h+(turnedDown(coverlet.frame)?0:coverlet.h*.5)
        furnish(b,{...o,spread:coverlet.frame},'bed',w,support,d,state)
        continue
      }
    }
    const painting=paintingPlacement(o,objects)
    if (painting) {
      b.origin(painting.cx,z*.5,painting.cz,o.d>o.w?-half:0)
      townProp(b,o,'painting',w,h,d)
      continue
    }
    const display=displays?.get(o)
    if (display) b.origin(display.x,display.y,display.z,display.yaw)
    else b.origin(cx,z*.5,cz,o.d>o.w ? -half : 0)
    if(chasmProp(b,o,objects))continue
    if((s===831||s===846)&&bakingHearth(b,o,objects))continue
    if(o.liveLeaf){
      // The leaf is drawn independently. The fixed lantern, ivy and
      // canopy stay over the original threshold when the door swings.
      jamb(b,o,w,h)
      entrance(o)
      continue
    }
    if (!state?.map && retreatProp(b,o,lights)) continue
    if (!state?.map && ambrosiaGarden(b,o)) continue
    if (orreryProp(b,o,lights,objects)) continue
    if (!state?.map && lycaeumLibrary(b,o,lights)) continue
    if (!state?.map&&lycaeumProp(b,o,lights)) continue
    if (terfinProp(b,o)) continue
    if (spektranProp(b,o)) continue
    if (truthProp(b,o)) continue
    if (courageProp(b,o,lights)) continue
    if (mirrorProp(b,o,lights,animated)) continue
    if (westernStudyProp(b,o,objects,lights)) continue
    if (!state?.map&&museumProp(b,o,lights)) continue
    if (!state?.map&&fellowshipProp(b,o,lights,mirrors)) continue
    // The Museum and Fellowship have their own gathered fabric when open.
    if (curtain(b,o)) continue
    // These are freestanding. The two occupancy frames share one pane.
    if (intactMirror(o)) {
      b.origin(cx,z*.5,cz,s===268?half:0)
      townProp(b,o,'mirror',w,h,d,objects,mirrors)
      continue
    }
    if (!state?.map&&denFellowship(b,o,lights)) continue
    if (!state?.map&&prisonProp(b,o,lights,daylight)) continue
    if (!state?.map&&abbeyProp(b,o,skylight,objects)) continue
    if (gardenTrellis(b,o,objects)) continue
    if (!state?.map&&lodgeDetail(b,o,lights)) continue
    if (!state?.map&&sageHouse(b,o,lights,signs)) continue
    if (!state?.map&&alagnerHome(b,o,lights,objects)) continue
    if (!state?.map)storeRoom(b,o,lights,cover)
    if (!state?.map&&penumbraHall(b,o,lights,skylight,cover)) continue
    if (!state?.map&&royalStore(b,o,lights,signs,lantern)) continue
    if (!state?.map&&skaraHouse(b,o,lights,daylight)) continue
    if (!state?.map&&darkTower(b,o,lights,objects)) continue
    if (fireGate(b,o)) continue
    if (castambreProp(b,o)||ritualProp(b,o,lights,objects)) continue
    if (vaultJewelry(b,o)) continue
    if (textileMachine(b,o)) continue
    if (shrineProp(b,o,lights)) continue
    if (principleProp(b,o)) continue
    if (sphereProp(b,o,lights)) continue
    if (cubeProp(b,o,lights)) continue
    if (abyssProp(b,o,lights)) continue
    if (blackGateProp(b,o,lights)) continue
    if (tetraProp(b,o,lights)) continue
    if ((isShipPart(o)||ferry?.parts.has(o)) && shipPart(b,o,ferry,objects,state)) continue
    if (!state?.map && y===1514 && z===1 && (x===2208||x===2221) && (s===435||s===481||s===535)) {
      coreSconce(b,o,lights)
      continue
    }
    const tapestry = s===293 || s===849
    if (tapestry || !trinsic(x,y) && [435,481,535,268,848].includes(s)) {
      // Wall hangings share the host's tile in the original orthographic
      // art. Bring them out of the masonry, facing into the room.
      const m = mounts.get(Math.round(cz)*4096+Math.round(cx))
      if (m && z>=m.z && z<m.z+m.h) {
        // A square junction post has no long axis. Follow the cloth across
        // it and clear the projecting base, as behind the Lycaeum clock.
        const onPost = tapestry && m.w===m.d
        const vertical = onPost ? o.d>o.w : m.d>m.w
        const delta = vertical?1:4096
        const key = y*4096+x
        const positive = cover.has(key+delta), negative = cover.has(key-delta)
        // Where roof cover is ambiguous, post-mounted cloth faces east or south.
        const facePositive = positive===negative ? onPost : positive
        const clearance = onPost ? .6 : s===435 || s===481 || s===535 ? .69 : .558
        const offset = facePositive ? clearance : -clearance
        b.origin(cx+(vertical?offset:0),z*.5,cz+(vertical?0:offset),vertical?-half:0)
      }
    }
    const placement=stablePlacement(o)
    if (placement) {
      figures.push([o,placement.x,placement.z])
      stableContact(b,o,placement)
    }
    else if (stableMark(o)) stains.push(o)
    else if (workshopVictim(o)) {
      figures.push([o,cx,cz])
      stableContact(b,o,{x:cx,z:cz,level:0})
    }
    else if (workshopMark(o)) stains.push({...o,z:.015})
    else if (z===0 && workshopBucket(o)) bloodPail(b)
    else if (s===912&&animalStain(b,o,marks)) continue
    else if (s===705 || s===714) ladder(b,o)
    else if (s===816) nest(b,o,access)
    else if (s===756) floorScatter(b,o)
    else if (roofs.has(s)) {
      if (s===223 && z<4) fallenRoof(b,o)
      else if (z<4) b.block('shake',0x817468,0,h/2,0,w,h,d)
    }
    else if (s===833 || s===841) glassPartition(b,w,h,f)
    else if (s===876 || s===303) ironShutter(b,w,h,f)
    else if (windows.has(s)) {
      skylight(o,h*.51)
      if (trinsic(x,y)) glass(b,w,h)
      else {
        windowCasement(b,o,w,h)
        street(b,o,cover,false,lantern,lights)
      }
    }
    else if (walls.has(s) && name==='broken wall' && !trinsic(x,y)) {
      // Broken masonry keeps its actual footprint and the highest fragment
      // retains the original height, leaving the damaged parapet visible.
      const count = w*2
      for (let i=0;i<count;i++) {
        const rise = h*(i===0 ? .91 : .31+.57*Math.cos(i*17+f)**2)
        const px=(i+.5)/2-w*.5
        b.block('stone',0x8d8477,px,.5*rise,0,.498,rise,.811)
        b.rock('masonry',0x817665,px,rise-.021,0,.61,.36,.862,.135*i)
      }
      b.shade(0,0,0,w+1.7,2.1)
    }
    else if (walls.has(s)) {
      const boarded=x===1068&&y===2180&&s===355
      wall(b,w,h,timber.has(s),w===1,boarded)
      if (!state?.map) observatoryColumn(b,o,lights)
      if (timber.has(s)&&w>3&&!boarded) skylight(o,1.53)
      const material = cover.get(y*4096+x)
      if (!trinsic(x,y) && material && h>2 && !timber.has(s) && !name.includes('broken')) {
        facade(b,o,w,h,woodRoofs.has(material))
      }
      generatorWall(b,o,lights)
      if(!state?.map&&(s===845||s===828))carvedPanel(b,o)
    }
    else if (s===257) {
      b.origin(cx,z*.5,cz,f&1 ? -half : 0)
      gatehouse(b,true)
    } else if ([191,192,260,263,352].includes(s)) {
      fortress(b,w,h,d,false)
      if (!state?.map) prisonPaving(b,o,w,d)
      if (!trinsic(x,y)) rampart(b,o,w,h,d)
    }
    else if ([852,878,896,901,903].includes(s)) fortress(b,w,h,d,true)
    else if (o.door || s===211 || s===208 || s===694) {
      door(b,w,h)
      if (o.door) entrance(o)
    }
    else if (s===271 || s===272 || s===484) {
      for (let i=.18;i<w;i+=.37) b.box('iron',iron,i-w*.5,h*.5,0,.09,h,.09)
      for (const t of [.14,.48,.86]) b.box('iron',iron,0,h*t,0,w,.095,.12)
    } else if (s===935 || s===936) continue
    else if (s===290 || s===291 || s===322 || s===372) {
      // A Moonglow shutter starts one lift inside its sill. Seat both
      // states on the low wall so the closed leaves reach the lintel.
      const sill=mounts.get(y*4096+x)
      if (sill?.h===2 && sill.z===z-1 && sill.x===x && sill.y===y && sill.w===o.w && sill.d===o.d)
        b.origin(cx,(sill.z+sill.h)*.5,cz,o.d>o.w?-half:0)
      shutters(b,o,w,h)
    }
    else if (s===420 || s===421 || s===422 || s===378 || s===538) fence(b,w,h)
    else if (isStair(o)) stairs(b,w,h)
    else if (s===889 || s===526) lightPost(b,s===526)
    else if (s===713) post(b,o,h)
    else if (o.sign) {
      if (o.sign.stable) hangingSign(b)
      shopSign(b,o.sign)
      if (o.sign.text) signs.push(o.sign)
    }
    else if (isDeck(o)) {
      const stone = !trinsic(x,y) && (s===1014 || s===1016 || s===193)
      const deck = trinsic(x,y) ? b.box : b.block
      const cut = recess(o)
      deck(stone?'masonry':'wood',stone?0xb2a797:0x946445,0,(h+cut)/2-.006,0,w,h-cut || .025,d)
    } else if (s===276 || s===277) crossbeam(b,w,h)
    else if (s===439 || s===982) {
      chimneySection(b,o,w,h,d)
      chimneys.push(b.point(0,h*2+.11,0))
    } else if (!state?.map&&destardRemains(o)) {
      // Destard's clothed skeleton is a loaded container in U7IREG57,
      // not a recently killed actor. Preserve its native interaction ID.
      figures.push([o,cx,cz,'destard'])
      b.shade(0,0,0,2.936,1.672)
    } else if (o.body || s===867) {
      if(o.fallPose||blankBody(o))continue
      if(o.bedPose){
        const {x,y,z,yaw}=o.bedPose
        figures.push([o,x,z,'bed'])
        b.origin(x,y,z,yaw)
        b.shade(0,0,0,1.16,1.55)
        continue
      }
      const rest=shrineHarpieRest(o,objects)
      if(rest){
        figures.push([o,rest.x,rest.y,'shrine'])
        b.origin(rest.x,0,rest.y)
        b.shade(0,0,0,rest.w,rest.d)
        continue
      }
      figures.push([o,cx,cz])
      const [species,span=2.35]=animalRemains(o)??[]
      const person=o.liveShape??humanRemains(o)
      if([471,472,489,864,965].includes(person)){
        const size=person===864?.85:person===489?1.84:1.68
        b.origin(cx,o.z*.5,cz,creatureYaw(o))
        b.shade(0,0,0,size*.56,size)
      }else if(dragonRemains(o)){
        b.origin(cx,o.z*.5,cz,0)
        for(const {x,z,w,d} of dragonPatches(o))b.shade(x,0,z,w*1.13,d*1.13)
      }else if(species===492){
        b.origin(cx,o.z*.5,cz,creatureYaw(o))
        b.shade(.13,0,.04,1.39,2.38)
        b.shade(.42,0,1.04,.64,1.13)
        b.shade(-.24,0,-1.06,.87,.76)
      }else b.shade(0,0,0,span,span)
    } else {
      const local = trinsic(x,y)
      if(!local&&(s===951||s===942))mills.push([x-.5,1.705,y+(s===951?-1:1),d])
      if (local || !townProp(b,o,name,w,h,d,objects)) furnish(b,o,name,w,h,d,state,objects)
    }
  }
  studyInterior(b,objects)
  courtInterior(b,objects,lights)
  deceitHall(b,mounts,objects,lights)
  if(!state?.map)arrowGallery(b,mounts,lights)
  const stable=buildRoofs(b,tiles,chimneys,objects,lights,state?.map)
  if(stable)for(const s of sides)lights.push([1069.5+s*2.54,1.82,2208.45])
  return {batches:b.finish().concat(animated),figures,lights,daylight,stains,chimneys,mills,signs,crops,mirrors}
}
