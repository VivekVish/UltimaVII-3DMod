import {animalRemains,dragonRemains} from './arch-remains.js'
import {correctSpelling} from './spelling.js'

// Distinguish the principle pieces by the colours and orientation of
// their installed frames. The fourth piece exists only during the ritual.
const half=Math.PI/2, sides=[-1,1]
const brass=0xb5894b, gilt=0xf5d08d, silver=0xbac5cf, slate=0x35343d
const pieces=[
  ['Truth',0,0x234495,0x3166ff],
  ['Courage',Math.PI,0x8d1122,0xe71b32],
  ['Love',-half,0xc07b09,0xf8c036],
]

// The Wisp checks the notebook's quality regardless of frame (0x500).
// The whistle script (0x2b5) uses get_item_frame without the rotation bit.
export const alagnerNotebook = item => item.shape===642 && item.quality===2
export const shipPlans = item => item.shape===797 && item.quality===11
export const foldedNote = item => item.shape===797 && item.frame===0 && item.quality===10
export const wispWhistle = item => item.shape===693 && (item.frame&31)===1
export const rowenaRing = item => item.shape===295 && item.quality===0
// The same stoppered vial is found in other laboratories and containers.
export const smallVial = item => item.shape===749 && item.frame===30
export const stoneChips = item => item.shape===815 && Number.isInteger(item.frame) && item.frame>=0 && item.frame<=4
// Kliftin gives the sole banner frame. Ophelia and Daphne count 921
// frames 0 and 1 respectively. Blue markers also exist in a chest.
export const honorFlag = item => item.shape===286 && item.frame===0
export const bettingMarker = item => item.shape===921 && (item.frame===0||item.frame===1)
export const brassCandelabra = item => (item.shape===336||item.shape===338) && item.frame===4
export const goldLocket = (shape,frame) => shape===955&&frame===2

// Lap-Lem accepts any 955/3. Several of the same amulet are already
// in the world, so distinguish the stones by colour without naming an owner.
const amuletStones=[
  ['red',0xd8233d],['blue',0x3757d9],['green',0x159753],['purple',0x882fa5]
]
export const amuletStone=item=>item.shape===955&&amuletStones[item.frame-3]

// Potion labels follow the apothecary's book (0x282), the effect script
// (0x154) and the ingredients checked by the laboratory burner (0x133).
const potions=['Potion of sleep','Potion of healing','Potion of curing','Poison',
  'Potion of awakening','Potion of protection','Potion of light','Potion of invisibility','Essence of mandrake']
const cages=['Empowered Soul Cage','Soul Cage','Unfinished Soul Cage']
const prisms=['Spherical prism','Cube-shaped prism','Tetrahedral prism']

// 0303 looks for the remaining light barrier and Batlin. The gate has
// no double-click action of its own. Its alternative is a step trigger.
export function blackGateState(target,scene){
  if(target?.shape!==305||target.x!==2601||target.y!==2594||scene?.map!==0)return
  if(scene.objects.some(o=>o.shape===168&&Math.abs(o.x-target.x)<=12&&Math.abs(o.y-target.y)<=12))return 'shielded'
  return scene.objects.some(o=>o.actor&&o.shape===403)?'guarded':'open'
}

// 03d5 compares the item and receptacle frames exactly. A prism already
// installed is a world object, never a second source of carried supplies.
export function prismSocket(target,objects){
  if(target?.shape!==577||!prisms[target.frame])return
  const {x,y,frame}=target,z=target.z+2
  const filled=objects.some(o=>o.shape===981&&o.x===x&&o.y===y&&o.z===z)
  return {x,y,z,shape:981,frame,filled,name:prisms[frame]}
}

// Penumbra checks within one tile of each support, including stones
// placed by hand. Keep this test in step with the journal's count.
export function stoneByStand(base,objects){
  return objects.some(o=>o.shape===914&&Math.abs(o.x-base.x)<=1&&Math.abs(o.y-base.y)<=1)
}

export function penumbraStand(o,objects){
  if(o?.shape!==718||o.actor||o.z!==0||o.frame!==0)return
  const {x,y}=o
  if(!(y===1383&&(x===2728||x===2747)||x===2738&&(y===1378||y===1389)))return
  return {x,y,z:2,shape:914,frame:-1,name:'Blackrock',filled:stoneByStand(o,objects)}
}

export function placeOffering(socket,items,place){
  if(!socket||socket.filled||socket.occupied)return
  const {x,y,z,shape,frame}=socket
  for(const item of items){
    if(item.shape!==shape||frame!==-1&&item.frame!==frame)continue
    // Let the engine check the carrier's reach, the exact lift and
    // occupancy, and run the original script on commit.
    if(place(item.id,x,y,z,0,1,0)===1)return item
  }
}

// 507/5 in this chamber is a searchable skeleton stored as a container.
export const destardRemains=o=>o?.shape===507&&o.frame===5;
export function relicName(item) {
  if(dragonRemains(item))return 'dragon remains'
  if(item.body&&/^(body|corpse)$/i.test(item.name)){
    const species=animalRemains(item)?.[2]
    if(species)return species+' remains'
  }
  if(destardRemains(item))return 'Skeletal remains'
  if(item.actor&&item.name?.includes('_'))return item.name.replaceAll('_',' ')
  if(item.shape===760&&item.frame===12)return 'Ether Gem'
  if(item.shape===760&&item.frame===13)return 'Bound Ether Gem'
  if(item.shape===760&&item.frame===14)return 'Castle of Fire crystal'
  if(item.shape===642&&item.quality===144)return 'The Stone of Castambre'
  if(item.shape===642&&item.quality===58)return 'The Forest of Yew'
  if(item.shape===642&&item.quality===8)return 'Records of the High Court of Yew'
  if(item.shape===999&&item.frame===4)return 'Bouquet of flowers'
  if(item.shape===797&&item.quality===45)return 'Loose page · Golem ritual'
  if(item.shape===797&&item.frame===1&&item.quality===50)return 'Scroll of Infinity'
  if(item.shape===797&&item.frame===0&&item.quality===51)return 'Erethian’s diary'
  if(item.shape===414&&[4,5].includes(item.frame&31))return 'Fallen stone golem'
  if(item.shape===203&&item.frame===10)return 'Stone heart'
  if(item.shape===810&&item.frame===0)return 'Empty bucket'
  if(item.shape===810&&item.frame===1)return 'Bucket of water'
  if(item.shape===668&&item.frame===15)return 'Unbound blade'
  if(item.shape===707)return 'Black Sword'
  if(item.shape===810&&item.frame===2)return 'Bucket of blood'
  if(item.shape===797&&item.frame===1&&item.quality===44)return 'Deed to the Golden Ankh'
  if(alagnerNotebook(item))return "Alagner's notebook"
  if(wispWhistle(item))return 'Wisp whistle'
  if(smallVial(item))return 'Small glass vial'
  if(stoneChips(item))return item.frame===4?'Red-flecked stone chips':'Stone chips'
  if(honorFlag(item))return 'Honor flag'
  if(bettingMarker(item))return item.frame===0?'Blue betting marker':'Red betting marker'
  if(brassCandelabra(item))return item.shape===338?'Lit brass candelabra':'Brass candelabra'
  if(rowenaRing(item))return "Rowena's wedding ring"
  const frame=item.frame&31
  if(item.shape===658)return ['Flour','Rolled dough','Wet dough'][frame]||item.name
  if(item.shape===863){
    if(frame===0)return 'Open flour sack'
    if(frame===13||frame===14)return 'Flour sack'
    if(frame===2)return 'Milk jug'
    if(frame===8||frame===9)return 'Rolling pin'
    if(frame===10)return 'Bread peel'
  }
  if(item.shape===839&&frame===1)return 'Enchanted hourglass'
  if(item.shape===759&&frame===1)return 'Enchanted ethereal ring'
  if(item.shape===340)return potions[frame]||item.name
  if(item.shape===747)return cages[frame]||item.name
  if(item.shape===752)return frame===1?'Music box (playing)':'Music box'
  if(item.shape===754)return frame===0?'Empty vial':frame===5?"Caine's formula":'Partly filled vial'
  if(item.shape===797&&item.quality===1)return 'Chuckles’ clue scroll'
  // Salamon gives scroll 797 with quality 3. Its text and signature
  // still come from the original scroll script, including after signing.
  if(item.shape===797&&item.quality===3)return 'Silverleaf contract'
  if(item.shape===797&&item.quality===4)return 'Lock Lake bill'
  if(item.shape===797&&item.quality===7)return 'List of names'
  // 0451 checks for this scroll inside the box. Leave its subject for
  // the player to discover by reading it in 031d.
  if(item.shape===797&&item.quality===8)return 'Fellowship dispatch'
  if(item.shape===797&&item.quality===9)return 'Crown Jewel sailing orders'
  if(foldedNote(item))return 'Folded note'
  if(shipPlans(item))return 'Owen’s ship plans'
  if((item.quality??item.variant)===1){
    if(item.shape===798)return 'Batlin’s package · Sealed'
    if(item.shape===799)return 'Batlin’s package · Unsealed'
  }
  if(item.shape===955) {
    if(item.frame===1)return 'Fellowship Medallion'
    if(goldLocket(item.shape,item.frame))return 'Gold locket'
    const stone=amuletStone(item)
    if(stone)return 'Gold amulet with a '+stone[0]+' stone'
    const piece=pieces[item.frame-8]
    if(piece)return 'Talisman of '+piece[0]
    if(item.frame===7)return 'Talisman of Infinity'
  }
  if(item.shape===726&&item.frame===0)return 'Britannian Lens'
  if(item.shape===726&&item.frame===1)return 'Gargoyle Lens'
  if(item.shape===981&&prisms[item.frame])return prisms[item.frame]
  if((item.shape===184||item.shape===749)&&item.name)return correctSpelling(item.name)
  return item.name
}

function gem(b,x,y,z,r,colour,light) {
  b.cylinder('brass',gilt,x,y,z,r*1.22,.038,r*1.22)
  b.rock('polished',colour,x,y+.029,z,r,.083,r)
  b.foliage('flame',light,x,y+.052,z,r*.67,.059,r*.67,0,0,.71)
  b.ball('flame',0xbaedff,x-.15*r,y+.073,z-.05*r,.025,.014,.023)
}

export function talisman(b,frame) {
  b.shade(0,0,0,1.15,1.15)
  if(frame===7) {
    for(const s of sides) {
      b.ring('brass',gilt,s*.157,.07,0,.425,.29,.275,0,half,s*.25)
      b.ring('flame',0x37ccff,s*.157,.096,0,.42,.29,.11,0,half,s*.25)
    }
    gem(b,0,.11,0,.13,0x4567a2,0x42dfff)
    return
  }
  const [,a,colour,light]=pieces[frame-8]
  const at=(x,z)=>[x*Math.cos(a)-z*Math.sin(a),z*Math.cos(a)+x*Math.sin(a)]
  const corners=[at(.353,0),at(-.29,-.32),at(-.29,.32)]
  for(let i=0;i<3;i++) {
    const [x,z]=corners[i], [u,v]=corners[(i+1)%3]
    const yaw=Math.atan2(z-v,u-x),length=Math.hypot(u-x,z-v)
    b.beam('forged',slate,(x+u)/2,.054,(z+v)/2,length,.1,.108,0,0,yaw)
    b.beam('brass',silver,(x+u)/2,.098,(z+v)/2,length,.037,.088,0,0,yaw)
    b.block('brass',brass,(x+u)/2,.118,(z+v)/2,length,.008,.021,0,0,yaw)
    for(const t of [.24,.48,.72])b.ball('brass',gilt,x+t*(u-x),.124,z+t*(v-z),.039,.02,.039)
    gem(b,x,.106,z,.115,colour,light)
    b.block('brass',silver,x/2,.067,z/2,Math.hypot(x,z),.028,.042,0,0,Math.atan2(-z,x))
  }
  b.tower('brass',brass,0,.057,0,.257,.111,.257)
  gem(b,0,.128,0,.221,colour,light)
}

// Two measured lifts from the floor to the cap. All carving stays
// inside the pedestal so objects can sit flush on the top.
export function pedestal(b,dark) {
  const stone=dark?0x414658:0x7d8a9b, edge=dark?0x6d7584:0xa8acb5
  b.shade(0,0,0,3.05,3.05)
  for(const [y,h,size,tint] of [[.08,.16,2,stone],[.215,.123,1.83,edge],
    [.48,.44,1.645,stone],[.743,.108,1.794,edge],[b.near?.89:.895,.21,1.993,stone]]) {
    b.box(y===.48?'forged':'plaster',tint,0,y,0,size,h,size)
  }
  if(!b.near)return
  // The square spiral on the original stone is inset flush with the cap.
  // A narrow metal line picks up the light around the darker cut.
  const spiral=[[-.69,.69],[.69,.69],[.69,-.69],[-.69,-.69],[-.69,.411],
    [.407,.411],[.407,-.411],[-.411,-.411],[-.411,.137],[.132,.137],[.132,-.137],[-.137,-.137]]
  for(const [tint,y,width] of [[slate,.995,.093],[brass,.9975,.022]]) {
    for(let i=1;i<spiral.length;i++) {
      const [x,z]=spiral[i-1],[u,v]=spiral[i]
      const length=Math.hypot(u-x,v-z)
      b.block('brass',tint,(x+u)*.5,y,(z+v)*.5,
        u===x?width:length+width,.005,u===x?length-width:width)
    }
  }
  for(const s of sides) {
    b.block('brass',brass,s*.883,.994,0,.019,.004,1.747)
    b.block('brass',brass,0,.994,s*.883,1.785,.004,.019)
    for(const y of [.173,.796,.925]) {
      const r=y===.925?.996:y===.796?.89:.916
      b.block('brass',brass,s*r,y,0,.008,.017,r*2)
      b.block('brass',brass,0,y,s*r,r*2,.017,.008)
    }
    for(const t of sides) {
      b.block('brass',slate,s*.883,.995,t*.883,.117,.004,.117,0,0,half/2)
      b.block('brass',brass,s*.883,.996,t*.883,.076,.006,.076,0,0,half/2)
      b.block('polished',edge,s*.883,.999,t*.883,.029,.002,.029)
    }
    b.block('brass',brass,0,.475,s*.825,1.621,.022,.011)
    b.block('brass',brass,s*.825,.475,0,.011,.022,1.621)
    for(const x of [-.64,0,.64]) {
      b.beam('forged',slate,x,.475,s*.837,.245,.24,.063,Math.PI/4)
      b.beam('brass',brass,x,.475,s*.875,.127,.127,.016,Math.PI/4)
      b.beam('forged',slate,s*.837,.475,x,.063,.24,.245,0,Math.PI/4)
      b.beam('brass',brass,s*.875,.475,x,.016,.127,.127,0,Math.PI/4)
      b.rock('polished',stone,x,.475,s*.881,.076,.076,.04)
      b.rock('polished',stone,s*.881,.475,x,.04,.076,.076)
    }
  }
}

// The long axis follows the object's map rotation. A single dressed slab
// rests on three stone piers with the top exactly two lifts off the floor.
export function altar(b,dark) {
  const stone=dark?0x625e68:0xb5b0a8, edge=dark?0x89828b:0xded9cb
  b.shade(0,0,0,3.98,1.71)
  b.box('stone',stone,0,.071,0,2.942,.142,.982)
  for(const x of [-.94,0,.94]) {
    b.box('plaster',edge,x,.178,0,.789,.106,.82)
    b.box('stone',stone,x,.443,0,.638,.458,.67)
    b.box('plaster',edge,x,.674,0,.764,.109,.777)
    if(b.near)for(const s of sides) {
      b.beam('polished',dark?0x393844:0x807b72,x,.431,s*.338,.253,.253,.026,half/2)
      b.beam('plaster',edge,x,.431,s*.353,.174,.174,.034,half/2)
    }
  }
  b.box('stone',stone,0,.758,0,2.827,.083,.884)
  b.box('plaster',edge,0,.807,0,2.958,.045,.962)
  b.beam('plaster',stone,0,.91,0,3,.18,1)
}

export function darkCore(b) {
  // The orb is cradled between two octagonal collars. The four sockets
  // around its pole line up with the engine's 2 × 2 supporting surface.
  b.shade(0,0,0,2.52,2.52)
  b.tower('forged',0x473c3e,0,.078,0,1.89,.156,1.89,0,0,half/2)
  b.ball('polished',0x211d35,0,.481,0,1.806,.951,1.806)
  for(const y of [.147,.195,.746,.791]) {
    b.ring('brass',y<.2?brass:silver,0,y,0,y<.2?1.58:1.77,y<.2?1.58:1.77,.291,0,half)
  }
  b.tower('forged',0x3e3746,0,.868,0,1.99,.139,1.99,0,0,half/2)
  b.beam('polished',0x383244,0,.952,0,1.816,.071,1.816)
  for(const x of sides)for(const z of sides) {
    b.cylinder('iron',0x141324,x*.5,.988,z*.5,.743,.016,.743)
    b.ring('brass',brass,x*.5,.991,z*.5,.738,.738,.105,0,half)
    b.ring('brass',silver,x*.5,.992,z*.5,.551,.551,.074,0,half)
  }
  if(!b.near)return
  for(let i=0;i<12;i++) {
    const angle=i*Math.PI/6, x=Math.sin(angle),z=Math.cos(angle)
    b.beam('brass',brass,.853*x,.489,.853*z,.049,.605,.072,0,0,angle)
    b.beam('brass',gilt,.89*x,.487,.89*z,.151,.151,.064,Math.PI/4,0,angle)
    b.rock('flame',0x6752b6,.926*x,.487,.926*z,.123,.141,.115)
    for(const y of [.285,.687])b.ball('brass',silver,.896*x,y,.896*z,.045,.045,.045)
  }
}

export {lens} from './museum-lens.js'
